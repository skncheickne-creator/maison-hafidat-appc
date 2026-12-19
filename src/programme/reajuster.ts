// Prise en compte de la progression réelle (« Mon Coran ») dans le programme :
// - à la génération : contexte de l'élève (versets mémorisés) transmis au moteur ;
// - pour un programme existant : analyse des tâches à venir qui portent sur des passages déjà mémorisés, et
//   réajustement à partir d'aujourd'hui, sans toucher au passé ni aux tâches déplacées, ajoutées ou retirées à la main.

import { SOURATES } from '../donnees/mushaf'
import { dernierIdSourate, idVerset, pageVerset, poidsVerset, versetsAConsolider, versetsMemorises, type Memorisation } from '../progression/calcul'
import { ajouterJours, aujourdhuiIso, generer, lundiDe, premierVersetPage, dernierVersetPage, type Consigne, type Contexte, type Parametres, type Tache } from './moteur'
import type { ProgrammeEleve } from './store'

/** Contexte de génération pour une progression (versets mémorisés). */
export const contexteDe = (memo: Memorisation): Contexte => ({ memorises: versetsMemorises(memo), aConsolider: versetsAConsolider(memo) })

/**
 * Une tâche d'apprentissage passée n'est acquise que si l'élève l'a validée (« fait » dans son suivi).
 * Un passage seulement programmé revient donc dans la suite du parcours.
 */
export type Validation = (t: Tache) => boolean

/** Tâches générées que l'élève a retirées dans l'aperçu (pour ne jamais les recréer). */
export function retireesApresAjustement(generees: Tache[], gardees: Tache[]): string[] {
  const ids = new Set(gardees.map((t) => t.id))
  return generees.filter((t) => t.consigne && !ids.has(t.id)).map((t) => `${t.consigne}|${t.date}`)
}

const idsIntervalle = (i: number, j: number) => Array.from({ length: j - i + 1 }, (_, k) => i + k)
function versetsDesPages(p1: number, p2: number): number[] {
  const de = premierVersetPage(p1), a = dernierVersetPage(p2)
  return idsIntervalle(idVerset(de.s, de.a), idVerset(a.s, a.a))
}
const normaliser = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f'’ʿʾ-]/g, '').toLowerCase()

/** Versets d'une tâche d'apprentissage : enregistrés (nouveaux programmes) ou déduits du libellé (anciens programmes). */
export function versetsTache(t: Tache): number[] {
  if (t.versets?.length) return t.versets.flatMap(([i, j]) => idsIntervalle(i, j))
  // « Al-Mulk · v. 1–12 · p. 562 » (une sourate) : versets exacts.
  const v = /^v\. (\d+)(?:–(\d+))?/.exec(t.detail)
  const s = SOURATES.findIndex((x) => normaliser(x[0]) === normaliser(t.titre)) + 1
  if (v && s > 0) { const a1 = Number(v[1]), a2 = Number(v[2] ?? v[1]); return idsIntervalle(idVerset(s, a1), Math.min(idVerset(s, a2), dernierIdSourate(s))) }
  if (!t.pages) return []
  const ids = versetsDesPages(t.pages[0], t.pages[1])
  // « p. 562 · 1re moitié » / « 2e moitié » : moitié de page, selon la place occupée par chaque verset.
  const moitie = /1re moitié/.test(t.detail) ? 1 : /2e moitié/.test(t.detail) ? 2 : 0
  if (!moitie) return ids
  let cumul = 0
  return ids.filter((x) => { const avant = cumul; cumul += poidsVerset(x); return moitie === 1 ? avant < 0.5 : cumul > 0.5 })
}

/** Versets travaillés en apprentissage avant une date (suite du parcours et jadid). */
export function apprisAvant(p: Pick<ProgrammeEleve, 'taches'>, date: string, valide?: Validation): Record<string, [number, number][]> {
  return enApprentissage(p.taches.filter((x) => x.cat === 'apprentissage' && x.date < date && (!valide || valide(x))))
}
function enApprentissage(taches: Tache[], r: Record<string, [number, number][]> = {}): Record<string, [number, number][]> {
  for (const t of taches) {
    const ids = versetsTache(t).sort((a, b) => a - b)
    const iv: [number, number][] = []
    for (const v of ids) { const d = iv[iv.length - 1]; if (d && v === d[1] + 1) d[1] = v; else iv.push([v, v]) }
    if (iv.length) r[t.date] = [...(r[t.date] ?? []), ...iv]
  }
  return r
}

export interface Analyse {
  /** Tâches d'apprentissage à venir qui portent (au moins en partie) sur des passages déjà mémorisés. */
  apprentissageSurAcquis: Tache[]
  /** Pages mémorisées absentes des révisions (révision sur une liste figée). */
  pagesHorsRevision: number
  aReajuster: boolean
}

/** Compare le programme à venir avec la progression réelle de l'élève. */
export function analyserProgramme(p: ProgrammeEleve | undefined, memo: Memorisation, aujourdhui = aujourdhuiIso()): Analyse {
  const vide = { apprentissageSurAcquis: [], pagesHorsRevision: 0, aReajuster: false }
  if (!p || !p.consignes?.length) return vide
  const m = versetsMemorises(memo)
  const reapprendre = (t: Tache) => {
    const c = p.consignes.find((x) => x.id === t.consigne)
    return !!c?.ignorerAcquis || !c || !!t.manuel
  }
  const aVenir = p.taches.filter((t) => t.cat === 'apprentissage' && t.date >= aujourdhui && !reapprendre(t))
  const consigneDe = (t: Tache) => p.consignes.find((x) => x.id === t.consigne)
  const apprentissageSurAcquis = aVenir.filter((t) => {
    const c = consigneDe(t)
    const exception = new Set((c?.reapprendre ?? []).flatMap((x) => {
      const de = x.type === 'versets' ? x.de : premierVersetPage(x.de), a = x.type === 'versets' ? x.a : dernierVersetPage(x.a)
      return idsIntervalle(idVerset(de.s, de.a), idVerset(a.s, a.a))
    }))
    return versetsTache(t).some((v) => m[v] && !exception.has(v))
  })
  // Révision figée : pages mémorisées qu'aucune consigne de révision ne couvre.
  let pagesHorsRevision = 0
  const revisions = p.consignes.filter((c) => c.cat === 'revision')
  if (revisions.length && !revisions.some((c) => c.acquisAuto)) {
    const couvertes = new Set<number>()
    for (const c of revisions) for (const x of c.acquis ?? []) {
      const de = x.type === 'versets' ? pageVerset(x.de.s, x.de.a) : Math.min(x.de, x.a)
      const a = x.type === 'versets' ? pageVerset(x.a.s, x.a.a) : Math.max(x.de, x.a)
      for (let k = de; k <= a; k++) couvertes.add(k)
    }
    const pagesMem = new Set<number>()
    for (let v = 0; v < m.length; v++) if (m[v]) { const page = pageDuVerset(v); pagesMem.add(page) }
    pagesHorsRevision = [...pagesMem].filter((x) => !couvertes.has(x)).length
  }
  return { apprentissageSurAcquis, pagesHorsRevision, aReajuster: apprentissageSurAcquis.length > 0 || pagesHorsRevision > 0 }
}
const pageDuVerset = (v: number) => { let lo = 1, hi = 114; while (lo < hi) { const md = (lo + hi + 1) >> 1; if (idVerset(md, 1) <= v) lo = md; else hi = md - 1 } return pageVerset(lo, v - idVerset(lo, 1) + 1) }

/**
 * Réajuste le programme à partir d'aujourd'hui avec la progression réelle :
 * - apprentissage et jadid : passages mémorisés sautés, suite du parcours là où il en était ;
 * - révision : acquis réels de Mon Coran (si demandé).
 * Le passé, les tâches déplacées ou ajoutées à la main, les tâches retirées et les autres catégories ne changent pas.
 */
export function reajusterProgramme(p: ProgrammeEleve, memo: Memorisation, o: { apprentissage: boolean; revision: boolean; valide?: Validation }, aujourdhui = aujourdhuiIso()): Omit<ProgrammeEleve, 'maj'> {
  const depuis = aujourdhui > p.parametres.debut ? aujourdhui : p.parametres.debut
  if (depuis > p.parametres.fin) return p
  const consignes: Consigne[] = p.consignes.map((c) => (o.revision && c.cat === 'revision' ? { ...c, acquisAuto: true } : c))
  const cats = new Set([...(o.apprentissage ? ['apprentissage', 'jadid'] : []), ...(o.revision ? ['revision'] : [])])
  const concernee = (c?: Consigne) => !!c && cats.has(c.cat) && !(c.cat === 'jadid' && c.passage)
  const consigneDe = (t: Tache) => consignes.find((x) => x.id === t.consigne)
  const futures = p.taches.filter((t) => t.date >= depuis && (t.manuel || !concernee(consigneDe(t))))
  const taches = recomposer(p, p.parametres, consignes.filter(concernee), futures, memo, depuis, new Set(p.retirees ?? []), o.valide)
  return { ...p, consignes, taches }
}

/** Passé conservé + tâches à venir gardées + nouvelles tâches, sans recréer ni les retirées ni les déplacées. */
function recomposer(ancien: Pick<ProgrammeEleve, 'taches'>, par: Parametres, aGenerer: Consigne[], futures: Tache[], memo: Memorisation, depuis: string, retirees: Set<string>, valide?: Validation): Tache[] {
  const passe = ancien.taches.filter((t) => t.date < depuis && t.date >= par.debut)
  // Apprentissage validé avant aujourd'hui, et passages déjà placés à la main plus tard : pas de doublon.
  const appris = enApprentissage(futures.filter((t) => t.cat === 'apprentissage'), apprisAvant(ancien, depuis, valide))
  const deplacees = new Set(futures.filter((t) => t.consigne && t.origine).map((t) => `${t.consigne}|${t.origine}`))
  const nouvelles = generer(par, aGenerer, { ...contexteDe(memo), depuis, appris, sauter: new Set([...retirees, ...deplacees]) })
  return [...passe, ...futures, ...nouvelles].sort((x, y) => x.date.localeCompare(y.date))
}

/**
 * Programme modifié dans l'éditeur alors qu'il est déjà en cours : les jours passés restent tels quels (historique et
 * suivi), la suite est recalculée à partir d'aujourd'hui avec les acquis de Mon Coran et l'apprentissage réellement
 * validé. Les tâches à venir déplacées à la main et les tâches retirées restent respectées pour les consignes inchangées.
 */
export function actualiserProgramme(ancien: ProgrammeEleve | undefined, par: Parametres, consignes: Consigne[], memo: Memorisation, valide?: Validation, aujourdhui = aujourdhuiIso()): { taches: Tache[]; retirees: string[] } {
  const enCours = !!ancien && ancien.source !== 'demo' && ancien.taches.length > 0 && par.debut < aujourdhui
  if (!enCours) return { taches: generer(par, consignes, contexteDe(memo)), retirees: [] }
  const depuis = aujourdhui
  if (depuis > par.fin) return { taches: ancien!.taches.filter((t) => t.date >= par.debut && t.date <= par.fin), retirees: ancien!.retirees ?? [] }
  const avant = new Map(ancien!.consignes.map((c) => [c.id, JSON.stringify(c)]))
  const inchangee = (id?: string) => !!id && consignes.some((c) => c.id === id && avant.get(id) === JSON.stringify(c))
  const futures = ancien!.taches.filter((t) => t.manuel && t.date >= depuis && t.date <= par.fin && (!t.consigne || inchangee(t.consigne)))
  const retirees = (ancien!.retirees ?? []).filter((k) => { const [id, d] = k.split('|'); return d >= depuis && inchangee(id) })
  return { taches: recomposer(ancien!, par, consignes, futures, memo, depuis, new Set(retirees), valide), retirees }
}

const signature = (l: Tache[]) => l.map((t) => `${t.date}|${t.consigne}|${t.titre}|${t.detail}`).sort().join('\n')

/**
 * Cycle hebdomadaire des révisions tenu à jour sans action de l'élève : à partir du lundi suivant (le cycle de la
 * semaine en cours n'est pas coupé), les révisions reprennent les acquis actuels de Mon Coran. Les révisions encore
 * calculées avec l'ancienne méthode sont remplacées dès aujourd'hui. Le passé, les tâches déplacées ou retirées à la
 * main et les autres catégories ne changent pas ; les tâches identiques gardent leur identifiant (suivi conservé).
 * Renvoie null quand rien ne change.
 */
export function cycleRevisionsAJour(p: ProgrammeEleve | undefined, memo: Memorisation, aujourdhui = aujourdhuiIso()): Omit<ProgrammeEleve, 'maj'> | null {
  if (!p || p.source === 'demo') return null
  const revisions = p.consignes.filter((c) => c.cat === 'revision')
  if (!revisions.length) return null
  const ids = new Set(revisions.map((c) => c.id))
  const concernee = (t: Tache, d: string) => !!t.consigne && ids.has(t.consigne) && t.date >= d && !t.manuel
  const ancienneMethode = p.taches.some((t) => concernee(t, aujourdhui) && !t.versets)
  let depuis = ancienneMethode ? aujourdhui : ajouterJours(lundiDe(aujourdhui), 7)
  if (depuis < p.parametres.debut) depuis = p.parametres.debut
  if (depuis > p.parametres.fin) return null
  const anciennes = p.taches.filter((t) => concernee(t, depuis))
  const sauter = new Set([...(p.retirees ?? []), ...p.taches.filter((t) => t.manuel && t.consigne && t.origine).map((t) => `${t.consigne}|${t.origine}`)])
  const nouvelles = generer(p.parametres, revisions, { ...contexteDe(memo), depuis, sauter })
  if (signature(anciennes) === signature(nouvelles)) return null
  const parJour = new Map(anciennes.map((t) => [`${t.date}|${t.consigne}`, t.id]))
  const taches = [...p.taches.filter((t) => !concernee(t, depuis)), ...nouvelles.map((t) => ({ ...t, id: parJour.get(`${t.date}|${t.consigne}`) ?? t.id }))]
    .sort((x, y) => x.date.localeCompare(y.date))
  return { ...p, taches }
}

/**
 * Jadid récent tenu à jour d'après l'apprentissage réellement validé : à partir d'aujourd'hui, chaque jadid reprend
 * les derniers jours d'apprentissage validés dans le suivi (et, pour les jours à venir, ceux prévus d'ici là).
 * Renvoie null quand rien ne change.
 */
export function jadidAJour(p: ProgrammeEleve | undefined, valide: Validation, aujourdhui = aujourdhuiIso()): Omit<ProgrammeEleve, 'maj'> | null {
  if (!p || p.source === 'demo') return null
  const jadids = p.consignes.filter((c) => c.cat === 'jadid' && !c.passage)
  if (!jadids.length) return null
  const depuis = aujourdhui < p.parametres.debut ? p.parametres.debut : aujourdhui
  if (depuis > p.parametres.fin) return null
  const ids = new Set(jadids.map((c) => c.id))
  const concernee = (t: Tache) => !!t.consigne && ids.has(t.consigne) && t.date >= depuis && !t.manuel
  const anciennes = p.taches.filter(concernee)
  const appris = enApprentissage(p.taches.filter((t) => t.cat === 'apprentissage' && t.date >= depuis), apprisAvant(p, depuis, valide))
  const sauter = new Set([...(p.retirees ?? []), ...p.taches.filter((t) => t.manuel && t.consigne && t.origine).map((t) => `${t.consigne}|${t.origine}`)])
  const nouvelles = generer(p.parametres, jadids, { depuis, appris, sauter })
  if (signature(anciennes) === signature(nouvelles)) return null
  const parJour = new Map(anciennes.map((t) => [`${t.date}|${t.consigne}`, t.id]))
  const taches = [...p.taches.filter((t) => !concernee(t)), ...nouvelles.map((t) => ({ ...t, id: parJour.get(`${t.date}|${t.consigne}`) ?? t.id }))]
    .sort((x, y) => x.date.localeCompare(y.date))
  return { ...p, taches }
}
