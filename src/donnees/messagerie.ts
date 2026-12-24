import { demoOu } from '../auth/local'
// Conversations fictives de démonstration.

/** Pièce jointe d'un message : photo, audio, message vocal, PDF ou autre document (stockage privé de la conversation). */
export type PieceMessage = { ref: string; nom: string; type: string; taille: number; duree?: number; vocal?: boolean }
export type Message = { de: 'moi' | 'autre'; texte: string; heure: string; vocal?: string; pieces?: PieceMessage[]; auteur?: string; le?: string }
export type Conversation = {
  id: string
  groupe: string // onglet de la liste (ex. « enseignantes », « eleves »)
  nom: string
  initiales: string
  apercu: string
  nonLus?: number
  messages: Message[]
  /** Date (ISO) du dernier message : la liste est triée du plus récent au plus ancien. */
  dernierLe?: string
}

const conversationsEnseignante_DEMO: Conversation[] = [
  {
    id: 'souad', groupe: 'enseignantes', nom: 'Moualima Souad', initiales: 'S', apercu: 'Concernant le prochain séminaire…', nonLus: 1,
    messages: [
      { de: 'autre', texte: 'As salam aleyki Amina ! Concernant le prochain séminaire de tajwid, tu peux préparer la partie sur les madd ?', heure: '18:02' }
    ]
  },
  {
    id: 'equipe', groupe: 'enseignantes', nom: 'Équipe pédagogique', initiales: 'MH', apercu: 'Informations et organisation',
    messages: [
      { de: 'autre', texte: 'Rappel : réunion tajweed et équipe jeudi à 10 h.', heure: 'Hier' },
      { de: 'autre', texte: 'Le support Maison Hafidat reste ouvert le lundi à 17 h pour vos questions.', heure: 'Hier' }
    ]
  },
  {
    id: 'maryam', groupe: 'eleves', nom: 'Maryam', initiales: 'M', apercu: 'Message vocal · 0:42', nonLus: 1,
    messages: [
      { de: 'moi', texte: 'As salam aleyki Maryam, j’ai vu ton commentaire sur Al-Mulk. Les hésitations au milieu sont normales à ce stade.', heure: '17:40' },
      { de: 'autre', texte: '', vocal: '0:42', heure: '21:52' }
    ]
  },
  {
    id: 'nour', groupe: 'eleves', nom: 'Nour', initiales: 'N', apercu: 'Je n’arrive pas à distinguer les deux madd…', nonLus: 1,
    messages: [{ de: 'autre', texte: 'Je n’arrive pas à distinguer les deux madd dans Al-Insan, verset 3. Tu pourrais me réexpliquer ?', heure: '21:10' }]
  },
  {
    id: 'khadija', groupe: 'eleves', nom: 'Khadija', initiales: 'K', apercu: 'Merci pour la fiche de révision !', nonLus: 1,
    messages: [
      { de: 'moi', texte: 'Voici ta fiche de révision pour la semaine, in shaa Allah.', heure: '08:30' },
      { de: 'autre', texte: 'Merci pour la fiche de révision !', heure: '09:15' }
    ]
  },
  {
    id: 'imane', groupe: 'eleves', nom: 'Imane', initiales: 'I', apercu: 'Est-ce qu’on peut décaler lundi à 19 h ?', nonLus: 1,
    messages: [{ de: 'autre', texte: 'Est-ce qu’on peut décaler lundi à 19 h ?', heure: '10:02' }]
  },
  {
    id: 'safiya', groupe: 'eleves', nom: 'Safiya', initiales: 'S', apercu: 'D’accord, je reprends demain.',
    messages: [
      { de: 'moi', texte: 'Tout va bien Safiya ? Je n’ai pas vu ton suivi hier.', heure: 'Hier' },
      { de: 'autre', texte: 'D’accord, je reprends demain.', heure: 'Hier' }
    ]
  }
]

const conversationsEleve_DEMO: Conversation[] = [
  {
    id: 'amina', groupe: 'enseignantes', nom: 'Moualima Amina', initiales: 'A', apercu: 'Répète ce passage trois fois de suite…', nonLus: 1,
    messages: [
      { de: 'autre', texte: 'As salam aleyki Maryam, j’ai vu ton commentaire sur Al-Mulk. Les hésitations au milieu sont normales à ce stade.', heure: '17:40' },
      { de: 'moi', texte: 'Wa aleyki salam ! Oui, surtout autour du verset 20.', heure: '18:05' },
      { de: 'autre', texte: 'Répète ce passage trois fois de suite avant ta révision, et on regarde ensemble lundi in shaa Allah.', heure: '20:12' }
    ]
  },
  {
    id: 'equipe', groupe: 'enseignantes', nom: 'Équipe pédagogique', initiales: 'MH', apercu: 'Informations et organisation',
    messages: [{ de: 'autre', texte: 'Cercle de tajwid jeudi à 10 h, ouvert à toutes les élèves.', heure: 'Mardi' }]
  }
]

// En service réel, aucune donnée fictive.
export const conversationsEnseignante = demoOu(conversationsEnseignante_DEMO, [])
export const conversationsEleve = demoOu(conversationsEleve_DEMO, [])
