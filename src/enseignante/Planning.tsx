// Espace enseignante › Mon planning : les cours de ses élèves, par jour, semaine ou mois.
// Elle renseigne le statut de chaque cours, reporte, planifie les rattrapages et peut changer le lien d'un cours.

import { useCallback, useMemo } from 'react'
import Calendrier from '../planning/Calendrier'
import { useMesEleves } from '../donnees/mesEleves'
import { useEquipe } from '../profil/equipe'
import { moiId } from '../auth/session'
import { useCours } from '../cours/store'

export default function PlanningEnseignante() {
  const mesEleves = useMesEleves()
  const moi = useEquipe().enseignantes[moiId('amina')]
  const ids = useMemo(() => new Set(mesEleves.map((e) => e.id)), [mesEleves])
  const garder = useCallback((e: string) => ids.has(e), [ids])
  const { fiches } = useCours()
  const liens = useCallback((e: string, jour: string) => {
    const b = `/enseignante/eleves/${e}`
    const existe = fiches.find((f) => f.eleve === e && f.date === jour)
    return { eleve: b, ficheCours: `${b}/fiches/nouvelle?date=${jour}`, ficheExistante: existe ? `${b}/fiches/${existe.id}` : undefined, devoir: `${b}/devoirs/nouveau`, points: existe ? `${b}/fiches/${existe.id}#points` : `${b}/fiches/nouvelle?date=${jour}#points`, programme: b }
  }, [fiches])
  const nom = useCallback((id: string) => { const e = mesEleves.find((x) => x.id === id); return e ? `${e.prenom} ${e.nom}` : 'Élève' }, [mesEleves])
  return (
    <div className="ecran" style={{ maxWidth: 1100 }}>
      <h1 className="titre-page" style={{ fontSize: 30 }}>Mon planning</h1>
      <p className="discret" style={{ margin: '4px 0 18px', fontSize: 13.5 }}>Touchez un cours pour le rejoindre, remplir la fiche de cours, donner un devoir, le reporter ou organiser un rattrapage.</p>
      <Calendrier garder={garder} nomEleve={nom} liens={liens} par={moi ? `Moualima ${moi.prenom}` : 'Enseignante'} />
      {!mesEleves.length && <p className="discret" style={{ fontSize: 13 }}>Aucune élève ne vous est encore attribuée.</p>}
    </div>
  )
}
