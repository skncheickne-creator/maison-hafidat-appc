// Avatar illustré ou photo personnelle (élève comme enseignante).

import { useUrl } from '../ressources/fichiers'
import AvatarFemme, { avatars, avatarsEnseignante } from './AvatarFemme'

export default function AvatarPerso({ p, taille, label }: { p: { avatar: string; photo?: string; prenom: string }; taille: number; label?: string }) {
  const url = useUrl(p.photo)
  const nom = label ?? `Avatar de ${p.prenom}`
  if (p.photo && url) return <img src={url} alt={label === '' ? '' : `Photo de ${p.prenom}`} width={taille} height={taille} style={{ width: taille, height: taille, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, display: 'block' }} />
  return <AvatarFemme style={(avatarsEnseignante as Record<string, typeof avatars.sable>)[p.avatar] ?? avatars[p.avatar] ?? avatars.sable} taille={taille} label={nom} />
}

/** Recadre la photo en carré au centre et la réduit (512 px) avant de l'enregistrer. */
export async function preparerPhoto(f: File): Promise<File> {
  const img = await createImageBitmap(f)
  const cote = Math.min(img.width, img.height)
  const sortie = Math.min(512, cote)
  const c = document.createElement('canvas')
  c.width = c.height = sortie
  c.getContext('2d')!.drawImage(img, (img.width - cote) / 2, (img.height - cote) / 2, cote, cote, 0, 0, sortie, sortie)
  img.close()
  const blob = await new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('image'))), 'image/jpeg', 0.86))
  return new File([blob], 'photo-profil.jpg', { type: 'image/jpeg' })
}
