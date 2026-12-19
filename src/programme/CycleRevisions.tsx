// Tient le cycle hebdomadaire des révisions à jour automatiquement dans l'espace de l'élève (nouveaux acquis de
// Mon Coran repris au cycle suivant) et le jadid récent d'après l'apprentissage validé dans le suivi. N'affiche rien ; n'écrit que si les révisions à venir changent réellement.

import { useEffect } from 'react'
import { useProgression } from '../progression/store'
import { useSuivis } from '../suivi/store'
import { validationSuivi } from './contexte'
import { cycleRevisionsAJour, jadidAJour } from './reajuster'
import { enregistrerProgramme, useProgramme } from './store'

export default function CycleRevisions() {
  const p = useProgramme()
  const { memo } = useProgression()
  const suivis = useSuivis()
  useEffect(() => {
    // Révisions : nouveaux acquis au cycle suivant. Jadid : apprentissage réellement validé dans le suivi.
    const r = cycleRevisionsAJour(p, memo)
    const base = r ? { ...p, ...r } : p
    const j = jadidAJour(base, validationSuivi())
    if (r || j) enregistrerProgramme(j ?? r!)
  }, [p, memo, suivis])
  return null
}
