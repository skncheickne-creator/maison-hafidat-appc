// Élève « ouverte » : celle dont le programme et la progression sont affichés.
// Pour une élève, c'est elle-même ; pour une enseignante ou l'administration, l'élève choisie dans l'adresse.

import { moiId } from '../auth/session'

let cible = ''
const abonnes = new Set<() => void>()

export const lireCible = () => cible || moiId('maryam')
export const ecouterCible = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }

/** Change l'élève ouverte (appelé pendant l'affichage d'une page d'élève). */
export function definirCible(id: string) {
  if (id === cible) return
  cible = id
  queueMicrotask(() => abonnes.forEach((f) => f()))
}
