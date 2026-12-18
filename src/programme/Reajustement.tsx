// Proposition de réajustement d'un programme existant quand la progression réelle (« Mon Coran ») a changé :
// apprentissage prévu sur des passages déjà mémorisés, ou acquis absents des révisions.
// Rien n'est modifié sans validation ; le passé et les modifications manuelles sont conservés.

import { useMemo, useState } from 'react'
import { useProgression } from '../progression/store'
import { aujourdhuiIso, dateAbregee } from './moteur'
import { analyserProgramme, reajusterProgramme } from './reajuster'
import { enregistrerProgramme, useProgramme } from './store'

export default function BandeauReajustement({ qui, prenom }: { qui: 'eleve' | 'enseignante'; prenom?: string }) {
  const p = useProgramme()
  const { memo } = useProgression()
  const aujourdhui = aujourdhuiIso()
  const a = useMemo(() => analyserProgramme(p, memo, aujourdhui), [p, memo, aujourdhui])
  const [apprentissage, setApprentissage] = useState(true)
  const [revision, setRevision] = useState(true)
  const [ferme, setFerme] = useState(false)
  const [fait, setFait] = useState('')
  const tu = qui === 'eleve'
  if (fait) return <p role="status" className="reaj-fait">{fait}</p>
  if (!a.aReajuster || ferme || p.source === 'demo') return null
  const exemples = a.apprentissageSurAcquis.slice(0, 2).map((t) => `${t.titre} (${t.detail.split(' · ')[0]}) le ${dateAbregee(t.date).replace(/\.$/, '')}`)
  const appliquer = () => {
    const nouveau = reajusterProgramme(p, memo, { apprentissage: apprentissage && a.apprentissageSurAcquis.length > 0, revision: revision && a.pagesHorsRevision > 0 }, aujourdhui)
    enregistrerProgramme(nouveau)
    setFait(`${tu ? 'Ton' : 'Son'} programme est réajusté à partir d’aujourd’hui. Les jours passés et les modifications faites à la main n’ont pas changé.`)
  }
  return (
    <section className="reaj" aria-label="Réajuster le programme">
      <p className="reaj-titre">{tu ? 'Ton programme peut être mis à jour' : `Le programme de ${prenom ?? 'cette élève'} peut être mis à jour`}</p>
      <p className="reaj-texte">D’après {tu ? 'ta progression' : 'sa progression'} dans Mon Coran :</p>
      <div className="reaj-options">
        {a.apprentissageSurAcquis.length > 0 && (
          <label className="reaj-option">
            <input type="checkbox" checked={apprentissage} onChange={(e) => setApprentissage(e.target.checked)} />
            <span><strong>{a.apprentissageSurAcquis.length} jour{a.apprentissageSurAcquis.length > 1 ? 's' : ''} d’apprentissage</strong> port{a.apprentissageSurAcquis.length > 1 ? 'ent' : 'e'} sur des passages déjà mémorisés{exemples.length ? `, par exemple ${exemples.join(' et ')}` : ''}. Ils seront remplacés par la suite du parcours, au prochain passage non mémorisé.</span>
          </label>
        )}
        {a.pagesHorsRevision > 0 && (
          <label className="reaj-option">
            <input type="checkbox" checked={revision} onChange={(e) => setRevision(e.target.checked)} />
            <span><strong>{a.pagesHorsRevision} page{a.pagesHorsRevision > 1 ? 's' : ''} mémorisée{a.pagesHorsRevision > 1 ? 's' : ''}</strong> ne {a.pagesHorsRevision > 1 ? 'sont' : 'est'} pas dans les révisions. Les révisions reprendront tous les acquis de Mon Coran, et suivront désormais {tu ? 'tes' : 'ses'} nouveaux acquis automatiquement.</span>
          </label>
        )}
      </div>
      <p className="reaj-note">Un passage connu à réapprendre ? Indique-le dans la tâche d’apprentissage ({tu ? '« Modifier mon programme »' : 'depuis son programme'}), ou marque-le « en cours d’apprentissage » dans Mon Coran.</p>
      <div className="reaj-boutons">
        <button type="button" className="bouton" disabled={!apprentissage && !revision} onClick={appliquer}>Réajuster à partir d’aujourd’hui</button>
        <button type="button" className="reaj-plus-tard" onClick={() => setFerme(true)}>Plus tard</button>
      </div>
    </section>
  )
}
