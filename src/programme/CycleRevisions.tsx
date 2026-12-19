// Tient le cycle hebdomadaire des révisions à jour automatiquement dans l'espace de l'élève (nouveaux acquis de
// Mon Coran repris au cycle suivant). N'affiche rien ; n'écrit que si les révisions à venir changent réellement.

import { useEffect } from 'react'
import { useProgression } from '../progression/store'
import { cycleRevisionsAJour } from './reajuster'
import { enregistrerProgramme, useProgramme } from './store'

export default function CycleRevisions() {
  const p = useProgramme()
  const { memo } = useProgression()
  useEffect(() => {
    const n = cycleRevisionsAJour(p, memo)
    if (n) enregistrerProgramme(n)
  }, [p, memo])
  return null
}
