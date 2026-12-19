// Programme de l'élève. Démonstration : il est gardé sur l'appareil (localStorage).
// En phase 1, il sera enregistré dans Supabase, avec les mêmes champs.

import { useSyncExternalStore } from 'react'
import { cleLocale, MODE_REEL } from '../auth/local'
import { ecouterCible, lireCible } from '../donnees/cible'
import { programme as programmeDemo } from '../donnees/demo'
import { CATEGORIES_BASE, ajouterJours, aujourdhuiIso, joursTravail, lundiDe, nouvelId, type Categorie, type Consigne, type Parametres, type Tache } from './moteur'

export interface ProgrammeEleve {
  parametres: Parametres
  consignes: Consigne[]
  categories: Categorie[]
  taches: Tache[]
  maj: string
  source: 'demo' | 'manuel' | 'assistant'
  /** Tâches générées retirées à la main (« consigne|date ») : jamais recréées lors d'une actualisation. */
  retirees?: string[]
  /**
   * Programme adapté en cours ou prévu (programme alternatif de l'élève), sans son nom ni son motif, qui restent
   * privés : seulement ce qu'il faut pour le suivi, les rappels et les alertes. Le programme habituel n'est pas modifié.
   */
  adapte?: { periodes: PeriodeAdaptee[]; manuel?: PeriodeAdaptee }
}
export interface PeriodeAdaptee { debut?: string; fin?: string; repos: number[]; taches: Tache[]; categories: Categorie[] }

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
/** Programme actif d'une élève à une date : programme adapté s'il couvre cette date, sinon le programme habituel. */
export function programmeActif(eleve: string, date: string, p = programmeDe(eleve)): ProgrammeEleve | undefined {
  if (!p) return undefined
  const per = p.adapte?.periodes.find((x) => x.debut && x.fin && x.debut <= date && date <= x.fin) ?? p.adapte?.manuel
  return per ? { ...p, parametres: { ...p.parametres, repos: per.repos }, taches: per.taches, categories: per.categories.length ? per.categories : p.categories } : p
}
/** Jour de repos : jour choisi comme repos dans le programme actif, sans tâche prévue ce jour-là. */
export function estJourDeRepos(eleve: string, date: string) {
  const p = programmeActif(eleve, date)
  if (!p) return false
  const j = new Date(date + 'T12:00:00').getDay()
  return p.parametres.repos.includes(j) && !p.taches.some((t) => t.date === date)
}
/** Le programme actif prévoit du travail ce jour-là (seuls ces jours demandent un suivi, un rappel ou une alerte). */
export function prevoitTravail(eleve: string, date: string) {
  const p = programmeActif(eleve, date)
  return !!p && !estJourDeRepos(eleve, date) && p.taches.some((t) => t.date === date)
}
/** Prochain jour de travail après un jour de repos (date de reprise), dans les 60 jours. */
export function dateDeReprise(eleve: string, depuis: string) {
  for (let k = 1; k <= 60; k++) { const d = ajouterJours(depuis, k); if (prevoitTravail(eleve, d)) return d }
  return null
}
/** Remplace le programme adapté visible par l'enseignante (projection des programmes alternatifs). */
export function majAdapte(eleve: string, adapte: ProgrammeEleve['adapte']) {
  const t = lireTous()
  const p = t[eleve] ?? { ...vide, taches: [], consignes: [] }
  ecrireTous({ ...t, [eleve]: { ...p, adapte } })
}

export const programmeActuel = lire
export const tachesDu = (date: string, p = lire()) => p.taches.filter((t) => t.date === date)
/** Jour de jadid récent sans rien à revoir : aucun apprentissage (validé, ou prévu juste avant) ces derniers jours. */
export function jadidSansApprentissage(p: ProgrammeEleve, date: string): boolean {
  if (!p.consignes?.length || date < p.parametres.debut || date > p.parametres.fin) return false
  if (p.taches.some((t) => t.date === date && t.cat === 'jadid')) return false
  return p.consignes.some((c) => c.cat === 'jadid' && !c.passage && joursTravail(p.parametres, c.jours, c.joursLibres).includes(date))
}
export const categorieDe = (cle: string, p = lire()): Categorie =>
  p.categories.find((c) => c.cle === cle) ?? CATEGORIES_BASE.find((c) => c.cle === cle) ?? { cle, nom: cle, couleur: '#7A6456' }
