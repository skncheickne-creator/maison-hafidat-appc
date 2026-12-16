// Sondages proposés par l'administration aux élèves.
// Le sondage (question, propositions, destinataires, dates) est écrit par l'administration ; chaque élève destinataire
// le lit et enregistre sa réponse. Les résultats détaillés (qui a répondu quoi) restent à l'administration ;
// si elle le choisit, les élèves voient seulement les pourcentages (fonction « resultats_sondage » du serveur).

import { useSyncExternalStore } from 'react'
import { cleLocale, MODE_REEL } from '../auth/local'
import { supabase } from '../auth/client'
import type { Cible } from '../admin/store'

export interface Sondage {
  id: string
  question: string
  options: { id: string; texte: string }[]
  multiple: boolean
  cible: Cible
  destinataires: string[]     // élèves concernées (calculées à l'enregistrement)
  publieLe: string            // date et heure de publication (ISO local « AAAA-MM-JJTHH:MM »)
  clotureLe?: string          // clôture (facultative)
  resultatsVisibles: boolean
  brouillon: boolean
  creeLe: string
}
export interface Reponse { sondage: string; eleve: string; choix: string[]; le: string }
interface Donnees { sondages: Record<string, Sondage>; reponses: Record<string, Reponse> }

const CLE = 'mh-sondages'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
const lire = (): Donnees => { if (cache) return cache; try { cache = JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? 'null') ?? { sondages: {}, reponses: {} } } catch { cache = { sondages: {}, reponses: {} } } return cache! }
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireSondages = lire
export const injecterSondages = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterSondages = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useSondages = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const cleReponse = (sondage: string, eleve: string) => `${sondage}:${eleve}`
const maintenant = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }

export type EtatSondage = 'brouillon' | 'programme' | 'en-cours' | 'clos'
export function etatDe(s: Sondage, a = maintenant()): EtatSondage {
  if (s.brouillon) return 'brouillon'
  if (s.publieLe > a) return 'programme'
  if (s.clotureLe && s.clotureLe <= a) return 'clos'
  return 'en-cours'
}
export const ETATS: Record<EtatSondage, { nom: string; fond: string; encre: string }> = {
  brouillon: { nom: 'Brouillon', fond: '#EFE6DA', encre: '#6B5A4E' },
  programme: { nom: 'Programmé', fond: '#E7E0EC', encre: '#4F3C63' },
  'en-cours': { nom: 'En cours', fond: '#E1E7D3', encre: '#3F4A26' },
  clos: { nom: 'Clos', fond: '#E8E1D8', encre: '#5C4A3F' },
}

export function enregistrerSondage(s: Sondage) { const d = lire(); ecrire({ ...d, sondages: { ...d.sondages, [s.id]: s } }) }
export function supprimerSondage(id: string) {
  const d = lire()
  const sondages = { ...d.sondages }; delete sondages[id]
  ecrire({ sondages, reponses: Object.fromEntries(Object.entries(d.reponses).filter(([, r]) => r.sondage !== id)) })
}
export function repondre(sondage: string, eleve: string, choix: string[]) {
  const d = lire()
  ecrire({ ...d, reponses: { ...d.reponses, [cleReponse(sondage, eleve)]: { sondage, eleve, choix, le: new Date().toISOString() } } })
}

/** Sondages en cours pour une élève (ceux qui s'affichent sur son accueil). */
export const sondagesActifsPour = (eleve: string, d = lire()) =>
  Object.values(d.sondages).filter((s) => etatDe(s) === 'en-cours' && s.destinataires.includes(eleve)).sort((a, b) => b.publieLe.localeCompare(a.publieLe))

/** Résultats : nombre de réponses par proposition. */
export interface Resultats { total: number; parOption: Record<string, number> }
export function resultatsLocaux(s: Sondage, d = lire()): Resultats {
  const rs = Object.values(d.reponses).filter((r) => r.sondage === s.id)
  const parOption = Object.fromEntries(s.options.map((o) => [o.id, rs.filter((r) => r.choix.includes(o.id)).length]))
  return { total: rs.length, parOption }
}
/** Pour une élève : résultats agrégés par le serveur (sans les noms), seulement si l'administration les rend visibles. */
export async function resultatsPourEleve(s: Sondage): Promise<Resultats | null> {
  if (!s.resultatsVisibles) return null
  if (!MODE_REEL) return resultatsLocaux(s)
  const { data, error } = await supabase().rpc('resultats_sondage', { id_sondage: s.id })
  if (error || !data) return null
  return data as Resultats
}
