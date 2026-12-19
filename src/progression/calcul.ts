// Calcul de la progression, au verset près, sur le mushaf de Médine (604 pages).
// Chaque verset reçoit un « poids » : la part de sa page qu'il occupe (1 / nombre de versets de la page).
// Un même verset n'est compté qu'une fois, quelle que soit la manière dont il a été renseigné.

import { DEBUT_JUZ, DEBUT_PAGE, NB_PAGES, SOURATES } from '../donnees/mushaf'

export type Qualite = 'maitrise' | 'consolider' | 'apprentissage'
export interface PassageMem { de: number; a: number; q: Qualite }
export interface EtatSourate { passages: PassageMem[]; maj?: { par: string; le: string } }
export type Memorisation = Record<number, EtatSourate>

export const NB_VERSETS_TOTAL = SOURATES.reduce((t, s) => t + s[1], 0)

// Index global d'un verset : decalage[s] + (a - 1)
const decalage: number[] = [0]
for (let s = 1; s <= 114; s++) decalage[s] = decalage[s - 1] + (s === 1 ? 0 : SOURATES[s - 2][1])
export const idVerset = (s: number, a: number) => decalage[s] + a - 1

const pageDuVerset = new Int16Array(NB_VERSETS_TOTAL)
const juzDuVerset = new Int8Array(NB_VERSETS_TOTAL)
const versetsParPage = new Int16Array(NB_PAGES + 1)
;(() => {
  const debutsPages = DEBUT_PAGE.map(([s, a]) => idVerset(s, a))
  const debutsJuz = DEBUT_JUZ.map(([s, a]) => idVerset(s, a))
  let p = 0, j = 0
  for (let v = 0; v < NB_VERSETS_TOTAL; v++) {
    while (p + 1 < NB_PAGES && debutsPages[p + 1] <= v) p++
    while (j + 1 < 30 && debutsJuz[j + 1] <= v) j++
    pageDuVerset[v] = p + 1
    juzDuVerset[v] = j + 1
    versetsParPage[p + 1]++
  }
})()

export const poidsVerset = (v: number) => 1 / versetsParPage[pageDuVerset[v]]
export const pageVerset = (s: number, a: number) => pageDuVerset[idVerset(s, a)]
export const juzVerset = (s: number, a: number) => juzDuVerset[idVerset(s, a)]

/** Versets d'une sourate présents sur une page donnée. */
export function versetsSurPage(s: number, page: number): [number, number] | null {
  let de = 0, a = 0
  for (let k = 1; k <= SOURATES[s - 1][1]; k++) if (pageDuVerset[idVerset(s, k)] === page) { if (!de) de = k; a = k }
  return de ? [de, a] : null
}

/** Morceaux de sourates composant un juz, avec leurs versets. */
export function contenuJuz(j: number): { s: number; de: number; a: number }[] {
  const r: { s: number; de: number; a: number }[] = []
  for (let s = 1; s <= 114; s++) {
    let de = 0, a = 0
    for (let k = 1; k <= SOURATES[s - 1][1]; k++) if (juzDuVerset[idVerset(s, k)] === j) { if (!de) de = k; a = k }
    if (de) r.push({ s, de, a })
  }
  return r
}

export const juzDeSourate = (s: number): [number, number] => [juzDuVerset[idVerset(s, 1)], juzDuVerset[idVerset(s, SOURATES[s - 1][1])]]
export const pagesDeSourate = (s: number): [number, number] => [pageDuVerset[idVerset(s, 1)], pageDuVerset[idVerset(s, SOURATES[s - 1][1])]]

/** Qualité de chaque verset (le dernier passage renseigné l'emporte en cas de chevauchement). */
export function qualitesVersets(m: Memorisation): (Qualite | undefined)[] {
  const q: (Qualite | undefined)[] = new Array(NB_VERSETS_TOTAL)
  for (const [s, e] of Object.entries(m)) {
    const n = SOURATES[Number(s) - 1][1]
    for (const p of e.passages) {
      for (let a = Math.max(1, p.de); a <= Math.min(n, p.a); a++) q[idVerset(Number(s), a)] = p.q
    }
  }
  return q
}

export interface Compte { maitrise: number; consolider: number; apprentissage: number; total: number }
const vide = (): Compte => ({ maitrise: 0, consolider: 0, apprentissage: 0, total: 0 })
export const memorise = (c: Compte) => c.maitrise + c.consolider
export const pourcent = (c: Compte) => (c.total ? (memorise(c) / c.total) * 100 : 0)

export interface Statistiques {
  global: Compte          // en pages
  juz: Compte[]           // index 1..30, en pages
  sourates: Compte[]      // index 1..114, en pages
  versets: Compte[]       // index 1..114, en nombre de versets
}

export function statistiques(m: Memorisation): Statistiques {
  const q = qualitesVersets(m)
  const global = vide(), juz = Array.from({ length: 31 }, vide), sourates = Array.from({ length: 115 }, vide), versets = Array.from({ length: 115 }, vide)
  let s = 1
  for (let v = 0; v < NB_VERSETS_TOTAL; v++) {
    while (s < 114 && v >= decalage[s + 1]) s++
    const w = poidsVerset(v), j = juzDuVerset[v], qu = q[v]
    global.total += w; juz[j].total += w; sourates[s].total += w; versets[s].total += 1
    if (qu) { global[qu] += w; juz[j][qu] += w; sourates[s][qu] += w; versets[s][qu] += 1 }
  }
  return { global, juz, sourates, versets }
}

export type EtatGlobal = 'complete' | 'partielle' | 'non'
export function etatSourate(c: Compte): EtatGlobal {
  if (c.maitrise + c.consolider >= c.total - 1e-9 && c.total > 0) return 'complete'
  if (c.maitrise + c.consolider + c.apprentissage > 0) return 'partielle'
  return 'non'
}

/** Passages mémorisés (maîtrisés ou à consolider), regroupés en intervalles, pour l'assistant du programme. */
export function passagesMemorises(m: Memorisation): { s: number; de: number; a: number }[] {
  const q = qualitesVersets(m)
  const r: { s: number; de: number; a: number }[] = []
  for (let s = 1; s <= 114; s++) {
    let de = 0
    for (let a = 1; a <= SOURATES[s - 1][1] + 1; a++) {
      const ok = a <= SOURATES[s - 1][1] && (q[idVerset(s, a)] === 'maitrise' || q[idVerset(s, a)] === 'consolider')
      if (ok && !de) de = a
      if (!ok && de) { r.push({ s, de, a: a - 1 }); de = 0 }
    }
  }
  return r
}

export const arrondiPages = (x: number) => {
  const r = Math.round(x * 10) / 10
  return (Number.isInteger(r) ? String(r) : r.toFixed(1)).replace('.', ',')
}

/** Compte des versets d'une portion de sourate, par qualité (en nombre de versets). */
export function comptePortion(q: (Qualite | undefined)[], s: number, de: number, a: number): Compte {
  const c = vide()
  for (let k = de; k <= a; k++) { c.total++; const x = q[idVerset(s, k)]; if (x) c[x]++ }
  return c
}

/** Sourate et verset d'un index global (inverse de idVerset). */
export function refVerset(id: number): { s: number; a: number } {
  let lo = 1, hi = 114
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (decalage[m] <= id) lo = m; else hi = m - 1 }
  return { s: lo, a: id - decalage[lo] + 1 }
}
export const premierIdSourate = (s: number) => decalage[s]
export const dernierIdSourate = (s: number) => decalage[s] + SOURATES[s - 1][1] - 1

/** Versets réellement mémorisés (maîtrisés ou à consolider) : la base du programme. */
/** Versets « à consolider » (fragilisés) : source automatique de la récupération. */
export function versetsAConsolider(m: Memorisation): Uint8Array {
  const q = qualitesVersets(m)
  const r = new Uint8Array(NB_VERSETS_TOTAL)
  for (let v = 0; v < NB_VERSETS_TOTAL; v++) if (q[v] === 'consolider') r[v] = 1
  return r
}

export function versetsMemorises(m: Memorisation): Uint8Array {
  const q = qualitesVersets(m)
  const r = new Uint8Array(NB_VERSETS_TOTAL)
  for (let v = 0; v < NB_VERSETS_TOTAL; v++) if (q[v] === 'maitrise' || q[v] === 'consolider') r[v] = 1
  return r
}
