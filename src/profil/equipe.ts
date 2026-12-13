// Profils des enseignantes et documents professionnels publiés par l'administration.
// Démonstration : gardés sur l'appareil. En phase 1 : stockage privé Supabase ; un contrat individuel
// n'est lisible que par l'enseignante concernée et la direction (règles d'accès RLS).

import { useSyncExternalStore } from 'react'
import { CALENDRIER, type TypeEvenement } from './store'
import { avatarsEnseignante, type CleAvatarEnseignante } from '../commun/AvatarFemme'

export interface ProfilEnseignante {
  id: string; prenom: string; nom: string; fonction: string; avatar: CleAvatarEnseignante; photo?: string
  telephone: string; ville: string; presentation: string
}
export type TypeDocument = 'contrat' | 'reglement' | 'document'
export const TYPES_DOCUMENT: Record<TypeDocument, string> = { contrat: 'Contrat de travail', reglement: 'Règlement intérieur', document: 'Document professionnel' }
export interface DocumentPro { id: string; titre: string; type: TypeDocument; destinataire: 'toutes' | string; ref: string; nom: string; taille?: number; majLe: string }

interface Donnees { enseignantes: Record<string, ProfilEnseignante>; documents: DocumentPro[]; notifications: Record<string, boolean> }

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
  ],
  notifications: { messages: true, suivis: true, cours: true, equipe: true, institut: true },
}

const CLE = 'mh-equipe'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(CLE); cache = b ? { ...DEMO, ...JSON.parse(b) } : DEMO } catch { cache = DEMO }
  // Anciennes données : avatars d'élève remplacés par les avatars des enseignantes.
  const enseignantes = Object.fromEntries(Object.entries(cache!.enseignantes).map(([k, e]) => [k, e.avatar in avatarsEnseignante ? e : { ...e, avatar: DEMO.enseignantes[k]?.avatar ?? 'nuit' }]))
  cache = { ...cache!, enseignantes }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(CLE, JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const useEquipe = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
export const majEnseignante = (id: string, m: Partial<ProfilEnseignante>) => { const d = lire(); ecrire({ ...d, enseignantes: { ...d.enseignantes, [id]: { ...d.enseignantes[id], ...m } } }) }
export const majNotificationsEquipe = (n: Record<string, boolean>) => { const d = lire(); ecrire({ ...d, notifications: n }) }
export const enregistrerDocument = (doc: DocumentPro) => { const d = lire(); ecrire({ ...d, documents: d.documents.some((x) => x.id === doc.id) ? d.documents.map((x) => (x.id === doc.id ? doc : x)) : [doc, ...d.documents] }) }
export const supprimerDocument = (id: string) => { const d = lire(); ecrire({ ...d, documents: d.documents.filter((x) => x.id !== id) }) }

/** Documents qu'une enseignante peut ouvrir : les siens (contrats confidentiels) et ceux destinés à toute l'équipe. */
export const documentsPour = (docs: DocumentPro[], id: string, type?: TypeDocument) =>
  docs.filter((d) => (d.destinataire === 'toutes' || d.destinataire === id) && (!type || d.type === type))

export const CALENDRIER_EQUIPE: { debut: string; fin?: string; type: TypeEvenement; titre: string; detail?: string }[] = [
  ...CALENDRIER,
  { debut: '2026-12-17', type: 'reunion' as const, titre: 'Réunion pédagogique', detail: 'Bilan du trimestre, en ligne à 20 h.' },
  { debut: '2027-01-07', type: 'reunion' as const, titre: 'Réunion de rentrée', detail: 'Organisation des bilans de juz.' },
  { debut: '2027-03-04', type: 'reunion' as const, titre: 'Réunion pédagogique', detail: 'Harmonisation des évaluations.' },
  { debut: '2027-06-10', type: 'reunion' as const, titre: 'Réunion de fin d’année', detail: 'Préparation des évaluations de fin d’année.' },
].sort((a, b) => a.debut.localeCompare(b.debut))
