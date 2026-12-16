// Profil de l'élève, abonnement, binôme, documents et calendrier de l'institut.
// Démonstration : gardé sur l'appareil. En phase 1 : tables Supabase (l'abonnement n'est modifiable que par l'administration,
// les informations du binôme ne sont lisibles que si l'élève concernée a accepté de les partager).

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'

export type CleAvatar = 'sable' | 'terre' | 'bordeaux' | 'olive'
export type Champ = 'ville' | 'fuseau' | 'disponibilites' | 'presentation' | 'objectifs'
/** Qui peut voir une information : personne d'autre, le binôme, l'enseignante, ou les deux. */
export type Visibilite = 'prive' | 'binome' | 'enseignante' | 'tous'
export const VISIBILITES: Record<Visibilite, string> = { prive: 'Privée', binome: 'Mon binôme', enseignante: 'Mon enseignante', tous: 'Binôme et enseignante' }
export const PRIVE: Record<Champ, Visibilite> = { presentation: 'prive', ville: 'prive', fuseau: 'prive', disponibilites: 'prive', objectifs: 'prive' }
export interface ProfilEleve {
  id: string; prenom: string; nom: string; enseignante: string; avatar: CleAvatar; photo?: string
  /** Dossier de l'enseignante attribuée (renseigné par le serveur). */
  enseignanteId?: string
  ville: string; fuseau: string; disponibilites: string; presentation: string
  /** Objectifs de mémorisation, partagés si l'élève le souhaite. */
  objectifs?: string
  visibilite: Partial<Record<Champ, Visibilite>>
  binome: string | null
}
/** Nom d'une formule d'accompagnement (Bidaya, Thabat, Itqan… ou toute formule créée par l'administration). */
export type Formule = string
export interface Abonnement { formule: Formule; seances: number; periodicite: 'Mensuelle' | 'Trimestrielle' | 'Semestrielle' | 'Annuelle'; renouvellement: string; statut: 'À jour' | 'En attente' | 'En retard'; relancesSuspendues?: boolean }
export const SEANCES_PAR_FORMULE: Record<Formule, number> = { Bidaya: 1, Thabat: 2, Itqan: 3 }

interface Donnees { eleves: Record<string, ProfilEleve>; abonnements: Record<string, Abonnement>; notifications: Record<string, boolean> }

const DEMO: Donnees = {
  eleves: {
    maryam: { id: 'maryam', prenom: 'Maryam', nom: 'Diallo', enseignante: 'Moualima Amina', avatar: 'sable', ville: 'Paris', fuseau: 'Europe/Paris (UTC+1)',
      disponibilites: 'Lundi et mercredi soir, dimanche matin', presentation: 'Je mémorise le Juz Tabarak en ce moment et j’aime réviser à voix haute avant le Fajr.',
      visibilite: { ...PRIVE }, binome: 'safiya' },
    safiya: { id: 'safiya', prenom: 'Safiya', nom: 'Benali', enseignante: 'Moualima Amina', avatar: 'terre', ville: 'Lyon', fuseau: 'Europe/Paris (UTC+1)',
      disponibilites: 'Mardi et jeudi soir, samedi matin', presentation: 'Maman de deux enfants, je reprends la mémorisation avec Al-Mulk. Je suis ravie de réviser ensemble, in shaa Allah.',
      visibilite: { presentation: 'tous', ville: 'binome', fuseau: 'tous', disponibilites: 'tous' }, binome: 'maryam' },
    nour: { id: 'nour', prenom: 'Nour', nom: 'Haddad', enseignante: 'Moualima Souad', avatar: 'olive', ville: 'Bruxelles', fuseau: 'Europe/Brussels (UTC+1)', disponibilites: '', presentation: '', visibilite: { ...PRIVE, fuseau: 'enseignante' }, binome: null },
    imane: { id: 'imane', prenom: 'Imane', nom: 'Aït Ali', enseignante: 'Moualima Amina', avatar: 'olive', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
    hawa: { id: 'hawa', prenom: 'Hawa', nom: 'Camara', enseignante: 'Moualima Souad', avatar: 'bordeaux', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
    lina: { id: 'lina', prenom: 'Lina', nom: 'Rahmani', enseignante: 'Moualima Souad', avatar: 'terre', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
    salma: { id: 'salma', prenom: 'Salma', nom: 'Idrissi', enseignante: 'Enseignante à attribuer', avatar: 'sable', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
    rania: { id: 'rania', prenom: 'Rania', nom: 'Mekki', enseignante: 'Moualima Hafsa', avatar: 'olive', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
    zineb: { id: 'zineb', prenom: 'Zineb', nom: 'Ouali', enseignante: 'Moualima Nadia', avatar: 'terre', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
    aicha: { id: 'aicha', prenom: 'Aïcha', nom: 'Ba', enseignante: '—', avatar: 'bordeaux', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
    khadija: { id: 'khadija', prenom: 'Khadija', nom: 'Sow', enseignante: 'Moualima Nadia', avatar: 'bordeaux', ville: 'Dakar', fuseau: 'Africa/Dakar (UTC+0)', disponibilites: '', presentation: '', visibilite: { ...PRIVE }, binome: null },
  },
  abonnements: {
    maryam: { formule: 'Thabat', seances: 2, periodicite: 'Trimestrielle', renouvellement: '2027-03-01', statut: 'À jour' },
    safiya: { formule: 'Thabat', seances: 2, periodicite: 'Mensuelle', renouvellement: '2027-01-05', statut: 'À jour' },
    nour: { formule: 'Itqan', seances: 3, periodicite: 'Trimestrielle', renouvellement: '2026-12-18', statut: 'À jour' },
    khadija: { formule: 'Bidaya', seances: 1, periodicite: 'Mensuelle', renouvellement: '2026-12-20', statut: 'En attente' },
    imane: { formule: 'Bidaya', seances: 1, periodicite: 'Mensuelle', renouvellement: '2027-01-01', statut: 'À jour' },
    hawa: { formule: 'Thabat', seances: 2, periodicite: 'Mensuelle', renouvellement: '2026-12-14', statut: 'En attente' },
    lina: { formule: 'Itqan', seances: 3, periodicite: 'Trimestrielle', renouvellement: '2027-01-03', statut: 'À jour' },
    salma: { formule: 'Thabat', seances: 2, periodicite: 'Mensuelle', renouvellement: '2027-02-05', statut: 'En attente' },
    rania: { formule: 'Bidaya', seances: 1, periodicite: 'Trimestrielle', renouvellement: '2027-04-02', statut: 'En attente' },
    zineb: { formule: 'Bidaya', seances: 1, periodicite: 'Mensuelle', renouvellement: '2026-12-05', statut: 'En retard' },
  },
  notifications: { ressources: true, fiches: true, messages: true, rappels: true, institut: true },
}

const INITIAL = () => demoOu<Donnees>(DEMO, { eleves: {}, abonnements: {}, notifications: DEMO.notifications })
const CLE = 'mh-profils'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try {
    const b = localStorage.getItem(cleLocale(CLE)); const s = b ? JSON.parse(b) : {}
    const base = INITIAL()
    cache = { ...base, ...s, eleves: { ...base.eleves, ...s.eleves }, abonnements: { ...base.abonnements, ...s.abonnements } }
  } catch { cache = INITIAL() }
  // Anciennes données (partage oui/non) : on repart des réglages privés par défaut.
  const eleves = Object.fromEntries(Object.entries(cache!.eleves).map(([k, e]) => [k, e.visibilite ? e : { ...e, visibilite: DEMO.eleves[k]?.visibilite ?? { ...PRIVE } }]))
  cache = { ...cache!, eleves }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const injecterProfils = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterProfils = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const lireProfils = () => lire()
export const useProfils = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const majProfil = (id: string, m: Partial<ProfilEleve>) => { const d = lire(); ecrire({ ...d, eleves: { ...d.eleves, [id]: { ...d.eleves[id], ...m } } }) }
export const majAbonnement = (id: string, a: Abonnement) => { const d = lire(); ecrire({ ...d, abonnements: { ...d.abonnements, [id]: a } }) }
export const majNotifications = (n: Record<string, boolean>) => { const d = lire(); ecrire({ ...d, notifications: n }) }

const visiblesPar = (p: ProfilEleve, qui: 'binome' | 'enseignante') =>
  Object.fromEntries((['ville', 'fuseau', 'disponibilites', 'presentation', 'objectifs'] as Champ[]).filter((c) => (p.visibilite?.[c] === qui || p.visibilite?.[c] === 'tous') && p[c]).map((c) => [c, p[c]])) as Partial<Record<Champ, string>>
/** Ce qu'une élève voit de son binôme : uniquement les champs ouverts au binôme. La photo et le nom restent privés. */
export const vueBinome = (p: ProfilEleve) => ({ id: p.id, prenom: p.prenom, avatar: p.avatar, ...visiblesPar(p, 'binome') })
export type CarteBinome = ReturnType<typeof vueBinome>

/* Cartes de binôme : en service réel, chaque élève publie la carte « ce que mon binôme peut voir » (jamais son profil
   complet) ; son binôme ne lit que cette carte. */
const CLE_CARTES = 'mh-cartes-binome'
const abonnesCartes = new Set<() => void>()
let cartes: Record<string, CarteBinome> | null = null
export const lireCartes = (): Record<string, CarteBinome> => {
  if (cartes) return cartes
  try { cartes = JSON.parse(localStorage.getItem(cleLocale(CLE_CARTES)) ?? '{}') } catch { cartes = {} }
  return cartes!
}
export const injecterCartes = (c: Record<string, CarteBinome>) => {
  cartes = c
  try { localStorage.setItem(cleLocale(CLE_CARTES), JSON.stringify(c)) } catch { /* stockage indisponible */ }
  abonnesCartes.forEach((f) => f())
}
export const ecouterCartes = (f: () => void) => { abonnesCartes.add(f); abonnes.add(f); return () => { abonnesCartes.delete(f); abonnes.delete(f) } }
export const useCartes = () => useSyncExternalStore((f) => { abonnesCartes.add(f); return () => abonnesCartes.delete(f) }, lireCartes, lireCartes)
/** Ce que l'élève voit de son binôme, que son profil soit sur l'appareil (démonstration) ou seulement sa carte (service réel). */
export const carteDe = (id: string | null | undefined, eleves: Record<string, ProfilEleve>, c: Record<string, CarteBinome>): CarteBinome | null =>
  !id ? null : eleves[id] ? vueBinome(eleves[id]) : c[id] ?? null
/** Ce que l'enseignante voit de « À propos de moi ». */
export const vueEnseignante = (p: ProfilEleve) => ({ id: p.id, prenom: p.prenom, avatar: p.avatar, ...visiblesPar(p, 'enseignante') })

export const DOCUMENTS = [
  { id: 'contrat', titre: 'Contrat d’engagement pédagogique', detail: 'Signé le 1er septembre 2026', fichier: '/documents/demo/contrat-engagement.pdf', nom: 'contrat-engagement.pdf', taille: 28219 },
  { id: 'charte', titre: 'Charte de l’élève', detail: 'Version de septembre 2026', fichier: '/documents/demo/charte-engagement.pdf', nom: 'charte-engagement.pdf', taille: 21442 },
]

export type TypeEvenement = 'vacances' | 'seminaire' | 'evaluation' | 'evenement' | 'reunion' | 'fermeture'
export const TYPES_EVENEMENT: Record<TypeEvenement, { nom: string; couleur: string }> = {
  vacances: { nom: 'Vacances', couleur: '#5E6B3A' }, seminaire: { nom: 'Séminaire', couleur: '#3F5A6B' },
  evaluation: { nom: 'Évaluations', couleur: '#6E2633' }, evenement: { nom: 'Événement', couleur: '#A3803F' },
  reunion: { nom: 'Réunion', couleur: '#7A4E6B' }, fermeture: { nom: 'Fermeture', couleur: '#8A5A3C' },
}
export const CALENDRIER: { debut: string; fin?: string; type: TypeEvenement; titre: string; detail?: string }[] = [
  { debut: '2026-12-19', fin: '2027-01-03', type: 'vacances', titre: 'Vacances d’hiver', detail: 'Pas de cours ; le suivi quotidien continue.' },
  { debut: '2027-01-10', type: 'seminaire', titre: 'Séminaire « Les bases du tajwid »', detail: 'En ligne, de 10 h à 12 h.' },
  { debut: '2027-01-25', fin: '2027-01-30', type: 'evaluation', titre: 'Bilans de juz', detail: 'Chaque élève est évaluée par son enseignante.' },
  { debut: '2027-02-06', type: 'evenement', titre: 'Cercle des élèves', detail: 'Rencontre en ligne ouverte à toutes.' },
  { debut: '2027-02-15', type: 'evenement', titre: 'Aménagement des cours pendant le Ramadan', detail: 'Dates et horaires communiqués par l’institut.' },
  { debut: '2027-04-12', fin: '2027-04-18', type: 'vacances', titre: 'Vacances de printemps' },
  { debut: '2027-05-22', type: 'seminaire', titre: 'Séminaire « Méthodes de révision »', detail: 'En ligne, de 10 h à 12 h.' },
  { debut: '2027-06-14', fin: '2027-06-19', type: 'evaluation', titre: 'Évaluations de fin d’année' },
  { debut: '2027-06-26', type: 'evenement', titre: 'Cérémonie de fin d’année' },
]
