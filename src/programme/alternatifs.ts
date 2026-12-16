// Programmes alternatifs de l'élève (menstrues, maladie, voyage, Ramadan, personnalisé…), gardés à côté du programme
// habituel, qui n'est jamais modifié. Activation manuelle, ou automatique entre deux dates ; à la fin, le programme
// habituel reprend de lui-même.
// Confidentialité : le nom et le motif restent sur le serveur dans une fiche que seule l'élève peut lire
// (collection « programme_prive »). Son enseignante ne voit que les tâches et les jours de repos du programme actif.

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'
import { moiId } from '../auth/session'
import { aujourdhuiIso } from './moteur'
import { majAdapte, programmeDe, type PeriodeAdaptee, type ProgrammeEleve } from './store'

export type Motif = 'menstrues' | 'maladie' | 'voyage' | 'ramadan' | 'perso'
export const MOTIFS: Record<Motif, string> = {
  menstrues: 'Programme spécial menstrues', maladie: 'Programme adapté à la maladie', voyage: 'Programme de voyage',
  ramadan: 'Programme du Ramadan', perso: 'Programme personnalisé',
}
export interface ProgrammeAlternatif {
  id: string
  nom: string
  motif: Motif
  programme?: Omit<ProgrammeEleve, 'adapte'>
  activation: 'manuel' | 'dates'
  actif: boolean      // activation manuelle
  debut?: string      // activation automatique
  fin?: string
  creeLe: string
}

const CLE = 'mh-programmes-alternatifs'
const abonnes = new Set<() => void>()
let cache: Record<string, ProgrammeAlternatif[]> | null = null
const lire = () => { if (cache) return cache; try { cache = JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } catch { cache = {} } return cache! }
function ecrire(d: Record<string, ProgrammeAlternatif[]>) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireAlternatifs = lire
export const injecterAlternatifs = (d: Record<string, ProgrammeAlternatif[]>) => ecrire(d)
export const ecouterAlternatifs = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useAlternatifs = (eleve = moiId('maryam')) =>
  useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, () => lire()[eleve] ?? VIDE, () => lire()[eleve] ?? VIDE)
const VIDE: ProgrammeAlternatif[] = []

/** Programme alternatif actif à une date (dates d'abord, puis activation manuelle). */
export function alternatifActif(eleve: string, date = aujourdhuiIso()) {
  const l = lire()[eleve] ?? []
  return l.find((a) => a.programme && a.activation === 'dates' && a.debut && a.fin && a.debut <= date && date <= a.fin)
    ?? l.find((a) => a.programme && a.activation === 'manuel' && a.actif)
}

/** Recalcule ce que voient l'enseignante et le serveur : tâches et jours de repos, sans nom ni motif. */
function projeter(eleve: string) {
  const l = (lire()[eleve] ?? []).filter((a) => a.programme)
  const per = (a: ProgrammeAlternatif): PeriodeAdaptee => ({ debut: a.debut, fin: a.fin, repos: a.programme!.parametres.repos, taches: a.programme!.taches, categories: a.programme!.categories })
  const periodes = l.filter((a) => a.activation === 'dates' && a.debut && a.fin).map(per)
  const manuel = l.find((a) => a.activation === 'manuel' && a.actif)
  majAdapte(eleve, periodes.length || manuel ? { periodes, ...(manuel ? { manuel: per(manuel) } : {}) } : undefined)
}

function modifier(eleve: string, f: (l: ProgrammeAlternatif[]) => ProgrammeAlternatif[]) {
  ecrire({ ...lire(), [eleve]: f(lire()[eleve] ?? []) })
  projeter(eleve)
}
export function creerAlternatif(nom: string, motif: Motif, eleve = moiId('maryam')) {
  const id = `alt-${Date.now().toString(36)}`
  modifier(eleve, (l) => [...l, { id, nom: nom.trim() || MOTIFS[motif], motif, activation: 'manuel', actif: false, creeLe: aujourdhuiIso() }])
  return id
}
export function majAlternatif(id: string, m: Partial<ProgrammeAlternatif>, eleve = moiId('maryam')) {
  modifier(eleve, (l) => l.map((a) => {
    if (a.id !== id) return a
    const n = { ...a, ...m }
    return n
  }).map((a) => (m.actif && a.id !== id && a.activation === 'manuel' ? { ...a, actif: false } : a))) // un seul programme activé à la main
}
export const supprimerAlternatif = (id: string, eleve = moiId('maryam')) => modifier(eleve, (l) => l.filter((a) => a.id !== id))

/* ---------- Édition (éditeur manuel et assistant) ---------- */

/** Programme à éditer : l'alternatif choisi (vide au départ), sinon le programme habituel. */
export function programmeEnEdition(alt: string | null, habituel: ProgrammeEleve): ProgrammeEleve {
  if (!alt) return habituel
  const a = (lire()[moiId('maryam')] ?? []).find((x) => x.id === alt)
  return a?.programme ? { ...a.programme } : { ...habituel, taches: [], consignes: [], source: 'manuel', maj: aujourdhuiIso() }
}
export function enregistrerAlternatif(alt: string, p: Omit<ProgrammeEleve, 'maj' | 'adapte'>) {
  majAlternatif(alt, { programme: { ...p, maj: aujourdhuiIso() } })
}
export const nomAlternatif = (alt: string | null) => (alt ? (lire()[moiId('maryam')] ?? []).find((x) => x.id === alt)?.nom : undefined)
export const aUnProgrammeHabituel = (eleve: string) => !!programmeDe(eleve)?.taches.length
