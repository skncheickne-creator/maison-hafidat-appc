import { Link } from 'react-router-dom'
import { Avatar } from '../commun/Icones'
import ClocheNotifs from '../commun/Cloche'
import Carrousel, { photos, type Diapo } from '../commun/Carrousel'
import { useNotifications } from '../commun/Notifications'
import { categoriesEleve, notifsEleve } from '../donnees/notifications'
import { devoirs, eleve, pointsATravailler, versets } from '../donnees/demo'
import { Couverture } from '../ressources/Bibliotheque'
import { ELEVE_CONNECTEE, triees, useBibliotheque, visiblePour } from '../ressources/store'
import { lireSuivi } from './Suivi'

const jourLong = () => {
  const s = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const diapos: Diapo[] = [
  ...versets.map((v) => ({ type: 'texte-sacre' as const, ...v })),
  { type: 'info', titre: 'Objectif de décembre', texte: 'Terminer Al-Qalam et consolider Al-Mulk' },
  { type: 'info', titre: 'Annonce de l’institut', texte: 'Cercle de tajwid jeudi à 10 h, ouvert à toutes les élèves' }
]

export default function Accueil() {
  const { ressources: bibliotheque } = useBibliotheque()
  const nouvellesRessources = triees(bibliotheque.filter((r) => visiblePour(r, ELEVE_CONNECTEE))).slice(0, 4)
  const suivi = lireSuivi()
  const { notifs, marquer, archiver, supprimer } = useNotifications('eleve', notifsEleve)

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar />
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, lineHeight: 1.1 }}>As salam aleyki {eleve.prenom}</p>
          <p style={{ margin: '2px 0 0', fontSize: 12 }} className="discret">{jourLong()}</p>
        </div>
        <ClocheNotifs notifs={notifs} categories={categoriesEleve} marquer={marquer} archiver={archiver} supprimer={supprimer} lienTout="/eleve/notifications" />
      </header>

      <Carrousel diapos={diapos} images={[photos.arcadesOlivier, photos.rideauArche, photos.coranPupitre, photos.olivierOmbre, photos.patioOlivier, photos.livresPlume, photos.ombresArcades, photos.olivierEtoffe]} />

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
        <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 4, margin: '0 -24px', padding: '0 24px 4px', scrollSnapType: 'x mandatory', scrollPaddingLeft: 24, overscrollBehaviorX: 'contain', scrollbarWidth: 'none' }}>
          {nouvellesRessources.map((r) => (
            <Link key={r.id} to={`/eleve/ressources/${r.id}`} style={{ width: Math.round(168 * (r.couverture.ratio ?? 0.75)), flexShrink: 0, scrollSnapAlign: 'start', textDecoration: 'none', color: 'var(--encre)' }}>
              <Couverture f={r.couverture} style={{ height: 168, aspectRatio: 'auto' }} rayon={10} />
              <p className="discret" style={{ margin: '6px 0 0', fontSize: 12 }}>{r.categorie}</p>
            </Link>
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
