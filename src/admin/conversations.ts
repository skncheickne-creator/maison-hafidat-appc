// Conversations fictives de l'administration (démonstration).
import type { Conversation } from '../donnees/messagerie'
import { demoOu } from '../auth/local'

const conversationsAdmin_DEMO: Conversation[] = [
  { id: 'salma', groupe: 'eleves', nom: 'Salma Idrissi', initiales: 'S', apercu: 'Je n’ai pas encore reçu mon invitation…', nonLus: 1,
    messages: [{ de: 'autre', texte: 'Assalamou ‘aleykoum, je me suis inscrite mardi mais je n’ai pas encore reçu mon invitation. Est-ce normal ?', heure: '09:14' }] },
  { id: 'lina', groupe: 'eleves', nom: 'Lina Rahmani', initiales: 'L', apercu: 'Merci pour l’échéancier !',
    messages: [{ de: 'moi', texte: 'Wa ‘aleykoum salam Lina, c’est noté pour l’échéancier en deux fois.', heure: 'Hier' }, { de: 'autre', texte: 'Merci pour l’échéancier !', heure: 'Hier' }] },
  { id: 'souad', groupe: 'enseignantes', nom: 'Moualima Souad', initiales: 'S', apercu: 'Hawa était absente lundi.', nonLus: 1,
    messages: [{ de: 'autre', texte: 'Pour information, Hawa était absente lundi sans prévenir. Je lui ai écrit.', heure: '08:02' }] },
  { id: 'amina', groupe: 'enseignantes', nom: 'Moualima Amina', initiales: 'A', apercu: 'D’accord pour la réunion du 17.',
    messages: [{ de: 'autre', texte: 'D’accord pour la réunion du 17.', heure: 'Mar.' }] },
  { id: 'equipe', groupe: 'groupes', nom: 'Équipe pédagogique', initiales: 'MH', apercu: 'Rappel : réunion jeudi à 10 h.',
    messages: [{ de: 'moi', texte: 'Rappel : réunion tajwid et équipe jeudi à 10 h.', heure: 'Lun.' }] },
]

// En service réel, aucune donnée fictive.
export const conversationsAdmin = demoOu(conversationsAdmin_DEMO, [])
