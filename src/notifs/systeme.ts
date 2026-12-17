// Liste des notifications prévues par l'application et leurs réglages par défaut.
// Fichier sans dépendance : il est aussi recopié dans la fonction serveur (scripts/defauts-fonction.mjs).

import type { CategorieVariantes } from './variantesDefaut'

export type Niveau = 'obligatoire' | 'facultative' | 'non-concernee'
export type Public = 'eleves' | 'enseignantes'
export type Insistance = 'invitation' | 'insistant' | 'bloquant'
/** programmee : à une heure donnée (heure locale de chaque destinataire) ; avant-cours : x minutes avant chaque cours ;
 *  evenement : au moment où quelque chose se produit ; paiement : relances de l'échéancier (réglages des relances). */
export type Declenchement = 'programmee' | 'avant-cours' | 'evenement' | 'paiement'
export type Frequence = 'quotidienne' | 'hebdomadaire' | 'mensuelle'
export type Condition =
  | 'aucune' | 'jour-de-travail' | 'revision-non-faite' | 'apprentissage-non-fait' | 'jadid-non-fait' | 'suivi-non-renseigne'
  | 'devoir-a-rendre' | 'cours-aujourdhui' | 'sans-cours-aujourdhui' | 'suivis-manquants'
export type Page = 'accueil' | 'suivi' | 'coran' | 'cours' | 'devoirs' | 'messages' | 'profil' | 'planning' | 'eleves'

export interface Regle {
  defaut: Niveau
  formules: Record<string, Niveau>
  groupes: Record<string, Niveau>
  /** Exceptions individuelles : « eleve:ID » ou « enseignante:ID ». */
  personnes: Record<string, Niveau>
}

export interface NotifAuto {
  id: string
  nom: string
  /** Phrase courte montrée à l'élève dans ses paramètres. */
  description: string
  public: Public
  declenchement: Declenchement
  /** Notification prévue par l'application (ne peut pas être supprimée, seulement désactivée). */
  systeme: boolean
  actif: boolean
  titre: string
  contenu: string
  /** Si renseignée, le titre est tiré de la bibliothèque (rotation sans répétition rapprochée). */
  variantes?: CategorieVariantes
  heure: string
  frequence: Frequence
  jours: number[]       // hebdomadaire : 1 = lundi … 7 = dimanche
  jourDuMois: number
  minutesAvant: number  // avant-cours
  condition: Condition
  page: Page
  bouton: string
  regle: Regle
  /** Texte modifiable ? (les notifications d'événements ont un texte composé automatiquement). */
  texteLibre: boolean
  majLe: string
}

export const regle = (defaut: Niveau): Regle => ({ defaut, formules: {}, groupes: {}, personnes: {} })
export const base = { systeme: true, actif: true, contenu: '', heure: '18:00', frequence: 'quotidienne' as Frequence, jours: [1, 2, 3, 4, 5, 6, 7], jourDuMois: 1, minutesAvant: 60, condition: 'aucune' as Condition, page: 'accueil' as Page, bouton: 'Ouvrir', texteLibre: true, majLe: '' }

/** Notifications prévues par l'application. L'administration peut tout régler ; elle ne peut pas les supprimer. */
export const NOTIFS_SYSTEME: NotifAuto[] = [
  // ----- Élèves : rappels programmés -----
  { ...base, id: 'rappel-revision', nom: 'Rappel de révision', description: 'Un rappel si ta révision du jour n’est pas encore faite.', public: 'eleves', declenchement: 'programmee', titre: 'Ta révision du jour', variantes: 'revision', heure: '18:00', condition: 'revision-non-faite', page: 'suivi', bouton: 'Renseigner mon suivi', regle: regle('facultative') },
  { ...base, id: 'rappel-apprentissage', nom: 'Rappel d’apprentissage', description: 'Un rappel si ton apprentissage du jour n’est pas encore fait.', public: 'eleves', declenchement: 'programmee', titre: 'Ton apprentissage du jour', variantes: 'apprentissage', heure: '17:00', condition: 'apprentissage-non-fait', page: 'coran', bouton: 'Voir mon programme', regle: regle('facultative') },
  { ...base, id: 'rappel-jadid', nom: 'Rappel du jadid', description: 'Un rappel si ton jadid du jour n’est pas encore revu.', public: 'eleves', declenchement: 'programmee', actif: false, titre: 'Ton jadid', variantes: 'jadid', heure: '16:00', condition: 'jadid-non-fait', page: 'coran', bouton: 'Voir mon programme', regle: regle('facultative') },
  { ...base, id: 'rappel-suivi', nom: 'Rappel du suivi quotidien', description: 'Un rappel le soir si ton suivi du jour n’est pas renseigné.', public: 'eleves', declenchement: 'programmee', titre: 'Ton suivi du jour', variantes: 'suivi', heure: '20:00', condition: 'suivi-non-renseigne', page: 'suivi', bouton: 'Renseigner mon suivi', regle: regle('obligatoire') },
  { ...base, id: 'rappel-devoir', nom: 'Rappel de devoir', description: 'Un rappel la veille et le jour de l’échéance d’un devoir non rendu.', public: 'eleves', declenchement: 'programmee', titre: 'Ton devoir', variantes: 'devoirs', heure: '17:30', condition: 'devoir-a-rendre', page: 'devoirs', bouton: 'Voir mes devoirs', regle: regle('facultative') },
  { ...base, id: 'rappel-cours', nom: 'Rappel avant le cours', description: 'Un rappel avant chacun de tes cours.', public: 'eleves', declenchement: 'avant-cours', titre: 'Ton cours approche', variantes: 'cours', minutesAvant: 60, page: 'cours', bouton: 'Voir mon cours', regle: regle('obligatoire') },
  { ...base, id: 'relance-paiement', nom: 'Échéances de paiement', description: 'Rappels de l’échéance et du règlement de ton abonnement.', public: 'eleves', declenchement: 'paiement', titre: '', texteLibre: false, page: 'profil', bouton: 'Voir mon abonnement', regle: regle('obligatoire') },
  // ----- Élèves : événements -----
  { ...base, id: 'changement-cours', nom: 'Changements de cours', description: 'Cours déplacé, annulé, ajouté ou lien modifié.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, page: 'cours', regle: regle('obligatoire') },
  { ...base, id: 'communication-admin', nom: 'Communications de l’administration', description: 'Informations importantes de Maison Hafidat.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, regle: regle('obligatoire') },
  { ...base, id: 'nouveau-devoir', nom: 'Nouveau devoir', description: 'Quand ta Mouallima te donne un devoir.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, page: 'devoirs', regle: regle('facultative') },
  { ...base, id: 'devoir-commente', nom: 'Devoir commenté', description: 'Quand ta Mouallima commente ton devoir.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, page: 'devoirs', regle: regle('facultative') },
  { ...base, id: 'fiche-publiee', nom: 'Fiche de suivi publiée', description: 'Quand ta fiche est disponible après un cours.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, page: 'coran', regle: regle('facultative') },
  { ...base, id: 'mot-suivi', nom: 'Commentaire sur ton suivi', description: 'Quand ta Mouallima commente ton suivi.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, page: 'suivi', regle: regle('facultative') },
  { ...base, id: 'resultat-evaluation', nom: 'Résultat d’évaluation', description: 'Quand ton résultat est disponible.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, regle: regle('facultative') },
  { ...base, id: 'nouveau-message', nom: 'Nouveaux messages', description: 'Quand tu reçois un message.', public: 'eleves', declenchement: 'evenement', titre: '', texteLibre: false, page: 'messages', regle: regle('facultative') },
  // ----- Enseignantes -----
  { ...base, id: 'ens-rappel-cours', nom: 'Rappel avant le cours', description: 'Un rappel avant chacune de vos séances.', public: 'enseignantes', declenchement: 'avant-cours', titre: 'Cours avec {prenom} à {heure}.', minutesAvant: 60, page: 'planning', bouton: 'Voir mon planning', regle: regle('obligatoire') },
  { ...base, id: 'ens-alerte-suivis', nom: 'Alerte : suivis non renseignés', description: 'Quand une de vos élèves n’a pas renseigné son suivi depuis plusieurs jours.', public: 'enseignantes', declenchement: 'programmee', titre: '', texteLibre: false, heure: '09:00', condition: 'suivis-manquants', page: 'eleves', regle: regle('obligatoire') },
  { ...base, id: 'ens-changement-cours', nom: 'Changements de cours', description: 'Cours déplacé, annulé ou ajouté par l’administration.', public: 'enseignantes', declenchement: 'evenement', titre: '', texteLibre: false, page: 'planning', regle: regle('obligatoire') },
  { ...base, id: 'ens-communication-admin', nom: 'Communications de l’administration', description: 'Informations importantes de Maison Hafidat.', public: 'enseignantes', declenchement: 'evenement', titre: '', texteLibre: false, regle: regle('obligatoire') },
  { ...base, id: 'ens-nouveau-suivi', nom: 'Nouveau suivi d’une élève', description: 'Quand une de vos élèves renseigne son suivi.', public: 'enseignantes', declenchement: 'evenement', titre: '', texteLibre: false, page: 'eleves', regle: regle('facultative') },
  { ...base, id: 'ens-devoir-rendu', nom: 'Devoir rendu', description: 'Quand une élève rend ou termine un devoir.', public: 'enseignantes', declenchement: 'evenement', titre: '', texteLibre: false, regle: regle('facultative') },
  { ...base, id: 'ens-nouveau-message', nom: 'Nouveaux messages', description: 'Quand vous recevez un message.', public: 'enseignantes', declenchement: 'evenement', titre: '', texteLibre: false, page: 'messages', regle: regle('facultative') },
]

