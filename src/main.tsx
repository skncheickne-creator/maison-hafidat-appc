import PageExperience from './experience/Page'
import AdminExperience from './admin/Experience'
import { garderModeAutonome, noterOuverture } from './commun/modeAutonome'
import CategoriesAdmin from './admin/Categories'
import ProgrammeEleveEnseignante from './programme/ProgrammeEnseignante'
import CycleRevisions from './programme/CycleRevisions'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './styles.css'
import { ecouterInstallation } from './commun/Installer'
import Barre from './commun/Barre'
import Connexion from './commun/Connexion'
import NouveauMotDePasse from './commun/NouveauMotDePasse'
import { redirigerLienRecu } from './auth/client'
import Garde from './auth/Garde'
import { Bulle, Calendrier, Etagere, Groupe, Livre, Maison, Personne, Soleil } from './commun/Icones'
import Accueil from './eleve/Accueil'
import Suivi from './eleve/Suivi'
import MonCoran from './eleve/MonCoran'
import EditeurManuel from './programme/EditeurManuel'
import Assistant from './programme/Assistant'
import { PageJuz, PageSourate } from './progression/Pages'
import { PageEvaluation, PageFiche, PagePoints } from './cours/Eleve'
import { JuzEleve, ListeEleves, ProgressionEleve, EvaluationsEleveEnseignante, SourateEleve } from './progression/Enseignante'
import { SuivisEleve } from './suivi/Enseignante'
import { FormulaireFiche, ListeFichesEnseignante } from './cours/Enseignante'
import { eleve } from './donnees/demo'
import { MODE_REEL } from './auth/local'
import { lireSession } from './auth/session'
import { lireProfils } from './profil/store'
import { ModifierProfil, PageBinome, PageCalendrier, PageDocuments, PageMesRappels, PageMotDePasse, PageNotifications, Profil } from './profil/Profil'
import Abonnements from './admin/Abonnements'
import AccueilAdmin from './admin/Accueil'
import MenuAdmin from './admin/Menu'
import ListeElevesAdmin, { DossierEleveAdmin, NouvelleEleve } from './admin/Eleves'
import ListeEnseignantesAdmin, { DossierEnseignanteAdmin, NouvelleEnseignante } from './admin/Enseignantes'
import PedagogieAdmin from './admin/Pedagogie'
import DocumentsEquipe from './admin/Documents'
import { ContactsAdmin, MessagesAdmin, NouveauMessage } from './admin/Communication'
import EmailsAdmin, { EditeurEmail } from './admin/Emails'
import { AnnoncesAdmin, AvertissementsAdmin, NouvelAvertissement, NouvelleAnnonce } from './admin/Annonces'
import { CalendrierAdmin, ComptesAdmin, JournalAdmin } from './admin/Reglages'
import NotificationsAuto, { EditeurNotifAuto } from './admin/NotificationsAuto'
import { conversationsAdmin } from './admin/conversations'
import { GuideAdmin, MonCompteAdmin, NotificationsAdmin, ParametresAdmin, ProcedureAdmin, SignalementsAdmin } from './admin/Equipe'
import ImportNotion from './admin/ImportNotion'
import NotificationsPerso, { NotificationPerso } from './admin/NotificationsPerso'
import SondagesAdmin, { SondageAdmin } from './admin/Sondages'
import { GuideEleve, GuideEnseignante, PageSignaler } from './profil/Guides'
import { ModifierProfilEnseignante, PageCalendrierEnseignante, PageContratEnseignante, PageMotDePasseEnseignante, PageNotificationsEnseignante, PageReglementEnseignante, ProfilEnseignantePage } from './profil/ProfilEnseignante'
import { LecteurRessource, Ressources } from './ressources/Bibliotheque'
import { Contacts, Conversation, MessagerieEspace } from './commun/Messagerie'
import { useBureau } from './commun/navigation'
import CadreAdmin from './admin/ui'
import { annuaireEleve, annuaireEquipe, contactsDeDepart, contactsDeDepartEleve } from './donnees/annuaire'
import { conversationsEleve, conversationsEnseignante } from './donnees/messagerie'
import Aujourdhui from './enseignante/Aujourdhui'
import PlanningEnseignante from './enseignante/Planning'
import PlanningAdmin from './admin/Planning'
import FormationsAdmin, { FormationAdmin } from './admin/Formations'
import RemunerationsAdmin, { FicheRemAdmin } from './admin/Remunerations'
import RelevesAnciens, { ReleveAdmin } from './admin/RelevesAnciens'
import ReglementsAdmin from './admin/Reglements'
import PageReglement from './reglements/Pages'
import { MesReleves, MonReleve } from './remuneration/Enseignante'
import { ListeFormations, PageFormation } from './formations/Pages'
import { FormulaireContenu, ListeContenus } from './admin/Contenus'
import Notifications from './commun/Notifications'
import EmbarquementNotifs from './notifs/Embarquement'
import { categoriesEleve, categoriesEnseignante, notifsEleve, notifsEnseignante } from './donnees/notifications'
import { installerRetourIntelligent, MemoireDefilement } from './commun/navigation'
import EvaluationsAdmin, { EvaluationAdmin } from './admin/Evaluations'
import DiagnosticAdmin from './admin/Diagnostic'
import { EditeurDocPro } from './contrats/Pages'
import { EvaluationEleveInstitut } from './evaluations/Eleve'
import { MonPlanningEleve } from './planning/Eleve'
import { DetailDevoirEnseignante, DevoirEleve, DevoirsEnseignante, FormulaireDevoir, MesDevoirsPage } from './devoirs/Pages'

// Application installée : ni barre d'adresse ni sortie de l'application pendant la navigation (voir modeAutonome.ts).
noterOuverture()
garderModeAutonome()

// Mises à jour : vérifie souvent si une nouvelle version est en ligne et l’applique aussitôt,
// pour que l’application installée sur le téléphone ne reste pas sur une ancienne version.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const verifier = () => registration.update().catch(() => {})
    setInterval(verifier, 60_000)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifier() })
  }
})

const Demo = () => (MODE_REEL ? null : <span className="demo">Démo</span>)

/** Pages plein écran sur téléphone (sans barre du bas) : suivi du jour, conversation, assistant de programme. */
const PLEIN_ECRAN = /^\/(eleve|enseignante)\/(suivi|messages\/.+|coran\/programme\/assistant)$/

function EspaceEleve() {
  const plein = PLEIN_ECRAN.test(useLocation().pathname)
  return (
    <>
      <Demo />
      <div className={'espace-contenu' + (plein ? ' plein-ecran' : '')}><Outlet /></div>
      <EmbarquementNotifs />
      <CycleRevisions />
      <Barre label="Navigation principale" espace="Espace élève" masquerSurMobile={plein} onglets={[
        { vers: '/eleve', libelle: 'Accueil', icone: <Maison />, fin: true },
        { vers: '/eleve/coran', libelle: 'Mon Coran', icone: <Livre /> },
        { vers: '/eleve/planning', libelle: 'Planning', icone: <Calendrier /> },
        { vers: '/eleve/ressources', libelle: 'Ressources', icone: <Etagere /> },
        { vers: '/eleve/messages', libelle: 'Messages', icone: <Bulle /> },
        { vers: '/eleve/profil', libelle: 'Profil', icone: <Personne /> }
      ]} />
    </>
  )
}

function EspaceEnseignante() {
  const plein = PLEIN_ECRAN.test(useLocation().pathname)
  return (
    <>
      <Demo />
      <div className={'espace-contenu' + (plein ? ' plein-ecran' : '')}><Outlet /></div>
      <Barre label="Navigation enseignante" espace="Espace enseignante" masquerSurMobile={plein} onglets={[
        { vers: '/enseignante', libelle: 'Aujourd’hui', icone: <Soleil />, fin: true },
        { vers: '/enseignante/eleves', libelle: 'Élèves', icone: <Groupe /> },
        { vers: '/enseignante/planning', libelle: 'Planning', icone: <Calendrier /> },
        { vers: '/enseignante/messages', libelle: 'Messages', icone: <Bulle /> },
        { vers: '/enseignante/profil', libelle: 'Profil', icone: <Personne /> }
      ]} />
    </>
  )
}

/** Conversation de l'administration : dans le cadre de l'administration sur ordinateur, plein écran sur téléphone. */
function ConversationAdmin() {
  const bureau = useBureau()
  const c = <Conversation espace="admin" conversations={conversationsAdmin} base="/admin/messages" />
  return bureau ? <CadreAdmin actif="messages"><div className="msg-admin">{c}</div></CadreAdmin> : c
}

const Bientot = ({ phase }: { phase: number }) => (
  <div className="ecran">
    <p className="discret" style={{ fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 20 }}>Cette rubrique arrive en phase {phase}.</p>
  </div>
)

/** Prénom de l'élève connectée (auteur de ses propres mises à jour de progression). */
const moiPrenom = () => (MODE_REEL ? lireProfils().eleves[lireSession().compte?.dossier ?? '']?.prenom ?? '' : eleve.prenom)
const JuzMoi = () => <PageJuz base="/eleve/coran" retour="/eleve/coran?onglet=progression" auteur={moiPrenom()} />
const SourateMoi = () => <PageSourate base="/eleve/coran" retour="/eleve/coran?onglet=progression&vue=sourate" auteur={moiPrenom()} />

redirigerLienRecu()
installerRetourIntelligent()
ecouterInstallation()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <MemoireDefilement />
      <Routes>
        <Route path="/" element={<Connexion />} />
        <Route path="/nouveau-mot-de-passe" element={<NouveauMotDePasse />} />
        <Route element={<Garde />}>
        <Route path="/eleve" element={<EspaceEleve />}>
          <Route index element={<Accueil />} />
          <Route path="coran" element={<MonCoran />} />
          <Route path="devoirs" element={<MesDevoirsPage />} />
          <Route path="devoirs/:id" element={<DevoirEleve />} />
          <Route path="evaluations/:id" element={<EvaluationEleveInstitut />} />
          <Route path="planning" element={<MonPlanningEleve />} />
          <Route path="coran/programme/manuel" element={<EditeurManuel />} />
          <Route path="coran/fiches/:id" element={<PageFiche />} />
          <Route path="coran/evaluations/:id" element={<PageEvaluation />} />
          <Route path="coran/points" element={<PagePoints />} />
          <Route path="coran/juz/:n" element={<JuzMoi />} />
          <Route path="coran/sourate/:n" element={<SourateMoi />} />
          <Route path="ressources" element={<Ressources />} />
          <Route path="ressources/:id" element={<LecteurRessource />} />
          <Route path="formations" element={<ListeFormations role="eleve" />} />
          <Route path="formations/:id" element={<PageFormation role="eleve" />} />
          <Route path="messages" element={<MessagerieEspace espace="eleve" conversations={conversationsEleve} base="/eleve/messages" annuaire={annuaireEleve} contactsDeDepart={contactsDeDepartEleve} lienContacts="/eleve/contacts" />} />
          <Route path="messages/:id" element={<MessagerieEspace espace="eleve" conversations={conversationsEleve} base="/eleve/messages" annuaire={annuaireEleve} contactsDeDepart={contactsDeDepartEleve} lienContacts="/eleve/contacts" />} />
          <Route path="suivi" element={<Suivi />} />
          <Route path="coran/programme/assistant" element={<Assistant />} />
          <Route path="contacts" element={<Contacts espace="eleve" conversations={conversationsEleve} annuaire={annuaireEleve} contactsDeDepart={contactsDeDepartEleve} base="/eleve/messages" />} />
          <Route path="profil" element={<Profil />} />
          <Route path="profil/modifier" element={<ModifierProfil />} />
          <Route path="profil/binome" element={<PageBinome />} />
          <Route path="profil/documents" element={<PageDocuments />} />
          <Route path="profil/experience" element={<PageExperience />} />
          <Route path="profil/reglement" element={<PageReglement pour="eleves" retour="/eleve/profil" />} />
          <Route path="profil/calendrier" element={<PageCalendrier />} />
          <Route path="profil/notifications" element={<PageNotifications />} />
          <Route path="rappels" element={<PageMesRappels />} />
          <Route path="profil/mot-de-passe" element={<PageMotDePasse />} />
          <Route path="profil/guide" element={<GuideEleve />} />
          <Route path="notifications" element={<Notifications espace="eleve" categories={categoriesEleve} initiales={notifsEleve} retour="/eleve" />} />
        </Route>
        <Route path="/enseignante" element={<EspaceEnseignante />}>
          <Route index element={<Aujourdhui />} />
          <Route path="eleves" element={<ListeEleves />} />
          <Route path="eleves/:eleve" element={<ProgressionEleve />} />
          <Route path="eleves/:eleve/fiches" element={<ListeFichesEnseignante />} />
          <Route path="eleves/:eleve/programme" element={<ProgrammeEleveEnseignante />} />
          <Route path="eleves/:eleve/suivis" element={<SuivisEleve />} />
          <Route path="eleves/:eleve/fiches/:id" element={<FormulaireFiche />} />
          <Route path="eleves/:eleve/devoirs" element={<DevoirsEnseignante />} />
          <Route path="eleves/:eleve/evaluations" element={<EvaluationsEleveEnseignante />} />
          <Route path="eleves/:eleve/devoirs/nouveau" element={<FormulaireDevoir />} />
          <Route path="eleves/:eleve/devoirs/:id" element={<DetailDevoirEnseignante />} />
          <Route path="eleves/:eleve/devoirs/:id/modifier" element={<FormulaireDevoir />} />
          <Route path="eleves/:eleve/juz/:n" element={<JuzEleve />} />
          <Route path="eleves/:eleve/sourate/:n" element={<SourateEleve />} />
          <Route path="profil" element={<ProfilEnseignantePage />} />
          <Route path="profil/modifier" element={<ModifierProfilEnseignante />} />
          <Route path="profil/contrat" element={<PageContratEnseignante />} />
          <Route path="profil/reglement" element={<PageReglementEnseignante />} />
          <Route path="profil/remuneration" element={<MesReleves />} />
          <Route path="profil/remuneration/:id" element={<MonReleve />} />
          <Route path="profil/calendrier" element={<PageCalendrierEnseignante />} />
          <Route path="profil/notifications" element={<PageNotificationsEnseignante />} />
          <Route path="profil/mot-de-passe" element={<PageMotDePasseEnseignante />} />
          <Route path="profil/guide" element={<GuideEnseignante />} />
          <Route path="profil/signaler" element={<PageSignaler />} />
          <Route path="planning" element={<PlanningEnseignante />} />
          <Route path="formations" element={<ListeFormations role="enseignante" />} />
          <Route path="formations/:id" element={<PageFormation role="enseignante" />} />
          <Route path="messages" element={<MessagerieEspace espace="enseignante" conversations={conversationsEnseignante} onglets={[{ cle: 'enseignantes', nom: 'Enseignantes' }, { cle: 'eleves', nom: 'Élèves' }]} base="/enseignante/messages" annuaire={annuaireEquipe} contactsDeDepart={contactsDeDepart} lienContacts="/enseignante/contacts" />} />
          <Route path="messages/:id" element={<MessagerieEspace espace="enseignante" conversations={conversationsEnseignante} onglets={[{ cle: 'enseignantes', nom: 'Enseignantes' }, { cle: 'eleves', nom: 'Élèves' }]} base="/enseignante/messages" annuaire={annuaireEquipe} contactsDeDepart={contactsDeDepart} lienContacts="/enseignante/contacts" />} />
          <Route path="contacts" element={<Contacts espace="enseignante" conversations={conversationsEnseignante} annuaire={annuaireEquipe} contactsDeDepart={contactsDeDepart} base="/enseignante/messages" />} />
          <Route path="notifications" element={<Notifications espace="enseignante" categories={categoriesEnseignante} initiales={notifsEnseignante} retour="/enseignante" />} />
        </Route>
        <Route path="/admin" element={<AccueilAdmin />} />
        <Route path="/admin/menu" element={<MenuAdmin />} />
        <Route path="/admin/eleves" element={<ListeElevesAdmin />} />
        <Route path="/admin/eleves/nouvelle" element={<NouvelleEleve />} />
        <Route path="/admin/eleves/:id" element={<DossierEleveAdmin />} />
        <Route path="/admin/enseignantes" element={<ListeEnseignantesAdmin />} />
        <Route path="/admin/enseignantes/nouvelle" element={<NouvelleEnseignante />} />
        <Route path="/admin/enseignantes/:id" element={<DossierEnseignanteAdmin />} />
        <Route path="/admin/enseignantes/:id/documents/:doc" element={<EditeurDocPro />} />
        <Route path="/admin/pedagogie" element={<PedagogieAdmin />} />
        <Route path="/admin/categories" element={<CategoriesAdmin />} />
        <Route path="/admin/contacts" element={<ContactsAdmin />} />
        <Route path="/admin/messages" element={<MessagesAdmin />} />
        <Route path="/admin/messages/nouveau" element={<NouveauMessage />} />
        <Route path="/admin/messages/:id" element={<ConversationAdmin />} />
        <Route path="/admin/experience" element={<AdminExperience />} />
        <Route path="/admin/emails" element={<EmailsAdmin />} />
        <Route path="/admin/emails/nouveau" element={<EditeurEmail />} />
        <Route path="/admin/emails/:id" element={<EditeurEmail />} />
        <Route path="/admin/annonces" element={<AnnoncesAdmin />} />
        <Route path="/admin/sondages" element={<SondagesAdmin />} />
        <Route path="/admin/sondages/:id" element={<SondageAdmin />} />
        <Route path="/admin/annonces/nouvelle" element={<NouvelleAnnonce />} />
        <Route path="/admin/avertissements" element={<AvertissementsAdmin />} />
        <Route path="/admin/avertissements/nouveau" element={<NouvelAvertissement />} />
        <Route path="/admin/automatisations" element={<NotificationsAuto />} />
        <Route path="/admin/automatisations/:id" element={<EditeurNotifAuto />} />
        <Route path="/admin/calendrier" element={<CalendrierAdmin />} />
        <Route path="/admin/planning" element={<PlanningAdmin />} />
        <Route path="/admin/formations" element={<FormationsAdmin />} />
        <Route path="/admin/remunerations" element={<RemunerationsAdmin />} />
        <Route path="/admin/reglements" element={<ReglementsAdmin />} />
        <Route path="/admin/evaluations" element={<EvaluationsAdmin />} />
        <Route path="/admin/diagnostic" element={<DiagnosticAdmin />} />
        <Route path="/admin/evaluations/:id" element={<EvaluationAdmin />} />
        <Route path="/admin/remunerations/anciens" element={<RelevesAnciens />} />
        <Route path="/admin/remunerations/f/:id" element={<FicheRemAdmin />} />
        <Route path="/admin/remunerations/:id" element={<ReleveAdmin />} />
        <Route path="/admin/formations/:id" element={<FormationAdmin />} />
        <Route path="/admin/comptes" element={<ComptesAdmin />} />
        <Route path="/admin/journal" element={<JournalAdmin />} />
        <Route path="/admin/notifications" element={<NotificationsAdmin />} />
        <Route path="/admin/notifications-perso" element={<NotificationsPerso />} />
        <Route path="/admin/notifications-perso/:id" element={<NotificationPerso />} />
        <Route path="/admin/mon-compte" element={<MonCompteAdmin />} />
        <Route path="/admin/parametres" element={<ParametresAdmin />} />
        <Route path="/admin/signalements" element={<SignalementsAdmin />} />
        <Route path="/admin/guide" element={<GuideAdmin />} />
        <Route path="/admin/guide/:id" element={<ProcedureAdmin />} />
        <Route path="/admin/import" element={<ImportNotion />} />
        <Route path="/admin/contenus" element={<ListeContenus />} />
        <Route path="/admin/abonnements" element={<Abonnements />} />
        <Route path="/admin/documents" element={<DocumentsEquipe />} />
        <Route path="/admin/contenus/:id" element={<FormulaireContenu />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
)
