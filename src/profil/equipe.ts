// Profils des enseignantes et documents professionnels publiés par l'administration.
// Démonstration : gardés sur l'appareil. En phase 1 : stockage privé Supabase ; un contrat individuel
// n'est lisible que par l'enseignante concernée et la direction (règles d'accès RLS).

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import { CALENDRIER, type TypeEvenement } from './store'
import { avatarsEnseignante, type CleAvatarEnseignante } from '../commun/AvatarFemme'

export interface ProfilEnseignante {
  id: string; prenom: string; nom: string; fonction: string; avatar: CleAvatarEnseignante; photo?: string
  telephone: string; ville: string; presentation: string
  /** Fuseau horaire de référence de ses cours (ex. Europe/Paris) et lien de visioconférence par défaut. */
  fuseau?: string
  lienVisio?: string
}
export type TypeDocument = 'contrat' | 'reglement' | 'document' | 'contrat-eleve' | 'engagement' | 'individuel' | 'commun'
export const TYPES_DOCUMENT: Record<TypeDocument, string> = {
  contrat: 'Contrat de travail', reglement: 'Règlement intérieur', document: 'Document professionnel',
  'contrat-eleve': 'Contrat d’accompagnement', engagement: 'Document d’engagement', individuel: 'Document administratif individuel', commun: 'Document commun à l’institut',
}
/** Destinataire : 'toutes' (toutes les enseignantes), 'eleves' (toutes les élèves), 'institut' (tout le monde) ou l'identifiant d'une personne. */
/** Version précédente d'un document (gardée quand on le remplace, par exemple un contrat déjà signé). */
export interface VersionDocument { ref: string; nom: string; taille?: number; le: string; signee?: boolean }
export interface DocumentPro { id: string; titre: string; type: TypeDocument; destinataire: 'toutes' | 'eleves' | 'institut' | string; ref: string; nom: string; taille?: number; majLe: string; signe?: boolean; versions?: VersionDocument[] }

interface Donnees { enseignantes: Record<string, ProfilEnseignante>; documents: DocumentPro[]; notifications: Record<string, boolean>; v2?: boolean }

const DEMO: Donnees = {
  enseignantes: {
    amina: { id: 'amina', prenom: 'Amina', nom: 'Kane', fonction: 'Enseignante de Coran et de tajwid', avatar: 'nuit', telephone: '+33 6 12 34 56 78', ville: 'Paris', presentation: 'J’accompagne les élèves dans la mémorisation et le tajwid depuis huit ans.' },
    souad: { id: 'souad', prenom: 'Souad', nom: 'Belkacem', fonction: 'Enseignante de Coran', avatar: 'prune', telephone: '', ville: 'Lyon', presentation: '' },
    nadia: { id: 'nadia', prenom: 'Nadia', nom: 'Traoré', fonction: 'Enseignante de tajwid', avatar: 'cedre', telephone: '', ville: 'Dakar', presentation: '' },
    hafsa: { id: 'hafsa', prenom: 'Hafsa', nom: 'Mansour', fonction: 'Enseignante de Coran', avatar: 'ivoire', telephone: '', ville: 'Bruxelles', presentation: '' },
  },
  documents: [
    { id: 'contrat-amina', titre: 'Contrat de collaboration 2026-2027', type: 'contrat', destinataire: 'amina', ref: '/documents/demo/contrat-travail-amina.pdf', nom: 'contrat-travail-amina.pdf', taille: 28333, majLe: '2026-09-01' },
    { id: 'reglement', titre: 'Règlement intérieur des enseignantes', type: 'reglement', destinataire: 'toutes', ref: '/documents/demo/reglement-interieur-enseignantes.pdf', nom: 'reglement-interieur-enseignantes.pdf', taille: 23054, majLe: '2026-09-01' },
    { id: 'contrat-maryam', titre: 'Contrat d’engagement pédagogique', type: 'contrat-eleve', destinataire: 'maryam', ref: '/documents/demo/contrat-engagement.pdf', nom: 'contrat-engagement.pdf', taille: 28219, majLe: '2026-09-01' },
    { id: 'charte-eleves', titre: 'Charte de l’élève', type: 'engagement', destinataire: 'eleves', ref: '/documents/demo/charte-engagement.pdf', nom: 'charte-engagement.pdf', taille: 21442, majLe: '2026-09-01' },
  ],
  notifications: { messages: true, suivis: true, cours: true, equipe: true, institut: true },
}

const INITIAL = () => demoOu<Donnees>(DEMO, { enseignantes: {}, documents: [], notifications: DEMO.notifications, v2: true })
const CLE = 'mh-equipe'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { ...INITIAL(), ...JSON.parse(b) } : INITIAL() } catch { cache = INITIAL() }
  // Documents des élèves ajoutés après coup aux données déjà enregistrées sur l'appareil.
  if (!cache!.v2) cache = { ...cache!, v2: true, documents: [...cache!.documents, ...DEMO.documents.filter((x) => !cache!.documents.some((y) => y.id === x.id))] }
  // Anciennes données : avatars d'élève remplacés par les avatars des enseignantes.
  const enseignantes = Object.fromEntries(Object.entries(cache!.enseignantes).map(([k, e]) => [k, e.avatar in avatarsEnseignante ? e : { ...e, avatar: DEMO.enseignantes[k]?.avatar ?? 'nuit' }]))
  cache = { ...cache!, enseignantes }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const injecterEquipe = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterEquipe = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const lireEquipe = () => lire()
export const useEquipe = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
export const majEnseignante = (id: string, m: Partial<ProfilEnseignante>) => { const d = lire(); ecrire({ ...d, enseignantes: { ...d.enseignantes, [id]: { ...d.enseignantes[id], ...m } } }) }
export const majNotificationsEquipe = (n: Record<string, boolean>) => { const d = lire(); ecrire({ ...d, notifications: n }) }
export const enregistrerDocument = (doc: DocumentPro) => { const d = lire(); ecrire({ ...d, documents: d.documents.some((x) => x.id === doc.id) ? d.documents.map((x) => (x.id === doc.id ? doc : x)) : [doc, ...d.documents] }) }
export const supprimerDocument = (id: string) => { const d = lire(); ecrire({ ...d, documents: d.documents.filter((x) => x.id !== id) }) }

/** Documents qu'une enseignante peut ouvrir : les siens (contrats confidentiels) et ceux destinés à toute l'équipe. */
export const documentsPour = (docs: DocumentPro[], id: string, type?: TypeDocument) =>
  docs.filter((d) => (d.destinataire === 'toutes' || d.destinataire === 'institut' || d.destinataire === id) && (!type || d.type === type))
/** Documents visibles par une élève : les siens, ceux des élèves et ceux de l'institut. */
export const documentsEleve = (docs: DocumentPro[], id: string) =>
  docs.filter((d) => d.destinataire === 'eleves' || d.destinataire === 'institut' || d.destinataire === id)
export function ajouterEnseignante(e: { prenom: string; nom: string; fonction: string; telephone: string; ville: string }) {
  const base = e.prenom.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')
  const d = lire()
  const id = d.enseignantes[base] ? base + '-' + Date.now().toString(36).slice(-3) : base
  ecrire({ ...d, enseignantes: { ...d.enseignantes, [id]: { id, ...e, avatar: 'nuit', presentation: '' } } })
  return id
}

export const CALENDRIER_EQUIPE: { debut: string; fin?: string; type: TypeEvenement; titre: string; detail?: string }[] = [
  ...CALENDRIER,
  { debut: '2026-12-17', type: 'reunion' as const, titre: 'Réunion pédagogique', detail: 'Bilan du trimestre, en ligne à 20 h.' },
  { debut: '2027-01-07', type: 'reunion' as const, titre: 'Réunion de rentrée', detail: 'Organisation des bilans de juz.' },
  { debut: '2027-03-04', type: 'reunion' as const, titre: 'Réunion pédagogique', detail: 'Harmonisation des évaluations.' },
  { debut: '2027-06-10', type: 'reunion' as const, titre: 'Réunion de fin d’année', detail: 'Préparation des évaluations de fin d’année.' },
].sort((a, b) => a.debut.localeCompare(b.debut))
