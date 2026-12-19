// Contexte réel de l'élève ouverte pour la génération : acquis de Mon Coran et apprentissage validé dans son suivi.

import { lireCible } from '../donnees/cible'
import { progressionActuelle } from '../progression/store'
import { lireSuivis, suiviDe } from '../suivi/store'
import { contexteDe, type Validation } from './reajuster'

export const contexteEleve = () => contexteDe(progressionActuelle().memo)

/** Tâche validée par l'élève : « fait » pour cette tâche (ou, à défaut, pour l'apprentissage du jour) dans son suivi. */
export function validationSuivi(eleve = lireCible()): Validation {
  const d = lireSuivis()
  return (t) => {
    const s = suiviDe(eleve, t.date, d)
    if (!s) return false
    return (s.taches?.[t.id] ?? (t.cat === 'apprentissage' ? s.apprentissage : s.revision)) === 'fait'
  }
}
