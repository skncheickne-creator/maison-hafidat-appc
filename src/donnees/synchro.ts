// Synchronisation avec Supabase (table « enregistrements »).
// À la connexion, les fiches que la personne a le droit de lire sont chargées dans les magasins de l'application ;
// ensuite, chaque modification est envoyée au serveur. Les règles d'accès (RLS) décident côté serveur
// de ce que chacune peut lire ou modifier : ce fichier n'est qu'un transport.
//
// Étape A : profils des élèves, abonnements, profils des enseignantes, dossiers administratifs.
// Étape B : programmes, progressions, suivis quotidiens et mots de l'enseignante, fiches de cours (la note privée
// est une ligne à part, jamais lisible par l'élève), points à retravailler, évaluations.

import { supabase } from '../auth/client'
import { MODE_REEL } from '../auth/local'
import { lireSession, marquerDonneesPretes, type Role } from '../auth/session'
import { destinatairesDe, ecouterAdmin, injecterAdmin, lireAdmin } from '../admin/store'
import { ecouterCartes, ecouterProfils, injecterCartes, injecterProfils, lireCartes, lireProfils, vueBinome, type CarteBinome, type ProfilEleve } from '../profil/store'
import { ecouterEquipe, injecterEquipe, lireEquipe } from '../profil/equipe'
import { ecouterProgrammes, injecterProgrammes, lireProgrammes, type ProgrammeEleve } from '../programme/store'
import { ecouterProgressions, injecterProgressions, lireProgressions, type Progression } from '../progression/store'
import { cleSuivi, ecouterSuivis, injecterSuivis, lireSuivis, type CommentaireSuivi, type SuiviJour } from '../suivi/store'
import { ecouterDocsPro, injecterDocsPro, lireDocsPro, type CopieDocPro, type DocPro } from '../contrats/store'
import { ecouterFiches, injecterFiches, lireFiches, type CopieFiche, type FicheRem, type GroupeVersement } from '../remuneration/fiches'
import { cleResultat, copiesPubliees, ecouterEvaluations, injecterEvaluations, lireEvaluations, versionEleve, type CopiesEleve, type Epreuve, type Resultat as ResultatEval } from '../evaluations/store'
import { ecouterCours, injecterCours, lireCours, type Evaluation, type Fiche, type Point } from '../cours/store'
import { ecouterBibliotheque, injecterBibliotheque, lireBibliotheque, type Ressource } from '../ressources/store'
import { ecouterLus, ecouterMessages, injecterLus, injecterMessages, lireLusPourServeur, lireMessages, type MessageServeur } from '../messagerie/store'
import type { DocumentPro } from '../profil/equipe'
import { ecouterCampagnes, injecterCampagnes, lireCampagnes, type Campagne, type Envoi } from '../notifs/campagnes'
import { ecouterReglagesRelances, injecterReglagesRelances, lireReglagesRelances, type ReglagesRelances } from '../admin/relancesAuto'
import { ecouterDevoirs, injecterDevoirs, lireDevoirs, type Devoir, type Rendu } from '../devoirs/store'
import { ecouterReglements, injecterReglements, lireReglements, type Reglement } from '../reglements/store'
import { ecouterRemuneration, injecterRemuneration, lireRemuneration, type Modalites, type Releve, type ReleveEnseignante } from '../remuneration/store'
import { ecouterFormations, injecterFormations, lireFormations, type Formation } from '../formations/store'
import { ecouterPlanning, injecterPlanning, lirePlanning, type Creneau, type Seance } from '../planning/store'
import { cleReponse, ecouterSondages, injecterSondages, lireSondages, type Reponse, type Sondage } from '../sondages/store'
import { ecouterAlternatifs, injecterAlternatifs, lireAlternatifs, type ProgrammeAlternatif } from '../programme/alternatifs'
import { ecouterNotifsServeur, injecterNotifsServeur, lireNotifsServeur, type NotifServeur } from '../notifs/store'
import { injecterAnnoncesRecues, type AnnonceRecue } from '../annonces/recues'
import { ecouterExperience, injecterExperience, lireExperience, type Experience } from '../experience/store'
import { ecouterCategoriesPeda, injecterCategoriesPeda, lireCategoriesPeda, type CategoriePeda } from '../pedagogie/categories'
import { calculerDestinataire, ecouterNotifsAuto, injecterNotifsAuto, lireNotifsAuto, type GroupeEleves, type NotifAuto, type NotifDestinataire, type ReglagesNotif, type Variante } from '../notifs/auto'

interface Ligne { collection: string; cle: string; eleve: string | null; enseignante: string | null; donnees: unknown }
type Portee = Pick<Ligne, 'eleve' | 'enseignante' | 'donnees'>

interface Liaison {
  collection: string
  roles: Role[]                                          // qui charge cette collection
  ecrit: (role: Role, cle: string, moi: string, eleve: string | null) => boolean // qui peut l'envoyer (l'administration : tout)
  cree?: boolean                                         // une élève ou une enseignante peut créer et supprimer des lignes
  publierAbsentes?: boolean                              // lignes calculées sur l'appareil et absentes du serveur : envoyées au chargement
  graine?: boolean                                       // réglages : si le serveur est vide, on garde ceux de l'application et on les envoie
  facultative?: boolean                                  // confort (ex. conversations lues) : un refus du serveur n'est ni signalé ni réessayé
  extraire: () => Record<string, Portee>
  injecter: (lignes: Ligne[]) => void
  ecouter: (f: () => void) => () => void
}

// Valeurs par défaut d'un profil d'élève (fiche importée ou incomplète).
const PROFIL_VIDE = { avatar: 'sable', ville: '', fuseau: '', disponibilites: '', presentation: '', binome: null,
  visibilite: { presentation: 'prive', ville: 'prive', fuseau: 'prive', disponibilites: 'prive', objectifs: 'prive' } } as const
const enseignanteDe = (eleve: string) => lireAdmin().eleves[eleve]?.enseignante ?? null
const sansCle = <T extends object, K extends keyof T>(o: T, k: K) => { const c = { ...o }; delete c[k]; return c }

const LIAISONS: Liaison[] = [
  {
    collection: 'profil_eleve', roles: ['admin', 'eleve', 'enseignante'],
    ecrit: (role, cle, moi) => role === 'eleve' && cle === moi,
    extraire: () => Object.fromEntries(Object.entries(lireProfils().eleves).map(([id, p]) =>
      [id, { eleve: id, enseignante: enseignanteDe(id) ?? p.enseignanteId ?? null, donnees: sansCle(p, 'enseignanteId') }])),
    injecter: (l) => injecterProfils({ eleves: Object.fromEntries(l.map((x) => [x.cle, { ...PROFIL_VIDE, ...(x.donnees as ProfilEleve), enseignanteId: x.enseignante ?? undefined }])) }),
    ecouter: ecouterProfils,
  },
  {
    collection: 'abonnement', roles: ['admin', 'eleve', 'enseignante'],
    ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireProfils().abonnements).map(([id, a]) => [id, { eleve: id, enseignante: enseignanteDe(id), donnees: a }])),
    injecter: (l) => injecterProfils({ abonnements: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterProfils,
  },
  {
    collection: 'profil_enseignante', roles: ['admin', 'eleve', 'enseignante'],
    ecrit: (role, cle, moi) => role === 'enseignante' && cle === moi,
    extraire: () => Object.fromEntries(Object.entries(lireEquipe().enseignantes).map(([id, p]) => [id, { eleve: null, enseignante: id, donnees: p }])),
    injecter: (l) => injecterEquipe({ enseignantes: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterEquipe,
  },
  {
    collection: 'dossier_eleve', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireAdmin().eleves).map(([id, d]) => [id, { eleve: id, enseignante: d.enseignante, donnees: d }])),
    injecter: (l) => injecterAdmin({ eleves: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterAdmin,
  },
  {
    collection: 'dossier_enseignante', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireAdmin().enseignantes).map(([id, d]) => [id, { eleve: null, enseignante: id, donnees: d }])),
    injecter: (l) => injecterAdmin({ enseignantes: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterAdmin,
  },
]

/* ---------- Étape B ---------- */

const parEleve = <T,>(collection: string, lireTout: () => Record<string, T>, injecterTout: (t: Record<string, T>) => void, ecouter: Liaison['ecouter']): Liaison => ({
  collection, roles: ['admin', 'eleve', 'enseignante'], cree: true,
  ecrit: (role, cle, moi) => role === 'enseignante' || (role === 'eleve' && cle === moi),
  extraire: () => Object.fromEntries(Object.entries(lireTout()).map(([id, v]) => [id, { eleve: id, enseignante: null, donnees: v }])),
  injecter: (l) => injecterTout(Object.fromEntries(l.map((x) => [x.cle, x.donnees as T]))),
  ecouter,
})
const sansNote = (f: Fiche) => { const c = { ...f }; delete c.notePrivee; return c }

LIAISONS.push(
  parEleve<ProgrammeEleve>('programme', lireProgrammes, injecterProgrammes, ecouterProgrammes),
  parEleve<Progression>('progression', lireProgressions, injecterProgressions, ecouterProgressions),
  {
    collection: 'suivi', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role, _cle, moi, eleve) => role === 'eleve' && eleve === moi,
    extraire: () => Object.fromEntries(Object.entries(lireSuivis().suivis).map(([k, v]) => [k, { eleve: v.eleve, enseignante: null, donnees: v }])),
    injecter: (l) => injecterSuivis({ suivis: Object.fromEntries(l.map((x) => { const v = x.donnees as SuiviJour; return [cleSuivi(v.eleve, v.date), v] })) }),
    ecouter: ecouterSuivis,
  },
  {
    collection: 'suivi_commentaire', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role) => role === 'enseignante',
    extraire: () => Object.fromEntries(Object.entries(lireSuivis().commentaires).map(([k, v]) => [k, { eleve: v.eleve, enseignante: null, donnees: v }])),
    injecter: (l) => injecterSuivis({ commentaires: Object.fromEntries(l.map((x) => { const v = x.donnees as CommentaireSuivi; return [cleSuivi(v.eleve, v.date), v] })) }),
    ecouter: ecouterSuivis,
  },
  {
    collection: 'fiche', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role) => role === 'enseignante',
    extraire: () => Object.fromEntries(lireCours().fiches.map((f) => [f.id, { eleve: f.eleve, enseignante: null, donnees: sansNote(f) }])),
    injecter: (l) => {
      const notes = new Map(lireCours().fiches.filter((f) => f.notePrivee).map((f) => [f.id, f.notePrivee]))
      injecterCours({ fiches: l.map((x) => { const f = x.donnees as Fiche; return notes.has(f.id) ? { ...f, notePrivee: notes.get(f.id) } : f }) })
    },
    ecouter: ecouterCours,
  },
  {
    collection: 'note_privee', roles: ['admin', 'enseignante'], cree: true,
    ecrit: (role) => role === 'enseignante',
    extraire: () => Object.fromEntries(lireCours().fiches.filter((f) => f.notePrivee?.trim()).map((f) => [f.id, { eleve: f.eleve, enseignante: null, donnees: { texte: f.notePrivee } }])),
    injecter: (l) => {
      const notes = new Map(l.map((x) => [x.cle, (x.donnees as { texte: string }).texte]))
      injecterCours({ fiches: lireCours().fiches.map((f) => { const c = sansNote(f); return notes.has(f.id) ? { ...c, notePrivee: notes.get(f.id) } : c }) })
    },
    ecouter: ecouterCours,
  },
  {
    collection: 'point', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role) => role === 'enseignante',
    extraire: () => {
      const par: Record<string, Point[]> = {}
      for (const p of lireCours().points) (par[p.eleve] ??= []).push(p)
      return Object.fromEntries(Object.entries(par).map(([e, ps]) => [e, { eleve: e, enseignante: null, donnees: ps }]))
    },
    injecter: (l) => injecterCours({ points: l.flatMap((x) => x.donnees as Point[]) }),
    ecouter: ecouterCours,
  },
  {
    // Notifications adressées à une personne : écrites par l'administration (puis par le serveur à l'étape C).
    collection: 'notification', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireNotifsServeur()).map((n) => [n.id, { eleve: n.pour.type === 'eleve' ? n.pour.id : null, enseignante: n.pour.type === 'enseignante' ? n.pour.id : null, donnees: n }])),
    injecter: (l) => injecterNotifsServeur(Object.fromEntries(l.map((x) => [x.cle, x.donnees as NotifServeur]))),
    ecouter: ecouterNotifsServeur,
  },
  {
    collection: 'evaluation', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role) => role === 'enseignante',
    extraire: () => Object.fromEntries(lireCours().evaluations.map((e) => [e.id, { eleve: e.eleve, enseignante: null, donnees: e }])),
    injecter: (l) => injecterCours({ evaluations: l.map((x) => x.donnees as Evaluation) }),
    ecouter: ecouterCours,
  },
)

/* ---------- Étape D : données de l'administration, calendrier, annonces, signalements ---------- */

type CleAdmin = 'paiements' | 'relances' | 'presences' | 'emails' | 'avertissements' | 'journal' | 'notifications' | 'calendrier'
  | 'annonces' | 'signalements' | 'modeles' | 'modelesAvertissement' | 'automatisations' | 'procedures'
const tableauAdmin = <K extends CleAdmin>(collection: string, cle: K, options: Partial<Liaison> & { portee?: (x: any) => { eleve: string | null; enseignante: string | null } } = {}): Liaison => ({
  collection, roles: ['admin'], ecrit: () => false,
  extraire: () => Object.fromEntries((lireAdmin()[cle] as unknown as { id: string }[]).map((x) => [x.id, { ...(options.portee?.(x) ?? { eleve: null, enseignante: null }), donnees: x }])),
  injecter: (l) => injecterAdmin({ [cle]: l.map((x) => x.donnees) } as never),
  ecouter: ecouterAdmin,
  ...options,
})
const parEleveAdmin = (x: { eleve?: string }) => ({ eleve: x.eleve ?? null, enseignante: null })

// Catégories pédagogiques modifiées ou ajoutées (la liste de base reste dans l'application). Lues par toutes ;
// écrites par l'administration, et par une enseignante pour les catégories qu'elle ajoute (clé « ens-<dossier>-… »).
LIAISONS.push({
  collection: 'categorie_pedagogique', roles: ['admin', 'eleve', 'enseignante'], cree: true,
  ecrit: (role, cle, moi) => role === 'admin' || (role === 'enseignante' && !!moi && cle.startsWith(`ens-${moi}-`)),
  extraire: () => Object.fromEntries(Object.values(lireCategoriesPeda()).map((c) => [c.cle, { eleve: null, enseignante: c.par ?? null, donnees: c }])),
  injecter: (l) => injecterCategoriesPeda([...l.map((x) => x.donnees as CategoriePeda), ...Object.values(lireCategoriesPeda()).filter((c) => c.par && !l.some((x) => x.cle === c.cle))]),
  ecouter: ecouterCategoriesPeda,
})

LIAISONS.push(
  tableauAdmin('paiement', 'paiements', { portee: parEleveAdmin }),
  tableauAdmin('relance', 'relances', { portee: parEleveAdmin }),
  tableauAdmin('presence', 'presences', { portee: parEleveAdmin }),
  tableauAdmin('email', 'emails'),
  tableauAdmin('avertissement', 'avertissements'),
  tableauAdmin('journal', 'journal'),
  tableauAdmin('notification_admin', 'notifications'),
  tableauAdmin('annonce', 'annonces'),
  tableauAdmin('modele', 'modeles', { graine: true }),
  tableauAdmin('modele_avertissement', 'modelesAvertissement', { graine: true }),
  tableauAdmin('automatisation', 'automatisations', { graine: true }),
  tableauAdmin('procedure', 'procedures', { graine: true }),
  // Calendrier de l'institut : écrit par l'administration, lu par tout le monde.
  tableauAdmin('calendrier', 'calendrier', { roles: ['admin', 'eleve', 'enseignante'] }),
  // Signalements : envoyés par une enseignante, traités par l'administration.
  tableauAdmin('signalement', 'signalements', {
    roles: ['admin', 'enseignante'], cree: true, ecrit: (role) => role === 'enseignante',
    portee: (x: { eleve?: string; enseignante: string }) => ({ eleve: x.eleve ?? null, enseignante: x.enseignante }),
  }),
  {
    collection: 'formule', roles: ['admin'], ecrit: () => false, graine: true,
    extraire: () => Object.fromEntries(Object.entries(lireAdmin().formules).map(([k, v]) => [k, { eleve: null, enseignante: null, donnees: v }])),
    injecter: (l) => injecterAdmin({ formules: { ...lireAdmin().formules, ...Object.fromEntries(l.map((x) => [x.cle, x.donnees])) } as never }),
    ecouter: ecouterAdmin,
  },
)

/* ---------- Étape D (2/2) : messagerie, ressources, documents ---------- */

LIAISONS.push(
  {
    // Messages : chacune ne lit que les conversations dont elle est membre (règle du serveur).
    collection: 'message', roles: ['admin', 'eleve', 'enseignante'], cree: true, ecrit: () => true,
    extraire: () => Object.fromEntries(Object.values(lireMessages()).map((m) => [m.id, { eleve: null, enseignante: null, donnees: m }])),
    injecter: (l) => injecterMessages(Object.fromEntries(l.map((x) => [x.cle, x.donnees as MessageServeur]))),
    ecouter: ecouterMessages,
  },
  {
    // Conversations lues : une ligne par compte (clé = identifiant du compte), lue et écrite par son seul titulaire.
    collection: 'lus', roles: ['admin', 'eleve', 'enseignante'], cree: true, facultative: true,
    ecrit: (_r, cle) => cle === lireSession().session?.user.id,
    extraire: () => { const id = lireSession().session?.user.id; return id ? { [id]: { eleve: null, enseignante: null, donnees: lireLusPourServeur() } } : {} },
    injecter: (l) => { const id = lireSession().session?.user.id; const moi = l.find((x) => x.cle === id); if (moi) injecterLus(moi.donnees as Record<string, string>) },
    ecouter: ecouterLus,
  },
  {
    // Bibliothèque de ressources : publiée par l'administration, lue par toutes.
    collection: 'ressource', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false,
    extraire: () => Object.fromEntries(lireBibliotheque().ressources.map((r) => [r.id, { eleve: null, enseignante: null, donnees: r }])),
    injecter: (l) => {
      const ressources = l.map((x) => x.donnees as Ressource)
      injecterBibliotheque({ ressources, categories: Array.from(new Set([...lireBibliotheque().categories, ...ressources.map((r) => r.categorie)])) })
    },
    ecouter: ecouterBibliotheque,
  },
  {
    // Documents (contrats, documents de l'équipe…) : chacune ne lit que ceux qui lui sont destinés (règle du serveur).
    collection: 'document', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false,
    extraire: () => Object.fromEntries(lireEquipe().documents.map((d) => [d.id, { eleve: null, enseignante: null, donnees: d }])),
    injecter: (l) => injecterEquipe({ documents: l.map((x) => x.donnees as DocumentPro) }),
    ecouter: ecouterEquipe,
  },
)

/* ---------- Programmes alternatifs (privés : seule l'élève les lit, ni l'enseignante ni l'administration) ---------- */

LIAISONS.push({
  collection: 'programme_prive', roles: ['eleve'], cree: true,
  ecrit: (role, cle, moi) => role === 'eleve' && cle === moi,
  extraire: () => Object.fromEntries(Object.entries(lireAlternatifs()).map(([e, l]) => [e, { eleve: e, enseignante: null, donnees: l }])),
  injecter: (l) => injecterAlternatifs(Object.fromEntries(l.map((x) => [x.cle, x.donnees as ProgrammeAlternatif[]]))),
  ecouter: ecouterAlternatifs,
})

/* ---------- Annonces : une copie par destinataire, lue par elle seule ---------- */

LIAISONS.push({
  collection: 'annonce_recue', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false, publierAbsentes: true,
  extraire: () => {
    if (lireSession().compte?.role !== 'admin') return {}
    const d = lireAdmin(), auj = new Date().toISOString().slice(0, 10)
    const lignes: [string, { eleve: string | null; enseignante: string | null; donnees: AnnonceRecue }][] = []
    for (const a of d.annonces.filter((x) => x.fin >= auj)) {
      const donnees: AnnonceRecue = { id: a.id, titre: a.titre, texte: a.texte, debut: a.debut, fin: a.fin, par: a.par, notifier: a.notifier }
      const { eleves, enseignantes } = destinatairesDe(a.cible, d)
      eleves.forEach((id) => lignes.push([`${a.id}:eleve:${id}`, { eleve: id, enseignante: null, donnees }]))
      enseignantes.forEach((id) => lignes.push([`${a.id}:enseignante:${id}`, { eleve: null, enseignante: id, donnees }]))
    }
    return Object.fromEntries(lignes)
  },
  injecter: (l) => { if (lireSession().compte?.role !== 'admin') injecterAnnoncesRecues(Object.fromEntries(l.map((x) => { const a = x.donnees as AnnonceRecue; return [a.id, a] }))) },
  ecouter: (f) => { const a = ecouterAdmin(f), b = ecouterProfils(f); return () => { a(); b() } },
})

/* ---------- Notifications automatiques (réglages de l'administration) ---------- */

const ecouterTout = (...l: ((f: () => void) => () => void)[]) => (f: () => void) => { const fins = l.map((e) => e(f)); return () => fins.forEach((x) => x()) }
LIAISONS.push(
  {
    collection: 'notif_auto', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireNotifsAuto().notifs).map((n) => [n.id, { eleve: null, enseignante: null, donnees: n }])),
    injecter: (l) => injecterNotifsAuto({ notifs: Object.fromEntries(l.map((x) => [x.cle, x.donnees as NotifAuto])) }),
    ecouter: ecouterNotifsAuto,
  },
  {
    collection: 'notif_variantes', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireNotifsAuto().variantes).map(([cat, v]) => [cat, { eleve: null, enseignante: null, donnees: { categorie: cat, variantes: v } }])),
    injecter: (l) => injecterNotifsAuto({ variantes: Object.fromEntries(l.map((x) => [x.cle, (x.donnees as { variantes: Variante[] }).variantes])) }),
    ecouter: ecouterNotifsAuto,
  },
  {
    collection: 'groupe_eleves', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireNotifsAuto().groupes).map((g) => [g.id, { eleve: null, enseignante: null, donnees: g }])),
    injecter: (l) => injecterNotifsAuto({ groupes: Object.fromEntries(l.map((x) => [x.cle, x.donnees as GroupeEleves])) }),
    ecouter: ecouterNotifsAuto,
  },
  {
    collection: 'notif_reglages', roles: ['admin'], ecrit: () => false,
    extraire: () => ({ autorisation: { eleve: null, enseignante: null, donnees: lireNotifsAuto().reglages } }),
    injecter: (l) => { const r = l.find((x) => x.cle === 'autorisation'); if (r) injecterNotifsAuto({ reglages: r.donnees as ReglagesNotif }) },
    ecouter: ecouterNotifsAuto,
  },
  {
    // Niveaux effectifs de chaque destinataire, calculés par l'administration à chaque changement de règle,
    // de formule ou de groupe. Chacune ne lit que la sienne ; le serveur s'en sert pour décider des envois.
    collection: 'notif_destinataire', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false, publierAbsentes: true,
    extraire: () => {
      if (lireSession().compte?.role !== 'admin') return {}
      const d = lireNotifsAuto(), p = lireProfils()
      const eleves = Object.keys(p.eleves).map((id) => [`eleve:${id}`, { eleve: id, enseignante: null, donnees: calculerDestinataire({ type: 'eleve', id }, p.abonnements[id]?.formule, d) }] as const)
      const ens = Object.keys(lireEquipe().enseignantes).map((id) => [`enseignante:${id}`, { eleve: null, enseignante: id, donnees: calculerDestinataire({ type: 'enseignante', id }, undefined, d) }] as const)
      return Object.fromEntries([...eleves, ...ens])
    },
    injecter: (l) => {
      if (lireSession().compte?.role === 'admin') return
      injecterNotifsAuto({ destinataires: Object.fromEntries(l.map((x) => [x.cle, x.donnees as NotifDestinataire])) })
    },
    ecouter: ecouterTout(ecouterNotifsAuto, ecouterProfils, ecouterEquipe),
  },
)

/* ---------- Notifications personnalisées ---------- */

LIAISONS.push(
  {
    collection: 'campagne_notif', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireCampagnes().campagnes).map((c) => [c.id, { eleve: null, enseignante: null, donnees: c }])),
    injecter: (l) => injecterCampagnes({ campagnes: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Campagne])) }),
    ecouter: ecouterCampagnes,
  },
  {
    // Historique écrit par le serveur à chaque envoi.
    collection: 'campagne_envoi', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireCampagnes().envois).map((e) => [e.id, { eleve: null, enseignante: null, donnees: e }])),
    injecter: (l) => injecterCampagnes({ envois: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Envoi])) }),
    ecouter: ecouterCampagnes,
  },
)

/* ---------- Réglages des relances automatiques de paiement ---------- */

LIAISONS.push({
  collection: 'reglage', roles: ['admin'], ecrit: () => false, graine: true,
  extraire: () => ({ 'relances-paiement': { eleve: null, enseignante: null, donnees: lireReglagesRelances() } }),
  injecter: (l) => { const r = l.find((x) => x.cle === 'relances-paiement'); if (r) injecterReglagesRelances(r.donnees as ReglagesRelances) },
  ecouter: ecouterReglagesRelances,
})

/* ---------- Devoirs ---------- */

LIAISONS.push(
  {
    // L'enseignante de l'élève les crée, les modifie et les corrige ; l'élève les lit ; l'administration les consulte.
    collection: 'devoir', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role, _c, _m, eleve) => role === 'enseignante' && eleve !== null,
    extraire: () => Object.fromEntries(Object.values(lireDevoirs().devoirs).map((x) => [x.id, { eleve: x.eleve, enseignante: null, donnees: x }])),
    injecter: (l) => injecterDevoirs({ devoirs: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Devoir])) }),
    ecouter: ecouterDevoirs,
  },
  {
    // L'élève rend son devoir (effectué, réponse) ; son enseignante et l'administration le lisent.
    collection: 'devoir_rendu', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role, _c, moi, eleve) => role === 'eleve' && eleve === moi,
    extraire: () => Object.fromEntries(Object.values(lireDevoirs().rendus).map((r) => [r.devoir, { eleve: r.eleve, enseignante: null, donnees: r }])),
    injecter: (l) => injecterDevoirs({ rendus: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Rendu])) }),
    ecouter: ecouterDevoirs,
  },
)

/* ---------- Évaluations de l'institut ---------- */

LIAISONS.push(
  {
    // Épreuves complètes (corrigé compris) : administration seulement.
    collection: 'epreuve', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireEvaluations().epreuves).map((x) => [x.id, { eleve: null, enseignante: null, donnees: x }])),
    injecter: (l) => injecterEvaluations({ epreuves: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Epreuve])) }),
    ecouter: ecouterEvaluations,
  },
  {
    // Résultats complets, brouillons compris : administration seulement.
    collection: 'resultat_admin', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireEvaluations().resultats).map((x) => [x.id, { eleve: null, enseignante: null, donnees: x }])),
    injecter: (l) => injecterEvaluations({ resultats: Object.fromEntries(l.map((x) => [x.cle, x.donnees as ResultatEval])) }),
    ecouter: ecouterEvaluations,
  },
  {
    // Copies corrigées publiées (lien ou PDF) : lues par la seule élève concernée, jamais par son enseignante.
    collection: 'copie_evaluation', roles: ['admin', 'eleve'], ecrit: () => false, publierAbsentes: true,
    extraire: () => Object.fromEntries(Object.values(lireEvaluations().resultats).map((r) => copiesPubliees(r)).filter((c): c is CopiesEleve => !!c).map((c) => [c.id, { eleve: c.eleve, enseignante: null, donnees: c }])),
    injecter: (l) => { if (lireSession().compte?.role !== 'admin') injecterEvaluations({ copies: Object.fromEntries(l.map((x) => [x.cle, x.donnees as CopiesEleve])) }) },
    ecouter: ecouterEvaluations,
  },
  {
    // Copie par élève (épreuve:élève), calculée par l'administration, sans copie corrigée : lue par l'élève concernée
    // et par son enseignante (résultats publiés uniquement). Écrire ces copies ne déclenche aucune notification.
    collection: 'evaluation_eleve', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false, publierAbsentes: true,
    extraire: () => {
      const d = lireEvaluations(), a = lireAdmin()
      return Object.fromEntries(Object.values(d.epreuves).flatMap((e) => e.eleves.map((el) => [cleResultat(e.id, el), { eleve: el, enseignante: a.eleves[el]?.enseignante || null, donnees: versionEleve(e, d.resultats[cleResultat(e.id, el)], el) }])))
    },
    injecter: (l) => {
      if (lireSession().compte?.role === 'admin') return
      // Une enseignante reçoit une copie par élève : les listes d'élèves et de sessions d'une même épreuve sont réunies.
      const epreuves: Record<string, Epreuve> = {}
      for (const x of l.map((y) => y.donnees as ReturnType<typeof versionEleve>)) {
        const avant = epreuves[x.epreuve.id]
        epreuves[x.epreuve.id] = avant ? { ...x.epreuve, eleves: [...new Set([...avant.eleves, ...x.epreuve.eleves])], sessions: [...avant.sessions, ...x.epreuve.sessions.filter((s) => !avant.sessions.some((t) => t.n === s.n))].sort((a, b) => a.n - b.n) } : x.epreuve
      }
      const lignes = l.map((x) => x.donnees as ReturnType<typeof versionEleve>)
      injecterEvaluations({ epreuves, resultats: Object.fromEntries(lignes.filter((x) => x.resultat).map((x) => [x.resultat!.id, x.resultat!])) })
    },
    ecouter: ecouterEvaluations,
  },
)

/* ---------- Règlements intérieurs ---------- */

LIAISONS.push(
  {
    // Version publiée : lue par les élèves (« eleves ») ou par les enseignantes (« enseignantes »), règle du serveur.
    collection: 'reglement', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireReglements().publies).map(([k, v]) => [k, { eleve: null, enseignante: null, donnees: v }])),
    injecter: (l) => injecterReglements({ publies: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Reglement])) }),
    ecouter: ecouterReglements,
  },
  {
    collection: 'reglement_brouillon', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireReglements().brouillons).map(([k, v]) => [k, { eleve: null, enseignante: null, donnees: v }])),
    injecter: (l) => injecterReglements({ brouillons: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Reglement])) }),
    ecouter: ecouterReglements,
  },
)

/* ---------- Rémunération des enseignantes ---------- */

LIAISONS.push(
  {
    collection: 'remuneration', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireRemuneration().modalites).map((m) => [m.enseignante, { eleve: null, enseignante: null, donnees: m }])),
    injecter: (l) => injecterRemuneration({ modalites: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Modalites])) }),
    ecouter: ecouterRemuneration,
  },
  {
    // Relevé complet (part de l'institut comprise) : administration seulement.
    collection: 'releve', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireRemuneration().releves).map((r) => [r.id, { eleve: null, enseignante: null, donnees: r }])),
    injecter: (l) => injecterRemuneration({ releves: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Releve])) }),
    ecouter: ecouterRemuneration,
  },
  {
    // Copie envoyée à l'enseignante : elle ne lit que les siennes (colonne enseignante, règle du serveur).
    collection: 'releve_enseignante', roles: ['admin', 'enseignante'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireRemuneration().copies).map((c) => [c.id, { eleve: null, enseignante: c.enseignante, donnees: c }])),
    injecter: (l) => injecterRemuneration({ copies: Object.fromEntries(l.map((x) => [x.cle, x.donnees as ReleveEnseignante | CopieFiche])) }),
    ecouter: ecouterRemuneration,
  },
)

LIAISONS.push(
  {
    // Groupes de versement et fiches de rémunération complètes : administration seulement (aucune règle ne les ouvre).
    collection: 'groupe_versement', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireFiches().groupes).map((g) => [g.id, { eleve: null, enseignante: null, donnees: g }])),
    injecter: (l) => injecterFiches({ groupes: Object.fromEntries(l.map((x) => [x.cle, x.donnees as GroupeVersement])) }),
    ecouter: ecouterFiches,
  },
  {
    collection: 'fiche_remuneration', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireFiches().fiches).map((f) => [f.id, { eleve: null, enseignante: null, donnees: f }])),
    injecter: (l) => injecterFiches({ fiches: Object.fromEntries(l.map((x) => [x.cle, x.donnees as FicheRem])) }),
    ecouter: ecouterFiches,
  },
)

LIAISONS.push(
  {
    // Contrats et fiches de travail en préparation : administration seulement.
    collection: 'document_pro', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireDocsPro().documents).map((x) => [x.id, { eleve: null, enseignante: null, donnees: x }])),
    injecter: (l) => injecterDocsPro({ documents: Object.fromEntries(l.map((x) => [x.cle, x.donnees as DocPro])) }),
    ecouter: ecouterDocsPro,
  },
  {
    // Document envoyé : lu uniquement par l'enseignante concernée (règle du script 11).
    collection: 'document_enseignante', roles: ['admin', 'enseignante'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireDocsPro().copies).map((c) => [c.id, { eleve: null, enseignante: c.enseignante, donnees: c }])),
    injecter: (l) => injecterDocsPro({ copies: Object.fromEntries(l.map((x) => [x.cle, x.donnees as CopieDocPro])) }),
    ecouter: ecouterDocsPro,
  },
)

/* ---------- Page « L'expérience Maison Hafidat » ---------- */

LIAISONS.push({
  // Une seule ligne (« page ») : écrite par l'administration, lue par toutes. Serveur vide : contenu par défaut.
  collection: 'experience', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false, graine: true,
  extraire: () => ({ page: { eleve: null, enseignante: null, donnees: lireExperience() } }),
  injecter: (l) => injecterExperience((l.find((x) => x.cle === 'page')?.donnees as Experience | undefined) ?? null),
  ecouter: ecouterExperience,
})

/* ---------- Formations et séminaires ---------- */

LIAISONS.push({
  // Écrites par l'administration ; lues par les personnes qui y ont accès (règle du serveur).
  collection: 'formation', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false,
  extraire: () => Object.fromEntries(Object.values(lireFormations()).map((f) => [f.id, { eleve: null, enseignante: null, donnees: f }])),
  injecter: (l) => injecterFormations(Object.fromEntries(l.map((x) => [x.cle, x.donnees as Formation]))),
  ecouter: ecouterFormations,
})

/* ---------- Planning des cours ---------- */

LIAISONS.push(
  {
    // Créneaux récurrents : écrits par l'administration ; lus par l'élève et son enseignante.
    collection: 'creneau', roles: ['admin', 'eleve', 'enseignante'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lirePlanning().creneaux).map((c) => [c.id, { eleve: c.eleve, enseignante: null, donnees: c }])),
    injecter: (l) => injecterPlanning({ creneaux: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Creneau])) }),
    ecouter: ecouterPlanning,
  },
  {
    // Séances : l'administration et l'enseignante de l'élève les renseignent (statut, report, rattrapage, lien).
    collection: 'seance', roles: ['admin', 'eleve', 'enseignante'], cree: true,
    ecrit: (role, _c, _m, eleve) => role === 'enseignante' && eleve !== null,
    extraire: () => Object.fromEntries(Object.values(lirePlanning().seances).map((x) => [x.id, { eleve: x.eleve, enseignante: null, donnees: x }])),
    injecter: (l) => injecterPlanning({ seances: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Seance])) }),
    ecouter: ecouterPlanning,
  },
)

/* ---------- Cartes de binôme ---------- */

LIAISONS.push({
  // L'élève publie seulement ce qu'elle a ouvert à son binôme ; le serveur ne la montre qu'à elle et à son binôme.
  collection: 'carte_binome', roles: ['eleve'], cree: true, publierAbsentes: true,
  ecrit: (role, cle, moi) => role === 'eleve' && cle === moi,
  extraire: () => {
    const moi = lireSession().compte?.dossier
    const p = moi ? lireProfils().eleves[moi] : undefined
    return Object.fromEntries(Object.entries({ ...lireCartes(), ...(p && moi ? { [moi]: vueBinome(p) } : {}) }).map(([k, c]) => [k, { eleve: k, enseignante: null, donnees: c }]))
  },
  injecter: (l) => injecterCartes(Object.fromEntries(l.map((x) => [x.cle, x.donnees as CarteBinome]))),
  ecouter: ecouterCartes,
})

/* ---------- Sondages ---------- */

LIAISONS.push(
  {
    // Écrits par l'administration ; chaque élève ne lit que ceux dont elle est destinataire (règle du serveur).
    collection: 'sondage', roles: ['admin', 'eleve'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.values(lireSondages().sondages).map((x) => [x.id, { eleve: null, enseignante: null, donnees: x }])),
    injecter: (l) => injecterSondages({ sondages: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Sondage])) }),
    ecouter: ecouterSondages,
  },
  {
    // Réponses : l'élève écrit et lit la sienne ; l'administration les lit toutes.
    collection: 'sondage_reponse', roles: ['admin', 'eleve'], cree: true,
    ecrit: (role, _c, moi, eleve) => role === 'eleve' && eleve === moi,
    extraire: () => Object.fromEntries(Object.values(lireSondages().reponses).map((r) => [cleReponse(r.sondage, r.eleve), { eleve: r.eleve, enseignante: null, donnees: r }])),
    injecter: (l) => injecterSondages({ reponses: Object.fromEntries(l.map((x) => [x.cle, x.donnees as Reponse])) }),
    ecouter: ecouterSondages,
  },
)

/* ---------- État ---------- */

const instantanes = new Map<string, Record<string, string>>() // dernière version connue du serveur, par collection
let enCours: Promise<void> | null = null
let minuteur: number | undefined
let demarree = false
let enAttente = false
const etatEnvoi = { erreur: false }
const abonnesEnvoi = new Set<() => void>()
export const ecouterEtatEnvoi = (f: () => void) => { abonnesEnvoi.add(f); return () => { abonnesEnvoi.delete(f) } }
export const lireEtatEnvoi = () => etatEnvoi.erreur
/** Dernier refus du serveur, par collection (vidé dès qu'un envoi de cette collection réussit). */
const erreursCollections = new Map<string, string>()
export const lireErreursSynchro = () => [...erreursCollections.entries()].map(([collection, message]) => ({ collection, message }))
const noterErreur = (collection: string, message: string) => { erreursCollections.set(collection, message); console.warn('Synchronisation', collection, message) }
const signalerErreur = (e: boolean) => { if (etatEnvoi.erreur !== e) { etatEnvoi.erreur = e; abonnesEnvoi.forEach((f) => f()) } }

const empreinte = (p: Portee) => JSON.stringify(p)
const instantane = (l: Liaison) => Object.fromEntries(Object.entries(l.extraire()).map(([k, v]) => [k, empreinte(v)]))
const ECRITURE_INDIVIDUELLE = new Set(['message', 'programme_prive', 'sondage_reponse'])
const actives = () => { const r = lireSession().compte?.role; return r ? LIAISONS.filter((l) => l.roles.includes(r)) : [] }

/* ---------- Lecture ---------- */

async function toutLire(): Promise<Ligne[]> {
  const lignes: Ligne[] = []
  const collections = Array.from(new Set(actives().map((l) => l.collection)))
  for (let depuis = 0; ; depuis += 1000) {
    const { data, error } = await supabase().from('enregistrements').select('collection, cle, eleve, enseignante, donnees')
      .in('collection', collections).order('collection').order('cle').range(depuis, depuis + 999)
    if (error) throw error
    lignes.push(...(data as Ligne[]))
    if (!data || data.length < 1000) return lignes
  }
}

async function charger(abandonner: () => boolean = () => false) {
  const lignes = await toutLire()
  if (abandonner()) return
  for (const l of actives()) {
    // Modifications locales pas encore envoyées dans cette collection : on garde la version locale.
    const connu = instantanes.get(l.collection)
    if (connu && Object.entries(l.extraire()).some(([k, v]) => connu[k] !== empreinte(v))) continue
    const siennes = lignes.filter((x) => x.collection === l.collection)
    if (l.graine && !siennes.length) {
      // Réglages encore absents du serveur : ceux de l'application seront envoyés (administration seulement).
      if (!instantanes.has(l.collection)) instantanes.set(l.collection, {})
      continue
    }
    l.injecter(siennes)
    const inst = instantane(l)
    if (l.publierAbsentes) Object.keys(inst).forEach((k) => { if (!siennes.some((x) => x.cle === k)) delete inst[k] })
    instantanes.set(l.collection, inst)
  }
}

/* ---------- Envoi ---------- */

async function envoyer(): Promise<boolean> {
  const compte = lireSession().compte
  if (!compte) return false
  const admin = compte.role === 'admin'
  let echec = false
  for (const l of actives()) {
    const avant = instantanes.get(l.collection) ?? {}
    const maintenant = l.extraire()
    const nouveau: Record<string, string> = { ...avant }
    const changees = Object.entries(maintenant).filter(([k, v]) => avant[k] !== empreinte(v))
    const supprimees = Object.keys(avant).filter((k) => !(k in maintenant))
    // Messages, programmes privés et réponses aux sondages : l'administration n'y a pas de droit général d'écriture.
    // Ils sont envoyés un par un, pour qu'un refus sur l'un ne bloque pas les autres.
    if (admin && changees.length && !ECRITURE_INDIVIDUELLE.has(l.collection) && !l.facultative) {
      const { error } = await supabase().from('enregistrements')
        .upsert(changees.map(([cle, v]) => ({ collection: l.collection, cle, ...v })), { onConflict: 'collection,cle' })
      if (error) { echec = true; noterErreur(l.collection, error.message) } else { erreursCollections.delete(l.collection); changees.forEach(([k, v]) => { nouveau[k] = empreinte(v) }) }
    } else {
      for (const [cle, v] of changees) {
        if (!l.ecrit(compte.role, cle, compte.dossier ?? '', v.eleve)) { nouveau[cle] = empreinte(v); continue } // modification locale non autorisée : ignorée
        const { error } = l.cree
          ? await supabase().from('enregistrements').upsert({ collection: l.collection, cle, eleve: v.eleve, enseignante: null, donnees: v.donnees }, { onConflict: 'collection,cle' })
          : await supabase().from('enregistrements').update({ donnees: v.donnees }).eq('collection', l.collection).eq('cle', cle)
        if (error && l.facultative) { nouveau[cle] = empreinte(v); continue } // réessayé à la prochaine modification
        if (error) { echec = true; noterErreur(l.collection, error.message) } else { erreursCollections.delete(l.collection); nouveau[cle] = empreinte(v) }
      }
      const aSupprimer = l.cree ? supprimees.filter((k) => l.ecrit(compte.role, k, compte.dossier ?? '', null)) : []
      supprimees.filter((k) => !aSupprimer.includes(k)).forEach((k) => { delete nouveau[k] })
      if (aSupprimer.length) {
        const { error } = await supabase().from('enregistrements').delete().eq('collection', l.collection).in('cle', aSupprimer)
        if (error) { echec = true; noterErreur(l.collection, error.message) } else aSupprimer.forEach((k) => { delete nouveau[k] })
      }
    }
    if (admin && supprimees.length) {
      const { error } = await supabase().from('enregistrements').delete().eq('collection', l.collection).in('cle', supprimees)
      if (error) { echec = true; noterErreur(l.collection, error.message) } else supprimees.forEach((k) => { delete nouveau[k] })
    }
    instantanes.set(l.collection, nouveau)
  }
  signalerErreur(echec)
  if (echec) planifier(10_000) // nouvel essai
  return !echec
}

function planifier(delai = 600) {
  enAttente = true
  window.clearTimeout(minuteur)
  minuteur = window.setTimeout(() => {
    enAttente = false
    enCours = (enCours ?? Promise.resolve()).then(() => envoyer()).then(() => undefined).catch((e) => { console.warn(e); signalerErreur(true); planifier(10_000) })
  }, delai)
}

/** Rafraîchit depuis le serveur (retour sur l'application), sauf si des modifications attendent d'être envoyées. */
async function rafraichir() {
  if (enAttente || !lireSession().compte) return
  await enCours
  // Une modification faite pendant l'attente ne doit jamais être écrasée par la copie du serveur.
  if (enAttente) return
  try { await charger(() => enAttente) } catch (e) { console.warn('Rafraîchissement', e) }
}

/** Envoie tout de suite les modifications en attente et indique si le serveur les a réellement enregistrées.
 *  Démonstration : rien n'est envoyé, l'enregistrement local suffit. */
export type ResultatEnvoi = { ok: boolean; detail?: string }

/** Envoie tout de suite. Avec `collections`, le résultat ne dépend que de ces collections :
 *  un refus sur une autre donnée, sans rapport, ne fait pas échouer la modification en cours. */
export async function envoyerMaintenant(collections?: string[]): Promise<ResultatEnvoi> {
  if (!MODE_REEL) return { ok: true }
  if (!lireSession().compte) return { ok: false, detail: 'session' }
  if (!demarree) return { ok: false, detail: 'non-demarree' }
  window.clearTimeout(minuteur); enAttente = false
  const tache = (enCours ?? Promise.resolve()).then(() => envoyer())
  enCours = tache.then(() => undefined).catch(() => undefined)
  try {
    const tout = await tache
    if (!collections) return tout ? { ok: true } : { ok: false, detail: lireErreursSynchro()[0]?.message }
    const refus = collections.map((c) => erreursCollections.get(c)).find(Boolean)
    return refus ? { ok: false, detail: refus } : { ok: true }
  } catch (e) { signalerErreur(true); planifier(10_000); return { ok: false, detail: String((e as Error)?.message ?? e) } }
}

export async function enregistrerMaintenant(): Promise<boolean> { return (await envoyerMaintenant()).ok }

/** Appelée à l'ouverture d'un espace par une personne connectée. Lève une erreur si le chargement échoue (nouvel essai possible). */
export async function demarrerSynchro() {
  if (demarree) return
  // Sans chargement réussi, rien n'est envoyé : on ne risque pas d'écraser le serveur avec une copie ancienne.
  await charger()
  demarree = true
  const vues = new Set<(f: () => void) => () => void>(actives().map((l) => l.ecouter))
  vues.forEach((ecouter) => ecouter(() => planifier()))
  window.addEventListener('focus', () => { void rafraichir() })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void rafraichir()
    else if (enAttente) void enregistrerMaintenant() // application mise en arrière-plan ou fermée : envoi immédiat
  })
  window.addEventListener('pagehide', () => { if (enAttente) void enregistrerMaintenant() })
  marquerDonneesPretes()
  // Élève : publie dès l'ouverture ce qui n'existe pas encore côté serveur (par exemple sa carte de binôme).
  if (lireSession().compte?.role === 'eleve') planifier()
}
