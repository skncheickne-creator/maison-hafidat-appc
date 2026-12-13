// Mémorisation de l'élève et objectifs. Une seule source de vérité : les passages par sourate.
// Les vues « Par juz » et « Par sourate », le total de pages et l'assistant du programme en sont tous déduits.
// Démonstration : gardé sur l'appareil ; en phase 1, table Supabase partagée par l'élève et son enseignante.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import { ecouterCible, lireCible } from '../donnees/cible'
import { aujourdhuiIso } from '../programme/moteur'
import type { EtatSourate, Memorisation } from './calcul'
import { SOURATES } from '../donnees/mushaf'

export interface Objectif { texte: string; cible?: { type: 'juz' | 'sourate'; n: number }; echeance?: string }
export interface Progression { memo: Memorisation; objectifs: { mois: Objectif; longTerme: Objectif } }

const CLE = 'mh-progression-eleve'
const abonnes = new Set<() => void>()
let cache: Progression | null = null

// Données de démonstration, reprises de l'ancienne maquette « Progression ».
const DEMO: Progression = {
  memo: {
    2: { passages: [{ de: 1, a: 141, q: 'consolider' }] },
    67: { passages: [{ de: 1, a: 30, q: 'consolider' }] },
    68: { passages: [{ de: 1, a: 15, q: 'apprentissage' }] },
    78: { passages: [{ de: 1, a: 40, q: 'maitrise' }] },
    80: { passages: [{ de: 1, a: 42, q: 'consolider' }] },
    ...Object.fromEntries(Array.from({ length: 29 }, (_, i) => [86 + i, { passages: [{ de: 1, a: SOURATES[85 + i][1], q: 'maitrise' as const }] }])),
  },
  objectifs: {
    mois: { texte: 'Terminer Al-Qalam et consolider Al-Mulk', cible: { type: 'sourate', n: 68 }, echeance: '2026-12-31' },
    longTerme: { texte: 'Juz Tabarak complet d’ici l’été', cible: { type: 'juz', n: 29 }, echeance: '2027-06-30' },
  },
}

const VIDE: Progression = { memo: {}, objectifs: { mois: { texte: '' }, longTerme: { texte: '' } } }

/** Toutes les progressions connues, par élève (une seule en démonstration : Maryam). */
let toutes: Record<string, Progression> | null = null
function lireToutes(): Record<string, Progression> {
  if (toutes) return toutes
  try {
    const b = localStorage.getItem(cleLocale(CLE)); const s = b ? JSON.parse(b) : null
    // Ancien format (une seule progression) : rattachée à l'élève de démonstration.
    toutes = s ? (s.memo ? { maryam: s } : s) : demoOu<Record<string, Progression>>({ maryam: DEMO }, {})
  } catch { toutes = demoOu<Record<string, Progression>>({ maryam: DEMO }, {}) }
  return toutes!
}
function ecrireToutes(t: Record<string, Progression>) {
  toutes = t; cache = null
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(t)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
let cacheCible = ''
function lire(): Progression {
  const c = lireCible()
  if (cache && cacheCible === c) return cache
  cacheCible = c; cache = lireToutes()[c] ?? VIDE
  return cache
}
function ecrire(p: Progression) { ecrireToutes({ ...lireToutes(), [lireCible()]: p }) }
ecouterCible(() => { cache = null; abonnes.forEach((f) => f()) })

export const lireProgressions = lireToutes
export const injecterProgressions = (t: Record<string, Progression>) => ecrireToutes(t)
export const ecouterProgressions = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const progressionDe = (eleve: string) => lireToutes()[eleve] ?? VIDE
export const useProgression = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
export const progressionActuelle = lire

export function enregistrerSourate(s: number, e: Omit<EtatSourate, 'maj'>, par: string) {
  const p = lire()
  const memo = { ...p.memo }
  if (e.passages.length === 0) delete memo[s]
  else memo[s] = { passages: e.passages, maj: { par, le: aujourdhuiIso() } }
  ecrire({ ...p, memo })
}

export function enregistrerObjectif(cle: 'mois' | 'longTerme', o: Objectif) {
  const p = lire()
  ecrire({ ...p, objectifs: { ...p.objectifs, [cle]: o } })
}
