import { Link } from 'react-router-dom'
import { Avatar } from '../commun/Icones'
import ClocheNotifs from '../commun/Cloche'
import Carrousel, { photos, type Diapo } from '../commun/Carrousel'
import { useNotifications } from '../commun/Notifications'
import { categoriesEleve, notifsEleve } from '../donnees/notifications'
import { eleve, versets } from '../donnees/demo'
import { MODE_REEL } from '../auth/local'
import { moiId } from '../auth/session'
import { useProfils } from '../profil/store'
import { dateDeReprise, estJourDeRepos, tachesDu, useProgramme, type ProgrammeEleve } from '../programme/store'
import { useSuivis } from '../suivi/store'
import { aujourdhuiIso, dateLongue } from '../programme/moteur'
import AvatarPerso from '../commun/AvatarPerso'
import { MesDevoirs, MesPoints, MonDernierCours } from '../cours/Eleve'
import { Couverture } from '../ressources/Bibliotheque'
import { eleveConnectee, triees, useBibliotheque, visiblePour } from '../ressources/store'
import { lireSuivi } from './Suivi'
import { alternatifActif, useAlternatifs } from '../programme/alternatifs'
import EncartSondages from '../sondages/Encart'

const jourLong = () => {
  const s = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const diapos: Diapo[] = [
  ...versets.map((v) => ({ type: 'texte-sacre' as const, ...v })),
  ...(MODE_REEL ? [] : [
    { type: 'info' as const, titre: 'Objectif de décembre', texte: 'Terminer Al-Qalam et consolider Al-Mulk' },
    { type: 'info' as const, titre: 'Annonce de l’institut', texte: 'Cercle de tajwid jeudi à 10 h, ouvert à toutes les élèves' },
  ]),
]

export default function Accueil() {
  const { ressources: bibliotheque } = useBibliotheque()
  const nouvellesRessources = triees(bibliotheque.filter((r) => visiblePour(r, eleveConnectee()))).slice(0, 4)
  useSuivis(); useProgramme()
  const suivi = lireSuivi()
  const repos = !suivi && estJourDeRepos(moiId('maryam'), aujourdhuiIso())
  const { notifs, marquer, archiver, supprimer } = useNotifications('eleve', notifsEleve)
  const moi = useProfils().eleves[moiId('maryam')]
  const prenom = MODE_REEL ? moi?.prenom ?? '' : eleve.prenom
  useAlternatifs()
  const duJour = tachesDu(aujourdhuiIso(), alternatifActif(moiId('maryam'))?.programme as ProgrammeEleve | undefined)
  const reprise = repos ? dateDeReprise(moiId('maryam'), aujourdhuiIso()) : null
  const resume = MODE_REEL
    ? (duJour.length ? duJour.map((t) => [t.titre, t.detail].filter(Boolean).join(' ')).join(' · ') : 'Aucune tâche prévue aujourd’hui dans ton programme.')
    : 'Révision : Al-Mulk, pages 562 à 564 · Apprentissage : Al-Qalam 1 à 15'

  return (
    <div className="ecran accueil">
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {MODE_REEL && moi ? <AvatarPerso p={moi} taille={46} /> : <Avatar />}
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, lineHeight: 1.1 }}>As salam aleyki {prenom}</p>
          <p style={{ margin: '2px 0 0', fontSize: 12 }} className="discret">{jourLong()}</p>
        </div>
        <ClocheNotifs notifs={notifs} categories={categoriesEleve} marquer={marquer} archiver={archiver} supprimer={supprimer} lienTout="/eleve/notifications" />
      </header>

      <Carrousel diapos={diapos} images={[photos.arcadesOlivier, photos.rideauArche, photos.coranPupitre, photos.olivierOmbre, photos.patioOlivier, photos.livresPlume, photos.ombresArcades, photos.olivierEtoffe]} />

      <Link to="/eleve/suivi" style={{ display: 'block', marginTop: 22, padding: '18px 20px', background: 'var(--bordeaux)', borderRadius: 18, color: 'var(--beige)', textDecoration: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 className="titre-rubrique" style={{ color: 'var(--beige)' }}>Mon suivi du jour</h2>
          <span style={{ fontSize: 12, color: '#F0DCC2' }}>{suivi ? 'renseigné' : repos ? 'jour de repos' : 'non renseigné'}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 14 }}>
          {(['revision', 'apprentissage'] as const).map((c) => (
            <span key={c} style={{ height: 52, border: '1px solid rgba(255,240,220,0.45)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
              <span style={{ width: 16, height: 16, borderRadius: 8, border: '1.5px solid var(--beige)', background: suivi?.[c] === 'fait' ? 'var(--beige)' : 'transparent' }} />
              {c === 'revision' ? 'Révision' : 'Apprentissage'}
            </span>
          ))}
        </div>
        <p style={{ margin: '12px 0 0', fontSize: 12.5, color: '#F0DCC2' }}>{repos ? `Jour de repos : aucun suivi n’est attendu.${reprise ? ` Reprise ${dateLongue(reprise).toLowerCase()}.` : ''}` : resume}</p>
      </Link>

      <EncartSondages />
      {!MODE_REEL && <section className="section suite" aria-label="Prochain cours" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '13px 18px', borderRadius: 14, background: '#E9D7BD' }}>
        <div style={{ width: 46, textAlign: 'center', borderRight: '1px solid rgba(110,38,51,0.18)', paddingRight: 12, flexShrink: 0 }}>
          <p style={{ margin: 0, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--encre-douce)' }}>Lun.</p>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, lineHeight: 1, color: 'var(--bordeaux)' }}>14</p>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 className="titre-rubrique" style={{ fontSize: 18, color: 'var(--bordeaux)', whiteSpace: 'nowrap' }}>Prochain cours</h2>
          <p style={{ margin: '2px 0 0', fontSize: 15.5, fontWeight: 700, lineHeight: 1.2 }}>18 h 00</p>
          <p style={{ margin: '1px 0 0', fontSize: 13.5, color: 'var(--encre-douce)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{eleve.moualima}</p>
        </div>
        <a href="https://meet.google.com/" target="_blank" rel="noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 40, padding: '0 14px', borderRadius: 8, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 13.5, fontWeight: 700, textDecoration: 'none', flexShrink: 0 }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="12.5" height="12" rx="2.5" /><path d="M15.5 10.5 21 7.5v9l-5.5-3" /></svg>
          Rejoindre
        </a>
      </section>}

      <MesDevoirs />


      <MonDernierCours />

      <section className="section">
        <div className="entete-rubrique">
          <h2 className="titre-rubrique">Nouvelles ressources</h2>
          <Link to="/eleve/ressources" className="lien-rubrique">Tout voir</Link>
        </div>
        <div style={{ display: 'flex', gap: 14, overflowX: 'auto', margin: '14px -24px 0', padding: '0 24px 6px', scrollSnapType: 'x mandatory', scrollPaddingLeft: 24, overscrollBehaviorX: 'contain', scrollbarWidth: 'none' }}>
          {nouvellesRessources.map((r) => (
            <Link key={r.id} to={`/eleve/ressources/${r.id}`} style={{ width: Math.round(168 * (r.couverture.ratio ?? 0.75)), flexShrink: 0, scrollSnapAlign: 'start', textDecoration: 'none', color: 'var(--encre)' }}>
              <Couverture f={r.couverture} style={{ height: 168, aspectRatio: 'auto' }} rayon={10} />
              <p className="discret" style={{ margin: '8px 0 0', fontSize: 12 }}>{r.categorie}</p>
            </Link>
          ))}
        </div>
      </section>

      <MesPoints />
    </div>
  )
}
