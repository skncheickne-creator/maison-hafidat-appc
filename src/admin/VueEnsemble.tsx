import { Link } from 'react-router-dom'

const chiffres = [
  ['38', 'élèves actives'],
  ['81 %', 'suivis renseignés cette semaine'],
  ['3', 'suivis non traités par une enseignante'],
  ['4', 'abonnements à renouveler avant le 31']
]

const suivis = [
  ['Maryam', 'Moualima Amina', '9 décembre', 'en retard de 24 h', '#F0D4CB', '#5A1E29'],
  ['Hawa', 'Moualima Souad', '9 décembre', 'en retard de 24 h', '#F0D4CB', '#5A1E29'],
  ['Safiya', 'Moualima Amina', '10 décembre', 'en attente', '#EBD7BC', '#4A3527'],
  ['Lina', 'Moualima Souad', '8 décembre', 'traité le 9 décembre', '#DDE5D0', '#2F3A1E']
]

export default function VueEnsemble() {
  return (
    <div className="admin">
      <aside>
        <p style={{ margin: '0 0 28px', fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600, color: 'var(--beige)' }}>Maison Hafidat</p>
        <nav aria-label="Administration" style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14 }}>
          {['Vue d’ensemble', 'Personnes', 'Pédagogie', 'Abonnements', 'Contenus', 'Messages automatiques', 'Réglages'].map((r, k) => (
            <a key={r} href="#" onClick={(e) => e.preventDefault()} style={{ padding: '10px 12px', borderRadius: 8, textDecoration: 'none', color: k === 0 ? 'var(--beige)' : '#F0DCC2', background: k === 0 ? 'rgba(255,240,220,0.12)' : 'transparent', fontWeight: k === 0 ? 700 : 400 }}>{r}</a>
          ))}
          <Link to="/" style={{ padding: '10px 12px', marginTop: 16, color: '#F0DCC2', fontSize: 13 }}>Quitter la démo</Link>
        </nav>
      </aside>
      <main>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
          <div>
            <p className="discret" style={{ margin: 0, fontSize: 13 }}>Vue d’ensemble</p>
            <h1 className="titre-page" style={{ fontSize: 38 }}>La situation de l’institut</h1>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="bouton" style={{ height: 44, fontSize: 13.5 }}>Ajouter une élève</button>
            <button type="button" className="bouton-contour">Publier une ressource</button>
            <button type="button" className="bouton-contour">Nouvelle annonce</button>
          </div>
        </div>

        <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', borderTop: '1px solid var(--sable-fonce)', borderBottom: '1px solid var(--sable-fonce)' }}>
          {chiffres.map(([n, l], k) => (
            <div key={l} style={{ flex: '1 1 160px', padding: '18px 16px', borderLeft: k ? '1px solid var(--sable)' : 'none', paddingLeft: k ? 16 : 0 }}>
              <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 40, fontWeight: 600, lineHeight: 1, color: k === 2 ? 'var(--bordeaux)' : 'var(--encre)' }}>{n}</p>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--encre-douce)' }}>{l}</p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 40 }}>
          <section style={{ flex: '3 1 460px', minWidth: 0 }}>
            <h2 className="titre-section" style={{ fontSize: 24, marginBottom: 6 }}>Suivis non traités</h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="tableau">
                <thead><tr><th scope="col">Élève</th><th scope="col">Enseignante</th><th scope="col">Suivi du</th><th scope="col">État</th></tr></thead>
                <tbody>
                  {suivis.map(([e, m, d, etat, fond, encre]) => (
                    <tr key={e}><th scope="row">{e}</th><td>{m}</td><td>{d}</td><td><span className="etat" style={{ background: fond, color: encre }}>{etat}</span></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section style={{ flex: '2 1 300px', minWidth: 0 }}>
            <h2 className="titre-section" style={{ fontSize: 24, marginBottom: 6 }}>Abonnements à échéance</h2>
            <ul className="liste">
              <li style={{ display: 'flex', justifyContent: 'space-between' }}><span>Nour · trimestrielle</span><span className="discret">18 déc.</span></li>
              <li style={{ display: 'flex', justifyContent: 'space-between' }}><span>Khadija · mensuelle</span><span className="discret">20 déc.</span></li>
              <li style={{ display: 'flex', justifyContent: 'space-between' }}><span>Imane · paiement en attente</span><span style={{ color: 'var(--bordeaux)', fontWeight: 700 }}>à relancer</span></li>
            </ul>
            <h2 className="titre-section" style={{ fontSize: 24, margin: '24px 0 6px' }}>Absences de la semaine</h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>2 absences justifiées · 1 absence non justifiée (Hawa, mardi) · 1 cours reporté</p>
          </section>
        </div>
      </main>
    </div>
  )
}
