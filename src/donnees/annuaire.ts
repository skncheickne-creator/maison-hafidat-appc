import { avatars, type StyleAvatar } from '../commun/AvatarFemme'

// Annuaire fictif de l’équipe (directrice et enseignantes), pour la démonstration.
export type Contact = { id: string; prenom: string; nom: string; role: string; avatar: StyleAvatar }

export const annuaireEquipe: Contact[] = [
  { id: 'direction', prenom: 'Directrice', nom: 'Direction Maison Hafidat', role: 'Directrice de l’institut', avatar: avatars.bordeaux },
  { id: 'souad', prenom: 'Souad', nom: 'Moualima Souad', role: 'Enseignante', avatar: avatars.terre },
  { id: 'nadia', prenom: 'Nadia', nom: 'Moualima Nadia', role: 'Enseignante', avatar: avatars.olive },
  { id: 'hafsa', prenom: 'Hafsa', nom: 'Moualima Hafsa', role: 'Enseignante', avatar: avatars.sable }
]

// Contacts déjà ajoutés au départ de la démonstration (un compte neuf commence sans aucun contact).
export const contactsDeDepart = ['souad', 'direction']

// Côté élève : elle ne peut écrire qu’à son enseignante et à la directrice.
export const annuaireEleve: Contact[] = [
  { id: 'direction', prenom: 'Directrice', nom: 'Direction Maison Hafidat', role: 'Directrice de l’institut', avatar: avatars.bordeaux },
  { id: 'amina', prenom: 'Amina', nom: 'Moualima Amina', role: 'Ton enseignante', avatar: avatars.terre }
]
export const contactsDeDepartEleve = ['amina']
