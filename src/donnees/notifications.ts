import type { Categorie, Notif } from '../commun/Notifications'

// Notifications fictives de démonstration.

export const categoriesEnseignante: Categorie[] = [
  { cle: 'suivis', nom: 'Suivis à traiter', couleur: '#6E2633' },
  { cle: 'cours', nom: 'Cours', couleur: '#8A5A3C' },
  { cle: 'messages', nom: 'Messages', couleur: '#3F5A6B' },
  { cle: 'institut', nom: 'Institut', couleur: '#5E6B3A' }
]

export const notifsEnseignante: Notif[] = [
  { id: 'e-s1', categorie: 'suivis', titre: 'Maryam n’a pas renseigné son suivi quotidien du 9 décembre.', quand: 'Hier, 10 h 00', lien: '/enseignante/messages', action: 'Écrire à Maryam', libelleLu: 'Suivi effectué' },
  { id: 'e-s2', categorie: 'suivis', titre: 'Safiya n’a pas renseigné son suivi quotidien du 10 décembre.', quand: 'Aujourd’hui, 10 h 00', lien: '/enseignante/messages', action: 'Écrire à Safiya', libelleLu: 'Suivi effectué' },
  { id: 'e-c1', categorie: 'cours', titre: 'Cours avec Khadija à 10 h 00', detail: 'Révision · Juz ‘Amma', quand: 'Aujourd’hui, 9 h 00', lien: '/enseignante/planning', action: 'Voir le planning' },
  { id: 'e-c2', categorie: 'cours', titre: 'Le cours d’Imane de 14 h 30 est reporté au lundi 14', quand: 'Aujourd’hui, 8 h 12', lien: '/enseignante/planning', action: 'Voir le planning' },
  { id: 'e-c3', categorie: 'cours', titre: 'Cours avec Nour à 18 h 00', detail: 'Apprentissage · Al-Insan', quand: 'Aujourd’hui, 8 h 00', lien: '/enseignante/planning', action: 'Voir le planning' },
  { id: 'e-m1', categorie: 'messages', titre: 'Maryam vous a envoyé un message vocal', detail: '0:42', quand: 'Il y a 20 min', lien: '/enseignante/messages', action: 'Écouter' },
  { id: 'e-m2', categorie: 'messages', titre: 'Nour : « Je n’arrive pas à distinguer les deux madd… »', quand: 'Il y a 1 h', lien: '/enseignante/messages', action: 'Répondre' },
  { id: 'e-m3', categorie: 'messages', titre: 'Khadija : « Merci pour la fiche de révision ! »', quand: 'Ce matin', lien: '/enseignante/messages', action: 'Répondre' },
  { id: 'e-m4', categorie: 'messages', titre: 'Imane : « Est-ce qu’on peut décaler lundi à 19 h ? »', quand: 'Ce matin', lien: '/enseignante/messages', action: 'Répondre' },
  { id: 'e-i1', categorie: 'institut', titre: 'Réunion tajweed et équipe jeudi à 10 h', quand: 'Hier', lue: true }
]

export const categoriesEleve: Categorie[] = [
  { cle: 'rappels', nom: 'Rappels', couleur: '#6E2633' },
  { cle: 'devoirs', nom: 'Devoirs et cours', couleur: '#8A5A3C' },
  { cle: 'messages', nom: 'Messages', couleur: '#3F5A6B' },
  { cle: 'institut', nom: 'Institut', couleur: '#5E6B3A' }
]

export const notifsEleve: Notif[] = [
  { id: 'l-r1', categorie: 'rappels', titre: 'As salam aleyki Maryam, as-tu bien renseigné tes révisions aujourd’hui ?', quand: 'Aujourd’hui, 19 h 00', lien: '/eleve/suivi', action: 'Renseigner mon suivi' },
  { id: 'l-d1', categorie: 'devoirs', titre: 'Nouveaux devoirs pour lundi', detail: 'Réciter Al-Qalam, versets 1 à 15', quand: 'Hier', lien: '/eleve', action: 'Voir' },
  { id: 'l-d2', categorie: 'devoirs', titre: 'Ton prochain cours : lundi 14 à 18 h 00', quand: 'Hier', lien: '/eleve', action: 'Voir' },
  { id: 'l-m1', categorie: 'messages', titre: 'Moualima Amina t’a répondu', quand: 'Il y a 2 h', lien: '/eleve/messages', action: 'Lire' },
  { id: 'l-i1', categorie: 'institut', titre: 'Nouvelle ressource : Garder une intention pure', quand: 'Mardi', lien: '/eleve/ressources', action: 'Ouvrir', lue: true }
]
