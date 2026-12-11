import { Link } from 'react-router-dom'
import Carrousel, { type Diapo } from '../commun/Carrousel'
import { Cloche } from '../commun/Icones'
import { versets } from '../donnees/demo'
import { useNotifications } from '../commun/Notifications'
import { notifsEnseignante } from '../donnees/notifications'

const jourLong = () => {
  const s = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Contenus du carrousel enseignante : un hadith sur l’enseignement du Coran, les versets validés,
// et les rendez-vous internes de l’équipe (repris de l’espace Notion des Moualimas).
const diapos: Diapo[] = [
  {
    type: 'texte-sacre',
    arabe: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    traduction: '« Le meilleur d’entre vous est celui qui apprend le Coran et l’enseigne. »',
    reference: 'Rapporté par Al-Bukhari · n° 5027'
  },
  { type: 'info', titre: 'Rendez-vous de l’équipe', texte: 'Jeudi 10 h · tajweed et réunion Maison Hafidat' },
  ...versets.map((v) => ({ type: 'texte-sacre' as const, ...v })),
  { type: 'info', titre: 'Support Maison Hafidat', texte: 'Lundi 17 h · une heure pour vos questions' }
]

const alertesInitiales = [
  { id: 'e-s1', eleve: 'Maryam', date: '9 décembre' },
  { id: 'e-s2', eleve: 'Safiya', date: '10 décembre' }
]

const AvatarMoualima = () => (
  <svg width={46} height={46} viewBox="0 0 46 46" role="img" aria-label="Avatar de Moualima Amina">
    <circle cx="23" cy="23" r="23" fill="#E3CDB0" />
    <path d="M9 40c2-9 8-14 14-14s12 5 14 14" fill="#2B1D18" />
    <path d="M12 24c0-8 5-14 11-14s11 6 11 14c0 3-1 6-2 8H14c-1-2-2-5-2-8z" fill="#2B1D18" />
    <ellipse cx="23" cy="22" rx="6.5" ry="7.5" fill="#8C5A3C" />
  </svg>
)

export default function Aujourdhui() {
  const { notifs, nonLues, marquer } = useNotifications('enseignante', notifsEnseignante)
  const nonLuesDe = (c: string) => notifs.filter((x) => x.categorie === c && !x.lue).length
  const alertes = alertesInitiales.filter((a) => !notifs.find((x) => x.id === a.id)?.lue)

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <AvatarMoualima />
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, lineHeight: 1.1 }}>As salam aleyki Amina</p>
          <p className="discret" style={{ margin: '2px 0 0', fontSize: 12 }}>{jourLong()}</p>
        </div>
        <Link to="/enseignante/notifications" aria-label={`Notifications, ${nonLues} non lues`} style={{ position: 'relative', width: 44, height: 44, borderRadius: 22, border: '1px solid #E0C9AA', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)' }}>
          <Cloche />
          {nonLues > 0 && <span style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 10.5, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{nonLues}</span>}
        </Link>
      </header>

      <Carrousel diapos={diapos} image="/images/enseignante.jpg" position="50% 62%" />

      <section style={{ marginTop: 18, borderRadius: 18, overflow: 'hidden', background: 'var(--bordeaux)', color: 'var(--beige)' }}>
        <div style={{ position: 'relative', height: 84 }}>
          <img src="/images/pupitre.jpg" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '60% 55%' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(110,38,51,0.55)' }} />
          <h2 className="titre-section" style={{ position: 'absolute', left: 20, bottom: 12 }}>Ma journée</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', padding: '14px 8px 16px' }}>
          {([['cours', 'cours', nonLuesDe('cours')], ['suivis', alertes.length > 1 ? 'suivis à traiter' : 'suivi à traiter', alertes.length], ['messages', 'messages', nonLuesDe('messages')]] as const).map(([cle, l, n], k) => (
            <Link key={cle} to={`/enseignante/notifications?categorie=${cle}`} style={{ textAlign: 'center', borderLeft: k ? '1px solid rgba(255,240,220,0.3)' : 'none', padding: '0 6px', color: 'var(--beige)', textDecoration: 'none' }}>
              <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 32, fontWeight: 600, lineHeight: 1 }}>{n}</p>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#F0DCC2' }}>{l}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="etiquette" style={{ color: 'var(--bordeaux)' }}>À traiter</h2>
        {alertes.length === 0 ? (
          <p className="discret" style={{ margin: 0, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Tout est à jour, alhamdoulillah.</p>
        ) : (
          <div className="liste">
            {alertes.map((a) => (
              <div key={a.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--sable)' }}>
                <p style={{ margin: 0, fontSize: 15 }}>{a.eleve} n’a pas renseigné son suivi quotidien du {a.date}.</p>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <Link to="/enseignante/messages" className="bouton-contour">Écrire à {a.eleve}</Link>
                  <button type="button" className="bouton" style={{ height: 44, fontSize: 13 }} onClick={() => marquer([a.id])}>Suivi effectué</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <h2 className="etiquette">Cours du jour</h2>
        <ul className="liste">
          {([['10:00', 'Khadija', 'Révision · Juz ‘Amma', true], ['14:30', 'Imane', 'Reporté au lundi 14', false], ['18:00', 'Nour', 'Apprentissage · Al-Insan', true]] as const).map(([h, n, d, meet]) => (
            <li key={h} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ width: 54, fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{h}</span>
              <span style={{ flex: 1 }}>{n}<span className="discret" style={{ display: 'block', fontSize: 12 }}>{d}</span></span>
              {meet ? <a className="bouton-contour" href="https://meet.google.com/" target="_blank" rel="noreferrer">Meet</a> : <span className="discret" style={{ fontSize: 12 }}>reporté</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2 className="etiquette">Élèves qui ont besoin de vous</h2>
        <ul className="liste">
          <li style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}><span style={{ width: 9, height: 9, borderRadius: 5, background: '#B3261E', flexShrink: 0 }} /><span>Maryam · 2 suivis non renseignés cette semaine</span></li>
          <li style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}><span style={{ width: 9, height: 9, borderRadius: 5, background: '#C9821F', flexShrink: 0 }} /><span>Safiya · révision « en partie » 3 jours de suite</span></li>
        </ul>
      </section>
    </div>
  )
}
