import { AnnoncesAccueil } from '../annonces/recues'
import { Link } from 'react-router-dom'
import Carrousel, { photos, type Diapo } from '../commun/Carrousel'
import ClocheNotifs from '../commun/Cloche'
import Raccourcis, { IconeCours, IconeMessage, IconeSuivi } from './Raccourcis'
import CoursDuJour, { type Cours } from './CoursDuJour'
import AAccompagner from './AAccompagner'
import { avatars } from '../commun/AvatarFemme'
import { versets } from '../donnees/demo'
import { useNotifications } from '../commun/Notifications'
import { categoriesEnseignante, notifsEnseignante } from '../donnees/notifications'
import { MODE_REEL } from '../auth/local'
import { moiId } from '../auth/session'
import { useEquipe } from '../profil/equipe'
import AvatarPerso from '../commun/AvatarPerso'
import { useMesEleves } from '../donnees/mesEleves'
import { joursManquants, useSuivis } from '../suivi/store'
import { SEUIL_ALERTE } from '../suivi/notifs'
import { useProgrammes } from '../programme/store'
import type { CleAvatar } from '../profil/store'
import { STATUTS_SEANCE, aujourdhui, ajouterJoursA, heureChamp, seancesEntre, usePlanning } from '../planning/store'
import { EntreeFormations } from '../formations/Pages'
import { MesCoursDuJour } from '../planning/Cartes'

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
    traduction: '« Le meilleur d’entre vous est celui qui apprend le Coran et l’enseigne. »',
    reference: 'Rapporté par Al-Bukhari · n°\u00a05027',
    etiquette: 'Le hadith du jour'
  },
  ...(MODE_REEL ? [] : [{ type: 'info' as const, titre: 'Rendez-vous de l’équipe', texte: 'Jeudi 10 h · tajweed et réunion Maison Hafidat' }]),
  ...versets.map((v) => ({ type: 'texte-sacre' as const, ...v })),
  ...(MODE_REEL ? [] : [{ type: 'info' as const, titre: 'Support Maison Hafidat', texte: 'Lundi 17 h · une heure pour vos questions' }]),
]

const alertesInitiales = MODE_REEL ? [] : [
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
  const { notifs, archivees, marquer, archiver, supprimer } = useNotifications('enseignante', notifsEnseignante)
  const moi = useEquipe().enseignantes[moiId('amina')]
  const nonLuesDe = (c: string) => notifs.filter((x) => x.categorie === c && !x.lue).length
  void alertesInitiales; void archivees
  // Nouveaux suivis : notifications « suivis » non lues (suivis renseignés et alertes de jours manquants).
  const nouveauxSuivis = notifs.filter((x) => x.categorie === 'suivis' && !x.lue).length
  const mesEleves = useMesEleves()
  const dp = usePlanning()
  // Cours réels : aujourd'hui et les deux semaines suivantes, pour ses élèves.
  const planning: Cours[] = seancesEntre(aujourdhui(), ajouterJoursA(aujourdhui(), 14), dp, (e) => mesEleves.some((x) => x.id === e)).map((c) => {
    const e = mesEleves.find((x) => x.id === c.eleve)
    return {
      id: c.id, date: new Date(c.debut), heure: heureChamp(c.debut), dureeMin: c.duree, eleve: e?.prenom ?? 'Élève', meet: c.lien,
      detail: c.statut !== 'prevu' ? STATUTS_SEANCE[c.statut].nom : c.rattrapageDe ? `Rattrapage · ${c.duree} min` : c.remplace ? `Cours reporté · ${c.duree} min` : `${c.duree} min`,
      statut: c.statut === 'prevu' ? 'prevu' : c.statut === 'reporte' ? 'reporte' : 'annule',
    }
  })
  const coursDuJour = planning.filter((c) => c.date.toDateString() === new Date().toDateString())
  const ds = useSuivis(); useProgrammes()
  const aAccompagner = mesEleves.map((e) => ({ e, n: joursManquants(e.id, 7, ds).length })).filter((x) => x.n >= SEUIL_ALERTE)
    .map(({ e, n }) => ({ id: e.id, prenom: e.prenom, raison: `${n} jours sans suivi cette semaine (jours de repos non comptés)`, lien: `/enseignante/eleves/${e.id}/suivis`, action: 'Voir ses suivis', avatar: avatars[(e.avatar as CleAvatar)] ?? avatars.sable, profil: e }))

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {MODE_REEL && moi ? <AvatarPerso p={moi} taille={46} /> : <AvatarMoualima />}
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, lineHeight: 1.1 }}>As salam aleyki {MODE_REEL ? moi?.prenom ?? '' : 'Amina'}</p>
          <p className="discret" style={{ margin: '2px 0 0', fontSize: 12 }}>{jourLong()}</p>
        </div>
        <ClocheNotifs notifs={notifs} categories={categoriesEnseignante} marquer={marquer} archiver={archiver} supprimer={supprimer} lienTout="/enseignante/notifications" />
      </header>
      <AnnoncesAccueil />

      <div className="bureau-colonnes">
      <div className="col-principale">
      <Carrousel diapos={diapos} images={[photos.livresPlume, photos.patioOlivier, photos.coranPupitre, photos.olivierEtoffe, photos.arcadesOlivier, photos.ombresArcades, photos.rideauArche, photos.olivierOmbre]} />

      <Raccourcis elements={[
        { vers: '/enseignante/planning', nombre: coursDuJour.length, libelle: 'Cours aujourd’hui', action: 'Voir mon planning', icone: <IconeCours /> },
        { vers: '/enseignante/notifications?categorie=suivis', nombre: nouveauxSuivis, libelle: 'Suivis des élèves', action: 'Consulter les suivis', icone: <IconeSuivi /> },
        { vers: '/enseignante/messages?onglet=eleves', nombre: nonLuesDe('messages'), libelle: 'Messages non lus', action: 'Ouvrir ma messagerie', icone: <IconeMessage /> }
      ]} />

      </div>
      <div className="col-laterale">
      <MesCoursDuJour garder={(e) => mesEleves.some((x) => x.id === e)} nomDe={(s) => mesEleves.find((x) => x.id === s.eleve)?.prenom ?? 'Élève'} lienPlanning="/enseignante/planning" titreTout={{ lien: '/enseignante/planning', texte: 'Mon planning' }} />
      <EntreeFormations role="enseignante" />

      <AAccompagner lienTout="/enseignante/eleves" eleves={MODE_REEL ? aAccompagner : [
        { id: 'maryam', prenom: 'Maryam', raison: '2 suivis non renseignés cette semaine', avatar: avatars.sable },
        { id: 'safiya', prenom: 'Safiya', raison: 'Révisions partielles depuis 3 jours', avatar: avatars.terre }
      ]} />
      </div>
      </div>
    </div>
  )
}
