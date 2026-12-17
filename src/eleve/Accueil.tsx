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
import { ProchainCours } from '../planning/Eleve'
import { EncartDevoirs } from '../devoirs/Pages'
import { EncartEvaluations } from '../evaluations/Eleve'
import { useAnnoncesActives } from '../annonces/recues'
import { MesCoursDuJour } from '../planning/Cartes'
import { useMoualima } from '../planning/Eleve'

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
  // Annonces de l'administration en tête du carrousel (« Annonce de Maison Hafidat »).
  const annonces = useAnnoncesActives()
  const diaposDuJour: Diapo[] = [...annonces.map((a) => ({ type: 'info' as const, titre: 'Annonce de Maison Hafidat', texte: a.titre, detail: a.texte })), ...diapos]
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

      <div className="bureau-colonnes">
      <div className="col-principale">
      <Carrousel key={annonces.map((a) => a.id).join()} diapos={diaposDuJour} images={[photos.arcadesOlivier, photos.rideauArche, photos.coranPupitre, photos.olivierOmbre, photos.patioOlivier, photos.livresPlume, photos.ombresArcades, photos.olivierEtoffe]} />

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

      <CoursEleve />
      <EncartSondages />
      </div>
      <div className="col-laterale">
      <EncartDevoirs />
      <EncartEvaluations />
      <MesDevoirs />


      <MonDernierCours />

      <section className="section">
        <div className="entete-rubrique">
          <h2 className="titre-rubrique">Nouvelles ressources</h2>
          <Link to="/eleve/ressources" className="lien-rubrique">Tout voir</Link>
        </div>
        <div className="defile-ressources" style={{ display: 'flex', gap: 14, overflowX: 'auto', margin: '14px -24px 0', padding: '0 24px 6px', scrollSnapType: 'x mandatory', scrollPaddingLeft: 24, overscrollBehaviorX: 'contain', scrollbarWidth: 'none' }}>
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
      </div>
    </div>
  )
}

function CoursEleve() {
  const moualima = useMoualima()
  const moi = moiId('maryam')
  return <MesCoursDuJour garder={(e) => e === moi} nomDe={() => moualima} titreTout={{ lien: '/eleve/planning', texte: 'Mon planning' }} toujours />
}
