// Messagerie partagée (Supabase, collection « message »).
// Chaque message porte la liste des membres de sa conversation : « direction » (l'administration),
// « eleve:<dossier> » ou « enseignante:<dossier> ». Le serveur ne laisse lire un message qu'à ses membres :
// l'administration ne voit pas les échanges entre une élève et son enseignante, et inversement.

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'
import { lireSession } from '../auth/session'
import type { PieceMessage } from '../donnees/messagerie'

export interface MessageServeur {
  id: string
  conv: string        // « a|b » pour deux personnes, « groupe:… » pour un groupe
  membres: string[]
  de: string
  texte: string
  envoyeLe: string    // ISO
  nomGroupe?: string
  pieces?: PieceMessage[]
}

const CLE = 'mh-messages'
const abonnes = new Set<() => void>()
let cache: Record<string, MessageServeur> | null = null
const lire = () => { if (cache) return cache; try { cache = JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } catch { cache = {} } return cache! }
function ecrire(d: Record<string, MessageServeur>) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireMessages = lire
export const injecterMessages = (d: Record<string, MessageServeur>) => ecrire(d)
export const ecouterMessages = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useMessages = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

/** Ma place dans les conversations. */
export function maPartie(): string {
  const c = lireSession().compte
  if (!c) return ''
  return c.role === 'admin' ? 'direction' : `${c.role}:${c.dossier ?? ''}`
}
export const cleConversation = (a: string, b: string) => [a, b].sort().join('|')

export function envoyerMessage(conv: string, membres: string[], texte: string, nomGroupe?: string, pieces?: PieceMessage[]) {
  const id = `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  ecrire({ ...lire(), [id]: { id, conv, membres, de: maPartie(), texte, envoyeLe: new Date().toISOString(), ...(nomGroupe ? { nomGroupe } : {}), ...(pieces?.length ? { pieces } : {}) } })
}

/** Dossier de stockage des pièces jointes d'une conversation (seuls ses membres peuvent les ouvrir). */
export const dossierConversation = (conv: string) => `conversation/${conv.replace(/:/g, '~').replace(/\|/g, '__')}`
/** Aperçu d'un message dans la liste des conversations. */
export const apercuMessage = (texte: string, pieces?: PieceMessage[]) => texte.replace(/\s+/g, ' ').trim() || (!pieces?.length ? '' : pieces[0].vocal ? 'Message vocal' : pieces[0].type.startsWith('image/') ? 'Photo' : pieces[0].type.startsWith('audio/') ? 'Audio' : pieces[0].type === 'application/pdf' ? 'Document PDF' : 'Pièce jointe')

/* ---------- Messages lus (gardé sur l'appareil) ---------- */

const CLE_LUS = 'mh-messages-lus'
const abonnesLus = new Set<() => void>()
let lus: Record<string, string> | null = null
const lireLus = () => { if (lus) return lus; try { lus = JSON.parse(localStorage.getItem(cleLocale(CLE_LUS)) ?? '{}') } catch { lus = {} } return lus! }
export function marquerConversationLue(conv: string) {
  const l = lireLus()
  const maintenant = new Date().toISOString()
  if (l[conv] && l[conv] >= maintenant) return
  lus = { ...l, [conv]: maintenant }
  try { localStorage.setItem(cleLocale(CLE_LUS), JSON.stringify(lus)) } catch { /* stockage indisponible */ }
  abonnesLus.forEach((f) => f())
}
export const useLus = () => useSyncExternalStore((f) => { abonnesLus.add(f); return () => abonnesLus.delete(f) }, lireLus, lireLus)
