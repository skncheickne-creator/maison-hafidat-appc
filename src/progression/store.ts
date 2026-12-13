// Mémorisation de l'élève et objectifs. Une seule source de vérité : les passages par sourate.
// Les vues « Par juz » et « Par sourate », le total de pages et l'assistant du programme en sont tous déduits.
// Démonstration : gardé sur l'appareil ; en phase 1, table Supabase partagée par l'élève et son enseignante.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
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

function lire(): Progression {
  if (cache) return cache
  const initial = demoOu<Progression>(DEMO, { memo: {}, objectifs: { mois: { texte: '' }, longTerme: { texte: '' } } } as unknown as Progression)
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? JSON.parse(b) : initial } catch { cache = initial }
  return cache!
}
function ecrire(p: Progression) {
  cache = p
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(p)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}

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
