// Moteur de règles du programme : toutes les références et tous les calculs passent par ici.
// Il s'appuie uniquement sur les données du mushaf de Médine (604 pages) et ne devine rien :
// l'assistant ou l'élève lui donnent des consignes structurées, il produit les tâches jour par jour.

import { DEBUT_PAGE, DEBUT_JUZ, NB_PAGES, SOURATES } from '../donnees/mushaf'

export type Ref = { s: number; a: number }
export type Passage =
  | { type: 'versets'; de: Ref; a: Ref }
  | { type: 'pages'; de: number; a: number }

export type Mode = 'repartir' | 'quotidien'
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

let compteur = 0
const nouvelId = (p: string) => `${p}-${Date.now().toString(36)}-${(compteur++).toString(36)}`

export function generer(par: Parametres, consignes: Consigne[]): Tache[] {
  const taches: Tache[] = []
  const appris: Map<string, { p1: number; p2: number }> = new Map()
  const poids = (d: string) => (par.allege.includes(jourSemaine(d)) ? 0.5 : 1)
  const motifSemaine = [0, 1, 2, 3, 4, 5, 6].filter((j) => !par.repos.includes(j))
  const ajoute = (c: Consigne, date: string, l: { titre: string; detail: string; pages?: [number, number] }) =>
    taches.push({ id: nouvelId('t'), date, cat: c.cat, titre: l.titre, detail: l.detail, pages: l.pages, consigne: c.id })

  // L'apprentissage passe en premier : le jadid récent en dépend.
  const ordre = [...consignes].sort((x, y) => (x.cat === 'apprentissage' ? -1 : 0) - (y.cat === 'apprentissage' ? -1 : 0))

  for (const c of ordre) {
    const jours = joursTravail(par, c.jours, c.joursLibres)
    if (jours.length === 0) continue

    if (c.cat === 'revision' && c.acquis?.length) {
      const pages = pagesAcquises(c.acquis)
      if (pages.length === 0) continue
      const motif = c.joursLibres && c.jours?.length ? [0, 1, 2, 3, 4, 5, 6].filter((j) => c.jours!.includes(j)) : c.jours?.length ? motifSemaine.filter((j) => c.jours!.includes(j)) : motifSemaine
      const sommeSemaine = motif.reduce((t, j) => t + (par.allege.includes(j) ? 0.5 : 1), 0) || 1
      if (c.sourates) {
        const segs = segmentsSourates(pages)
        const total = segs.reduce((t, g) => t + g.poids, 0)
        // chaque sourate va au jour dont la part contient son milieu : la semaine reste équilibrée
        let i = 0, cumul = 0, pos = 0
        for (const d of jours) {
          const fin = pos + (total * poids(d)) / sommeSemaine
          const pris: Segment[] = []
          while (pris.length < segs.length && cumul + segs[i % segs.length].poids / 2 < fin) {
            const g = segs[i % segs.length]
            pris.push(g); cumul += g.poids; i++
          }
          pos = fin
          if (pris.length) ajoute(c, d, libelleSegments(pris))
        }
      } else {
        const n = pages.length
        let pos = 0
        for (const d of jours) {
          const part = (n * poids(d)) / sommeSemaine
          const a = Math.round(pos), b = Math.max(a + 1, Math.round(pos + part))
          pos = b > a ? pos + part : pos
          const choisies: number[] = []
          for (let k = a; k < b; k++) choisies.push(pages[k % n])
          choisies.sort((x, y) => x - y)
          ajoute(c, d, libelleIntervalles([...new Set(choisies)]))
        }
      }
      continue
    }

    if (c.cat === 'apprentissage' && c.passage && c.quantite) {
      const q = c.quantite
      if (q.unite === 'page') {
        const [debut, fin] = pagesDe(c.passage)
        if (q.valeur < 1) {
          let p = debut, moitie = 1
          for (const d of jours) {
            if (p > fin) break
            ajoute(c, d, { titre: libellePages(p, p).titre, detail: `p. ${p} · ${moitie === 1 ? '1re' : '2e'} moitié`, pages: [p, p] })
            appris.set(d, { p1: p, p2: p })
            if (moitie === 1) moitie = 2; else { moitie = 1; p++ }
          }
        } else {
          const pas = Math.max(1, Math.round(q.valeur))
          let p = debut
          for (const d of jours) {
            if (p > fin) break
            const p2 = Math.min(fin, p + pas - 1)
            ajoute(c, d, { ...libellePages(p, p2), pages: [p, p2] })
            appris.set(d, { p1: p, p2 })
            p = p2 + 1
          }
        }
      } else {
        let r: Ref | null = c.passage.type === 'versets' ? c.passage.de : premierVersetPage(c.passage.de)
        const fin: Ref = c.passage.type === 'versets' ? c.passage.a : dernierVersetPage(c.passage.a)
        for (const d of jours) {
          if (!r || cmp(r, fin) > 0) break
          const de: Ref = r
          let a: Ref = r
          for (let k = 1; k < q.valeur; k++) {
            const suiv = versetSuivant(a)
            if (!suiv || suiv.s !== de.s || cmp(suiv, fin) > 0) break
            a = suiv
          }
          ajoute(c, d, { ...libellePassage({ type: 'versets', de, a }), pages: pagesDe({ type: 'versets', de, a }) })
          appris.set(d, { p1: pageDe(de), p2: pageDe(a) })
          r = versetSuivant(a)
        }
      }
      continue
    }

    if (c.cat === 'jadid' && !c.passage) {
      const n = c.derniersJours ?? 5
      const joursAppr = [...appris.keys()].sort()
      for (const d of jours) {
        const precedents = joursAppr.filter((x) => x < d).slice(-n)
        if (precedents.length === 0) continue
        const p1 = Math.min(...precedents.map((x) => appris.get(x)!.p1))
        const p2 = Math.max(...precedents.map((x) => appris.get(x)!.p2))
        const l = libellePages(p1, p2)
        ajoute(c, d, { titre: l.titre, detail: `${l.detail} · appris ces ${precedents.length} derniers jours`, pages: [p1, p2] })
      }
      continue
    }

    const liste = c.passages?.length ? c.passages : c.passage ? [c.passage] : []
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
        ajoute(c, d, libelleIntervalles(pagesListe.slice(a, b)))
      })
    }
  }

  const rangCat = (k: string) => { const i = CATEGORIES_BASE.findIndex((c) => c.cle === k); return i < 0 ? 99 : i }
  return taches.sort((x, y) => x.date.localeCompare(y.date) || rangCat(x.cat) - rangCat(y.cat))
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
  const liste = c.passages?.length ? c.passages : c.passage ? [c.passage] : []
  if (!liste.length) return 'Passage à préciser'
  const l = { titre: liste.map((p) => libellePassage(p).titre).join(' + '), detail: liste.map((p) => libellePassage(p).detail).join(' + ') }
  const freq = c.mode === 'quotidien' ? 'le même passage chaque jour' : c.portee === 'periode' ? 'réparti sur toute la période' : 'réparti sur la semaine'
  return `${l.titre} (${l.detail}) · ${freq} · ${jours}`
}
const MOIS_ABR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
export const dateAbregee = (iso: string) => { const d = versDate(iso); return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS_ABR[d.getMonth()]}` }
