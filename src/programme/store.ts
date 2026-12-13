// Programme de l'élève. Démonstration : il est gardé sur l'appareil (localStorage).
// En phase 1, il sera enregistré dans Supabase, avec les mêmes champs.

import { useSyncExternalStore } from 'react'
import { cleLocale, MODE_REEL } from '../auth/local'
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

function lire(): ProgrammeEleve {
  if (cache) return cache
  try {
    const brut = localStorage.getItem(cleLocale(CLE))
    cache = brut ? (JSON.parse(brut) as ProgrammeEleve) : initial()
  } catch { cache = initial() }
  return cache
}

export function enregistrerProgramme(p: Omit<ProgrammeEleve, 'maj'>) {
  cache = { ...p, maj: aujourdhuiIso() }
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(cache)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}

export function useProgramme(): ProgrammeEleve {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
}

export const programmeActuel = lire
export const tachesDu = (date: string, p = lire()) => p.taches.filter((t) => t.date === date)
export const categorieDe = (cle: string, p = lire()): Categorie =>
  p.categories.find((c) => c.cle === cle) ?? CATEGORIES_BASE.find((c) => c.cle === cle) ?? { cle, nom: cle, couleur: '#7A6456' }
