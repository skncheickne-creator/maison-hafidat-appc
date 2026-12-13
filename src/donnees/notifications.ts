import type { Categorie, Notif } from '../commun/Notifications'
import { demoOu } from '../auth/local'

// Notifications fictives de démonstration.

export const categoriesEnseignante: Categorie[] = [
  { cle: 'suivis', nom: 'Suivis à traiter', couleur: '#6E2633' },
  { cle: 'cours', nom: 'Cours', couleur: '#8A5A3C' },
  { cle: 'messages', nom: 'Messages', couleur: '#3F5A6B' },
  { cle: 'institut', nom: 'Institut', couleur: '#5E6B3A' }
]

const notifsEnseignante_DEMO: Notif[] = [
  { id: 'e-s1', categorie: 'suivis', titre: 'Maryam n’a pas renseigné son suivi quotidien du 9 décembre.', ilYaMin: 2170, lien: '/enseignante/messages/maryam', action: 'Écrire à Maryam', libelleLu: 'Suivi effectué' },
  { id: 'e-s2', categorie: 'suivis', titre: 'Safiya n’a pas renseigné son suivi quotidien du 10 décembre.', ilYaMin: 730, lien: '/enseignante/messages/safiya', action: 'Écrire à Safiya', libelleLu: 'Suivi effectué' },
  { id: 'e-c1', categorie: 'cours', titre: 'Cours avec Khadija à 10 h 00', detail: 'Révision · Juz ‘Amma', ilYaMin: 790, lien: '/enseignante/planning', action: 'Voir le planning' },
  { id: 'e-c2', categorie: 'cours', titre: 'Le cours d’Imane de 14 h 30 est reporté au lundi 14', ilYaMin: 840, lien: '/enseignante/planning', action: 'Voir le planning' },
  { id: 'e-c3', categorie: 'cours', titre: 'Cours avec Nour à 18 h 00', detail: 'Apprentissage · Al-Insan', ilYaMin: 850, lien: '/enseignante/planning', action: 'Voir le planning' },
  { id: 'e-m1', categorie: 'messages', titre: 'Maryam vous a envoyé un message vocal', detail: '0:42', ilYaMin: 20, lien: '/enseignante/messages/maryam', action: 'Écouter' },
  { id: 'e-m2', categorie: 'messages', titre: 'Nour : « Je n’arrive pas à distinguer les deux madd… »', ilYaMin: 60, lien: '/enseignante/messages/nour', action: 'Répondre' },
  { id: 'e-m3', categorie: 'messages', titre: 'Khadija : « Merci pour la fiche de révision ! »', ilYaMin: 600, lien: '/enseignante/messages/khadija', action: 'Répondre' },
  { id: 'e-m4', categorie: 'messages', titre: 'Imane : « Est-ce qu’on peut décaler lundi à 19 h ? »', ilYaMin: 620, lien: '/enseignante/messages/imane', action: 'Répondre' },
  // Plus de 2 jours : effacée automatiquement, elle n’apparaît plus.
  { id: 'e-old', categorie: 'institut', titre: 'Planning de décembre publié', ilYaMin: 3500 },
  { id: 'e-i1', categorie: 'institut', titre: 'Réunion tajweed et équipe jeudi à 10 h', ilYaMin: 1500, lue: true }
]

export const categoriesEleve: Categorie[] = [
  { cle: 'rappels', nom: 'Rappels', couleur: '#6E2633' },
  { cle: 'devoirs', nom: 'Devoirs et cours', couleur: '#8A5A3C' },
  { cle: 'messages', nom: 'Messages', couleur: '#3F5A6B' },
  { cle: 'institut', nom: 'Institut', couleur: '#5E6B3A' }
]

const notifsEleve_DEMO: Notif[] = [
  { id: 'l-r1', categorie: 'rappels', titre: 'As salam aleyki Maryam, as-tu bien renseigné tes révisions aujourd’hui ?', ilYaMin: 190, lien: '/eleve/suivi', action: 'Renseigner mon suivi' },
  { id: 'l-d1', categorie: 'devoirs', titre: 'Nouveaux devoirs pour lundi', detail: 'Réciter Al-Qalam, versets 1 à 15', ilYaMin: 1600, lien: '/eleve', action: 'Voir' },
  { id: 'l-d2', categorie: 'devoirs', titre: 'Ton prochain cours : lundi 14 à 18 h 00', ilYaMin: 1620, lien: '/eleve', action: 'Voir' },
  { id: 'l-m1', categorie: 'messages', titre: 'Moualima Amina t’a répondu', ilYaMin: 120, lien: '/eleve/messages/amina', action: 'Lire' },
  { id: 'l-i1', categorie: 'institut', titre: 'Nouvelle ressource : Garder une intention pure', ilYaMin: 2600, lien: '/eleve/ressources', action: 'Ouvrir', lue: true }
]

// En service réel, aucune donnée fictive.
export const notifsEnseignante = demoOu(notifsEnseignante_DEMO, [])
export const notifsEleve = demoOu(notifsEleve_DEMO, [])
