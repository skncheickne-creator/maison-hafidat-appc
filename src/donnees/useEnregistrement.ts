// Confirmation d'enregistrement : « Enregistré » ne s'affiche qu'après la réponse positive du serveur.
// En cas d'échec, la modification reste sur l'appareil et un nouvel essai est fait automatiquement.

import { useState } from 'react'
import { enregistrerMaintenant } from './synchro'

export type EtatEnregistrement = '' | 'encours' | 'ok' | 'erreur'
export const LIBELLES_ENREGISTREMENT: Record<Exclude<EtatEnregistrement, ''>, string> = {
  encours: 'Enregistrement…',
  ok: 'Enregistré',
  erreur: 'L’enregistrement n’a pas abouti. Vérifiez la connexion : un nouvel essai est fait automatiquement.',
}

export function useEnregistrement() {
  const [etat, setEtat] = useState<EtatEnregistrement>('')
  const enregistrer = async (ecrireLocalement: () => void) => {
    setEtat('encours')
    ecrireLocalement()
    const ok = await enregistrerMaintenant()
    setEtat(ok ? 'ok' : 'erreur')
    if (ok) window.setTimeout(() => setEtat((e) => (e === 'ok' ? '' : e)), 2500)
    return ok
  }
  return { etat, enregistrer }
}
