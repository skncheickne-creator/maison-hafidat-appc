// Devoirs donnés par l'enseignante à une élève, distincts du programme, des suivis, des fiches et des points à retravailler.
// - Devoir (collection « devoir ») : écrit par l'enseignante de l'élève (ou l'administration), lu par l'élève.
//   La correction de l'enseignante est enregistrée sur le devoir.
// - Rendu (collection « devoir_rendu », clé = id du devoir) : écrit par l'élève (effectué, réponse écrite, audio, documents),
//   lu par son enseignante et l'administration.
// Fichiers rangés dans devoir/<élève>/ : seules l'élève, son enseignante et l'administration peuvent les ouvrir.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import type { PieceMessage } from '../donnees/messagerie'

export type Attente = 'fait' | 'reponse'
export interface Devoir {
  id: string
  eleve: string
  enseignante: string // identifiant de l'enseignante
  titre: string
  categorie?: string // catégorie pédagogique (pedagogie/categories.ts), avec son nom et sa couleur au moment de l'envoi
  catNom?: string
  catCouleur?: string
  consignes: string
  echeance?: string // AAAA-MM-JJ
  pieces: PieceMessage[] // documents, images, audios (dont l'enregistrement de l'enseignante)
  liens: string[]
  attente: Attente // « fait » : l'élève marque le devoir comme effectué ; « reponse » : elle envoie une réponse
  correction?: { texte: string; pieces: PieceMessage[]; le: string }
  creeLe: string
  majLe: string
}
export interface Rendu {
  devoir: string
  eleve: string
  faitLe?: string
  texte?: string
  pieces: PieceMessage[]
  envoyeLe?: string
}
export type Statut = 'a-faire' | 'en-retard' | 'effectue' | 'rendu' | 'corrige'
export const STATUTS: Record<Statut, { nom: string; fond: string; encre: string }> = {
  'a-faire': { nom: 'À faire', fond: '#EFE3D3', encre: '#5C4A3A' },
  'en-retard': { nom: 'Échéance passée', fond: '#F5E1C8', encre: '#8A5A1C' },
  effectue: { nom: 'Effectué', fond: '#E3E8D5', encre: '#3F4A26' },
  rendu: { nom: 'Rendu', fond: '#E1E5EA', encre: '#3F5A6B' },
  corrige: { nom: 'Corrigé', fond: '#E3E8D5', encre: '#3F4A26' },
}

interface Donnees { devoirs: Record<string, Devoir>; rendus: Record<string, Rendu> }
const ajd = () => new Date().toISOString().slice(0, 10)
const DEMO: Donnees = {
  devoirs: {
    'dv-demo-1': { id: 'dv-demo-1', eleve: 'maryam', enseignante: 'amina', titre: 'Réciter Al-Qalam, versets 1 à 15', consignes: 'Enregistre ta récitation d’une traite, à voix posée, en soignant les madd.\nEnvoie-moi l’audio avant notre prochain cours.', echeance: ajd(), pieces: [], liens: ['https://quran.com/68'], attente: 'reponse', creeLe: '2026-12-10T18:50:00Z', majLe: '2026-12-10T18:50:00Z' },
    'dv-demo-2': { id: 'dv-demo-2', eleve: 'maryam', enseignante: 'amina', titre: 'Relire la fiche sur l’idgham', consignes: 'Lis la fiche « Les zones d’articulation » et repère trois exemples d’idgham dans Al-Mulk.', pieces: [], liens: [], attente: 'fait', creeLe: '2026-12-03T18:50:00Z', majLe: '2026-12-03T18:50:00Z' },
  },
  rendus: {},
}

const CLE = 'mh-devoirs'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { devoirs: {}, rendus: {}, ...JSON.parse(b) } : demoOu<Donnees>(DEMO, { devoirs: {}, rendus: {} }) } catch { cache = { devoirs: {}, rendus: {} } }
  return cache!
}
function ecrire(d: Donnees) { cache = d; try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* */ } abonnes.forEach((f) => f()) }
export const lireDevoirs = lire
export const injecterDevoirs = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterDevoirs = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useDevoirs = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const nouvelIdDevoir = () => `dv-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export const dossierDevoir = (eleve: string) => `devoir/${eleve}`

export function enregistrerDevoir(d: Devoir) { const x = lire(); ecrire({ ...x, devoirs: { ...x.devoirs, [d.id]: { ...d, majLe: new Date().toISOString() } } }) }
export function supprimerDevoir(id: string) { const x = lire(); const { [id]: _, ...reste } = x.devoirs; ecrire({ ...x, devoirs: reste }) }
export function corriger(d: Devoir, texte: string, pieces: PieceMessage[]) { enregistrerDevoir({ ...d, correction: { texte, pieces, le: new Date().toISOString() } }) }
export function enregistrerRendu(r: Rendu) { const x = lire(); ecrire({ ...x, rendus: { ...x.rendus, [r.devoir]: r } }) }

export function statutDe(d: Devoir, r?: Rendu): Statut {
  if (d.correction) return 'corrige'
  if (r?.envoyeLe) return 'rendu'
  if (r?.faitLe) return 'effectue'
  if (d.echeance && d.echeance < ajd()) return 'en-retard'
  return 'a-faire'
}
export const termine = (s: Statut) => s === 'effectue' || s === 'rendu' || s === 'corrige'
export const devoirsDe = (eleve: string, d: Donnees = lire()) => Object.values(d.devoirs).filter((x) => x.eleve === eleve).sort((a, b) => b.creeLe.localeCompare(a.creeLe))
export const dateCourte = (j: string) => new Date(j.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
