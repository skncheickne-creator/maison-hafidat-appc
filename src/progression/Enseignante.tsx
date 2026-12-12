// Accès enseignante à la progression d'une élève (démonstration : Maryam).
// L'enseignante voit et met à jour exactement les mêmes données que l'élève.

import { Link } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { eleve } from '../donnees/demo'
import Tracker from './Tracker'

export function ListeEleves() {
  return (
    <div className="ecran">
      <h1 className="titre-page">Mes élèves</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>La fiche complète de chaque élève arrive en phase 2. Sa progression et ses fiches de suivi sont déjà consultables et modifiables.</p>
      <ul className="liste" style={{ marginTop: 18 }}>
        <li>
          <Link to="/enseignante/eleves/maryam" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none', color: 'var(--encre)' }}>
            <span><span style={{ fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{eleve.prenom}</span><span className="discret" style={{ display: 'block', fontSize: 12.5 }}>Voir et mettre à jour sa progression</span></span>
            <span aria-hidden="true" style={{ color: 'var(--bordeaux)' }}>›</span>
          </Link>
        </li>
        <li>
          <Link to="/enseignante/eleves/maryam/fiches" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none', color: 'var(--encre)' }}>
            <span><span style={{ fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{eleve.prenom}</span><span className="discret" style={{ display: 'block', fontSize: 12.5 }}>Fiches de suivi et points à retravailler</span></span>
            <span aria-hidden="true" style={{ color: 'var(--bordeaux)' }}>›</span>
          </Link>
        </li>
      </ul>
    </div>
  )
}

export function ProgressionEleve() {
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to="/enseignante/eleves" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p className="etiquette" style={{ margin: 0 }}>Mes élèves</p>
      </header>
      <h1 className="titre-page">Progression de {eleve.prenom}</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>Vos mises à jour apparaissent aussitôt chez {eleve.prenom}, avec votre nom.</p>
      <Tracker base="/enseignante/eleves/maryam" />
    </div>
  )
}
