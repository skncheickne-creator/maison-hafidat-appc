// Contrats et fiches de travail des enseignantes : plusieurs documents par enseignante, préparés à l'avance,
// modifiables, duplicables, avec historique des versions, aperçu, PDF A4 et envoi à l'enseignante.
// - « document_pro » : documents complets (administration seulement).
// - « document_enseignante » : copie envoyée, lue uniquement par l'enseignante concernée (règle du script 11).
// La fiche de travail peut suivre automatiquement les élèves attribuées : pas besoin de refaire un contrat.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'

export type TypeDocPro = 'contrat' | 'fiche-travail'
export const TYPES_DOC: Record<TypeDocPro, string> = { contrat: 'Contrat de collaboration', 'fiche-travail': 'Fiche de travail' }
export type StatutDocPro = 'brouillon' | 'pret' | 'envoye' | 'signe' | 'archive'
export const STATUTS_DOC: Record<StatutDocPro, { nom: string; fond: string; encre: string }> = {
  brouillon: { nom: 'Brouillon', fond: '#EFE3D3', encre: '#5C4A3A' },
  pret: { nom: 'Prêt à envoyer', fond: '#E1E5EA', encre: '#3F5A6B' },
  envoye: { nom: 'Envoyé', fond: '#E6E0EC', encre: '#4F3F6B' },
  signe: { nom: 'Signé', fond: '#E3E8D5', encre: '#3F4A26' },
  archive: { nom: 'Archivé', fond: '#EAE6E1', encre: '#6B625A' },
}
export interface ChampPerso { id: string; libelle: string; valeur: string }
export interface Version { n: number; le: string; par: string; resume: string; contenu: string }
export interface DocPro {
  id: string
  type: TypeDocPro
  enseignante: string
  titre: string
  reference: string
  nomComplet: string
  fonction: string
  debut: string
  dateEffet?: string
  missions: string[]
  elevesAuto: boolean // la liste suit les élèves attribuées (fiche de travail évolutive)
  eleves: string[]
  remuneration: string
  engagementsEnseignante: string[]
  engagementsInstitut: string[]
  champs: ChampPerso[]
  clauses: string
  statut: StatutDocPro
  versions: Version[]
  envoyeLe?: string; signeLe?: string
  creeLe: string; majLe: string
}
/** Copie envoyée : le contenu figé au moment de l'envoi (noms des élèves compris). */
export interface CopieDocPro { id: string; enseignante: string; type: TypeDocPro; titre: string; reference: string; version: number; envoyeLe: string; contenu: Contenu }
export interface Contenu {
  type: TypeDocPro; titre: string; reference: string; nomComplet: string; fonction: string; debut: string; dateEffet?: string
  missions: string[]; eleves: string[]; remuneration: string; engagementsEnseignante: string[]; engagementsInstitut: string[]; champs: ChampPerso[]; clauses: string; version: number
}

export const MISSIONS_TYPES = [
  'Assurer les cours individuels de mémorisation et de révision du Coran selon le planning convenu.',
  'Suivre la progression de chaque élève et renseigner la fiche de cours après chaque séance.',
  'Donner et corriger les devoirs, et indiquer les points à retravailler.',
  'Commenter les suivis quotidiens des élèves dans l’application.',
  'Signaler à la direction toute difficulté, absence répétée ou situation particulière.',
]
export const ENGAGEMENTS_ENSEIGNANTE = [
  'Respecter les horaires convenus et prévenir la direction au moins 24 heures avant toute absence prévisible.',
  'Respecter le règlement intérieur et la charte pédagogique de Maison Hafidat.',
  'Garder strictement confidentielles les informations concernant les élèves.',
  'Utiliser l’application de Maison Hafidat pour le suivi des élèves et les échanges.',
]
export const ENGAGEMENTS_INSTITUT = [
  'Attribuer les élèves et organiser le planning en concertation avec l’enseignante.',
  'Verser la rémunération selon les modalités prévues et les dates annoncées.',
  'Fournir les outils, les ressources pédagogiques et l’accompagnement nécessaires.',
  'Informer l’enseignante de toute évolution de son organisation ou de ses élèves.',
]

interface Donnees { documents: Record<string, DocPro>; copies: Record<string, CopieDocPro> }
const CLE = 'mh-documents-pro'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { documents: {}, copies: {}, ...JSON.parse(b) } : demoOu<Donnees>({ documents: {}, copies: {} }, { documents: {}, copies: {} }) } catch { cache = { documents: {}, copies: {} } }
  return cache!
}
function ecrire(d: Donnees) { cache = d; try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* */ } abonnes.forEach((f) => f()) }
export const lireDocsPro = lire
export const injecterDocsPro = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterDocsPro = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useDocsPro = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const nouvelIdDoc = () => `dp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export function enregistrerDoc(doc: DocPro) { const d = lire(); ecrire({ ...d, documents: { ...d.documents, [doc.id]: { ...doc, majLe: new Date().toISOString() } } }) }
export function supprimerDoc(id: string) { const d = lire(); const { [id]: _, ...r } = d.documents; ecrire({ ...d, documents: r }) }
export function enregistrerCopieDoc(c: CopieDocPro) { const d = lire(); ecrire({ ...d, copies: { ...d.copies, [c.id]: c } }) }
export const docsDe = (ens: string, d = lire()) => Object.values(d.documents).filter((x) => x.enseignante === ens).sort((a, b) => b.majLe.localeCompare(a.majLe))

export function contenuDe(doc: DocPro, elevesActuels: string[], nomEleve: (id: string) => string): Contenu {
  const ids = doc.elevesAuto ? elevesActuels : doc.eleves
  return {
    type: doc.type, titre: doc.titre, reference: doc.reference, nomComplet: doc.nomComplet, fonction: doc.fonction, debut: doc.debut, dateEffet: doc.dateEffet,
    missions: doc.missions.filter((x) => x.trim()), eleves: ids.map(nomEleve), remuneration: doc.remuneration, engagementsEnseignante: doc.engagementsEnseignante.filter((x) => x.trim()),
    engagementsInstitut: doc.engagementsInstitut.filter((x) => x.trim()), champs: doc.champs.filter((c) => c.libelle.trim()), clauses: doc.clauses, version: doc.versions.length + 1,
  }
}
