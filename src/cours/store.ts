// Suivi des cours, partagé entre l'enseignante et l'élève : fiches de suivi, devoirs, points à retravailler, évaluations.
// Démonstration : gardé sur l'appareil. En phase 1, tables Supabase : la note privée de l'enseignante sera dans une
// colonne que les règles d'accès (RLS) ne laissent jamais lire par l'élève.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import { ajouterNotifPubliee } from '../ressources/store'
import { infoCategorie } from '../pedagogie/categories'

// Catégories : voir pedagogie/categories.ts (liste de base, réglages de l'administration, ajouts des enseignantes).
export type CatTravail = string
/** Ancien nom conservé : nom et couleur d'une catégorie (liste à jour, ou nom gardé avec l'élément). */
export const CATS_TRAVAIL = new Proxy({} as Record<string, { nom: string; couleur: string }>, { get: (_, cle) => infoCategorie(String(cle)) })

export interface Element { cat: CatTravail; texte: string; catNom?: string; catCouleur?: string }
export interface Fiche {
  id: string
  eleve: string
  enseignante: string
  date: string                 // AAAA-MM-JJ
  travail: string              // travail réalisé pendant le cours (visible)
  recitation?: { passage: string; niveau: string }
  appreciation: string         // appréciation pédagogique (visible)
  devoirs: Element[]           // pour le prochain cours (visible)
  prochainCours?: string       // AAAA-MM-JJTHH:MM
  notePrivee?: string          // réservée à l'équipe, jamais montrée à l'élève
  publieeLe?: string           // date et heure de la dernière publication (notification de l'élève)
}
export interface Point { id: string; eleve: string; cat: CatTravail; texte: string; depuis: string; acquisLe?: string; catNom?: string; catCouleur?: string }
export interface Evaluation {
  id: string; eleve: string; titre: string; type: string; date: string; note: number; sur: number
  appreciation: string; corrections: string[]; enseignante: string
}
interface Donnees { fiches: Fiche[]; points: Point[]; evaluations: Evaluation[] }

const DEMO: Donnees = {
  fiches: [
    { id: 'f-1210', eleve: 'maryam', enseignante: 'Moualima Amina', date: '2026-12-10',
      travail: 'Récitation d’Al-Mulk en entier, puis travail des règles du noun sakin sur Al-Qalam, versets 1 à 8.',
      recitation: { passage: 'Al-Mulk, versets 1 à 30', niveau: 'Très bien' },
      appreciation: 'Belle régularité cette semaine, ta récitation d’Al-Mulk est fluide. Garde ce rythme et sois attentive à la durée des madd.',
      devoirs: [
        { cat: 'apprentissage', texte: 'Réciter Al-Qalam, versets 1 à 15' },
        { cat: 'tajwid', texte: 'Retravailler l’idgham sans ghunna' },
        { cat: 'revision', texte: 'Réviser Al-Mulk une fois par jour' },
      ],
      prochainCours: '2026-12-14T18:00',
      notePrivee: 'Un peu fatiguée en fin de séance, à surveiller. Proposer un créneau plus tôt si possible.' },
    { id: 'f-1203', eleve: 'maryam', enseignante: 'Moualima Amina', date: '2026-12-03',
      travail: 'Révision de ‘Abasa et At-Takwir, introduction de l’idgham.',
      recitation: { passage: '‘Abasa, versets 1 à 42', niveau: 'Bien' },
      appreciation: 'Quelques confusions entre ‘Abasa et At-Takwir : c’est normal à ce stade. Relis-les à voix haute l’une après l’autre.',
      devoirs: [{ cat: 'revision', texte: 'Relire ‘Abasa puis At-Takwir chaque soir' }, { cat: 'tajwid', texte: 'Repérer trois exemples d’idgham dans Al-Mulk' }],
      prochainCours: '2026-12-10T18:00' },
    { id: 'f-1126', eleve: 'maryam', enseignante: 'Moualima Amina', date: '2026-11-26',
      travail: 'Bilan du Juz ‘Amma et choix des objectifs de décembre.',
      appreciation: 'Excellent travail sur le Juz ‘Amma, macha Allah. Nous passons au Juz Tabarak avec Al-Mulk.',
      devoirs: [{ cat: 'apprentissage', texte: 'Commencer Al-Mulk, versets 1 à 10' }], prochainCours: '2026-12-03T18:00' },
  ],
  points: [
    { id: 'p1', eleve: 'maryam', cat: 'tajwid', texte: 'Prolonger les madd de deux temps', depuis: '2026-12-10' },
    { id: 'p2', eleve: 'maryam', cat: 'revision', texte: 'Confusion entre ‘Abasa et At-Takwir', depuis: '2026-12-03' },
    { id: 'p3', eleve: 'maryam', cat: 'prononciation', texte: 'Distinguer le ḥa et le ha', depuis: '2026-11-26' },
    { id: 'p4', eleve: 'maryam', cat: 'tajwid', texte: 'Qalqala sur le dal en fin de verset', depuis: '2026-11-19', acquisLe: '2026-12-03' },
  ],
  evaluations: [
    { id: 'e-tajwid1', eleve: 'maryam', titre: 'Examen de tajwid', type: 'Niveau 1', date: '2026-11-28', note: 16, sur: 20, enseignante: 'Moualima Amina',
      appreciation: 'Bonne maîtrise des règles du noun sakin et du tanwin. Les madd restent à consolider.',
      corrections: ['Madd tabi‘i parfois raccourci (Al-Fatiha, verset 4)', 'Ikhfa à marquer davantage (Al-Mulk, verset 13)'] },
    { id: 'e-amma', eleve: 'maryam', titre: 'Récitation du Juz ‘Amma', type: 'Bilan de juz', date: '2026-11-14', note: 17, sur: 20, enseignante: 'Moualima Amina',
      appreciation: 'Récitation fluide et sûre. Deux hésitations dans An-Nazi‘at.',
      corrections: ['An-Nazi‘at, versets 27 à 30 : enchaînement à revoir'] },
    { id: 'e-makharij', eleve: 'maryam', titre: 'Les zones d’articulation', type: 'Contrôle', date: '2026-10-31', note: 14, sur: 20, enseignante: 'Moualima Amina',
      appreciation: 'Les lettres de la gorge sont bien placées ; la langue demande encore de l’attention.',
      corrections: ['Confusion entre le ṣad et le sin', 'Le ḍad à travailler'] },
  ],
}

const CLE = 'mh-cours'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  const initial = demoOu(DEMO, { fiches: [], points: [], evaluations: [] } as typeof DEMO)
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? JSON.parse(b) : initial } catch { cache = initial }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireCours = lire
export const useCours = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f) } }, lire, lire)
export const injecterCours = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterCours = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
const useDonnees = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

/** Vue élève : la note privée de l'enseignante est retirée ici, avant tout affichage. */
export type FicheEleve = Omit<Fiche, 'notePrivee'>
const pourEleve = ({ notePrivee: _np, ...f }: Fiche): FicheEleve => { void _np; return f }

export function useCoursEleve(eleve: string) {
  const d = useDonnees()
  const fiches = d.fiches.filter((f) => f.eleve === eleve).sort((a, b) => b.date.localeCompare(a.date)).map(pourEleve)
  return {
    fiches,
    derniere: fiches[0],
    points: d.points.filter((p) => p.eleve === eleve && !p.acquisLe).sort((a, b) => b.depuis.localeCompare(a.depuis)),
    pointsAcquis: d.points.filter((p) => p.eleve === eleve && p.acquisLe).sort((a, b) => b.acquisLe!.localeCompare(a.acquisLe!)),
    evaluations: d.evaluations.filter((e) => e.eleve === eleve).sort((a, b) => b.date.localeCompare(a.date)),
  }
}

/** Vue enseignante : tout, y compris la note privée. */
export function useCoursEnseignante(eleve: string) {
  const d = useDonnees()
  return {
    fiches: d.fiches.filter((f) => f.eleve === eleve).sort((a, b) => b.date.localeCompare(a.date)),
    points: d.points.filter((p) => p.eleve === eleve),
  }
}

export function enregistrerFiche(f: Fiche, nouvelle: boolean) {
  const d = lire()
  f = { ...f, publieeLe: new Date().toISOString() }
  const fiches = d.fiches.some((x) => x.id === f.id) ? d.fiches.map((x) => (x.id === f.id ? f : x)) : [f, ...d.fiches]
  ecrire({ ...d, fiches })
  ajouterNotifPubliee({ id: `fiche-${f.id}-${Date.now().toString(36)}`, titre: nouvelle ? 'Ta fiche de suivi est disponible' : 'Ta fiche de suivi a été mise à jour',
    lien: `/eleve/coran/fiches/${f.id}`, destinataires: [f.eleve], creeLe: Date.now() })
}

export function enregistrerPoints(eleve: string, points: Point[]) {
  const d = lire()
  ecrire({ ...d, points: [...d.points.filter((p) => p.eleve !== eleve), ...points] })
}

export const nouvelIdCours = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

/** Vue administration : toutes les fiches, points et évaluations de l'institut. */
export const useCoursTous = () => useDonnees()

/** Import (reprise de données) : ajoute des fiches sans envoyer de notification ; ignore celles déjà présentes. */
export function importerFiches(fiches: Fiche[]) {
  const d = lire()
  const cles = new Set(d.fiches.map((f) => `${f.eleve}|${f.date}`))
  const nouvelles = fiches.filter((f) => !cles.has(`${f.eleve}|${f.date}`))
  ecrire({ ...d, fiches: [...nouvelles, ...d.fiches] })
  return nouvelles.length
}

/** Résultat d'évaluation publié par l'administration (visible par l'élève et son enseignante). */
export function enregistrerEvaluation(e: Evaluation) {
  const d = lire()
  ecrire({ ...d, evaluations: d.evaluations.some((x) => x.id === e.id) ? d.evaluations.map((x) => (x.id === e.id ? e : x)) : [e, ...d.evaluations] })
}
export function supprimerEvaluation(id: string) { const d = lire(); ecrire({ ...d, evaluations: d.evaluations.filter((x) => x.id !== id) }) }
