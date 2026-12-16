// Rémunération des enseignantes : modalités propres à chaque enseignante et relevés mensuels.
// - Modalités (collection « remuneration ») et relevés complets (collection « releve ») : administration seulement.
// - Copie envoyée à l'enseignante (collection « releve_enseignante ») : sa rémunération, ses ajustements, le total.
//   La part de Maison Hafidat, les pourcentages et les montants encaissés n'y figurent jamais.
// Un paiement d'élève entre dans un seul relevé validé : un paiement reçu en retard passe dans le relevé suivant,
// jamais deux fois. Absences et rattrapages ne changent pas la rémunération.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import type { Paiement } from '../admin/store'
import { seancesEntre, type Seance } from '../planning/store'
import type { CopieFiche } from './fiches'

export type Mode = 'pourcentage' | 'fixe' | 'horaire' | 'seance'
export const MODES: Record<Mode, string> = { pourcentage: 'Pourcentage des paiements encaissés', fixe: 'Montant fixe mensuel', horaire: 'Tarif horaire', seance: 'Tarif par séance' }

export interface Modalites {
  enseignante: string
  mode: Mode
  pourcentage: number // part de l'enseignante (ex. 70)
  montantFixe: number
  tauxHoraire: number
  tarifSeance: number
  statutPro: string // ex. « Indépendante », « Responsable pédagogique »
  jourVersement: number // jour du mois, en général le 16
  note?: string
}
export interface LigneEleve { eleve: string; nom: string; encaisse: number; paiements: { id: string; montant: number; date: string; tardif: boolean }[]; enAttente: number }
export interface Ajustement { id: string; libelle: string; montant: number }
export type StatutReleve = 'brouillon' | 'valide' | 'envoye' | 'verse'
export interface Releve {
  id: string // enseignante:AAAA-MM
  enseignante: string
  mois: string // AAAA-MM
  du: string; au: string
  mode: Mode
  pourcentage: number
  lignes: LigneEleve[]
  seances: number; heures: number
  base: number // total encaissé (pourcentage), heures, séances…
  remuneration: number
  partInstitut: number // seulement pour le mode pourcentage
  ajustements: Ajustement[]
  total: number
  dateVersement: string
  statut: StatutReleve
  paiementsInclus: string[]
  valideLe?: string; envoyeLe?: string; verseLe?: string
  creeLe: string
}
/** Copie destinée à l'enseignante : sans la part de l'institut ni les montants des élèves. */
export interface ReleveEnseignante {
  id: string; enseignante: string; mois: string; du: string; au: string; statutPro: string
  modalite: string; detail: string[]; remuneration: number; ajustements: Ajustement[]; total: number; dateVersement: string; statut: 'envoye' | 'verse'; envoyeLe: string; verseLe?: string
}

interface Donnees { modalites: Record<string, Modalites>; releves: Record<string, Releve>; copies: Record<string, ReleveEnseignante | CopieFiche> }
const DEMO: Donnees = {
  modalites: {
    amina: { enseignante: 'amina', mode: 'pourcentage', pourcentage: 70, montantFixe: 0, tauxHoraire: 0, tarifSeance: 0, statutPro: 'Enseignante et responsable pédagogique', jourVersement: 16 },
    souad: { enseignante: 'souad', mode: 'pourcentage', pourcentage: 60, montantFixe: 0, tauxHoraire: 0, tarifSeance: 0, statutPro: 'Enseignante', jourVersement: 16 },
  },
  releves: {}, copies: {},
}

const CLE = 'mh-remuneration'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { modalites: {}, releves: {}, copies: {}, ...JSON.parse(b) } : demoOu<Donnees>(DEMO, { modalites: {}, releves: {}, copies: {} }) } catch { cache = { modalites: {}, releves: {}, copies: {} } }
  return cache!
}
function ecrire(d: Donnees) { cache = d; try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* */ } abonnes.forEach((f) => f()) }
export const lireRemuneration = lire
export const injecterRemuneration = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterRemuneration = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useRemuneration = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const modalitesDe = (ens: string, d = lire()): Modalites => d.modalites[ens] ?? { enseignante: ens, mode: 'pourcentage', pourcentage: 70, montantFixe: 0, tauxHoraire: 0, tarifSeance: 0, statutPro: 'Enseignante', jourVersement: 16 }
export const enregistrerModalites = (m: Modalites) => { const d = lire(); ecrire({ ...d, modalites: { ...d.modalites, [m.enseignante]: m } }) }
export const enregistrerReleve = (r: Releve) => { const d = lire(); ecrire({ ...d, releves: { ...d.releves, [r.id]: r } }) }
export const supprimerReleve = (id: string) => { const d = lire(); const { [id]: _, ...reste } = d.releves; ecrire({ ...d, releves: reste }) }
export const enregistrerCopie = (c: ReleveEnseignante | CopieFiche) => { const d = lire(); ecrire({ ...d, copies: { ...d.copies, [c.id]: c } }) }

export const arrondi = (n: number) => Math.round(n * 100) / 100
export const euros = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`
const pad = (n: number) => String(n).padStart(2, '0')
const moisPrecedent = (mois: string) => { const [a, m] = mois.split('-').map(Number); const d = new Date(Date.UTC(a, m - 2, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}` }
/** Période par défaut d'un relevé : du jour de versement du mois précédent (inclus) à la veille du versement du mois. */
export function periodeParDefaut(mois: string, jour: number) {
  const prec = moisPrecedent(mois)
  const veille = (() => { const [a, m] = mois.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1, jour)); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10) })()
  return { du: `${prec}-${pad(jour)}`, au: veille, versement: `${mois}-${pad(jour)}` }
}
export const libelleMois = (mois: string) => { const s = new Date(mois + '-15T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }); return s.charAt(0).toUpperCase() + s.slice(1) }

/** Séances comptées : cours qui avaient lieu (effectués, absence de l'élève, à rattraper, rattrapés), sans les rattrapages eux-mêmes. */
export const seancesComptees = (s: Seance[]) => s.filter((x) => !x.rattrapageDe && ['effectue', 'absence-eleve', 'a-rattraper', 'rattrape'].includes(x.statut))

/** Prépare (ou recalcule) le relevé d'une enseignante pour un mois. Les ajustements et dates déjà saisis sont gardés. */
export function preparerReleve(p: {
  enseignante: string; mois: string; du: string; au: string; dateVersement: string
  eleves: { id: string; nom: string }[]; paiements: Paiement[]; enAttente: Record<string, number>
  existant?: Releve
}): Releve {
  const d = lire()
  const m = modalitesDe(p.enseignante, d)
  // Paiements déjà comptés dans un autre relevé validé, envoyé ou versé de cette enseignante.
  const dejaComptes = new Set(Object.values(d.releves).filter((r) => r.enseignante === p.enseignante && r.id !== p.existant?.id && r.statut !== 'brouillon').flatMap((r) => r.paiementsInclus))
  const ids = new Set(p.eleves.map((e) => e.id))
  // Paiements en retard : ceux de la période du relevé précédent qui n'y figuraient pas. Pour le premier relevé
  // d'une enseignante, seule la période choisie compte (l'historique antérieur n'est pas repris).
  const precedent = Object.values(d.releves).filter((r) => r.enseignante === p.enseignante && r.statut !== 'brouillon' && r.mois < p.mois).sort((a, b) => b.mois.localeCompare(a.mois))[0]
  const depuis = precedent ? precedent.du : p.du
  const retenus = p.paiements.filter((x) => x.statut === 'recu' && ids.has(x.eleve) && x.date >= depuis && x.date <= p.au && !dejaComptes.has(x.id))
  const lignes: LigneEleve[] = p.eleves.map((e) => {
    const ps = retenus.filter((x) => x.eleve === e.id)
    return { eleve: e.id, nom: e.nom, encaisse: arrondi(ps.reduce((t, x) => t + x.montant, 0)), paiements: ps.map((x) => ({ id: x.id, montant: x.montant, date: x.date, tardif: x.date < p.du })), enAttente: p.enAttente[e.id] ?? 0 }
  }).filter((l) => l.encaisse > 0 || l.enAttente > 0 || m.mode !== 'pourcentage')
  const sc = seancesComptees(seancesEntre(p.du, p.au, undefined, (e) => ids.has(e)))
  const heures = arrondi(sc.reduce((t, x) => t + x.duree, 0) / 60)
  const encaisse = arrondi(lignes.reduce((t, l) => t + l.encaisse, 0))
  const base = m.mode === 'pourcentage' ? encaisse : m.mode === 'horaire' ? heures : m.mode === 'seance' ? sc.length : 1
  const remuneration = arrondi(m.mode === 'pourcentage' ? encaisse * m.pourcentage / 100 : m.mode === 'horaire' ? heures * m.tauxHoraire : m.mode === 'seance' ? sc.length * m.tarifSeance : m.montantFixe)
  const ajustements = p.existant?.ajustements ?? []
  return {
    id: `${p.enseignante}:${p.mois}`, enseignante: p.enseignante, mois: p.mois, du: p.du, au: p.au, mode: m.mode, pourcentage: m.pourcentage,
    lignes, seances: sc.length, heures, base, remuneration, partInstitut: m.mode === 'pourcentage' ? arrondi(encaisse - remuneration) : 0,
    ajustements, total: arrondi(remuneration + ajustements.reduce((t, a) => t + a.montant, 0)), dateVersement: p.dateVersement,
    statut: 'brouillon', paiementsInclus: retenus.map((x) => x.id), creeLe: p.existant?.creeLe ?? new Date().toISOString(),
  }
}
export const recalculerTotal = (r: Releve): Releve => ({ ...r, total: arrondi(r.remuneration + r.ajustements.reduce((t, a) => t + a.montant, 0)) })

/** Copie pour l'enseignante (aucune information sur la part de l'institut ni sur les montants payés par les élèves). */
export function copiePourEnseignante(r: Releve, m: Modalites): ReleveEnseignante {
  const modalite = r.mode === 'pourcentage' ? 'Rémunération calculée sur les paiements reçus de vos élèves' : r.mode === 'fixe' ? 'Montant fixe mensuel' : r.mode === 'horaire' ? `${r.heures} heure${r.heures > 1 ? 's' : ''} de cours` : `${r.seances} séance${r.seances > 1 ? 's' : ''}`
  const detail = r.mode === 'pourcentage' ? r.lignes.filter((l) => l.encaisse > 0).map((l) => l.nom.split(' ')[0]) : [`${r.seances} séance${r.seances > 1 ? 's' : ''} sur la période`]
  return { id: r.id, enseignante: r.enseignante, mois: r.mois, du: r.du, au: r.au, statutPro: m.statutPro, modalite, detail, remuneration: r.remuneration, ajustements: r.ajustements, total: r.total, dateVersement: r.dateVersement, statut: r.statut === 'verse' ? 'verse' : 'envoye', envoyeLe: r.envoyeLe ?? new Date().toISOString(), verseLe: r.verseLe }
}
