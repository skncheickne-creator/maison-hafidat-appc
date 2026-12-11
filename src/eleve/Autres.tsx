import { Link } from 'react-router-dom'
import { Avatar } from '../commun/Icones'
import { eleve, ressources } from '../donnees/demo'

export function Ressources() {
  return (
    <div className="ecran">
      <h1 className="titre-page">Ressources</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 14 }}>Les supports préparés pour t’accompagner dans ton apprentissage.</p>
      <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
        {ressources.map((r) => (
          <div key={r.titre}>
            <div style={{ aspectRatio: '3 / 4', borderRadius: 10, background: r.fond, padding: 14, display: 'flex', alignItems: 'flex-end' }}>
              <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600, lineHeight: 1.1, color: r.encre }}>{r.titre}</p>
            </div>
            <p className="discret" style={{ margin: '6px 0 0', fontSize: 12 }}>{r.theme} · PDF</p>
          </div>
        ))}
      </div>
      <p style={{ marginTop: 24, fontSize: 12, color: 'var(--bordeaux)' }}>Ces ressources sont réservées aux élèves de Maison Hafidat. Merci de ne pas les partager.</p>
    </div>
  )
}

export function Messages() {
  const bulle = (texte: string, moi: boolean) => (
    <div style={{ alignSelf: moi ? 'flex-end' : 'flex-start', maxWidth: '80%', background: moi ? 'var(--bordeaux)' : 'var(--beige-clair)', color: moi ? 'var(--beige)' : 'var(--encre)', border: moi ? 'none' : '1px solid var(--sable)', borderRadius: 16, padding: '10px 14px', fontSize: 14.5, lineHeight: 1.45 }}>{texte}</div>
  )
  return (
    <div className="ecran">
      <h1 className="titre-page">{eleve.moualima}</h1>
      <p className="discret" style={{ margin: '4px 0 0', fontSize: 12.5 }}>Messagerie privée</p>
      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {bulle('As salam aleyki Maryam, j’ai vu ton commentaire sur Al-Mulk. Les hésitations au milieu sont normales à ce stade.', false)}
        {bulle('Wa aleyki salam ! Oui, surtout autour du verset 20.', true)}
        {bulle('Répète ce passage trois fois de suite avant ta révision, et on regarde ensemble lundi in shaa Allah.', false)}
      </div>
      <p className="discret" style={{ marginTop: 24, fontSize: 13 }}>Messages vocaux, images et documents : en phase 3.</p>
    </div>
  )
}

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
