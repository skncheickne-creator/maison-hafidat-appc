import { Link } from 'react-router-dom'
import { Avatar } from '../commun/Icones'
import { eleve } from '../donnees/demo'

export function Profil() {
  return (
    <div className="ecran">
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Avatar taille={64} />
        <div>
          <h1 className="titre-page" style={{ fontSize: 28 }}>{eleve.prenom} D.</h1>
          <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>Élève de {eleve.moualima}</p>
        </div>
      </div>
      <ul className="liste" style={{ marginTop: 24 }}>
        <li style={{ display: 'flex', justifyContent: 'space-between' }}><span>Formule</span><span className="discret">Trimestrielle</span></li>
        <li style={{ display: 'flex', justifyContent: 'space-between' }}><span>Renouvellement</span><span className="discret">1er mars</span></li>
        <li style={{ display: 'flex', justifyContent: 'space-between' }}><span>Statut du paiement</span><span style={{ color: 'var(--olive)', fontWeight: 700 }}>À jour</span></li>
        <li>Contrat et engagement</li>
        <li style={{ display: 'flex', justifyContent: 'space-between' }}><span>Mon binôme</span><span className="discret">Safiya</span></li>
        <li>Notifications</li>
        <li>Choisir mon avatar</li>
      </ul>
      <Link to="/" className="bouton-contour" style={{ marginTop: 24 }}>Se déconnecter</Link>
    </div>
  )
}
