// Notifications envoyées par le serveur à une personne précise (élève ou enseignante).
// Aujourd'hui : envoyées depuis l'administration (notifications de test, annonces) ; à l'étape C, aussi par les
// automatisations du serveur (rappel du soir, alertes). Chacune ne lit que les siennes (règle RLS).

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'

export interface NotifServeur {
  id: string
  pour: { type: 'eleve' | 'enseignante'; id: string }
  categorie: string
  titre: string
  detail?: string
  lien?: string
  action?: string
  creeLe: string // ISO
  test?: boolean
  image?: string
  couleur?: string
}

const CLE = 'mh-notifs-serveur'
const abonnes = new Set<() => void>()
let cache: Record<string, NotifServeur> | null = null
function lire() {
  if (cache) return cache
  try { cache = JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } catch { cache = {} }
  return cache!
}
function ecrire(d: Record<string, NotifServeur>) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireNotifsServeur = lire
export const injecterNotifsServeur = (d: Record<string, NotifServeur>) => ecrire(d)
export const ecouterNotifsServeur = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useNotifsServeur = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export function envoyerNotif(n: Omit<NotifServeur, 'id' | 'creeLe'>, idFixe?: string) {
  // Un identifiant fixe empêche tout doublon (le serveur ignore une notification déjà enregistrée).
  const id = idFixe ?? `n-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  ecrire({ ...lire(), [id]: { ...n, id, creeLe: new Date().toISOString() } })
  return id
}
