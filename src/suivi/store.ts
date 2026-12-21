// Suivis quotidiens des élèves et commentaires (facultatifs) de l'enseignante.
// Partagés par Supabase : l'élève écrit son suivi, son enseignante le lit et peut le commenter, l'administration supervise.
// Aucun statut « traité / non traité » : seuls comptent les suivis renseignés, et les jours manquants hors jours de repos.

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'
import { ajouterJours, aujourdhuiIso } from '../programme/moteur'
import { estJourDeRepos, prevoitTravail } from '../programme/store'

export type Choix = 'fait' | 'partiel' | 'non-fait'
export interface SuiviJour {
  eleve: string; date: string
  revision: Choix | null; apprentissage: Choix | null; commentaire: string
  taches?: Record<string, Choix>
  /** Travail hors Coran fait en partie : page atteinte et commentaire facultatifs, par tâche. */
  details?: Record<string, DetailSuivi>
  renseigneLe: string // date et heure ISO du dernier enregistrement
}
export interface DetailSuivi { page?: string; note?: string }
/** Phrase courte pour l'enseignante : « page 9 atteinte · Les lettres attachées restent difficiles ». */
export const phraseDetail = (d?: DetailSuivi) => !d ? '' : [d.page?.trim() && `page ${d.page.trim()} atteinte`, d.note?.trim()].filter(Boolean).join(' · ')
export interface CommentaireSuivi { eleve: string; date: string; texte: string; par: string; le: string }
interface Donnees { suivis: Record<string, SuiviJour>; commentaires: Record<string, CommentaireSuivi> }

export const cleSuivi = (eleve: string, date: string) => `${eleve}:${date}`
const CLE = 'mh-suivis'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? JSON.parse(b) : { suivis: {}, commentaires: {} } } catch { cache = { suivis: {}, commentaires: {} } }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireSuivis = lire
export const injecterSuivis = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterSuivis = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useSuivis = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const suiviDe = (eleve: string, date: string, d = lire()) => d.suivis[cleSuivi(eleve, date)]
export const commentaireDe = (eleve: string, date: string, d = lire()) => d.commentaires[cleSuivi(eleve, date)]

export function enregistrerSuivi(s: Omit<SuiviJour, 'renseigneLe'>) {
  const d = lire()
  ecrire({ ...d, suivis: { ...d.suivis, [cleSuivi(s.eleve, s.date)]: { ...s, renseigneLe: new Date().toISOString() } } })
}
export function commenterSuivi(eleve: string, date: string, texte: string, par: string) {
  const d = lire(); const k = cleSuivi(eleve, date)
  const commentaires = { ...d.commentaires }
  if (texte.trim()) commentaires[k] = { eleve, date, texte: texte.trim(), par, le: new Date().toISOString() }
  else delete commentaires[k]
  ecrire({ ...d, commentaires })
}

/* ---------- Lecture des jours ---------- */

/** « hors » : avant le début du programme ou du premier suivi, aucun suivi n'était attendu. */
export type EtatJour = 'fait' | 'partiel' | 'non-fait' | 'non-renseigne' | 'repos' | 'a-venir' | 'hors'

/** Bilan d'un suivi : « fait » si tout est fait, « non fait » si rien, sinon « en partie ». */
export function bilan(s: SuiviJour): 'fait' | 'partiel' | 'non-fait' {
  const v = [...Object.values(s.taches ?? {}), s.revision, s.apprentissage].filter(Boolean) as Choix[]
  if (!v.length) return 'partiel'
  if (v.every((x) => x === 'fait')) return 'fait'
  if (v.every((x) => x === 'non-fait')) return 'non-fait'
  return 'partiel'
}

export function etatDuJour(eleve: string, date: string, d = lire()): EtatJour {
  const s = suiviDe(eleve, date, d)
  if (s) return bilan(s)
  if (estJourDeRepos(eleve, date)) return 'repos'
  if (date >= aujourdhuiIso()) return 'a-venir'
  if (!prevoitTravail(eleve, date)) return 'hors' // rien de prévu ce jour-là : aucun suivi attendu
  return 'non-renseigne'
}

/**
 * Jours sans suivi sur les `n` derniers jours, parmi ceux où le programme actif prévoyait du travail : jamais un jour
 * de repos, ni le jour en cours (le suivi d'hier reste modifiable jusqu'à midi : il ne compte comme manquant qu'après).
 */
export function joursManquants(eleve: string, n = 7, d = lire()): string[] {
  const auj = aujourdhuiIso()
  const dernier = new Date().getHours() >= 12 ? ajouterJours(auj, -1) : ajouterJours(auj, -2)
  const jours: string[] = []
  for (let k = 0; k < n; k++) {
    const date = ajouterJours(dernier, -k)
    if (!suiviDe(eleve, date, d) && prevoitTravail(eleve, date)) jours.push(date)
  }
  return jours
}

/** Suivis renseignés par une élève, du plus récent au plus ancien. */
export const suivisDe = (eleve: string, d = lire()) =>
  Object.values(d.suivis).filter((s) => s.eleve === eleve).sort((a, b) => b.date.localeCompare(a.date))

export const BILANS: Record<'fait' | 'partiel' | 'non-fait', { nom: string; fond: string; encre: string }> = {
  fait: { nom: 'Fait', fond: '#E1E7D3', encre: '#3F4A26' },
  partiel: { nom: 'En partie', fond: '#EFE0C6', encre: '#6B4A1F' },
  'non-fait': { nom: 'Pas fait', fond: '#F2D9D3', encre: '#8A2A22' },
}
