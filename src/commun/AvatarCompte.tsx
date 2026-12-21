// Avatar de référence d'une personne, retrouvé à partir de son véritable identifiant à chaque affichage :
// « eleve:<dossier> », « enseignante:<dossier> » (identifiants de la messagerie), ou un identifiant de dossier seul.
// Le profil à jour (avatar illustré ou photo) est lu dans les magasins synchronisés : une modification faite par la
// personne apparaît partout, sans image gardée en double. La direction garde son emblème bordeaux.

import AvatarFemme, { avatars, type StyleAvatar } from './AvatarFemme'
import AvatarPerso from './AvatarPerso'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'

export function useProfilAvatar(id: string | undefined): { avatar: string; photo?: string; prenom: string } | null {
  const { eleves } = useProfils(); const { enseignantes } = useEquipe()
  if (!id || id === 'direction') return null
  const [type, cle] = id.includes(':') ? id.split(':') : ['', id]
  if (type === 'eleve') return eleves[cle] ?? null
  if (type === 'enseignante') return enseignantes[cle] ?? null
  return enseignantes[cle] ?? eleves[cle] ?? null
}

export default function AvatarCompte({ id, taille, label = '', repli }: { id: string | undefined; taille: number; label?: string; repli?: StyleAvatar }) {
  const p = useProfilAvatar(id)
  if (p) return <AvatarPerso p={p} taille={taille} label={label} />
  return <AvatarFemme style={id === 'direction' ? avatars.bordeaux : repli ?? avatars.sable} taille={taille} label={label} />
}
