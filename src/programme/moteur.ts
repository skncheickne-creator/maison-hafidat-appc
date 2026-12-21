// Moteur de règles du programme : toutes les références et tous les calculs passent par ici.
// Il s'appuie uniquement sur les données du mushaf de Médine (604 pages) et ne devine rien :
// l'assistant ou l'élève lui donnent des consignes structurées, il produit les tâches jour par jour.

import { DEBUT_PAGE, DEBUT_JUZ, NB_PAGES, SOURATES } from '../donnees/mushaf'
import { NB_VERSETS_TOTAL, dernierIdSourate, idVerset, pageVerset, poidsVerset, premierIdSourate, refVerset } from '../progression/calcul'

export type Ref = { s: number; a: number }
export type Passage =
  | { type: 'versets'; de: Ref; a: Ref }
  | { type: 'pages'; de: number; a: number }

export type Mode = 'repartir' | 'quotidien'
/** Sens d'apprentissage : croissant (Al-Fatiha → An-Nas) ou décroissant (sourates de la fin vers le début,
 *  chaque sourate étant apprise de son premier à son dernier verset). */
export type Sens = 'croissant' | 'decroissant'
export type Portee = 'semaine' | 'periode'

export interface Consigne {
  id: string
  cat: string
  passage?: Passage
  /** Plusieurs passages distincts (tilawah, lecture, récupération, catégories personnelles). Prioritaire sur passage. */
  passages?: Passage[]
  /** Création manuelle : les jours choisis s'appliquent tels quels, même un jour de repos. */
  joursLibres?: boolean
  acquis?: Passage[]
  mode: Mode
  portee?: Portee
  jours?: number[]
  quantite?: { valeur: number; unite: 'page' | 'verset' }
  sourates?: boolean
  derniersJours?: number
  note?: string
  /** Apprentissage : sens du parcours (croissant par défaut). */
  sens?: Sens
  /** Apprentissage : passages déjà mémorisés à réapprendre malgré tout (choix de l'élève ou de l'enseignante). */
  reapprendre?: Passage[]
  /** Apprentissage : ne pas sauter les passages mémorisés (désactive le saut automatique). */
  ignorerAcquis?: boolean
  /** Révision : acquis repris de « Mon Coran » à chaque génération ou actualisation (au lieu d'une liste figée). */
  acquisAuto?: boolean
  /** Travail hors Coran (Nourania, exercice pratique, catégorie personnelle) : jamais lié au Moushaf ni aux acquis. */
  libre?: TravailLibre
}

/**
 * Support pédagogique d'une tâche hors Coran : fichier privé de l'élève (lisible par elle et son enseignante),
 * lien externe, ou ressource de l'institut (simple renvoi : le document n'est jamais recopié).
 */
export interface Support { type: 'fichier' | 'lien' | 'ressource'; ref: string; nom: string; mime?: string }

/**
 * Travail hors Coran. Les pages sont celles du livre de l'élève (Nourania, cahier d'exercices…), jamais les
 * 604 pages du Moushaf : ces tâches n'ont ni « pages » ni « versets », et n'entrent dans aucun calcul coranique.
 */
export interface TravailLibre {
  /** Numéro ou nom de la leçon (ou de l'exercice). */
  lecon?: string
  /** Pages du livre de travail, de… à… */
  livre?: { de: number; a: number }
  /** Nombre de pages, sans plage précise. */
  nbPages?: number
  /** Durée en minutes. */
  duree?: number
  /** Consigne libre. */
  texte?: string
  /** « chaque » : le même travail chaque jour choisi ; « auto » : pages du livre réparties ; « manuel » : pages fixées jour par jour. */
  repartition: 'chaque' | 'auto' | 'manuel'
  /** Répartition automatique : pages par jour, et nombre de jours pour chaque portion (pour la retravailler). */
  parJour?: number
  repeter?: number
  /** Répartition manuelle : pages du livre par jour de la semaine (0 = dimanche). */
  plan?: Record<number, { de: number; a: number }>
  support?: Support
  /** Premier jour de ce travail (dernière modification) : la répartition part de là. */
  debut?: string
}
/** Ce qu'une tâche hors Coran garde pour l'affichage du jour (document compris). */
export interface DetailLibre { lecon?: string; livre?: [number, number]; nbPages?: number; duree?: number; texte?: string; support?: Support }

/** Ce que le générateur sait de l'élève au moment de générer. */
export interface Contexte {
  /** Versets mémorisés (1 = maîtrisé ou à consolider), indexés par idVerset. */
  memorises?: ArrayLike<number>
  /** Versets à consolider (fragilisés) : récupération automatique. */
  aConsolider?: ArrayLike<number>
  /** Jours à laisser libres pour une consigne (« consigne|date » : retirés ou déplacés à la main) ; le contenu passe au jour suivant. */
  sauter?: Set<string>
  /** Ne produire que les tâches à partir de cette date (actualisation : le passé est conservé tel quel). */
  depuis?: string
  /** Versets déjà travaillés en apprentissage avant « depuis », par date (suite du parcours et jadid). */
  appris?: Record<string, [number, number][]>
}

export interface Categorie { cle: string; nom: string; couleur: string; perso?: boolean }

export interface Parametres { debut: string; fin: string; repos: number[]; allege: number[] }

export interface Tache {
  id: string
  date: string
  cat: string
  titre: string
  detail: string
  pages?: [number, number]
  consigne?: string
  /** Versets couverts (intervalles d'index globaux) : apprentissage et jadid. */
  versets?: [number, number][]
  /** Date prévue à l'origine d'une tâche déplacée à la main (pour ne pas la recréer à cette date). */
  origine?: string
  /** Tâche déplacée ou ajoutée à la main : jamais remplacée lors d'une actualisation. */
  manuel?: boolean
  /** Tâche hors Coran (Nourania, exercice, catégorie personnelle) : détail du travail et support éventuel. */
  libre?: DetailLibre
}

export const CATEGORIES_BASE: Categorie[] = [
  { cle: 'revision', nom: 'Révision', couleur: '#6E2633' },
  { cle: 'apprentissage', nom: 'Apprentissage', couleur: '#8A5A3C' },
  { cle: 'jadid', nom: 'Jadid récent', couleur: '#5E6B3A' },
  { cle: 'tilawah', nom: 'Tilawah', couleur: '#3F5A6B' },
  { cle: 'lecture', nom: 'Lecture', couleur: '#A3803F' },
  { cle: 'recuperation', nom: 'Récupération', couleur: '#7A4E6B' },
]

export const PALETTE = ['#6E2633', '#8A5A3C', '#5E6B3A', '#3F5A6B', '#A3803F', '#7A4E6B', '#B4685A', '#4F6F62', '#6B5B8A', '#8C7A5B']

export const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
export const JOURS_COURTS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/* ---------- Références du mushaf ---------- */

export const nomSourate = (s: number) => SOURATES[s - 1][0]
export const nbVersets = (s: number) => SOURATES[s - 1][1]
const cmp = (x: Ref, y: Ref) => (x.s - y.s) || (x.a - y.a)

export function refValide(r: Ref) {
  return Number.isInteger(r.s) && r.s >= 1 && r.s <= 114 && Number.isInteger(r.a) && r.a >= 1 && r.a <= nbVersets(r.s)
}

/** Page du mushaf où se trouve un verset. */
export function pageDe(r: Ref): number {
  let lo = 0, hi = NB_PAGES - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    const [s, a] = DEBUT_PAGE[mid]
    if (cmp({ s, a }, r) <= 0) lo = mid; else hi = mid - 1
  }
  return lo + 1
}

export const versetSuivant = (r: Ref): Ref | null =>
  r.a < nbVersets(r.s) ? { s: r.s, a: r.a + 1 } : r.s < 114 ? { s: r.s + 1, a: 1 } : null

export const versetPrecedent = (r: Ref): Ref | null =>
  r.a > 1 ? { s: r.s, a: r.a - 1 } : r.s > 1 ? { s: r.s - 1, a: nbVersets(r.s - 1) } : null

export const premierVersetPage = (p: number): Ref => { const [s, a] = DEBUT_PAGE[p - 1]; return { s, a } }
export const dernierVersetPage = (p: number): Ref => p >= NB_PAGES ? { s: 114, a: 6 } : versetPrecedent(premierVersetPage(p + 1))!

export const pageDebutSourate = (s: number) => pageDe({ s, a: 1 })
export const pageFinSourate = (s: number) => pageDe({ s, a: nbVersets(s) })
export const pagesJuz = (j: number): [number, number] => {
  const [s, a] = DEBUT_JUZ[j - 1]
  const p1 = pageDe({ s, a })
  const p2 = j === 30 ? NB_PAGES : pageDe({ s: DEBUT_JUZ[j][0], a: DEBUT_JUZ[j][1] }) - 1
  return [p1, p2]
}

/** Intervalle de pages couvert par un passage. */
export function pagesDe(p: Passage): [number, number] {
  if (p.type === 'pages') return [Math.min(p.de, p.a), Math.max(p.de, p.a)]
  const a = pageDe(p.de), b = pageDe(p.a)
  return [Math.min(a, b), Math.max(a, b)]
}

/** Sourates présentes (même en partie) sur un intervalle de pages. */
function souratesSur(p1: number, p2: number): [number, number] {
  return [premierVersetPage(p1).s, dernierVersetPage(p2).s]
}

const plage = (a: number, b: number, prefixe = 'p.') => a === b ? `${prefixe} ${a}` : `${prefixe} ${a}–${b}`

export function libellePages(p1: number, p2: number): { titre: string; detail: string } {
  const [s1, s2] = souratesSur(p1, p2)
  return { titre: s1 === s2 ? nomSourate(s1) : `${nomSourate(s1)} → ${nomSourate(s2)}`, detail: plage(p1, p2) }
}

export function libellePassage(p: Passage): { titre: string; detail: string } {
  if (p.type === 'pages') return libellePages(...pagesDe(p))
  const { de, a } = p
  if (de.s === a.s) {
    const entiere = de.a === 1 && a.a === nbVersets(de.s)
    return { titre: nomSourate(de.s), detail: entiere ? `sourate entière · ${plage(...pagesDe(p))}` : `${plage(de.a, a.a, 'v.')} · ${plage(...pagesDe(p))}` }
  }
  const entieres = de.a === 1 && a.a === nbVersets(a.s)
  return {
    titre: `${nomSourate(de.s)} → ${nomSourate(a.s)}`,
    detail: entieres ? plage(...pagesDe(p)) : `${de.s}:${de.a} → ${a.s}:${a.a} · ${plage(...pagesDe(p))}`,
  }
}

/* ---------- Dates ---------- */

export const versDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const versIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const ajouterJours = (iso: string, n: number) => { const d = versDate(iso); d.setDate(d.getDate() + n); return versIso(d) }
export const jourSemaine = (iso: string) => versDate(iso).getDay()
export const lundiDe = (iso: string) => ajouterJours(iso, -((jourSemaine(iso) + 6) % 7))
export const aujourdhuiIso = () => versIso(new Date())
export function joursEntre(debut: string, fin: string): string[] {
  const r: string[] = []
  for (let d = debut; d <= fin && r.length < 400; d = ajouterJours(d, 1)) r.push(d)
  return r
}
export const dateLongue = (iso: string) => { const d = versDate(iso); return `${JOURS[d.getDay()]} ${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]}` }
export const dateCourte = (iso: string) => { const d = versDate(iso); return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]}` }

/* ---------- Génération ---------- */

type Segment = { s: number; p1: number; p2: number; poids: number; entiere: boolean }

/** Fusionne des intervalles de pages et renvoie la liste ordonnée des pages. */
function pagesAcquises(acquis: Passage[]): number[] {
  const set = new Set<number>()
  for (const p of acquis) { const [a, b] = pagesDe(p); for (let i = a; i <= b; i++) set.add(i) }
  return [...set].sort((x, y) => x - y)
}

/** Groupe une liste de pages en intervalles contigus. */
function intervalles(pages: number[]): [number, number][] {
  const r: [number, number][] = []
  for (const p of pages) {
    const der = r[r.length - 1]
    if (der && p === der[1] + 1) der[1] = p; else r.push([p, p])
  }
  return r
}

function libelleIntervalles(pages: number[]) {
  const iv = intervalles(pages)
  const libs = iv.map(([a, b]) => libellePages(a, b))
  return { titre: libs.map((l) => l.titre).join(' · '), detail: libs.map((l) => l.detail).join(' · '), pages: [iv[0][0], iv[iv.length - 1][1]] as [number, number] }
}

/** Découpe des pages acquises en sourates (entières ou partielles), avec un poids en pages. */
function segmentsSourates(pages: number[]): Segment[] {
  const seg = new Map<number, Segment>()
  const pagesSet = new Set(pages)
  for (const p of pages) {
    const [s1, s2] = souratesSur(p, p)
    const n = s2 - s1 + 1
    for (let s = s1; s <= s2; s++) {
      const e = seg.get(s)
      if (e) { e.p2 = p; e.poids += 1 / n } else seg.set(s, { s, p1: p, p2: p, poids: 1 / n, entiere: true })
    }
  }
  for (const e of seg.values()) {
    for (let p = pageDebutSourate(e.s); p <= pageFinSourate(e.s); p++) if (!pagesSet.has(p)) { e.entiere = false; break }
  }
  return [...seg.values()].sort((x, y) => x.s - y.s)
}

function libelleSegments(segs: Segment[]) {
  const groupes: Segment[][] = []
  for (const g of segs) {
    const der = groupes[groupes.length - 1]
    if (der && der[der.length - 1].s + 1 === g.s && der[der.length - 1].entiere && g.entiere) der.push(g); else groupes.push([g])
  }
  const titre = groupes.map((g) => g.length === 1 ? nomSourate(g[0].s) + (g[0].entiere ? '' : ' (partie)') : `${nomSourate(g[0].s)} → ${nomSourate(g[g.length - 1].s)}`).join(' · ')
  const poids = segs.reduce((t, g) => t + g.poids, 0)
  const p1 = Math.min(...segs.map((g) => g.p1)), p2 = Math.max(...segs.map((g) => g.p2))
  return { titre, detail: `${segs.length} sourate${segs.length > 1 ? 's' : ''} · ≈ ${arrondi(poids)} page${poids > 1.25 ? 's' : ''}`, pages: [p1, p2] as [number, number] }
}

const arrondi = (x: number) => (Math.round(x * 2) / 2).toString().replace('.', ',')

export function joursTravail(par: Parametres, jours?: number[], libres = false) {
  if (libres && jours?.length) return joursEntre(par.debut, par.fin).filter((d) => jours.includes(jourSemaine(d)))
  return joursEntre(par.debut, par.fin).filter((d) => !par.repos.includes(jourSemaine(d)) && (!jours || jours.length === 0 || jours.includes(jourSemaine(d))))
}

/* ---------- Parcours d'apprentissage au verset près ---------- */

/** Ensemble de versets (index globaux) couverts par une liste de passages. */
export function versetsDe(liste: Passage[] = []): Set<number> {
  const r = new Set<number>()
  for (const p of liste) {
    const de = p.type === 'versets' ? p.de : premierVersetPage(Math.min(p.de, p.a))
    const a = p.type === 'versets' ? p.a : dernierVersetPage(Math.max(p.de, p.a))
    let i = idVerset(de.s, de.a), j = idVerset(a.s, a.a)
    if (i > j) [i, j] = [j, i]
    for (let v = i; v <= j; v++) r.add(v)
  }
  return r
}

/** Ordre des versets à apprendre, selon le sens, à partir du point de départ du passage. */
export function ordreApprentissage(passage: Passage, sens: Sens = 'croissant'): number[] {
  const de = passage.type === 'versets' ? passage.de : premierVersetPage(passage.de)
  const fin = passage.type === 'versets' ? passage.a : dernierVersetPage(passage.a)
  const i0 = idVerset(de.s, de.a), i1 = idVerset(fin.s, fin.a)
  const r: number[] = []
  if (sens === 'croissant') {
    for (let v = Math.min(i0, i1); v <= Math.max(i0, i1); v++) r.push(v)
    return i0 <= i1 ? r : r.reverse()
  }
  // Décroissant : sourate de départ (à partir du verset de départ), puis les sourates précédentes, jusqu'à la sourate d'arrivée.
  const sFin = Math.min(de.s, fin.s)
  for (let s = de.s; s >= sFin; s--) {
    const debut = s === de.s ? i0 : premierIdSourate(s)
    const dernier = s === fin.s && fin.s < de.s ? idVerset(fin.s, fin.a) : dernierIdSourate(s)
    for (let v = debut; v <= dernier; v++) r.push(v)
  }
  return r
}

/** Regroupe des index de versets en intervalles contigus. */
/** Intervalles dans l'ordre d'apprentissage (en remontant : fin d'une sourate, puis la sourate précédente). */
function dansLOrdre(ids: number[]): [number, number][] {
  const r: [number, number][] = [], vus = new Set<number>()
  for (const v of ids) {
    if (vus.has(v)) continue
    vus.add(v)
    const der = r[r.length - 1]
    if (der && v === der[1] + 1) der[1] = v; else r.push([v, v])
  }
  return r
}

export function enIntervalles(ids: number[]): [number, number][] {
  const r: [number, number][] = []
  for (const v of [...ids].sort((x, y) => x - y)) {
    const der = r[r.length - 1]
    if (der && v === der[1] + 1) der[1] = v; else if (!der || v > der[1]) r.push([v, v])
  }
  return r
}

/** Libellé d'une portion faite d'un ou plusieurs intervalles de versets (découpés par sourate). */
export function libelleVersets(iv: [number, number][], compact = false): { titre: string; detail: string; pages: [number, number] } {
  const morceaux: { s: number; a1: number; a2: number }[] = []
  for (const [i, j] of iv) {
    let v = i
    while (v <= j) {
      const r = refVerset(v)
      const fin = Math.min(j, dernierIdSourate(r.s))
      morceaux.push({ s: r.s, a1: r.a, a2: refVerset(fin).a })
      v = fin + 1
    }
  }
  const noms: number[] = []
  morceaux.forEach((m) => { if (noms[noms.length - 1] !== m.s) noms.push(m.s) })
  const parSourate = noms.map((s) => {
    const l = morceaux.filter((m) => m.s === s)
    const entiere = l.length === 1 && l[0].a1 === 1 && l[0].a2 === nbVersets(s)
    return { s, texte: entiere ? 'sourate entière' : l.map((m) => plage(m.a1, m.a2, 'v.')).join(', ') }
  })
  const p1 = Math.min(...iv.map(([i]) => pageVerset(refVerset(i).s, refVerset(i).a)))
  const p2 = Math.max(...iv.map(([, j]) => pageVerset(refVerset(j).s, refVerset(j).a)))
  let titre = noms.length === 1 ? nomSourate(noms[0]) : noms.length === 2 && Math.abs(noms[0] - noms[1]) === 1 ? `${nomSourate(noms[0])} → ${nomSourate(noms[1])}` : noms.map(nomSourate).join(' · ')
  if (compact && noms.length > 2) {
    // Révision : sourates qui se suivent regroupées (« Al-Haqqa → An-Nas »), groupes séparés par « · ».
    const groupes: number[][] = []
    // Dans le sens de lecture : « Al-Humaza → An-Nas » en avançant, « An-Nas → Al-Humaza » en remontant.
    for (const s of noms) {
      const g = groupes[groupes.length - 1], d = g ? s - g[g.length - 1] : 0
      if (g && Math.abs(d) === 1 && (g.length === 1 || d === g[1] - g[0])) g.push(s); else groupes.push([s])
    }
    titre = groupes.map((g) => (g.length === 1 ? nomSourate(g[0]) : `${nomSourate(g[0])} → ${nomSourate(g[g.length - 1])}`)).join(' · ')
  }
  // Pages réellement demandées : un passage sauté au milieu ne doit pas apparaître dans l'étendue affichée.
  const blocs: [number, number][] = []
  for (const [i, j] of [...iv].sort((x, y) => x[0] - y[0])) {
    const a = pageVerset(refVerset(i).s, refVerset(i).a), b = pageVerset(refVerset(j).s, refVerset(j).a)
    const der = blocs[blocs.length - 1]
    if (der && a <= der[1] + 1) der[1] = Math.max(der[1], b); else blocs.push([a, b])
  }
  const lp = blocs.length === 1 ? plage(p1, p2) : 'p. ' + blocs.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ').replace(/, ([^,]*)$/, ' et $1')
  // Compact (révisions) : les sourates entières sont déjà nommées dans le titre, seules les portions sont précisées.
  const portions = compact ? parSourate.filter((x) => x.texte !== 'sourate entière') : parSourate
  const detail = parSourate.length === 1 ? `${parSourate[0].texte} · ${lp}` : [...portions.map((x) => `${nomSourate(x.s)} ${x.texte}`), lp].join(' · ')
  return { titre, detail, pages: [p1, p2] }
}

/**
 * Libellé de pages de révision limité aux versets réellement acquis : une page partagée avec une sourate non apprise
 * n'affiche que la partie connue (ex. « Al-Mulk · v. 23–30 · p. 564 » et non « Al-Mulk → Al-Qalam »).
 */
function libelleAcquis(pages: number[], masque: ArrayLike<number>) {
  const ids = new Set<number>()
  for (const p of pages) {
    const de = premierVersetPage(p), a = dernierVersetPage(p)
    for (let v = idVerset(de.s, de.a); v <= idVerset(a.s, a.a); v++) if (masque[v]) ids.add(v)
  }
  if (!ids.size) return libelleIntervalles(pages)
  const iv = enIntervalles([...ids].sort((x, y) => x - y))
  return { ...libelleVersets(iv, true), versets: iv }
}

/**
 * Versets d'un passage dans l'ordre choisi par l'élève. Sélection saisie à l'envers (« An-Nas → Al-Humaza », pages
 * 604 → 600) : les sourates sont parcourues en remontant, les versets restent dans leur ordre naturel à l'intérieur
 * de chaque sourate. Les deux sens désignent exactement les mêmes versets.
 */
export function versetsDuPassage(p: Passage): number[] {
  const de = p.type === 'versets' ? p.de : premierVersetPage(Math.min(p.de, p.a))
  const a = p.type === 'versets' ? p.a : dernierVersetPage(Math.max(p.de, p.a))
  const i = idVerset(de.s, de.a), j = idVerset(a.s, a.a)
  const lo = Math.min(i, j), hi = Math.max(i, j)
  const ids = Array.from({ length: hi - lo + 1 }, (_, k) => lo + k)
  const aLEnvers = p.type === 'versets' ? i > j : p.de > p.a
  if (!aLEnvers) return ids
  const r: number[] = []
  if (p.type === 'versets' && p.de.s > p.a.s) {
    // « Du An-Nas v. 1 au Al-Humaza v. 9 » en remontant : An-Nas à partir du verset 1 jusqu'à sa fin, les sourates
    // intermédiaires entières, puis Al-Humaza du verset 1 au verset 9 (toujours dans l'ordre naturel des versets).
    for (let s = p.de.s; s >= p.a.s; s--) {
      const d = s === p.de.s ? idVerset(s, p.de.a) : premierIdSourate(s)
      const f = s === p.a.s ? idVerset(s, p.a.a) : dernierIdSourate(s)
      for (let v = d; v <= f; v++) r.push(v)
    }
    return r
  }
  for (let s = refVerset(hi).s; s >= refVerset(lo).s; s--) for (let v = Math.max(lo, premierIdSourate(s)); v <= Math.min(hi, dernierIdSourate(s)); v++) r.push(v)
  return r
}

/** Versets à réviser, dans l'ordre de révision : acquis de Mon Coran (ordre du Mushaf) ou sélection (ordre choisi). */
export function versetsRevision(c: Consigne, ctx: Contexte): number[] | null {
  if (c.acquisAuto) {
    if (!ctx.memorises) return null
    const r: number[] = []
    for (let v = 0; v < ctx.memorises.length; v++) if (ctx.memorises[v]) r.push(v)
    return r
  }
  if (!c.acquis?.length) return null
  const vus = new Set<number>(), r: number[] = []
  for (const p of c.acquis) for (const v of versetsDuPassage(p)) if (!vus.has(v)) { vus.add(v); r.push(v) }
  return r
}

/** Nombre de pages (au poids réel des versets) d'une liste de versets. */
export const pagesDesVersets = (ids: number[]) => ids.reduce((t, v) => t + poidsVerset(v), 0)

type Unite = { ids: number[]; poids: number }
/**
 * Unités de révision, limitées aux versets réellement acquis : pages (ou sourates entières si demandé) ; versets
 * quand il y a moins d'une page par jour, pour que chaque jour ait sa part.
 */
function unitesRevision(ids: number[], parSourate: boolean, nbJours: number): Unite[] {
  // Unités dans l'ordre de révision : une page (ou une sourate entière si demandé), coupée au changement de sourate
  // quand la révision remonte ; versets seuls quand il y a moins d'une page par jour.
  const total = pagesDesVersets(ids)
  if (!parSourate && total < nbJours) return ids.map((v) => ({ ids: [v], poids: poidsVerset(v) }))
  const u: Unite[] = []
  let cour: Unite | null = null, cleCour = ''
  for (let k = 0; k < ids.length; k++) {
    const v = ids[k], r = refVerset(v)
    const cle = parSourate ? `s${r.s}` : `p${pageVerset(r.s, r.a)}`
    const suite = k > 0 && v === ids[k - 1] + 1
    if (!cour || cle !== cleCour || !suite) { cour = { ids: [], poids: 0 }; u.push(cour); cleCour = cle }
    cour.ids.push(v); cour.poids += poidsVerset(v)
  }
  return u
}

/** Découpe les unités, dans l'ordre, en parts de poids proches des parts voulues (coupe au plus près de chaque cible). */
function decouper(u: Unite[], parts: number[]): Unite[][] {
  const total = u.reduce((t, x) => t + x.poids, 0), somme = parts.reduce((t, x) => t + x, 0) || 1
  const r: Unite[][] = parts.map(() => [])
  let i = 0, cumul = 0, cible = 0
  parts.forEach((p, k) => {
    cible += (total * p) / somme
    while (i < u.length && (k === parts.length - 1 || cumul + u[i].poids / 2 <= cible + 1e-9)) { r[k].push(u[i]); cumul += u[i].poids; i++ }
  })
  return r
}

/** Découpe le parcours (déjà débarrassé des acquis) en portions quotidiennes. */
function portionSuivante(liste: number[], k: number, q: { valeur: number; unite: 'page' | 'verset' }): { ids: number[]; suite: number } {
  const ids: number[] = []
  let i = k, poidsTotal = 0
  const cible = q.unite === 'page' ? Math.max(0.25, q.valeur) : Math.max(1, Math.round(q.valeur))
  while (i < liste.length) {
    const v = liste[i]
    if (ids.length) {
      const prec = ids[ids.length - 1]
      const memeSourate = refVerset(v).s === refVerset(prec).s
      // En versets, une portion reste dans une même sourate (comme auparavant) ; en pages, elle suit le mushaf.
      if (q.unite === 'verset' && !memeSourate) break
      if (q.unite === 'verset' && ids.length >= cible) break
      if (q.unite === 'page') {
        const w = poidsVerset(v)
        if (poidsTotal + w / 2 > cible) break
        // Changement de sourate après un saut (passage déjà connu) : nouvelle portion le lendemain, sauf si la portion est très courte.
        if (v !== prec + 1 && !memeSourate && poidsTotal >= cible * 0.4) break
      }
    }
    ids.push(v); poidsTotal += poidsVerset(v); i++
  }
  return { ids, suite: i }
}

let compteur = 0
const nouvelId = (p: string) => `${p}-${Date.now().toString(36)}-${(compteur++).toString(36)}`

export function generer(par: Parametres, consignes: Consigne[], ctx: Contexte = {}): Tache[] {
  const taches: Tache[] = []
  // Versets appris jour par jour (avant « depuis » : repris du programme existant), pour la suite et le jadid.
  const appris: Map<string, [number, number][]> = new Map(Object.entries(ctx.appris ?? {}))
  const dejaAppris = new Set<number>()
  for (const iv of appris.values()) for (const [i, j] of iv) for (let v = i; v <= j; v++) dejaAppris.add(v)
  const poids = (d: string) => (par.allege.includes(jourSemaine(d)) ? 0.5 : 1)
  const motifSemaine = [0, 1, 2, 3, 4, 5, 6].filter((j) => !par.repos.includes(j))
  const ajoute = (c: Consigne, date: string, l: { titre: string; detail: string; pages?: [number, number]; versets?: [number, number][] }) => {
    if (ctx.depuis && date < ctx.depuis) return
    taches.push({ id: nouvelId('t'), date, cat: c.cat, titre: l.titre, detail: l.detail, pages: l.pages, consigne: c.id, ...(l.versets ? { versets: l.versets } : {}) })
  }

  // L'apprentissage passe en premier : le jadid récent en dépend.
  const ordre = [...consignes].sort((x, y) => (x.cat === 'apprentissage' ? -1 : 0) - (y.cat === 'apprentissage' ? -1 : 0))

  for (const c of ordre) {
    const jours = joursTravail(par, c.jours, c.joursLibres).filter((d) => !ctx.sauter?.has(`${c.id}|${d}`))
    if (jours.length === 0) continue

    if (c.libre) {
      // Travail hors Coran : réparti sur toute la période (le passé, déjà dans le programme, n'est pas recréé).
      for (const [d, l] of travailLibreParJour(c.libre, jours.filter((d) => !c.libre!.debut || d >= c.libre!.debut))) {
        if (ctx.depuis && d < ctx.depuis) continue
        taches.push({ id: nouvelId('t'), date: d, cat: c.cat, ...libelleLibre(l), consigne: c.id, libre: l })
      }
      continue
    }

    if (c.cat === 'revision') {
      // Cycle hebdomadaire : tous les acquis (ou la sélection) sont parcourus une fois par semaine, répartis
      // équitablement sur les jours de révision ; chaque jour de la semaine garde sa part, semaine après semaine.
      const aReviser = versetsRevision(c, ctx)
      if (!aReviser?.length) continue
      const motif = c.joursLibres && c.jours?.length ? [0, 1, 2, 3, 4, 5, 6].filter((j) => c.jours!.includes(j)) : c.jours?.length ? motifSemaine.filter((j) => c.jours!.includes(j)) : motifSemaine
      if (motif.length === 0) continue
      motif.sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)) // la semaine commence le lundi
      const parts = decouper(unitesRevision(aReviser, !!c.sourates, motif.length), motif.map((j) => (par.allege.includes(j) ? 0.5 : 1)))
      for (const d of jours) {
        const k = motif.indexOf(jourSemaine(d))
        const ids = k < 0 ? [] : parts[k].flatMap((u) => u.ids)
        if (!ids.length) continue
        const iv = dansLOrdre(ids)
        ajoute(c, d, { ...libelleVersets(iv, true), versets: iv })
      }
      continue
    }

    if (c.cat === 'apprentissage' && c.passage && c.quantite) {
      // Parcours au verset près, dans le sens choisi, sans les passages déjà mémorisés (sauf ceux à réapprendre)
      // ni ceux déjà travaillés avant l'actualisation : on passe directement au prochain passage non mémorisé.
      const aReapprendre = versetsDe(c.reapprendre)
      const exclu = (v: number) => dejaAppris.has(v) || (!c.ignorerAcquis && !!ctx.memorises?.[v] && !aReapprendre.has(v))
      const liste = ordreApprentissage(c.passage, c.sens).filter((v) => !exclu(v))
      let k = 0
      for (const d of jours) {
        if (ctx.depuis && d < ctx.depuis) continue // le passé est déjà dans le programme existant
        if (k >= liste.length) break
        const pas = c.quantite.unite === 'page' ? { valeur: c.quantite.valeur * poids(d), unite: 'page' as const } : c.quantite
        const { ids, suite } = portionSuivante(liste, k, pas)
        k = suite
        if (!ids.length) continue
        const iv = dansLOrdre(ids)
        ajoute(c, d, { ...libelleVersets(iv), versets: iv })
        appris.set(d, [...(appris.get(d) ?? []), ...iv])
      }
      continue
    }

    if (c.cat === 'jadid' && !c.passage) {
      // Jadid récent : exactement les versets appris les derniers jours d'apprentissage (pas les passages déjà connus entre eux).
      const n = c.derniersJours ?? 5
      const joursAppr = [...appris.keys()].sort()
      for (const d of jours) {
        const precedents = joursAppr.filter((x) => x < d).slice(-n)
        if (precedents.length === 0) continue
        const iv = dansLOrdre(precedents.flatMap((x) => appris.get(x)!.flatMap(([i, j]) => Array.from({ length: j - i + 1 }, (_, m) => i + m))))
        const l = libelleVersets(iv)
        ajoute(c, d, { titre: l.titre, detail: `${l.detail} · ${precedents.length === 1 ? 'appris au dernier jour d’apprentissage' : `appris aux ${precedents.length} derniers jours d’apprentissage`}`, pages: l.pages, versets: iv })
      }
      continue
    }

    // Récupération automatique : les passages marqués « à consolider » dans Mon Coran, à chaque génération.
    const liste = c.cat === 'recuperation' && c.acquisAuto ? (ctx.aConsolider ? passagesDeVersets(ctx.aConsolider) : []) : c.passages?.length ? c.passages : c.passage ? [c.passage] : []
    if (liste.length === 0) continue
    if (c.mode === 'quotidien') {
      for (const d of jours) for (const p of liste) ajoute(c, d, { ...libellePassage(p), pages: pagesDe(p) })
      continue
    }

    // Répartition des passages sur les jours choisis (chaque semaine, ou une fois sur la période)
    const pagesListe = pagesAcquises(liste)
    const groupes: string[][] = []
    if (c.portee === 'periode') groupes.push(jours)
    else for (const d of jours) {
      const der = groupes[groupes.length - 1]
      if (der && lundiDe(der[0]) === lundiDe(d)) der.push(d); else groupes.push([d])
    }
    for (const g of groupes) {
      const n = pagesListe.length
      const total = g.reduce((t, d) => t + poids(d), 0)
      let pos = 0
      g.forEach((d, k) => {
        const a = Math.round(pos), b = k === g.length - 1 ? n : Math.round(pos + (n * poids(d)) / total)
        pos += (n * poids(d)) / total
        if (b <= a) return
        const pagesJour = pagesListe.slice(a, b)
        ajoute(c, d, c.cat === 'recuperation' && c.acquisAuto && ctx.aConsolider ? libelleAcquis(pagesJour, ctx.aConsolider) : libelleIntervalles(pagesJour))
      })
    }
  }

  const rangCat = (k: string) => { const i = CATEGORIES_BASE.findIndex((c) => c.cle === k); return i < 0 ? 99 : i }
  return taches.sort((x, y) => x.date.localeCompare(y.date) || rangCat(x.cat) - rangCat(y.cat))
}

/* ---------- Travail hors Coran ---------- */

export const libellePagesLivre = ([a, b]: [number, number]) => a === b ? `Page ${a}` : b === a + 1 ? `Pages ${a} et ${b}` : `Pages ${a} à ${b}`
const libelleLecon = (x: string) => (/^\d+$/.test(x.trim()) ? `Leçon ${x.trim()}` : x.trim())
export const libelleDuree = (m: number) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} heure${m >= 120 ? 's' : ''}`)

/** Contenu de chaque jour d'un travail hors Coran, selon sa répartition. */
export function travailLibreParJour(l: TravailLibre, jours: string[]): [string, DetailLibre][] {
  const commun: DetailLibre = { ...(l.lecon?.trim() ? { lecon: l.lecon.trim() } : {}), ...(l.duree ? { duree: l.duree } : {}), ...(l.texte?.trim() ? { texte: l.texte.trim() } : {}), ...(l.support ? { support: l.support } : {}) }
  const r: [string, DetailLibre][] = []
  if (l.repartition === 'manuel') {
    for (const d of jours) {
      const p = l.plan?.[jourSemaine(d)]
      if (p && p.de > 0 && p.a >= p.de) r.push([d, { ...commun, livre: [p.de, p.a] }])
    }
    return r
  }
  if (l.repartition === 'auto' && l.livre && l.livre.a >= l.livre.de) {
    const parJour = Math.max(1, Math.round(l.parJour ?? 1)), rep = Math.max(1, Math.round(l.repeter ?? 1))
    jours.forEach((d, k) => {
      const debut = l.livre!.de + Math.floor(k / rep) * parJour
      if (debut > l.livre!.a) return
      r.push([d, { ...commun, livre: [debut, Math.min(l.livre!.a, debut + parJour - 1)] }])
    })
    return r
  }
  const fixe: DetailLibre = { ...commun, ...(l.livre && l.livre.a >= l.livre.de ? { livre: [l.livre.de, l.livre.a] as [number, number] } : l.nbPages ? { nbPages: l.nbPages } : {}) }
  return jours.map((d) => [d, fixe])
}

/** Titre et détail d'une tâche hors Coran (le nom de la catégorie s'affiche déjà au-dessus). */
export function libelleLibre(l: DetailLibre): { titre: string; detail: string } {
  const morceaux = [
    l.livre ? libellePagesLivre(l.livre) : l.nbPages ? `${l.nbPages} page${l.nbPages > 1 ? 's' : ''}` : '',
    l.lecon ? libelleLecon(l.lecon) : '',
    l.duree ? libelleDuree(l.duree) : '',
  ].filter(Boolean)
  if (!morceaux.length) return { titre: l.texte ?? 'Travail du jour', detail: '' }
  return { titre: morceaux[0], detail: [...morceaux.slice(1), l.texte ?? ''].filter(Boolean).join(' · ') }
}

/** Passages (par sourate) correspondant aux versets marqués. */
export function passagesDeVersets(m: ArrayLike<number>): Passage[] {
  const r: Passage[] = []
  let debut = -1
  for (let v = 0; v <= NB_VERSETS_TOTAL; v++) {
    const ok = v < NB_VERSETS_TOTAL && !!m[v] && (debut < 0 || refVerset(v).s === refVerset(debut).s)
    if (ok && debut < 0) { debut = v; continue }
    if (!ok && debut >= 0) {
      r.push({ type: 'versets', de: refVerset(debut), a: refVerset(v - 1) })
      debut = v < NB_VERSETS_TOTAL && m[v] ? v : -1
    }
  }
  return r
}

/** Résumé chiffré d'une consigne de révision, pour que l'assistant l'explique. */
export function resumeRevision(par: Parametres, c: Consigne) {
  const pages = pagesAcquises(c.acquis ?? [])
  const motif = [0, 1, 2, 3, 4, 5, 6].filter((j) => !par.repos.includes(j) && (!c.jours?.length || c.jours.includes(j)))
  return { pages: pages.length, jours: motif.length, parJour: motif.length ? pages.length / motif.length : 0 }
}

export { nouvelId }

/** Phrase courte qui décrit une consigne (liste de tâches de l'éditeur, récapitulatif de l'assistant). */
export function resumeConsigne(c: Consigne): string {
  const jours = c.jours?.length ? ([1, 2, 3, 4, 5, 6, 0].filter((j) => c.jours!.includes(j)).map((j) => JOURS[j].toLowerCase()).join(', ')) : 'tous les jours de travail'
  if (c.cat === 'revision') {
    const acq = (c.acquis ?? []).map((p) => libellePassage(p)).map((l) => `${l.titre} (${l.detail})`).join(' + ')
    return `${acq || 'Acquis à préciser'} · revu chaque semaine${c.sourates ? ' par sourates entières' : ''} · ${jours}`
  }
  if (c.cat === 'apprentissage' && c.passage && c.quantite) {
    const q = c.quantite.unite === 'page' ? (c.quantite.valeur < 1 ? 'une demi-page' : `${c.quantite.valeur} page${c.quantite.valeur > 1 ? 's' : ''}`) : `${c.quantite.valeur} versets`
    const depart = c.passage.type === 'pages' ? `page ${c.passage.de}` : `${nomSourate(c.passage.de.s)} ${c.passage.de.s}:${c.passage.de.a}`
    return `${q} par jour à partir de ${depart} · ${jours}`
  }
  if (c.cat === 'jadid' && !c.passage) return `ce que tu as appris ces ${c.derniersJours ?? 5} derniers jours · ${jours}`
  if (c.libre) {
    const l = c.libre, t = libelleLibre({ ...l, livre: l.livre ? [l.livre.de, l.livre.a] : undefined, support: undefined })
    return `${[t.titre, t.detail].filter(Boolean).join(' · ')} · ${l.repartition === 'auto' ? `${l.parJour ?? 1} page${(l.parJour ?? 1) > 1 ? 's' : ''} par jour` : l.repartition === 'manuel' ? 'pages choisies jour par jour' : 'chaque jour choisi'} · ${jours}`
  }
  const liste = c.passages?.length ? c.passages : c.passage ? [c.passage] : []
  if (!liste.length) return 'Passage à préciser'
  const l = { titre: liste.map((p) => libellePassage(p).titre).join(' + '), detail: liste.map((p) => libellePassage(p).detail).join(' + ') }
  const freq = c.mode === 'quotidien' ? 'le même passage chaque jour' : c.portee === 'periode' ? 'réparti sur toute la période' : 'réparti sur la semaine'
  return `${l.titre} (${l.detail}) · ${freq} · ${jours}`
}
const MOIS_ABR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
export const dateAbregee = (iso: string) => { const d = versDate(iso); return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS_ABR[d.getMonth()]}` }
