import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, Cloche } from '../commun/Icones'
import { devoirs, eleve, pointsATravailler, ressources, versets } from '../donnees/demo'
import { lireSuivi } from './Suivi'

const jourLong = () => {
  const s = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const diapos = [
  ...versets.map((v) => ({ type: 'verset' as const, ...v })),
  { type: 'objectif' as const, titre: 'Objectif de décembre', texte: 'Terminer Al-Qalam et consolider Al-Mulk' },
  { type: 'annonce' as const, titre: 'Annonce de l’institut', texte: 'Cercle de tajwid jeudi à 10 h, ouvert à toutes les élèves' }
]

export default function Accueil() {
  const [d, setD] = useState(0)
  const suivi = lireSuivi()

  useEffect(() => {
    const t = setInterval(() => setD((n) => (n + 1) % diapos.length), 8000)
    return () => clearInterval(t)
  }, [])
  const diapo = diapos[d]

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar />
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, lineHeight: 1.1 }}>As salam aleyki {eleve.prenom}</p>
          <p style={{ margin: '2px 0 0', fontSize: 12 }} className="discret">{jourLong()}</p>
        </div>
        <button type="button" aria-label="Notifications, 2 non lues" style={{ position: 'relative', width: 44, height: 44, borderRadius: 22, border: '1px solid #E0C9AA', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)' }}>
          <Cloche />
          <span style={{ position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, background: 'var(--bordeaux)' }} />
        </button>
      </header>

      <section aria-label="À la une" style={{ marginTop: 18 }}>
        <button
          type="button"
          onClick={() => setD((n) => (n + 1) % diapos.length)}
          aria-label="Élément suivant"
          style={{ position: 'relative', display: 'block', width: '100%', height: 236, borderRadius: 18, overflow: 'hidden', border: 0, padding: 0, textAlign: 'left' }}
        >
          <img src="/images/ambiance.jpg" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '70% 50%' }} />
          <div key={d} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: 'rgba(43,29,24,0.74)', padding: '16px 18px 14px', display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--beige)', animation: 'apparition 350ms ease-out' }}>
            {diapo.type === 'verset' ? (
              <>
                <p className="verset-ar" lang="ar" style={{ fontSize: 20 }}>{diapo.arabe}</p>
                <p className="verset-fr" style={{ fontSize: 17 }}>{diapo.traduction}</p>
                <p className="verset-ref" style={{ color: '#F0DCC2' }}>{diapo.reference}</p>
              </>
            ) : (
              <>
                <p className="verset-ref" style={{ color: '#F0DCC2' }}>{diapo.titre}</p>
                <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, lineHeight: 1.2 }}>{diapo.texte}</p>
              </>
            )}
          </div>
        </button>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, paddingTop: 10 }} aria-hidden="true">
          {diapos.map((_, k) => (
            <span key={k} style={{ width: k === d ? 18 : 5, height: 5, borderRadius: 3, background: k === d ? 'var(--bordeaux)' : 'var(--sable-fonce)', transition: 'width 250ms' }} />
          ))}
        </div>
      </section>

      <Link to="/eleve/suivi" style={{ display: 'block', marginTop: 18, padding: '18px 20px', background: 'var(--bordeaux)', borderRadius: 18, color: 'var(--beige)', textDecoration: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 className="titre-section">Mon suivi du jour</h2>
          <span style={{ fontSize: 12, color: '#F0DCC2' }}>{suivi ? 'renseigné' : 'non renseigné'}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 14 }}>
          {(['revision', 'apprentissage'] as const).map((c) => (
            <span key={c} style={{ height: 52, border: '1px solid rgba(255,240,220,0.45)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
              <span style={{ width: 16, height: 16, borderRadius: 8, border: '1.5px solid var(--beige)', background: suivi?.[c] === 'fait' ? 'var(--beige)' : 'transparent' }} />
              {c === 'revision' ? 'Révision' : 'Apprentissage'}
            </span>
          ))}
        </div>
        <p style={{ margin: '12px 0 0', fontSize: 12.5, color: '#F0DCC2' }}>Révision : Al-Mulk, pages 562 à 564 · Apprentissage : Al-Qalam 1 à 15</p>
      </Link>

      <section className="section">
        <h2 className="etiquette">Pour le prochain cours</h2>
        <ul className="liste">{devoirs.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section className="section" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 54, textAlign: 'center', borderRight: '1px solid var(--sable)', paddingRight: 14 }}>
          <p className="discret" style={{ margin: 0, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Lun.</p>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, lineHeight: 1 }}>14</p>
        </div>
        <div style={{ flex: 1 }}>
          <p className="etiquette" style={{ margin: 0 }}>Prochain cours</p>
          <p style={{ margin: '2px 0 0', fontSize: 15 }}>18 h 00 · {eleve.moualima}</p>
        </div>
        <a className="bouton-contour" href="https://meet.google.com/" target="_blank" rel="noreferrer">Rejoindre</a>
      </section>

      <section className="section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 className="etiquette">Nouvelles ressources</h2>
          <Link to="/eleve/ressources" style={{ fontSize: 12.5 }}>Tout voir</Link>
        </div>
        <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 4, margin: '0 -24px', padding: '0 24px 4px', scrollSnapType: 'x mandatory', overscrollBehaviorX: 'contain' }}>
          {ressources.slice(0, 3).map((r) => (
            <div key={r.titre} style={{ width: 128, flexShrink: 0, scrollSnapAlign: 'start' }}>
              <div style={{ height: 168, borderRadius: 10, background: r.fond, padding: 14, display: 'flex', alignItems: 'flex-end' }}>
                <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 17, fontWeight: 600, lineHeight: 1.1, color: r.encre }}>{r.titre}</p>
              </div>
              <p className="discret" style={{ margin: '6px 0 0', fontSize: 12 }}>{r.theme}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="etiquette">Mes points à travailler</h2>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{pointsATravailler.join(' · ')}</p>
      </section>

      <section className="section" style={{ borderTop: '1px solid var(--sable)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <p className="etiquette" style={{ margin: 0 }}>Dernière évaluation</p>
          <p style={{ margin: '3px 0 0', fontSize: 15 }}>Examen de tajwid · niveau 1</p>
        </div>
        <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, color: 'var(--bordeaux)' }}>16/20</p>
      </section>
    </div>
  )
}
