// Données de l'administration (démonstration : gardées sur l'appareil).
// En production, chaque table vivra côté serveur (Supabase) et les autorisations seront vérifiées par les règles
// d'accès de la base : le masquage des boutons ici n'est qu'un confort d'affichage.

import { authConfiguree } from '../auth/client'
import { cleLocale, MODE_REEL } from '../auth/local'
import { lireSession } from '../auth/session'
import { envoyerNotif } from '../notifs/store'
import { useSyncExternalStore } from 'react'
import { CALENDRIER, majAbonnement, majProfil, lireProfils, type Formule, type TypeEvenement } from '../profil/store'
import { lireEquipe } from '../profil/equipe'
import { PROCEDURES_DEMO } from './procedures'
import { ajouterNotifPubliee } from '../ressources/store'

/* ---------- Types ---------- */

export type StatutEleve = 'inscription' | 'active' | 'suspendue' | 'ancienne'
export const STATUTS_ELEVE: Record<StatutEleve, { nom: string; fond: string; encre: string }> = {
  inscription: { nom: 'Inscription en cours', fond: '#EFE0C6', encre: '#6B4A1F' },
  active: { nom: 'Active', fond: '#E1E7D3', encre: '#3F4A26' },
  suspendue: { nom: 'Suspendue', fond: '#F2D9D3', encre: '#8A2A22' },
  ancienne: { nom: 'Ancienne élève', fond: '#E8E1D8', encre: '#5C4A3F' },
}
/** a-envoyer : pas encore envoyée · en-file : demandée, en attente du service d'e-mails · envoyee : lien envoyé · acceptee : mot de passe créé. */
export type EtatInvitation = 'a-envoyer' | 'en-file' | 'envoyee' | 'acceptee'
export const ETATS_INVITATION: Record<EtatInvitation, string> = { 'a-envoyer': 'Invitation non envoyée', 'en-file': 'Envoi en attente du service e-mail', envoyee: 'Invitation envoyée', acceptee: 'Compte activé' }
export const COULEURS_INVITATION: Record<EtatInvitation, { fond: string; encre: string }> = {
  'a-envoyer': { fond: '#EFE0C6', encre: '#6B4A1F' }, 'en-file': { fond: '#E3E6EA', encre: '#3F5A6B' }, envoyee: { fond: '#EEE3EA', encre: '#6B3F5C' }, acceptee: { fond: '#E1E7D3', encre: '#3F4A26' },
}
/** Aucun service d'envoi n'est encore relié : les invitations restent en file d'attente. */
export const SERVICE_INVITATIONS_ACTIF = authConfiguree
export interface Signalement {
  id: string; enseignante: string; eleve?: string; categorie: string; urgence: 'normale' | 'importante' | 'urgente'
  description: string; date: string; statut: 'nouveau' | 'en-cours' | 'resolu'; reponse?: string; traitePar?: string
}
export const CATEGORIES_SIGNALEMENT = ['Difficulté pédagogique', 'Absences répétées', 'Comportement', 'Situation personnelle de l’élève', 'Paiement', 'Problème technique', 'Autre']
export interface Procedure { id: string; titre: string; categorie: string; contenu: string; ordre: number; majLe: string; par: string }
export interface NotifAdmin { id: string; titre: string; detail?: string; lien: string; date: string; lu: boolean }
export interface Note { id: string; texte: string; le: string; par: string }
export interface DossierEleve {
  id: string; email: string; telephone: string; pays: string; naissance?: string
  statut: StatutEleve; enseignante: string | null; inscritLe: string; debutAbonnement: string
  invitation: { etat: EtatInvitation; le?: string }; notes: Note[]; creneaux?: string
}
export interface DossierEnseignante {
  id: string; email: string; statut: 'active' | 'suspendue'; arriveeLe: string
  invitation: { etat: EtatInvitation; le?: string }; notes: Note[]; jours: string
}
export interface ConfigFormule {
  seances: number; tarif: number; periodicites: string[]; modalites: string; description: string; tarifs?: Record<string, number>; fraisInscription?: number
  /** Durée d'une séance (minutes) et conditions particulières. */
  duree?: number; conditions?: string
  /** Une formule désactivée n'est plus proposée aux nouvelles inscriptions ; archivée, elle est rangée à part. */
  statut?: 'active' | 'desactivee' | 'archivee'
  ordre?: number
}
/** Formules proposables (actives), dans l'ordre choisi. */
const ORDRE_HISTORIQUE = ['Bidaya', 'Thabat', 'Itqan']
const rang = ([k, c]: [string, ConfigFormule]) => c.ordre ?? (ORDRE_HISTORIQUE.includes(k) ? ORDRE_HISTORIQUE.indexOf(k) : 99)
export const toutesFormules = (d: { formules: Record<string, ConfigFormule> }) => Object.entries(d.formules).sort((a, b) => rang(a) - rang(b) || a[0].localeCompare(b[0])).map(([k]) => k)
export const formulesActives = (d: { formules: Record<string, ConfigFormule> }) => toutesFormules(d).filter((k) => (d.formules[k].statut ?? 'active') === 'active')
export interface Paiement { id: string; eleve: string; montant: number; date: string; mode: string; periode: string; statut: 'recu' | 'attente' }
export interface Relance { id: string; eleve: string; date: string; motif: string; canal: string; par: string }
export type StatutSuivi = 'non-renseigne' | 'attente' | 'traite'
export const STATUTS_SUIVI: Record<StatutSuivi, { nom: string; fond: string; encre: string }> = {
  'non-renseigne': { nom: 'Non renseigné par l’élève', fond: '#F2D9D3', encre: '#8A2A22' },
  attente: { nom: 'À traiter par l’enseignante', fond: '#EFE0C6', encre: '#6B4A1F' },
  traite: { nom: 'Traité', fond: '#E1E7D3', encre: '#3F4A26' },
}
export interface Suivi { id: string; eleve: string; enseignante: string; date: string; statut: StatutSuivi; resume?: string; traiteLe?: string; attention?: boolean; interventions: Note[] }
export type StatutPresence = 'present' | 'retard' | 'absence' | 'reporte' | 'annule'
export const STATUTS_PRESENCE: Record<StatutPresence, { nom: string; fond: string; encre: string }> = {
  present: { nom: 'Présente', fond: '#E1E7D3', encre: '#3F4A26' },
  retard: { nom: 'Retard', fond: '#EFE0C6', encre: '#6B4A1F' },
  absence: { nom: 'Absence', fond: '#F2D9D3', encre: '#8A2A22' },
  reporte: { nom: 'Cours reporté', fond: '#E3E6EA', encre: '#3F5A6B' },
  annule: { nom: 'Cours annulé', fond: '#E8E1D8', encre: '#5C4A3F' },
}
export interface Presence { id: string; eleve: string; enseignante: string; date: string; heure: string; statut: StatutPresence; motif?: string }

export type Cible =
  | { type: 'eleves'; ids: string[] } | { type: 'toutes-eleves' } | { type: 'toutes-enseignantes' }
  | { type: 'eleves-enseignante'; id: string } | { type: 'formule'; formule: Formule } | { type: 'institut' }
  | { type: 'enseignantes'; ids: string[] }
export interface PieceJointe { nom: string; taille: number; ref?: string }
export interface Email { id: string; cible: Cible; objet: string; corps: string; pieces: PieceJointe[]; etat: 'brouillon' | 'programme' | 'envoye'; programmeLe?: string; majLe: string }
export interface Modele { id: string; nom: string; objet: string; corps: string }
export interface Annonce { id: string; titre: string; texte: string; cible: Cible; debut: string; fin: string; notifier: boolean; creeLe: string; par: string }
export interface Avertissement {
  id: string; personne: { type: 'eleve' | 'enseignante'; id: string }; motif: string; message: string
  canal: 'messagerie' | 'email'; noteInterne: string; date: string; par: string; etat: 'envoye' | 'en-attente-service'
}
export type Canal = 'notification' | 'message' | 'email'
export interface Automatisation {
  id: string; nom: string; groupe: string; actif: boolean; message: string; destinataires: string
  declencheur: string; canaux: Canal[]; historique: { date: string; nombre: number }[]
}
export type TypeEvenementAdmin = TypeEvenement | 'fermeture'
export interface Evenement { id: string; debut: string; fin?: string; type: TypeEvenementAdmin; titre: string; detail?: string; public: 'tous' | 'eleves' | 'enseignantes' }

export type Permission = 'eleves' | 'enseignantes' | 'paiements' | 'emails' | 'ressources' | 'documents' | 'pedagogie' | 'automatisations'
export const PERMISSIONS: Record<Permission, string> = {
  eleves: 'Gestion des élèves', enseignantes: 'Gestion des enseignantes', paiements: 'Gestion des paiements', emails: 'Envoi d’e-mails',
  ressources: 'Publication de ressources', documents: 'Gestion des documents', pedagogie: 'Supervision pédagogique', automatisations: 'Gestion des automatisations',
}
export interface CompteAdmin { id: string; prenom: string; nom: string; email: string; role: 'fondatrice' | 'administratrice'; permissions: Permission[]; statut: 'active' | 'invitee' | 'suspendue'; creeLe: string; avatar?: string; photo?: string }
export interface Action { id: string; date: string; par: string; action: string }

interface Donnees {
  eleves: Record<string, DossierEleve>; enseignantes: Record<string, DossierEnseignante>
  formules: Record<Formule, ConfigFormule>; paiements: Paiement[]; relances: Relance[]
  suivis: Suivi[]; presences: Presence[]
  emails: Email[]; modeles: Modele[]; annonces: Annonce[]
  avertissements: Avertissement[]; modelesAvertissement: Modele[]
  automatisations: Automatisation[]; calendrier: Evenement[]
  comptes: CompteAdmin[]; session: string; journal: Action[]
  signalements: Signalement[]; procedures: Procedure[]; notifications: NotifAdmin[]
}

/* ---------- Données de démonstration ---------- */

const n = (id: string, texte: string, le: string, par = 'Fondatrice') => ({ id, texte, le, par })
const TOUTES_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[]

const DEMO: Donnees = {
  eleves: {
    maryam: { id: 'maryam', email: 'maryam.diallo@exemple.fr', telephone: '+33 6 41 20 33 18', pays: 'France', statut: 'active', enseignante: 'amina', inscritLe: '2025-09-02', debutAbonnement: '2026-09-01', invitation: { etat: 'acceptee', le: '2025-09-02' }, creneaux: 'Lundi et jeudi à 18 h', notes: [n('n1', 'Préfère être contactée par message plutôt que par téléphone.', '2026-10-04')] },
    safiya: { id: 'safiya', email: 'safiya.benali@exemple.fr', telephone: '+33 7 52 10 44 90', pays: 'France', statut: 'active', enseignante: 'amina', inscritLe: '2026-01-10', debutAbonnement: '2026-12-05', invitation: { etat: 'acceptee', le: '2026-01-10' }, notes: [] },
    nour: { id: 'nour', email: 'nour.haddad@exemple.be', telephone: '+32 470 12 34 56', pays: 'Belgique', statut: 'active', enseignante: 'souad', inscritLe: '2026-03-18', debutAbonnement: '2026-09-18', invitation: { etat: 'acceptee', le: '2026-03-18' }, notes: [] },
    khadija: { id: 'khadija', email: 'khadija.sow@exemple.sn', telephone: '+221 77 123 45 67', pays: 'Sénégal', statut: 'active', enseignante: 'nadia', inscritLe: '2026-11-20', debutAbonnement: '2026-11-20', invitation: { etat: 'acceptee', le: '2026-11-21' }, notes: [] },
    imane: { id: 'imane', email: 'imane.aitali@exemple.fr', telephone: '+33 6 77 01 22 39', pays: 'France', statut: 'active', enseignante: 'amina', inscritLe: '2026-06-01', debutAbonnement: '2026-12-01', invitation: { etat: 'acceptee', le: '2026-06-02' }, notes: [] },
    hawa: { id: 'hawa', email: 'hawa.camara@exemple.fr', telephone: '+33 6 18 90 57 02', pays: 'France', statut: 'active', enseignante: 'souad', inscritLe: '2026-02-14', debutAbonnement: '2026-11-14', invitation: { etat: 'acceptee', le: '2026-02-14' }, notes: [] },
    lina: { id: 'lina', email: 'lina.rahmani@exemple.ma', telephone: '+212 6 61 23 45 67', pays: 'Maroc', statut: 'active', enseignante: 'souad', inscritLe: '2026-04-03', debutAbonnement: '2026-10-03', invitation: { etat: 'acceptee', le: '2026-04-03' }, notes: [n('n2', 'Paiement d’octobre reçu en retard, échéancier accordé.', '2026-10-15')] },
    salma: { id: 'salma', email: 'salma.idrissi@exemple.fr', telephone: '+33 7 81 45 66 10', pays: 'France', statut: 'inscription', enseignante: null, inscritLe: '2026-12-09', debutAbonnement: '2027-01-05', invitation: { etat: 'a-envoyer' }, notes: [] },
    rania: { id: 'rania', email: 'rania.mekki@exemple.ca', telephone: '+1 514 555 0142', pays: 'Canada', statut: 'inscription', enseignante: 'hafsa', inscritLe: '2026-12-06', debutAbonnement: '2027-01-02', invitation: { etat: 'en-file', le: '2026-12-07' }, creneaux: 'Mercredi à 19 h (heure de Montréal)', notes: [] },
    zineb: { id: 'zineb', email: 'zineb.ouali@exemple.fr', telephone: '+33 6 02 37 81 64', pays: 'France', statut: 'suspendue', enseignante: 'nadia', inscritLe: '2025-11-12', debutAbonnement: '2026-05-12', invitation: { etat: 'acceptee', le: '2025-11-12' }, notes: [n('n3', 'Accès suspendu le 2 décembre : deux échéances impayées.', '2026-12-02')] },
    aicha: { id: 'aicha', email: 'aicha.ba@exemple.fr', telephone: '+33 6 90 12 11 05', pays: 'France', statut: 'ancienne', enseignante: null, inscritLe: '2024-09-05', debutAbonnement: '2025-09-05', invitation: { etat: 'acceptee', le: '2024-09-05' }, notes: [n('n4', 'A terminé le Juz ‘Amma en juin 2026.', '2026-06-30')] },
  },
  enseignantes: {
    amina: { id: 'amina', email: 'amina.kane@maisonhafidat.fr', statut: 'active', arriveeLe: '2024-09-01', invitation: { etat: 'acceptee', le: '2024-09-01' }, notes: [], jours: 'Lundi, mercredi, jeudi, dimanche' },
    souad: { id: 'souad', email: 'souad.belkacem@maisonhafidat.fr', statut: 'active', arriveeLe: '2025-01-15', invitation: { etat: 'acceptee', le: '2025-01-15' }, notes: [], jours: 'Mardi, jeudi, samedi' },
    nadia: { id: 'nadia', email: 'nadia.traore@maisonhafidat.fr', statut: 'active', arriveeLe: '2025-09-01', invitation: { etat: 'acceptee', le: '2025-09-01' }, notes: [], jours: 'Lundi, vendredi' },
    hafsa: { id: 'hafsa', email: 'hafsa.mansour@maisonhafidat.fr', statut: 'active', arriveeLe: '2026-11-25', invitation: { etat: 'en-file', le: '2026-11-25' }, notes: [], jours: 'Mercredi, samedi' },
  },
  formules: {
    Bidaya: { seances: 1, tarif: 45, tarifs: { Mensuelle: 45, Trimestrielle: 130 }, fraisInscription: 0, periodicites: ['Mensuelle', 'Trimestrielle'], modalites: 'Virement ou carte, à régler avant le 5 du mois.', description: 'Pour débuter ou reprendre en douceur.' },
    Thabat: { seances: 2, tarif: 80, tarifs: { Mensuelle: 80, Trimestrielle: 230, Semestrielle: 450 }, fraisInscription: 0, periodicites: ['Mensuelle', 'Trimestrielle', 'Semestrielle'], modalites: 'Virement ou carte, à régler avant le 5 du mois.', description: 'Pour avancer avec régularité.' },
    Itqan: { seances: 3, tarif: 110, tarifs: { Mensuelle: 110, Trimestrielle: 320, Semestrielle: 620, Annuelle: 1200 }, fraisInscription: 0, periodicites: ['Mensuelle', 'Trimestrielle', 'Semestrielle', 'Annuelle'], modalites: 'Virement ou carte, à régler avant le 5 du mois.', description: 'Pour un accompagnement intensif.' },
  },
  paiements: [
    { id: 'p1', eleve: 'maryam', montant: 240, date: '2026-09-01', mode: 'Virement', periode: 'Sept.–nov. 2026', statut: 'recu' },
    { id: 'p2', eleve: 'maryam', montant: 240, date: '2026-12-01', mode: 'Virement', periode: 'Déc. 2026–févr. 2027', statut: 'recu' },
    { id: 'p3', eleve: 'safiya', montant: 80, date: '2026-12-05', mode: 'Carte', periode: 'Décembre 2026', statut: 'recu' },
    { id: 'p4', eleve: 'khadija', montant: 45, date: '2026-12-05', mode: 'Virement', periode: 'Décembre 2026', statut: 'attente' },
    { id: 'p5', eleve: 'lina', montant: 330, date: '2026-10-03', mode: 'Virement', periode: 'Oct.–déc. 2026', statut: 'recu' },
    { id: 'p6', eleve: 'hawa', montant: 80, date: '2026-12-05', mode: 'Virement', periode: 'Décembre 2026', statut: 'attente' },
    { id: 'p7', eleve: 'zineb', montant: 45, date: '2026-11-05', mode: 'Virement', periode: 'Novembre 2026', statut: 'attente' },
    { id: 'p8', eleve: 'nour', montant: 330, date: '2026-09-18', mode: 'Carte', periode: 'Sept.–déc. 2026', statut: 'recu' },
  ],
  relances: [
    { id: 'r1', eleve: 'zineb', date: '2026-11-20', motif: 'Paiement de novembre', canal: 'E-mail', par: 'Fondatrice' },
    { id: 'r2', eleve: 'zineb', date: '2026-11-28', motif: 'Paiement de novembre (2e relance)', canal: 'Messagerie', par: 'Fondatrice' },
  ],
  suivis: [
    { id: 's1', eleve: 'maryam', enseignante: 'amina', date: '2026-12-12', statut: 'attente', resume: 'Révision Al-Mulk complète, apprentissage Al-Qalam 1–8.', interventions: [] },
    { id: 's2', eleve: 'safiya', enseignante: 'amina', date: '2026-12-12', statut: 'non-renseigne', interventions: [] },
    { id: 's3', eleve: 'imane', enseignante: 'amina', date: '2026-12-11', statut: 'attente', resume: 'Révision partielle, fatigue signalée.', attention: true, interventions: [] },
    { id: 's4', eleve: 'hawa', enseignante: 'souad', date: '2026-12-10', statut: 'attente', resume: 'Apprentissage An-Naba 1–10.', interventions: [] },
    { id: 's5', eleve: 'lina', enseignante: 'souad', date: '2026-12-12', statut: 'non-renseigne', interventions: [] },
    { id: 's6', eleve: 'nour', enseignante: 'souad', date: '2026-12-12', statut: 'traite', resume: 'Révision Juz ‘Amma, tajwid des madd.', traiteLe: '2026-12-12', interventions: [] },
    { id: 's7', eleve: 'khadija', enseignante: 'nadia', date: '2026-12-11', statut: 'traite', resume: 'Al-Fatiha et An-Nas, prononciation.', traiteLe: '2026-12-12', interventions: [] },
    { id: 's8', eleve: 'maryam', enseignante: 'amina', date: '2026-12-11', statut: 'traite', resume: 'Révision Al-Mulk 1–15.', traiteLe: '2026-12-11', interventions: [] },
    { id: 's9', eleve: 'khadija', enseignante: 'nadia', date: '2026-12-12', statut: 'non-renseigne', interventions: [] },
  ],
  presences: [
    { id: 'c1', eleve: 'maryam', enseignante: 'amina', date: '2026-12-10', heure: '18:00', statut: 'present' },
    { id: 'c2', eleve: 'safiya', enseignante: 'amina', date: '2026-12-10', heure: '19:00', statut: 'retard', motif: '10 minutes' },
    { id: 'c3', eleve: 'hawa', enseignante: 'souad', date: '2026-12-08', heure: '17:30', statut: 'absence', motif: 'Non justifiée' },
    { id: 'c4', eleve: 'imane', enseignante: 'amina', date: '2026-12-11', heure: '14:30', statut: 'reporte', motif: 'Reporté au lundi 14 décembre' },
    { id: 'c5', eleve: 'lina', enseignante: 'souad', date: '2026-12-09', heure: '20:00', statut: 'present' },
    { id: 'c6', eleve: 'nour', enseignante: 'souad', date: '2026-12-12', heure: '18:00', statut: 'present' },
    { id: 'c7', eleve: 'khadija', enseignante: 'nadia', date: '2026-12-11', heure: '10:00', statut: 'annule', motif: 'Enseignante indisponible' },
  ],
  emails: [
    { id: 'e1', cible: { type: 'toutes-eleves' }, objet: 'Vacances d’hiver : organisation des cours', corps: '<p>Assalamou ‘aleykoum {prenom},</p><p>Les cours s’arrêtent du 19 décembre au 3 janvier. Le suivi quotidien continue pendant les vacances.</p>', pieces: [], etat: 'brouillon', majLe: '2026-12-12T21:10' },
  ],
  modeles: [
    { id: 'm1', nom: 'Bienvenue', objet: 'Bienvenue à Maison Hafidat', corps: '<p>Assalamou ‘aleykoum {prenom},</p><p>Nous sommes heureuses de t’accueillir à Maison Hafidat. Ton enseignante, {enseignante}, prendra contact avec toi très prochainement.</p>' },
    { id: 'm2', nom: 'Rappel de paiement', objet: 'Rappel : ton abonnement {formule}', corps: '<p>Assalamou ‘aleykoum {prenom},</p><p>Sauf erreur de notre part, le règlement de ton abonnement n’a pas encore été reçu. Merci de régulariser dès que possible.</p>' },
  ],
  annonces: [
    { id: 'a1', titre: 'Séminaire « Les bases du tajwid »', texte: 'Rendez-vous le dimanche 10 janvier, de 10 h à 12 h, en ligne.', cible: { type: 'institut' }, debut: '2026-12-08', fin: '2027-01-10', notifier: true, creeLe: '2026-12-08', par: 'Fondatrice' },
  ],
  avertissements: [
    { id: 'w1', personne: { type: 'eleve', id: 'zineb' }, motif: 'Paiements en retard', message: 'Ton accès est suspendu jusqu’à régularisation de tes échéances.', canal: 'messagerie', noteInterne: 'Deux échéances impayées.', date: '2026-12-02', par: 'Fondatrice', etat: 'envoye' },
  ],
  modelesAvertissement: [
    { id: 'ma1', nom: 'Suivis non renseignés', objet: 'Suivis quotidiens non renseignés', corps: 'Assalamou ‘aleykoum {prenom}, nous avons remarqué que ton suivi quotidien n’a pas été renseigné depuis plusieurs jours. Le suivi est essentiel pour que ton enseignante puisse t’accompagner.' },
    { id: 'ma2', nom: 'Absences répétées', objet: 'Absences répétées', corps: 'Assalamou ‘aleykoum {prenom}, tu as manqué plusieurs cours sans prévenir. Merci de nous informer à l’avance en cas d’empêchement.' },
    { id: 'ma3', nom: 'Suivis non traités (enseignante)', objet: 'Suivis en attente de traitement', corps: 'Assalamou ‘aleykoum {prenom}, plusieurs suivis de tes élèves attendent ton retour depuis plus de 48 heures.' },
  ],
  automatisations: [
    { id: 'rappel-suivi', groupe: 'Suivi quotidien', nom: 'Rappel du suivi quotidien', actif: true, message: 'N’oublie pas de renseigner ton suivi du jour, {prenom} 🌿', destinataires: 'Toutes les élèves actives', declencheur: 'Chaque jour à 20:00', canaux: ['notification'], historique: [] },
    { id: 'relance-suivi', groupe: 'Suivi quotidien', nom: 'Relance si le suivi n’est pas renseigné', actif: true, message: '{prenom}, ton suivi d’hier n’a pas été renseigné. Prends un instant pour le compléter.', destinataires: 'Élèves concernées', declencheur: 'Le lendemain à 10:00', canaux: ['notification', 'message'], historique: [] },
    { id: 'alerte-enseignante', groupe: 'Suivi quotidien', nom: 'Alerte à l’enseignante (suivi non renseigné)', actif: true, message: '{eleve} n’a pas renseigné son suivi depuis {jours} jours.', destinataires: 'Enseignante de l’élève', declencheur: 'Après 2 jours sans suivi', canaux: ['notification'], historique: [] },
    { id: 'relance-traitement', groupe: 'Suivi quotidien', nom: 'Relance de traitement (enseignante)', actif: true, message: '{prenom}, le suivi de {eleve} du {date} attend ton retour.', destinataires: 'Enseignante concernée', declencheur: 'Après 48 heures sans traitement', canaux: ['notification', 'message'], historique: [] },
    { id: 'alerte-admin', groupe: 'Suivi quotidien', nom: 'Alerte à l’administration', actif: true, message: 'Situation non traitée : {eleve} · {situation}.', destinataires: 'Administration', declencheur: 'Après 4 jours sans traitement', canaux: ['notification'], historique: [] },
    { id: 'rappel-cours', groupe: 'Cours et évaluations', nom: 'Rappel avant le cours', actif: true, message: 'Ton cours avec {enseignante} commence à {heure}.', destinataires: 'Élève et enseignante', declencheur: '30 minutes avant le cours', canaux: ['notification'], historique: [] },
    { id: 'rappel-evaluation', groupe: 'Cours et évaluations', nom: 'Rappel d’évaluation', actif: false, message: 'Ton évaluation « {evaluation} » a lieu le {date}.', destinataires: 'Élèves concernées', declencheur: '3 jours avant l’évaluation', canaux: ['notification', 'email'], historique: [] },
    { id: 'rappel-renouvellement', groupe: 'Abonnements', nom: 'Rappel de renouvellement', actif: true, message: '{prenom}, ton abonnement {formule} se renouvelle le {date}.', destinataires: 'Élèves concernées', declencheur: '7 jours avant le renouvellement', canaux: ['email'], historique: [] },
    { id: 'relance-paiement', groupe: 'Abonnements', nom: 'Relance de paiement', actif: false, message: '{prenom}, le règlement de ton abonnement {formule} n’a pas encore été reçu.', destinataires: 'Élèves concernées', declencheur: '5 jours après l’échéance', canaux: ['email', 'message'], historique: [] },
  ],
  calendrier: [
    ...CALENDRIER.map((e, i) => ({ ...e, id: 'cal-' + i, public: 'tous' as const })),
    { id: 'cal-r1', debut: '2026-12-17', type: 'reunion', titre: 'Réunion pédagogique', detail: 'Bilan du trimestre, en ligne à 20 h.', public: 'enseignantes' },
    { id: 'cal-r2', debut: '2027-01-07', type: 'reunion', titre: 'Réunion de rentrée', detail: 'Organisation des bilans de juz.', public: 'enseignantes' },
    { id: 'cal-r3', debut: '2027-03-04', type: 'reunion', titre: 'Réunion pédagogique', detail: 'Harmonisation des évaluations.', public: 'enseignantes' },
    { id: 'cal-r4', debut: '2027-06-10', type: 'reunion', titre: 'Réunion de fin d’année', detail: 'Préparation des évaluations de fin d’année.', public: 'enseignantes' },
  ],
  comptes: [
    { id: 'fondatrice', prenom: '', nom: 'Maison Hafidat', email: 'direction@maisonhafidat.fr', role: 'fondatrice', permissions: TOUTES_PERMISSIONS, statut: 'active', creeLe: '2024-09-01', avatar: 'ivoire' },
    { id: 'admin-demo', prenom: 'Sarah', nom: 'Exemple', email: 'administration@maisonhafidat.fr', role: 'administratrice', permissions: ['eleves', 'paiements', 'emails', 'documents'], statut: 'invitee', creeLe: '2026-12-10', avatar: 'nuit' },
  ],
  session: 'fondatrice',
  journal: [
    { id: 'j1', date: '2026-12-10T09:12', par: 'Fondatrice', action: 'Compte administratif créé pour Sarah Exemple' },
    { id: 'j2', date: '2026-12-09T18:40', par: 'Fondatrice', action: 'Inscription de Salma Idrissi enregistrée' },
    { id: 'j3', date: '2026-12-02T11:05', par: 'Fondatrice', action: 'Accès de Zineb Ouali suspendu' },
  ],
  signalements: [
    { id: 'sg1', enseignante: 'souad', eleve: 'hawa', categorie: 'Absences répétées', urgence: 'importante', description: 'Hawa a manqué deux cours sur les trois derniers sans prévenir et ne répond pas à mes messages depuis lundi.', date: '2026-12-12', statut: 'nouveau' },
  ],
  procedures: PROCEDURES_DEMO,
  notifications: [
    { id: 'na1', titre: 'Nouveau signalement de Moualima Souad', detail: 'Absences répétées · Hawa Camara', lien: '/admin/signalements', date: '2026-12-12T19:20', lu: false },
    { id: 'na2', titre: 'Nouvelle inscription : Salma Idrissi', detail: 'Étapes à finaliser', lien: '/admin/eleves/salma', date: '2026-12-09T18:40', lu: false },
    { id: 'na3', titre: 'Paiement en attente : Khadija Sow', lien: '/admin/abonnements?onglet=paiements', date: '2026-12-06T09:00', lu: true },
  ],
}

/* ---------- Service réel : on garde les réglages (formules, modèles, guide, automatisations), sans aucune donnée fictive ---------- */

const VIDE = (): Donnees => {
  const c = lireSession().compte
  return {
    ...DEMO,
    eleves: {}, enseignantes: {}, paiements: [], relances: [], suivis: [], presences: [], emails: [], annonces: [],
    avertissements: [], signalements: [], notifications: [], journal: [], calendrier: [],
    automatisations: DEMO.automatisations.map((a) => ({ ...a, historique: [] })),
    comptes: [{ id: 'fondatrice', prenom: c?.prenom && c.prenom !== 'Administration' ? c.prenom : '', nom: c?.nom ?? '', email: c?.email ?? '', role: 'fondatrice', permissions: TOUTES_PERMISSIONS, statut: 'active', creeLe: (c?.active_le ?? '').slice(0, 10), avatar: 'ivoire' }],
    session: 'fondatrice',
  }
}
const INITIAL = () => (MODE_REEL ? VIDE() : DEMO)

/* ---------- Stockage ---------- */

const CLE = 'mh-admin'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try {
    const b = localStorage.getItem(cleLocale(CLE))
    const s = b ? JSON.parse(b) : {}
    const base = INITIAL()
    cache = { ...base, ...s, eleves: { ...base.eleves, ...s.eleves }, enseignantes: { ...base.enseignantes, ...s.enseignantes } }
    // Données enregistrées avant l'ajout des tarifs par périodicité, des créneaux et du prénom de la fondatrice.
    const c = cache!
    c.formules = Object.fromEntries(Object.entries(c.formules).map(([k, f]) => [k, { ...DEMO.formules[k as Formule], ...f, tarifs: f.tarifs ?? DEMO.formules[k as Formule]?.tarifs }])) as Donnees['formules']
    c.comptes = c.comptes.map((x) => (x.id === 'fondatrice' && x.prenom === 'Fondatrice' ? { ...x, prenom: '', avatar: x.avatar ?? 'ivoire' } : x))
    c.eleves = Object.fromEntries(Object.entries(c.eleves).map(([k, e]) => [k, e.creneaux === undefined && DEMO.eleves[k]?.creneaux ? { ...e, creneaux: DEMO.eleves[k].creneaux } : e]))
  } catch { cache = INITIAL() }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
/** Synchronisation : remplace des collections par la version du serveur (sans les renvoyer au serveur). */
export const injecterAdmin = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterAdmin = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useAdmin = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
export const lireAdmin = lire

export const nouvelId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export const maintenant = () => new Date().toISOString().slice(0, 16)
export const aujourdhui = () => new Date().toISOString().slice(0, 10)

/** Compte connecté (démonstration : choisi dans « Comptes et autorisations »). */
export const compteActif = (d = lire()) => d.comptes.find((c) => c.id === d.session) ?? d.comptes[0]
export const peut = (p: Permission | 'fondatrice', d = lire()) => {
  const c = compteActif(d)
  return c.role === 'fondatrice' || (p !== 'fondatrice' && c.permissions.includes(p))
}

function journaliser(d: Donnees, action: string): Donnees {
  const c = compteActif(d)
  return { ...d, journal: [{ id: nouvelId('j'), date: maintenant(), par: `${c.prenom}${c.role === 'administratrice' ? ' (administratrice)' : ''}`, action }, ...d.journal].slice(0, 300) }
}
/** Applique une modification, avec une ligne au journal si l'action est importante. */
export function maj(m: (d: Donnees) => Partial<Donnees>, action?: string) {
  const d = lire()
  const suivant = { ...d, ...m(d) }
  ecrire(action ? journaliser(suivant, action) : suivant)
}

/* ---------- Personnes ---------- */

export const nomEleve = (id: string) => { const e = lireProfils().eleves[id]; return e ? `${e.prenom} ${e.nom}` : id }
export const prenomEleve = (id: string) => lireProfils().eleves[id]?.prenom ?? id
export const nomEnseignante = (id: string | null) => { if (!id) return 'Non attribuée'; const e = lireEquipe().enseignantes[id]; return e ? `${e.prenom} ${e.nom}` : id }
export const titreEnseignante = (id: string) => `Moualima ${lireEquipe().enseignantes[id]?.prenom ?? id}`

export function majDossierEleve(id: string, m: Partial<DossierEleve>, action?: string) {
  maj((d) => ({ eleves: { ...d.eleves, [id]: { ...d.eleves[id], ...m } } }), action)
  // Synchronisation avec le profil de l'élève (enseignante affichée « Élève de … »).
  if (m.enseignante !== undefined) majProfil(id, { enseignante: m.enseignante ? titreEnseignante(m.enseignante) : 'Enseignante à attribuer' })
}
export function attribuerBinome(id: string, binome: string | null) {
  const p = lireProfils().eleves
  const ancien = p[id]?.binome
  if (ancien && p[ancien]?.binome === id) majProfil(ancien, { binome: null })
  if (binome) {
    const ancienDuBinome = p[binome]?.binome
    if (ancienDuBinome && p[ancienDuBinome]?.binome === binome) majProfil(ancienDuBinome, { binome: null })
    majProfil(binome, { binome: id })
  }
  majProfil(id, { binome })
  maj(() => ({}), binome ? `Binôme attribué : ${nomEleve(id)} et ${nomEleve(binome)}` : `Binôme retiré pour ${nomEleve(id)}`)
}
export function ajouterEleve(e: { prenom: string; nom: string; email: string; telephone: string; pays: string; enseignante: string | null; formule: Formule; periodicite: string; debut: string }) {
  const base = (e.prenom + '-' + e.nom).toLowerCase().normalize('NFD').replace(/[^a-z-]/g, '')
  const id = lireProfils().eleves[base] ? base + '-' + Date.now().toString(36).slice(-3) : base
  majProfil(id, {
    id, prenom: e.prenom, nom: e.nom, enseignante: e.enseignante ? titreEnseignante(e.enseignante) : 'Enseignante à attribuer', avatar: 'sable',
    ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { presentation: 'prive', ville: 'prive', fuseau: 'prive', disponibilites: 'prive' }, binome: null,
  })
  const f = lire().formules[e.formule]
  const renouv = new Date(e.debut); renouv.setMonth(renouv.getMonth() + ({ Mensuelle: 1, Trimestrielle: 3, Semestrielle: 6, Annuelle: 12 } as Record<string, number>)[e.periodicite])
  majAbonnement(id, { formule: e.formule, seances: f?.seances ?? 1, periodicite: e.periodicite as never, renouvellement: renouv.toISOString().slice(0, 10), statut: 'En attente' })
  maj((d) => ({ eleves: { ...d.eleves, [id]: { id, email: e.email, telephone: e.telephone, pays: e.pays, statut: 'inscription', enseignante: e.enseignante, inscritLe: aujourdhui(), debutAbonnement: e.debut, invitation: { etat: 'a-envoyer' }, notes: [] } } }),
    `Élève ajoutée : ${e.prenom} ${e.nom}`)
  return id
}

export function majDossierEnseignante(id: string, m: Partial<DossierEnseignante>, action?: string) {
  maj((d) => ({ enseignantes: { ...d.enseignantes, [id]: { ...d.enseignantes[id], ...m } } }), action)
}

/* ---------- Comptes : invitations ---------- */

/** Demande l'envoi du lien d'invitation (l'adresse e-mail sert d'identifiant).
 *  Sans service d'envoi relié, la demande reste en file d'attente : rien n'est envoyé. */
export function envoyerInvitation(type: 'eleve' | 'enseignante', id: string, renvoi = false) {
  const etat: EtatInvitation = SERVICE_INVITATIONS_ACTIF ? 'envoyee' : 'en-file'
  const nom = type === 'eleve' ? nomEleve(id) : nomEnseignante(id)
  const action = `${renvoi ? 'Invitation renvoyée' : 'Invitation demandée'} pour ${nom}${SERVICE_INVITATIONS_ACTIF ? '' : ' (en attente du service e-mail)'}`
  if (type === 'eleve') majDossierEleve(id, { invitation: { etat, le: aujourdhui() } }, action)
  else majDossierEnseignante(id, { invitation: { etat, le: aujourdhui() } }, action)
}
/** Démonstration : simule l'ouverture du lien et la création du mot de passe. */
export function activerCompteDemo(type: 'eleve' | 'enseignante', id: string) {
  const nom = type === 'eleve' ? nomEleve(id) : nomEnseignante(id)
  if (type === 'eleve') majDossierEleve(id, { invitation: { etat: 'acceptee', le: aujourdhui() } })
  else majDossierEnseignante(id, { invitation: { etat: 'acceptee', le: aujourdhui() } })
  notifier({ titre: `Compte activé : ${nom}`, lien: type === 'eleve' ? `/admin/eleves/${id}` : `/admin/enseignantes/${id}` })
}

export function notifier(n: { titre: string; detail?: string; lien: string }) {
  maj((d) => ({ notifications: [{ id: nouvelId('na'), date: maintenant(), lu: false, ...n }, ...d.notifications].slice(0, 100) }))
}

/** Signalement envoyé par une enseignante depuis son espace. */
export function envoyerSignalement(s: Omit<Signalement, 'id' | 'date' | 'statut'>) {
  const sg: Signalement = { ...s, id: nouvelId('sg'), date: aujourdhui(), statut: 'nouveau' }
  maj((d) => ({ signalements: [sg, ...d.signalements] }))
  notifier({ titre: `Nouveau signalement de ${titreEnseignante(s.enseignante)}`, detail: `${s.categorie}${s.eleve ? ' · ' + nomEleve(s.eleve) : ''}`, lien: '/admin/signalements' })
}

/* ---------- Étapes d'une nouvelle inscription ---------- */

export interface Etape { cle: string; nom: string; fait: boolean; detail: string }
export function etapesInscription(id: string, d = lire(), docs: { type: string; destinataire: string }[] = lireEquipe().documents): Etape[] {
  const e = d.eleves[id]; const ab = lireProfils().abonnements[id]
  const paye = d.paiements.some((p) => p.eleve === id && p.statut === 'recu') || ab?.statut === 'À jour'
  const contrat = docs.some((x) => x.type === 'contrat-eleve' && x.destinataire === id)
  const inv = e?.invitation.etat
  return [
    { cle: 'enseignante', nom: 'Attribution de l’enseignante', fait: !!e?.enseignante, detail: e?.enseignante ? titreEnseignante(e.enseignante) : 'À attribuer' },
    { cle: 'paiement', nom: 'Paiement', fait: paye, detail: paye ? 'Paiement reçu' : 'Aucun paiement reçu' },
    { cle: 'contrat', nom: 'Contrat', fait: contrat, detail: contrat ? 'Contrat déposé dans son espace' : 'Contrat à déposer' },
    { cle: 'creneaux', nom: 'Créneaux de cours', fait: !!e?.creneaux?.trim(), detail: e?.creneaux?.trim() || 'À définir' },
    { cle: 'invitation', nom: 'Invitation', fait: inv === 'envoyee' || inv === 'acceptee', detail: inv ? ETATS_INVITATION[inv] : '—' },
    { cle: 'activation', nom: 'Activation du compte', fait: inv === 'acceptee', detail: inv === 'acceptee' ? 'Mot de passe créé' : 'En attente de l’élève' },
  ]
}

/* ---------- Destinataires ---------- */

export function destinatairesDe(c: Cible, d = lire()): { eleves: string[]; enseignantes: string[] } {
  const actives = Object.values(d.eleves).filter((e) => e.statut === 'active' || e.statut === 'inscription').map((e) => e.id)
  const ens = Object.values(d.enseignantes).filter((e) => e.statut === 'active').map((e) => e.id)
  const ab = lireProfils().abonnements
  switch (c.type) {
    case 'eleves': return { eleves: c.ids, enseignantes: [] }
    case 'enseignantes': return { eleves: [], enseignantes: c.ids }
    case 'toutes-eleves': return { eleves: actives, enseignantes: [] }
    case 'toutes-enseignantes': return { eleves: [], enseignantes: ens }
    case 'eleves-enseignante': return { eleves: actives.filter((id) => d.eleves[id].enseignante === c.id), enseignantes: [] }
    case 'formule': return { eleves: actives.filter((id) => ab[id]?.formule === c.formule), enseignantes: [] }
    case 'institut': return { eleves: actives, enseignantes: ens }
  }
}
export function libelleCible(c: Cible): string {
  switch (c.type) {
    case 'eleves': return c.ids.length === 1 ? nomEleve(c.ids[0]) : `${c.ids.length} élèves`
    case 'enseignantes': return c.ids.length === 1 ? nomEnseignante(c.ids[0]) : `${c.ids.length} enseignantes`
    case 'toutes-eleves': return 'Toutes les élèves'
    case 'toutes-enseignantes': return 'Toutes les enseignantes'
    case 'eleves-enseignante': return `Élèves de ${titreEnseignante(c.id)}`
    case 'formule': return `Élèves de la formule ${c.formule}`
    case 'institut': return 'Tout l’institut'
  }
}

/* ---------- Annonces : notification côté élève ---------- */

export function publierAnnonce(a: Annonce) {
  maj((d) => ({ annonces: [a, ...d.annonces.filter((x) => x.id !== a.id)] }), `Annonce publiée : ${a.titre}`)
  const { eleves, enseignantes } = destinatairesDe(a.cible)
  if (MODE_REEL && a.notifier && a.debut <= aujourdhui()) {
    // Une vraie notification pour chaque destinataire (cloche, et écran du téléphone si elle l'a activé).
    const detail = a.texte.length > 140 ? a.texte.slice(0, 137) + '…' : a.texte
    // Mêmes identifiants que ceux du serveur (annonces programmées) : jamais deux fois la même notification.
    eleves.forEach((id) => envoyerNotif({ pour: { type: 'eleve', id }, categorie: 'institut', titre: `Annonce : ${a.titre}`, detail, lien: '/eleve', action: 'Lire l’annonce' }, `annonce-${a.id}-eleve-${id}`))
    enseignantes.forEach((id) => envoyerNotif({ pour: { type: 'enseignante', id }, categorie: 'institut', titre: `Annonce : ${a.titre}`, detail, lien: '/enseignante', action: 'Lire l’annonce' }, `annonce-${a.id}-enseignante-${id}`))
    return
  }
  if (a.notifier && eleves.length && a.debut <= aujourdhui()) {
    ajouterNotifPubliee({ id: `annonce-${a.id}-${Date.now().toString(36)}`, titre: `Annonce : ${a.titre}`, lien: '/eleve/profil/calendrier', destinataires: eleves, creeLe: Date.now() })
  }
}

/* ---------- Calendrier : lu par les espaces élève et enseignante ---------- */

export const TYPES_EVENEMENT_ADMIN: Record<TypeEvenementAdmin, { nom: string; couleur: string }> = {
  vacances: { nom: 'Vacances', couleur: '#5E6B3A' }, seminaire: { nom: 'Séminaire', couleur: '#3F5A6B' },
  evaluation: { nom: 'Évaluations', couleur: '#6E2633' }, evenement: { nom: 'Événement', couleur: '#A3803F' },
  reunion: { nom: 'Réunion', couleur: '#7A4E6B' }, fermeture: { nom: 'Fermeture', couleur: '#8A5A3C' },
}
export function useCalendrierPour(qui: 'eleves' | 'enseignantes') {
  const { calendrier } = useAdmin()
  return calendrier.filter((e) => e.public === 'tous' || e.public === qui).sort((a, b) => a.debut.localeCompare(b.debut))
}
