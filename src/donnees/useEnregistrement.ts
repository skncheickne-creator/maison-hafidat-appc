// Confirmation d'enregistrement : « Enregistré » ne s'affiche qu'après la réponse positive du serveur.
// En cas d'échec, la modification reste sur l'appareil, la cause est indiquée et un nouvel essai est fait automatiquement.

import { useState } from 'react'
import { envoyerMaintenant } from './synchro'

export type EtatEnregistrement = '' | 'encours' | 'ok' | 'erreur'
export const LIBELLES_ENREGISTREMENT: Record<Exclude<EtatEnregistrement, ''>, string> = {
  encours: 'Enregistrement…',
  ok: 'Enregistré',
  erreur: 'L’enregistrement n’a pas abouti. La modification est gardée sur cet appareil et un nouvel essai est fait automatiquement.',
}

/** Traduit la réponse du serveur en une explication compréhensible. */
export function expliquerRefus(detail?: string): string {
  const d = (detail ?? '').toLowerCase()
  if (!d) return ''
  if (d === 'session' || d.includes('jwt') || d.includes('expired') || d.includes('401')) return 'Votre connexion a expiré : déconnectez-vous puis reconnectez-vous, et refaites la modification.'
  if (d === 'non-demarree') return 'Les données ne se sont pas chargées à l’ouverture : fermez complètement l’application puis rouvrez-la.'
  if (d.includes('failed to fetch') || d.includes('network') || d.includes('load failed')) return 'Pas de connexion Internet au moment de l’envoi.'
  if (d.includes('row-level security') || d.includes('row level security') || d.includes('permission denied')) return 'Le serveur refuse cette modification pour ce compte (règles d’accès).'
  if (d.includes('recursion')) return 'Une règle d’accès de la base est à corriger (script SQL).'
  return ''
}

export function useEnregistrement(collections?: string[]) {
  const [etat, setEtat] = useState<EtatEnregistrement>('')
  const [detail, setDetail] = useState('')
  const enregistrer = async (ecrireLocalement: () => void) => {
    setEtat('encours'); setDetail('')
    ecrireLocalement()
    const r = await envoyerMaintenant(collections)
    setEtat(r.ok ? 'ok' : 'erreur')
    if (!r.ok) { const clair = expliquerRefus(r.detail); setDetail(clair || (r.detail ? `Réponse du serveur : ${r.detail}` : '')) }
    if (r.ok) window.setTimeout(() => setEtat((e) => (e === 'ok' ? '' : e)), 2500)
    return r.ok
  }
  return { etat, detail, enregistrer }
}
