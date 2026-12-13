import { avatars, type StyleAvatar } from '../commun/AvatarFemme'
import { demoOu } from '../auth/local'

// Annuaire fictif de l’équipe (directrice et enseignantes), pour la démonstration.
export type Contact = { id: string; prenom: string; nom: string; role: string; avatar: StyleAvatar }

const annuaireEquipe_DEMO: Contact[] = [
  { id: 'direction', prenom: 'Directrice', nom: 'Direction Maison Hafidat', role: 'Directrice de l’institut', avatar: avatars.bordeaux },
  { id: 'souad', prenom: 'Souad', nom: 'Moualima Souad', role: 'Enseignante', avatar: avatars.terre },
  { id: 'nadia', prenom: 'Nadia', nom: 'Moualima Nadia', role: 'Enseignante', avatar: avatars.olive },
  { id: 'hafsa', prenom: 'Hafsa', nom: 'Moualima Hafsa', role: 'Enseignante', avatar: avatars.sable }
]

// Contacts déjà ajoutés au départ de la démonstration (un compte neuf commence sans aucun contact).
const contactsDeDepart_DEMO = ['souad', 'direction']

// Côté élève : elle ne peut écrire qu’à son enseignante et à la directrice.
const annuaireEleve_DEMO: Contact[] = [
  { id: 'direction', prenom: 'Directrice', nom: 'Direction Maison Hafidat', role: 'Directrice de l’institut', avatar: avatars.bordeaux },
  { id: 'amina', prenom: 'Amina', nom: 'Moualima Amina', role: 'Ton enseignante', avatar: avatars.terre }
]
const contactsDeDepartEleve_DEMO = ['amina']

// En service réel, aucune donnée fictive.
export const annuaireEquipe = demoOu(annuaireEquipe_DEMO, annuaireEquipe_DEMO.filter((c) => c.id === 'direction'))
export const contactsDeDepart = demoOu(contactsDeDepart_DEMO, [])
export const annuaireEleve = demoOu(annuaireEleve_DEMO, annuaireEleve_DEMO.filter((c) => c.id === 'direction'))
export const contactsDeDepartEleve = demoOu(contactsDeDepartEleve_DEMO, [])
