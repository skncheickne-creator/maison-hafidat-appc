// Programme de l'élève. Démonstration : il est gardé sur l'appareil (localStorage).
// En phase 1, il sera enregistré dans Supabase, avec les mêmes champs.

import { useSyncExternalStore } from 'react'
import { cleLocale, MODE_REEL } from '../auth/local'
import { ecouterCible, lireCible } from '../donnees/cible'
import { programme as programmeDemo } from '../donnees/demo'
import { CATEGORIES_BASE, ajouterJours, aujourdhuiIso, lundiDe, nouvelId, type Categorie, type Consigne, type Parametres, type Tache } from './moteur'

export interface ProgrammeEleve {
  parametres: Parametres
  consignes: Consigne[]
  categories: Categorie[]
  taches: Tache[]
  maj: string
  source: 'demo' | 'manuel' | 'assistant'
}

const CLE = 'mh-programme-eleve'
const abonnes = new Set<() => void>()
let cache: ProgrammeEleve | null = null

/** Programme de démonstration : la semaine type de la maquette, posée sur la semaine en cours et la suivante. */
function programmeDeDemo(): ProgrammeEleve {
  const lundi = lundiDe(aujourdhuiIso())
  const taches: Tache[] = []
  for (let semaine = 0; semaine < 2; semaine++) {
    programmeDemo.forEach((j, k) => {
      const date = ajouterJours(lundi, semaine * 7 + k)
      for (const t of j.taches) {
        const [titre, detail] = t.quoi.split(' · ')
        taches.push({ id: nouvelId('d'), date, cat: t.cat, titre, detail: detail ?? '' })
      }
    })
  }
  return {
    parametres: { debut: lundi, fin: ajouterJours(lundi, 13), repos: [6, 0], allege: [] },
    consignes: [],
    categories: CATEGORIES_BASE,
    taches,
    maj: '2026-12-01',
    source: 'demo',
  }
}

/** En service réel, l'élève commence sans programme : elle le crée avec l'assistant ou à la main. */
const initial = (): ProgrammeEleve => (MODE_REEL
  ? { parametres: { debut: aujourdhuiIso(), fin: ajouterJours(aujourdhuiIso(), 13), repos: [], allege: [] }, consignes: [], categories: CATEGORIES_BASE, taches: [], maj: aujourdhuiIso(), source: 'manuel' } as unknown as ProgrammeEleve
  : programmeDeDemo())

/** Programmes connus, par élève (en démonstration : celui de Maryam). */
let tous: Record<string, ProgrammeEleve> | null = null
function lireTous(): Record<string, ProgrammeEleve> {
  if (tous) return tous
  try {
    const brut = localStorage.getItem(cleLocale(CLE)); const s = brut ? JSON.parse(brut) : null
    tous = s ? (s.parametres ? { maryam: s } : s) : (MODE_REEL ? {} : { maryam: programmeDeDemo() })
  } catch { tous = MODE_REEL ? {} : { maryam: programmeDeDemo() } }
  return tous!
}
function ecrireTous(t: Record<string, ProgrammeEleve>) {
  tous = t; cache = null
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(t)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
let cacheCible = ''
const vide = initial()
function lire(): ProgrammeEleve {
  const c = lireCible()
  if (cache && cacheCible === c) return cache
  cacheCible = c; cache = lireTous()[c] ?? vide
  return cache
}
ecouterCible(() => { cache = null; abonnes.forEach((f) => f()) })

export function enregistrerProgramme(p: Omit<ProgrammeEleve, 'maj'>) {
  ecrireTous({ ...lireTous(), [lireCible()]: { ...p, maj: aujourdhuiIso() } })
}

export function useProgramme(): ProgrammeEleve {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
}
export const lireProgrammes = lireTous
export const injecterProgrammes = (t: Record<string, ProgrammeEleve>) => ecrireTous(t)
export const ecouterProgrammes = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
/** Programme d'une élève donnée (sans changer l'élève ouverte). */
export const programmeDe = (eleve: string): ProgrammeEleve | undefined => lireTous()[eleve]
export const useProgrammes = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lireTous, lireTous)
/** Jour de repos : jour de la semaine choisi comme repos dans le programme, sans tâche prévue ce jour-là. */
export function estJourDeRepos(eleve: string, date: string, p = programmeDe(eleve)) {
  if (!p) return false
  const j = new Date(date + 'T12:00:00').getDay()
  return p.parametres.repos.includes(j) && !p.taches.some((t) => t.date === date)
}

export const programmeActuel = lire
export const tachesDu = (date: string, p = lire()) => p.taches.filter((t) => t.date === date)
export const categorieDe = (cle: string, p = lire()): Categorie =>
  p.categories.find((c) => c.cle === cle) ?? CATEGORIES_BASE.find((c) => c.cle === cle) ?? { cle, nom: cle, couleur: '#7A6456' }
