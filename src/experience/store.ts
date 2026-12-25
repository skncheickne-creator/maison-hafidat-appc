// Page « L'expérience Maison Hafidat » (profil de l'élève › Mon abonnement › Ce que comprend mon abonnement).
// Contenu entièrement géré par l'administration (Abonnements › Page « L'expérience »), synchronisé (collection
// « experience », une seule ligne « page ») : lu par toutes les élèves, écrit par l'administration.
// Les prestations peuvent être réservées à certaines formules ; un élément masqué n'est plus affiché sans être
// supprimé. Les projets à venir sont distincts des prestations : ils ne font jamais partie de l'abonnement.

import { useSyncExternalStore } from 'react'

export type StatutProjet = 'a-venir' | 'preparation' | 'bientot' | 'disponible'
export const STATUTS: Record<StatutProjet, string> = { 'a-venir': 'À venir', preparation: 'En préparation', bientot: 'Prochainement disponible', disponible: 'Disponible' }

/** `cours` : le texte est calculé selon le nombre de séances de la formule (« Deux cours individuels par semaine… »).
    `application` : la prestation ouvre le détail d'une application (bénéfices et fonctionnalités). */
export interface Prestation { id: string; texte: string; formules?: string[]; masque?: boolean; cours?: boolean; application?: 'maison-hafidat' | 'mushafi' }
export interface Benefice { id: string; titre: string; texte: string; masque?: boolean }
export interface Projet { id: string; titre: string; texte: string; statut: StatutProjet; masque?: boolean }
export interface Application { titre: string; intro: string; points: string[] }
export interface Experience {
  titre: string
  partie1: { titre: string; intro: string }
  partie2: { titre: string; intro: string; conclusion: string }
  partie3: { titre: string; intro: string; conclusion: string; mention: string }
  prestations: Prestation[]
  benefices: Benefice[]
  projets: Projet[]
  applications: Record<'maison-hafidat' | 'mushafi', Application>
}

export const EXPERIENCE_DEFAUT: Experience = {
  titre: 'L’expérience Maison Hafidat',
  partie1: { titre: 'Ce que comprend ton accompagnement', intro: '' },
  partie2: {
    titre: 'Ce que tu vas acquérir au sein de Maison Hafidat',
    intro: 'À travers notre méthode d’autodiscipline coranique, nous souhaitons te transmettre des connaissances et des habitudes qui te serviront bien au-delà de ton passage chez Maison Hafidat.',
    conclusion: 'Des connaissances, des compétences et des habitudes qui pourront te servir tout au long de ta vie, bi idhnillah.',
  },
  partie3: {
    titre: 'Prochainement chez Maison Hafidat',
    intro: 'De nouveaux projets sont en préparation pour enrichir ton expérience au sein de l’institut, en tenant compte de vos besoins et de vos suggestions.',
    conclusion: 'De belles choses se préparent, bi idhnillah.',
    mention: 'Ces projets ne font pas partie de ton abonnement actuel : leurs modalités seront précisées le moment venu.',
  },
  prestations: [
    { id: 'cours', texte: 'Des cours individuels avec une enseignante qualifiée.', cours: true },
    { id: 'suivi', texte: 'Un suivi quotidien de ton apprentissage.' },
    { id: 'formation', texte: 'Une formation initiale à la méthodologie et à l’organisation.' },
    { id: 'programme', texte: 'Un accompagnement dans la construction de ton programme coranique.' },
    { id: 'conseils', texte: 'Des conseils méthodologiques tout au long de ton parcours.' },
    { id: 'tajwid', texte: 'Des cours de sciences du tajwid.' },
    { id: 'seminaires', texte: 'Des séminaires.' },
    { id: 'supports', texte: 'Des supports pédagogiques.' },
    { id: 'appli', texte: 'L’accès à l’application Maison Hafidat.', application: 'maison-hafidat' },
    { id: 'mushafi', texte: 'L’accès à Mushafi après activation.', application: 'mushafi' },
    { id: 'binome', texte: 'La possibilité d’avoir un binôme ou un trinôme.' },
    { id: 'rencontres', texte: 'Deux rencontres entre élèves dans l’année.' },
    { id: 'administration', texte: 'Une administration à ta disposition.' },
  ],
  benefices: [
    { id: 'methodologie', titre: 'La maîtrise de la méthodologie coranique', texte: 'Comprendre comment mémoriser, réviser et consolider efficacement tes acquis.' },
    { id: 'organisation', titre: 'La maîtrise de ton organisation', texte: 'Apprendre à construire ton programme et à l’adapter aux différentes périodes de ta vie.' },
    { id: 'difficultes', titre: 'La compréhension de tes propres difficultés', texte: 'Identifier les causes de ta procrastination, de tes blocages et de tes irrégularités pour apprendre à y remédier.' },
    { id: 'autodiscipline', titre: 'L’acquisition de l’autodiscipline coranique', texte: 'Apprendre à travailler avec régularité sans dépendre constamment de ta motivation ou de ton enseignante.' },
    { id: 'memorisation', titre: 'Une progression dans ta mémorisation', texte: 'Augmenter progressivement la quantité de Coran mémorisée tout en solidifiant tes anciennes révisions.' },
    { id: 'tajwid', titre: 'Une meilleure maîtrise du tajwid', texte: 'Approfondir tes connaissances théoriques et améliorer leur application dans ta récitation.' },
    { id: 'spiritualite', titre: 'Le développement de ta spiritualité', texte: 'Renforcer ta relation avec Allah et accorder une place plus importante au Coran dans ta vie.' },
    { id: 'reflexion', titre: 'Le développement de ta capacité de réflexion', texte: 'Apprendre à analyser ton fonctionnement, à tirer des enseignements de tes expériences et à trouver tes propres solutions.' },
  ],
  projets: [
    { id: 'sejours', titre: 'Les séjours Coran', texte: 'Des séjours autour du Coran, de la foi et de la spiritualité.', statut: 'a-venir' },
    { id: 'podcast', titre: 'Le podcast Maison Hafidat', texte: 'Des épisodes autour du Coran, de la foi, de l’apprentissage et des difficultés que nous pouvons rencontrer.', statut: 'a-venir' },
    { id: 'seminaires', titre: 'De nouveaux séminaires thématiques', texte: 'La foi, la spiritualité, la méthodologie, l’organisation, la procrastination, la mémorisation et la révision.', statut: 'a-venir' },
    { id: 'supports', titre: 'Les supports Maison Hafidat', texte: 'Des supports pédagogiques et de réflexion conçus à partir de notre méthode.', statut: 'a-venir' },
    { id: 'intervenantes', titre: 'Des interventions de femmes inspirantes', texte: 'Des partages d’expériences, de parcours et de connaissances.', statut: 'a-venir' },
    { id: 'partage', titre: 'De nouveaux moments de partage entre élèves', texte: 'Pour renforcer les liens de sororité au sein de Maison Hafidat.', statut: 'a-venir' },
  ],
  applications: {
    // Fonctionnalités réellement présentes dans l'application.
    'maison-hafidat': {
      titre: 'L’application Maison Hafidat',
      intro: 'Ton espace d’apprentissage, au quotidien.',
      points: [
        'Ton programme personnel de révision et d’apprentissage, jour par jour.',
        'Le suivi quotidien de ton travail, partagé avec ton enseignante.',
        'Les fiches de cours et les devoirs de ton enseignante.',
        'Tes acquis et ta progression dans « Mon Coran ».',
        'La messagerie avec ton enseignante et l’administration.',
        'Les ressources pédagogiques et le calendrier de l’institut.',
        'Des rappels et des notifications pour garder ta régularité.',
      ],
    },
    // À compléter par l'administration : seuls des éléments certains sont indiqués par défaut.
    mushafi: {
      titre: 'Mushafi',
      intro: 'Accessible avec tes identifiants Maison Hafidat, après activation par l’administration.',
      points: [],
    },
  },
}

const nombre = ['', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept']
/** Texte de la prestation « cours » selon le nombre de séances hebdomadaires de la formule. */
export function texteCours(seances?: number, defaut = EXPERIENCE_DEFAUT.prestations[0].texte) {
  if (!seances || seances < 1) return defaut
  return `${nombre[seances] ?? seances} cours individuel${seances > 1 ? 's' : ''} par semaine avec une enseignante qualifiée.`
}
/** Prestations visibles pour une formule : non masquées, et réservées à cette formule si une liste est définie. */
export const prestationsPour = (e: Experience, formule?: string) =>
  e.prestations.filter((p) => !p.masque && (!p.formules?.length || (!!formule && p.formules.includes(formule))))

/* ---------- Magasin ---------- */
const CLE = 'mh-experience'
const abonnes = new Set<() => void>()
let cache: Experience | null = null
const completer = (e: Partial<Experience>): Experience => ({
  ...EXPERIENCE_DEFAUT, ...e,
  partie1: { ...EXPERIENCE_DEFAUT.partie1, ...e.partie1 }, partie2: { ...EXPERIENCE_DEFAUT.partie2, ...e.partie2 }, partie3: { ...EXPERIENCE_DEFAUT.partie3, ...e.partie3 },
  applications: { 'maison-hafidat': { ...EXPERIENCE_DEFAUT.applications['maison-hafidat'], ...e.applications?.['maison-hafidat'] }, mushafi: { ...EXPERIENCE_DEFAUT.applications.mushafi, ...e.applications?.mushafi } },
})
export function lireExperience(): Experience {
  if (cache) return cache
  try { const j = localStorage.getItem(CLE); cache = j ? completer(JSON.parse(j)) : EXPERIENCE_DEFAUT } catch { cache = EXPERIENCE_DEFAUT }
  return cache
}
export function enregistrerExperience(e: Experience) {
  cache = e
  try { localStorage.setItem(CLE, JSON.stringify(e)) } catch { /* */ }
  abonnes.forEach((f) => f())
}
export const injecterExperience = (e: Partial<Experience> | null) => { if (e) enregistrerExperience(completer(e)) }
export const ecouterExperience = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useExperience = () => useSyncExternalStore(ecouterExperience, lireExperience, lireExperience)
export const nouvelIdExp = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
