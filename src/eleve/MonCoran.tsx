import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Tracker from '../progression/Tracker'
import VueProgramme from '../programme/VueProgramme'

export default function MonCoran() {
  const location = useLocation()
  const naviguer = useNavigate()
  const [onglet, setOnglet] = useState<'programme' | 'progression' | 'historique' | 'cours'>(() => {
    const o = new URLSearchParams(location.search).get('onglet')
    return o === 'progression' || o === 'historique' || o === 'cours' ? o : 'programme'
  })
  return (
    <div className="ecran">
      <h1 className="titre-page">Mon Coran</h1>
      <div className="sous-onglets" role="tablist">
        {([['programme', 'Programme'], ['progression', 'Progression'], ['historique', 'Historique'], ['cours', 'Cours']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={onglet === k} className={onglet === k ? 'active' : ''} onClick={() => { setOnglet(k); naviguer(k === 'programme' ? '/eleve/coran' : `/eleve/coran?onglet=${k}`, { replace: true }) }}>{l}</button>
        ))}
      </div>
      {onglet === 'programme' && <VueProgramme />}
      {onglet === 'progression' && <Tracker base="/eleve/coran" />}
      {(onglet === 'historique' || onglet === 'cours') && (
        <p className="discret" style={{ marginTop: 24, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>
          {onglet === 'historique' ? 'Le calendrier de tes suivis arrive en phase 1.' : 'Tes fiches de cours, points à travailler et évaluations arrivent en phase 2.'}
        </p>
      )}
    </div>
  )
}
