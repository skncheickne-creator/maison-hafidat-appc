// Clés de stockage sur l'appareil. En service réel, chaque personne a ses propres clés :
// deux comptes utilisés sur le même appareil ne voient jamais les données l'une de l'autre.

import { authConfiguree } from './client'
import { lireSession } from './session'

export const MODE_REEL = authConfiguree

export function cleLocale(base: string) {
  if (!MODE_REEL) return base
  return `${base}:${lireSession().session?.user.id ?? 'anonyme'}`
}

/** En service réel, les données fictives sont remplacées par cette valeur (vide). */
export const demoOu = <T,>(demo: T, vide: T): T => (MODE_REEL ? vide : demo)
