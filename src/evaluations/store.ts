// Évaluations (tajwid, bilans…) gérées par l'administration : épreuve, sessions (initiale, rattrapages),
// résultats individuels par tentative, résultat retenu, publication.
// - Épreuve (collection « epreuve ») : lue par les élèves concernées (règle du serveur) ; le corrigé n'est envoyé
//   aux élèves que s'il est publié.
// - Résultats complets (collection « resultat_admin ») : administration seulement (brouillons compris).
// - Résultats publiés (collection « resultat », clé épreuve:élève) : copie limitée aux tentatives publiées,
//   lue uniquement par l'élève concernée.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import type { PieceMessage } from '../donnees/messagerie'

export type StatutTentative = 'a-passer' | 'absente' | 'en-correction' | 'validee' | 'non-validee' | 'rattrapage-prevu'
export const STATUTS_EVAL: Record<StatutTentative, { nom: string; fond: string; encre: string }> = {
  'a-passer': { nom: 'À passer', fond: '#EFE3D3', encre: '#5C4A3A' },
  absente: { nom: 'Absente', fond: '#F1DFC9', encre: '#7A4A1E' },
  'en-correction': { nom: 'En attente de correction', fond: '#E1E5EA', encre: '#3F5A6B' },
  validee: { nom: 'Validée', fond: '#E3E8D5', encre: '#3F4A26' },
  'non-validee': { nom: 'Non validée', fond: '#F2D9D3', encre: '#8A2A22' },
  'rattrapage-prevu': { nom: 'Rattrapage prévu', fond: '#F5E1C8', encre: '#8A5A1C' },
}
export const CATEGORIES_EVAL = ['Tajwid', 'Mémorisation', 'Révision', 'Lecture', 'Bilan de juz', 'Autre']

export interface Session { n: number; date: string; dateLimite?: string; lien?: string; note?: string }
export interface Epreuve {
  id: string
  titre: string
  categorie: string
  description: string
  duree?: number
  bareme: number
  seuil: number
  pieces: PieceMessage[]
  corrige?: { pieces: PieceMessage[]; lien?: string; publie: boolean }
  sessions: Session[] // 0 : évaluation initiale ; 1, 2… : rattrapages
  eleves: string[]
  archivee?: boolean
  creeLe: string; majLe: string
}
export interface Tentative {
  session: number
  statut: StatutTentative
  note?: number
  bareme: number
  appreciation: string
  corrections: string[]
  aRetravailler: string[]
  date?: string
  publieLe?: string
  /** Copie corrigée individuelle (lien Google Forms ou PDF). Strictement confidentielle : jamais copiée dans les
   *  données lues par l'enseignante ; transmise à la seule élève concernée, une fois la tentative publiée. */
  copie?: CopieCorrigee
}
export interface CopieCorrigee { lien?: string; pieces: PieceMessage[] }
/** Copies corrigées publiées d'une élève pour une épreuve (collection « copie_evaluation », lue par elle seule). */
export interface CopiesEleve { id: string; epreuve: string; eleve: string; copies: Record<string, CopieCorrigee> }
export const aCopie = (c?: CopieCorrigee) => !!c && (!!c.lien || c.pieces.length > 0)
export function copiesPubliees(r: Resultat | undefined): CopiesEleve | null {
  if (!r) return null
  const copies = Object.fromEntries(r.tentatives.filter((t) => t.publieLe && aCopie(t.copie)).map((t) => [String(t.session), t.copie!]))
  return Object.keys(copies).length ? { id: r.id, epreuve: r.epreuve, eleve: r.eleve, copies } : null
}
export interface Resultat { id: string; epreuve: string; eleve: string; tentatives: Tentative[]; retenue?: number; majLe: string }

export const libelleSession = (n: number) => (n === 0 ? 'Évaluation initiale' : n === 1 ? 'Premier rattrapage' : n === 2 ? 'Deuxième rattrapage' : `${n}e tentative`)
export const cleResultat = (epreuve: string, eleve: string) => `${epreuve}:${eleve}`
export const statutAuto = (note: number | undefined, _bareme: number, seuil: number): StatutTentative => (note === undefined ? 'en-correction' : note >= seuil ? 'validee' : 'non-validee')
/** Tentative retenue : choisie par l'administration, sinon la meilleure note publiée ou non. */
export function tentativeRetenue(r: Resultat, publiees = false): Tentative | undefined {
  const l = r.tentatives.filter((t) => !publiees || t.publieLe)
  if (r.retenue !== undefined) { const t = l.find((x) => x.session === r.retenue); if (t) return t }
  return [...l].filter((t) => t.note !== undefined).sort((a, b) => (b.note! / b.bareme) - (a.note! / a.bareme))[0] ?? l[l.length - 1]
}
/** Copie publiée pour l'élève : uniquement les tentatives publiées. */
export const versionPubliee = (r: Resultat): Resultat | null => {
  const t = r.tentatives.filter((x) => x.publieLe)
  return t.length ? { ...r, tentatives: t, retenue: t.some((x) => x.session === r.retenue) ? r.retenue : undefined } : null
}

const sansCopie = (t: Tentative): Tentative => { const { copie: _, ...reste } = t; return reste }

/** Copie destinée à une élève : ses seules sessions, le corrigé s'il est montré, ses résultats publiés ;
 *  une tentative non publiée n'apparaît que comme « à passer », « rattrapage prévu » ou « en attente de correction », sans note. */
export function versionEleve(e: Epreuve, r: Resultat | undefined, eleve: string): { epreuve: Epreuve; resultat: Resultat | null } {
  const tentatives: Tentative[] = (r?.tentatives ?? []).map((t) => (t.publieLe ? sansCopie(t) : {
    session: t.session, bareme: t.bareme, appreciation: '', corrections: [], aRetravailler: [], date: t.date,
    statut: t.statut === 'a-passer' || t.statut === 'rattrapage-prevu' ? t.statut : 'en-correction',
  }))
  const sessions = e.sessions.filter((s) => s.n === 0 || tentatives.some((t) => t.session === s.n))
  const corrige = e.corrige?.publie ? e.corrige : undefined
  const epreuve: Epreuve = { ...e, eleves: [eleve], sessions, corrige }
  if (!corrige) delete epreuve.corrige
  const retenue = r?.retenue !== undefined && tentatives.some((t) => t.session === r.retenue && t.publieLe) ? r.retenue : undefined
  return { epreuve, resultat: r && tentatives.length ? { id: r.id, epreuve: r.epreuve, eleve, tentatives, retenue, majLe: r.majLe } : null }
}

interface Donnees { epreuves: Record<string, Epreuve>; resultats: Record<string, Resultat>; copies?: Record<string, CopiesEleve> }
const DEMO: Donnees = {
  epreuves: {
    'ep-tajwid-1': {
      id: 'ep-tajwid-1', titre: 'Évaluation de tajwid · niveau 1', categorie: 'Tajwid', description: 'Questions sur les règles du noun sakin et du tanwin, puis récitation d’un court passage.\nPrévois 30 minutes au calme.', duree: 30, bareme: 20, seuil: 12,
      pieces: [], sessions: [{ n: 0, date: '2026-12-05', lien: 'https://forms.gle/' }, { n: 1, date: '2026-12-19', lien: 'https://forms.gle/' }], eleves: ['maryam', 'safiya'], creeLe: '2026-11-28T10:00:00Z', majLe: '2026-12-08T10:00:00Z',
    },
  },
  resultats: {
    'ep-tajwid-1:maryam': { id: 'ep-tajwid-1:maryam', epreuve: 'ep-tajwid-1', eleve: 'maryam', majLe: '2026-12-08T10:00:00Z', tentatives: [
      { session: 0, statut: 'non-validee', note: 10, bareme: 20, appreciation: 'Les règles sont comprises, la récitation manque encore de régularité dans l’ikhfa.', corrections: ['Ikhfa : tenir la ghunna deux temps'], aRetravailler: ['Ikhfa', 'Idgham avec ghunna'], date: '2026-12-05', publieLe: '2026-12-08T10:00:00Z' },
      { session: 1, statut: 'rattrapage-prevu', bareme: 20, appreciation: '', corrections: [], aRetravailler: [] },
    ] },
  },
}

const CLE = 'mh-evaluations'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { epreuves: {}, resultats: {}, ...JSON.parse(b) } : demoOu<Donnees>(DEMO, { epreuves: {}, resultats: {} }) } catch { cache = { epreuves: {}, resultats: {} } }
  return cache!
}
function ecrire(d: Donnees) { cache = d; try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* */ } abonnes.forEach((f) => f()) }
export const lireEvaluations = lire
export const injecterEvaluations = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterEvaluations = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useEvaluations = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const nouvelIdEpreuve = () => `ep-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export function enregistrerEpreuve(e: Epreuve) { const d = lire(); ecrire({ ...d, epreuves: { ...d.epreuves, [e.id]: { ...e, majLe: new Date().toISOString() } } }) }
export function supprimerEpreuve(id: string) {
  const d = lire(); const { [id]: _, ...reste } = d.epreuves
  ecrire({ epreuves: reste, resultats: Object.fromEntries(Object.entries(d.resultats).filter(([, r]) => r.epreuve !== id)) })
}
export function enregistrerResultat(r: Resultat) { const d = lire(); ecrire({ ...d, resultats: { ...d.resultats, [r.id]: { ...r, majLe: new Date().toISOString() } } }) }
export function resultatDe(epreuve: string, eleve: string, d = lire()): Resultat {
  return d.resultats[cleResultat(epreuve, eleve)] ?? { id: cleResultat(epreuve, eleve), epreuve, eleve, tentatives: [], majLe: new Date().toISOString() }
}
/** Ajoute ou remplace la tentative d'une session, sans toucher aux autres. */
export function majTentative(epreuve: string, eleve: string, t: Tentative) {
  const r = resultatDe(epreuve, eleve)
  const tentatives = [...r.tentatives.filter((x) => x.session !== t.session), t].sort((a, b) => a.session - b.session)
  enregistrerResultat({ ...r, tentatives })
}
export function publier(epreuve: string, eleve: string, session: number) {
  const r = resultatDe(epreuve, eleve)
  enregistrerResultat({ ...r, tentatives: r.tentatives.map((t) => (t.session === session ? { ...t, publieLe: new Date().toISOString() } : t)) })
}
export function retirerPublication(epreuve: string, eleve: string, session: number) {
  const r = resultatDe(epreuve, eleve)
  enregistrerResultat({ ...r, tentatives: r.tentatives.map((t) => (t.session === session ? { ...t, publieLe: undefined } : t)) })
}
export const dateFrEval = (j: string) => new Date(j.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/* ---------- Correspondance des noms (import) ---------- */
export const normaliser = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9@.]+/g, ' ').trim()
export interface Candidate { id: string; prenom: string; nom: string; email?: string }
/** Retourne l'élève reconnue et le niveau de certitude. Aucune correspondance « certaine » sans e-mail ou nom complet identique et unique. */
export function reconnaitre(nom: string, email: string, eleves: Candidate[]): { id?: string; certitude: 'certaine' | 'a-verifier' | 'introuvable'; raison: string } {
  const e = normaliser(email)
  if (e) { const x = eleves.filter((c) => c.email && normaliser(c.email) === e); if (x.length === 1) return { id: x[0].id, certitude: 'certaine', raison: 'Même adresse e-mail' } }
  const n = normaliser(nom)
  if (!n) return { certitude: 'introuvable', raison: 'Nom absent' }
  const complets = eleves.filter((c) => [`${c.prenom} ${c.nom}`, `${c.nom} ${c.prenom}`].map(normaliser).includes(n))
  if (complets.length === 1) return { id: complets[0].id, certitude: e ? 'a-verifier' : 'certaine', raison: e ? 'Nom identique, e-mail différent' : 'Nom complet identique' }
  if (complets.length > 1) return { certitude: 'a-verifier', raison: 'Plusieurs élèves portent ce nom' }
  const mots = n.split(' ')
  const partiels = eleves.filter((c) => mots.includes(normaliser(c.prenom)) && (mots.includes(normaliser(c.nom)) || mots.length === 1))
  if (partiels.length === 1) return { id: partiels[0].id, certitude: 'a-verifier', raison: 'Correspondance partielle du nom' }
  const prenoms = eleves.filter((c) => normaliser(c.prenom) && mots.includes(normaliser(c.prenom)))
  if (!partiels.length && prenoms.length === 1) return { id: prenoms[0].id, certitude: 'a-verifier', raison: 'Seul le prénom correspond' }
  return { certitude: 'introuvable', raison: partiels.length > 1 ? 'Plusieurs correspondances possibles' : 'Aucune élève correspondante' }
}

/* ---------- Résultats d'une élève (une seule source pour l'administration, l'enseignante et l'élève) ---------- */

export interface LigneResultat {
  epreuve: Epreuve
  resultat: Resultat | undefined
  retenue: Tentative | undefined
  /** Date de référence : celle de la tentative retenue, sinon de la session initiale. */
  date: string
}
/** Évaluations d'une élève, de la plus récente à la plus ancienne. `publiees` : seules les tentatives publiées comptent. */
export function resultatsDe(eleve: string, d: Donnees = lire(), publiees = false): LigneResultat[] {
  return Object.values(d.epreuves).filter((e) => e.eleves.includes(eleve)).map((e) => {
    const r = d.resultats[cleResultat(e.id, eleve)]
    const retenue = r ? tentativeRetenue(r, publiees) : undefined
    return { epreuve: e, resultat: r, retenue, date: retenue?.date ?? e.sessions.find((s) => s.n === 0)?.date ?? e.creeLe.slice(0, 10) }
  }).sort((a, b) => b.date.localeCompare(a.date))
}
export const noteEval = (t?: Tentative) => (t?.note === undefined ? '' : `${String(Math.round(t.note * 100) / 100).replace('.', ',')}/${t.bareme}`)
