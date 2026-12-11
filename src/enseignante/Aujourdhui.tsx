import { useState } from 'react'

const alertesInitiales = [
  { id: 1, eleve: 'Maryam', date: '9 décembre' },
  { id: 2, eleve: 'Safiya', date: '10 décembre' }
]

export default function Aujourdhui() {
  const [alertes, setAlertes] = useState(alertesInitiales)
  return (
    <div className="ecran">
      <header>
        <p className="discret" style={{ margin: 0, fontSize: 12 }}>Espace enseignante</p>
        <h1 className="titre-page" style={{ fontSize: 30 }}>As salam aleyki Amina</h1>
        <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--encre-douce)' }}>3 cours aujourd’hui · {alertes.length} suivi{alertes.length > 1 ? 's' : ''} à traiter · 4 messages non lus</p>
      </header>

      <section className="section">
        <h2 className="etiquette" style={{ color: 'var(--bordeaux)' }}>À traiter</h2>
        {alertes.length === 0 && <p className="discret" style={{ fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Tout est à jour, alhamdoulillah.</p>}
        <div className="liste" style={{ borderTop: alertes.length ? undefined : 'none' }}>
          {alertes.map((a) => (
            <div key={a.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--sable)' }}>
              <p style={{ margin: 0, fontSize: 15 }}>{a.eleve} n’a pas renseigné son suivi quotidien du {a.date}.</p>
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <button type="button" className="bouton-contour">Écrire à {a.eleve}</button>
                <button type="button" className="bouton" style={{ height: 44, fontSize: 13 }} onClick={() => setAlertes(alertes.filter((x) => x.id !== a.id))}>Suivi effectué</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="etiquette">Cours du jour</h2>
        <ul className="liste">
          {[['10:00', 'Khadija', 'Révision · Juz ‘Amma', true], ['14:30', 'Imane', 'Reporté au lundi 14', false], ['18:00', 'Nour', 'Apprentissage · Al-Insan', true]].map(([h, n, d, meet]) => (
            <li key={h as string} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ width: 54, fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{h}</span>
              <span style={{ flex: 1 }}>{n}<span className="discret" style={{ display: 'block', fontSize: 12 }}>{d}</span></span>
              {meet ? <a href="https://meet.google.com/" target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 700 }}>Meet</a> : <span className="discret" style={{ fontSize: 12 }}>reporté</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2 className="etiquette">Élèves qui ont besoin de vous</h2>
        <p style={{ margin: '0 0 8px', fontSize: 14 }}><span style={{ color: '#B3261E' }}>●</span> Maryam · 2 suivis non renseignés cette semaine</p>
        <p style={{ margin: 0, fontSize: 14 }}><span style={{ color: '#C9821F' }}>●</span> Safiya · révision « en partie » 3 jours de suite</p>
      </section>
    </div>
  )
}
