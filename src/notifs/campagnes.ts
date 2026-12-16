// Notifications personnalisées de l'administration : contenu, destinataires, date ou fréquence, conditions, visuel.
// Elles sont envoyées par le serveur (tâche toutes les 15 minutes, ou tout de suite pour « Maintenant ») ; chaque
// envoi est noté dans l'historique (collection « campagne_envoi », écrite par le serveur).

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'
import type { Cible } from '../admin/store'

export type Frequence = 'maintenant' | 'une-fois' | 'quotidienne' | 'hebdomadaire' | 'mensuelle'
export type Condition = 'aucune' | 'jour-de-travail' | 'suivi-non-renseigne' | 'cours-aujourdhui' | 'sans-cours-aujourdhui'
export type Page = 'accueil' | 'suivi' | 'coran' | 'cours' | 'ressources' | 'messages' | 'profil' | 'planning'
export type Illustration = 'aucune' | 'rappel' | 'coran' | 'encouragement' | 'evenement' | 'jumua' | 'nature' | 'information'
export type Couleur = 'bordeaux' | 'olive' | 'ardoise' | 'or'

export interface Campagne {
  id: string
  nom: string
  titre: string
  contenu: string
  page: Page
  bouton: string
  illustration: Illustration
  couleur: Couleur
  cible: Cible
  /** Destinataires calculés à l'enregistrement (le serveur recalcule « toutes les élèves », « tout l'institut »…). */
  destinataires: { eleves: string[]; enseignantes: string[] }
  frequence: Frequence
  date?: string // AAAA-MM-JJ (une fois, ou début de la récurrence)
  heure: string // HH:MM, heure de l'administration
  jours?: number[] // hebdomadaire : 1 = lundi … 7 = dimanche
  jourDuMois?: number
  fin?: string
  fuseau: string
  condition: Condition
  actif: boolean
  modele?: boolean
  creeLe: string
  majLe: string
}
export interface Envoi { id: string; campagne: string; le: string; nombre: number; statut: 'envoye' | 'aucun-destinataire' | 'erreur'; detail?: string }

export const PAGES: Record<Page, { nom: string; eleve: string; enseignante: string }> = {
  accueil: { nom: 'Accueil', eleve: '/eleve', enseignante: '/enseignante' },
  suivi: { nom: 'Suivi du jour', eleve: '/eleve/suivi', enseignante: '/enseignante/eleves' },
  coran: { nom: 'Mon Coran', eleve: '/eleve/coran', enseignante: '/enseignante/eleves' },
  cours: { nom: 'Mes cours', eleve: '/eleve/coran?onglet=cours', enseignante: '/enseignante/planning' },
  ressources: { nom: 'Ressources', eleve: '/eleve/ressources', enseignante: '/enseignante' },
  messages: { nom: 'Messagerie', eleve: '/eleve/messages', enseignante: '/enseignante/messages' },
  profil: { nom: 'Profil', eleve: '/eleve/profil', enseignante: '/enseignante/profil' },
  planning: { nom: 'Planning (enseignantes)', eleve: '/eleve/coran?onglet=cours', enseignante: '/enseignante/planning' },
}
export const CONDITIONS: Record<Condition, string> = {
  aucune: 'Aucune : à toutes les destinataires',
  'jour-de-travail': 'Seulement les jours où son programme prévoit du travail',
  'suivi-non-renseigne': 'Seulement si son suivi du jour n’est pas encore renseigné',
  'cours-aujourdhui': 'Seulement si elle a un cours ce jour-là',
  'sans-cours-aujourdhui': 'Seulement si elle n’a pas de cours ce jour-là',
}
export const ILLUSTRATIONS: Record<Illustration, string> = {
  aucune: 'Sans illustration', rappel: 'Croissant', coran: 'Coran sur son pupitre', encouragement: 'Étoiles', evenement: 'Calendrier', jumua: 'Mosquée', nature: 'Rameau d’olivier', information: 'Lanterne',
}
export const COULEURS: Record<Couleur, { nom: string; valeur: string }> = {
  bordeaux: { nom: 'Bordeaux', valeur: '#6E2633' }, olive: { nom: 'Olive', valeur: '#5E6B3A' }, ardoise: { nom: 'Ardoise', valeur: '#3F5A6B' }, or: { nom: 'Or', valeur: '#A3803F' },
}
export const imageIllustration = (i: Illustration) => (i === 'aucune' ? undefined : `/notifications/${i}.png`)
export const JOURS_COURTS = ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

/** Modèles prêts à l'emploi (l'administration peut aussi enregistrer les siens). */
export const MODELES: Omit<Campagne, 'id' | 'cible' | 'destinataires' | 'fuseau' | 'actif' | 'creeLe' | 'majLe'>[] = [
  { nom: 'Rappel du vendredi', titre: 'Jumu‘a Mubaraka, {prenom}', contenu: 'C’est le moment de lire sourate Al-Kahf et de multiplier les invocations sur le Prophète ﷺ.', page: 'coran', bouton: 'Ouvrir Mon Coran', illustration: 'jumua', couleur: 'bordeaux', frequence: 'hebdomadaire', jours: [5], heure: '09:00', condition: 'aucune' },
  { nom: 'Encouragement de la semaine', titre: '{prenom}, chaque verset compte', contenu: 'Continue avec régularité : un peu chaque jour vaut mieux que beaucoup de temps en temps.', page: 'suivi', bouton: 'Renseigner mon suivi', illustration: 'encouragement', couleur: 'or', frequence: 'hebdomadaire', jours: [1], heure: '08:00', condition: 'jour-de-travail' },
  { nom: 'Rappel de révision', titre: '{prenom}, as-tu révisé aujourd’hui ?', contenu: 'Ton suivi du jour t’attend. Il ne prend qu’une minute.', page: 'suivi', bouton: 'Renseigner mon suivi', illustration: 'coran', couleur: 'bordeaux', frequence: 'quotidienne', heure: '18:00', condition: 'suivi-non-renseigne' },
  { nom: 'Événement de l’institut', titre: 'Rendez-vous Maison Hafidat', contenu: 'Le cercle des élèves a lieu ce samedi à 10 h, en ligne. Le lien est dans votre messagerie.', page: 'accueil', bouton: 'Voir les détails', illustration: 'evenement', couleur: 'ardoise', frequence: 'une-fois', heure: '10:00', condition: 'aucune' },
  { nom: 'Information générale', titre: 'Information de Maison Hafidat', contenu: 'Écrivez ici votre information.', page: 'accueil', bouton: 'Ouvrir l’application', illustration: 'information', couleur: 'bordeaux', frequence: 'maintenant', heure: '09:00', condition: 'aucune' },
]

interface Donnees { campagnes: Record<string, Campagne>; envois: Record<string, Envoi> }
const CLE = 'mh-campagnes'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { cache = { campagnes: {}, envois: {}, ...JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } } catch { cache = { campagnes: {}, envois: {} } }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireCampagnes = lire
export const injecterCampagnes = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterCampagnes = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useCampagnes = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const enregistrerCampagne = (c: Campagne) => { const d = lire(); ecrire({ ...d, campagnes: { ...d.campagnes, [c.id]: { ...c, majLe: new Date().toISOString() } } }) }
export const supprimerCampagne = (id: string) => { const d = lire(); const { [id]: _, ...reste } = d.campagnes; ecrire({ ...d, campagnes: reste }) }
/** Envoi enregistré localement (démonstration, où il n'y a pas de serveur). */
export const noterEnvoi = (e: Envoi) => { const d = lire(); ecrire({ ...d, envois: { ...d.envois, [e.id]: e } }) }

export const personnaliser = (t: string, prenom: string) => t.replace(/\{prenom\}/g, prenom)

/** Description lisible de la programmation. */
export function libelleProgrammation(c: Pick<Campagne, 'frequence' | 'date' | 'heure' | 'jours' | 'jourDuMois' | 'fin'>) {
  const h = c.heure.replace(':', ' h ')
  const d = (x?: string) => (x ? new Date(x + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '')
  const fin = c.fin ? `, jusqu’au ${d(c.fin)}` : ''
  switch (c.frequence) {
    case 'maintenant': return 'Envoi immédiat'
    case 'une-fois': return c.date ? `Le ${d(c.date)} à ${h}` : `Une fois, à la date choisie, à ${h}`
    case 'quotidienne': return `Chaque jour à ${h}${fin}`
    case 'hebdomadaire': return `Chaque ${(c.jours ?? []).map((j) => ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][j]).join(', ') || '—'} à ${h}${fin}`
    case 'mensuelle': return `Le ${c.jourDuMois ?? 1}${c.jourDuMois === 1 ? 'er' : ''} de chaque mois à ${h}${fin}`
  }
}
