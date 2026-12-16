// Saisie de la mémorisation en langage courant, sans service extérieur : règles + données du mushaf de Médine.
// Exemples compris : « Juz Amma en entier », « de la sourate Al-Baqarah jusqu'à An-Nisa »,
// « les 45 premiers versets d'Al-Ma'idah », « réviser les deux premiers hizb d'Al-Baqarah », « Al-Mulk 1-15 ».
// Ce qui n'est pas compris avec certitude est signalé : rien n'est enregistré sans confirmation.

import { DEBUT_JUZ, SOURATES } from '../donnees/mushaf'
import { JUZ_NOMS, SOURATES_FR } from '../donnees/noms'
import type { PassageMem, Qualite } from './calcul'

/** Début de chaque hizb (60), d'après les quarts de hizb du mushaf de Médine (api.alquran.cloud, métadonnées). */
export const DEBUT_HIZB: readonly (readonly [number, number])[] = [
  [1, 1], [2, 75], [2, 142], [2, 203], [2, 253], [3, 15], [3, 93], [3, 171], [4, 24], [4, 88], [4, 148], [5, 27], [5, 82], [6, 36], [6, 111],
  [7, 1], [7, 88], [7, 171], [8, 41], [9, 34], [9, 93], [10, 26], [11, 6], [11, 84], [12, 53], [13, 5], [15, 1], [16, 51], [17, 1], [17, 99],
  [18, 75], [20, 1], [21, 1], [22, 1], [23, 1], [24, 21], [25, 21], [26, 111], [27, 56], [28, 51], [29, 46], [31, 22], [33, 31], [34, 24], [36, 28],
  [37, 145], [39, 32], [40, 41], [41, 47], [43, 24], [46, 1], [48, 18], [51, 31], [55, 1], [58, 1], [62, 1], [67, 1], [72, 1], [78, 1], [87, 1],
]

export interface Portion { s: number; de: number; a: number; q?: Qualite }
export interface Analyse { portions: Portion[]; qualite?: Qualite; questions: string[]; compris: { texte: string; q?: Qualite }[] }

const nbVersets = (s: number) => SOURATES[s - 1][1]
const nomSourate = (s: number) => SOURATES[s - 1][0]

const NOMBRES: Record<string, number> = {
  un: 1, une: 1, premier: 1, premiere: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
  treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100,
}
/** Minuscules sans accents ni apostrophes, nombres écrits en lettres convertis. */
function normaliser(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\b(jusqu|qu|[dljnmst])[’'‘`´]/g, '$1 ').replace(/[’'‘`´ʿʾ]/g, '').replace(/[-–—_/.]/g, ' ').replace(/:/g, ' : ')
    .replace(/\b(\d+)\s*(?:er|ere|eme|e)\b/g, '$1')
    .replace(/\b[a-z]+\b/g, (m) => (m in NOMBRES && m !== 'premier' && m !== 'premiere' ? String(NOMBRES[m]) : m))
    .replace(/\b(20|30|40|50|60)\s+(?:et\s+)?([1-9])\b/g, (_, d, u) => String(Number(d) + Number(u)))
    .replace(/\s+/g, ' ').trim()
}
/** Clé phonétique d'un nom de sourate : sans article, sans h final, voyelles et doubles lettres simplifiées. */
function cle(nom: string): string {
  return normaliser(nom).replace(/\b(sourate|surat|surah|sura|la sourate)\b/g, ' ')
    .replace(/^\s*(al|el|an|ar|as|at|ad|adh|ash|az|ath|a)\s+/, '').replace(/\s+/g, '')
    .replace(/ou/g, 'u').replace(/ee/g, 'i').replace(/q/g, 'k').replace(/dh/g, 'd').replace(/th/g, 't').replace(/kh/g, 'k').replace(/sh|ch/g, 's').replace(/gh/g, 'g')
    .replace(/y/g, 'i').replace(/w/g, 'u').replace(/e/g, 'a').replace(/(.)\1+/g, '$1').replace(/h$/, '').replace(/[aiu]$/, (v) => v)
}

const ALIAS: [string, number][] = []
SOURATES.forEach(([nom], i) => { ALIAS.push([cle(nom), i + 1]) })
SOURATES_FR.forEach((nom, i) => { ALIAS.push([cle(nom.replace(/^(l|la|le|les)\s/i, '')), i + 1]); ALIAS.push([cle(nom), i + 1]) })
// Variantes courantes.
;([['imran', 3], ['alimran', 3], ['alaimran', 3], ['maida', 5], ['tauba', 9], ['bara', 9], ['israa', 17], ['banisrail', 17], ['taha', 20], ['iasin', 36], ['yasin', 36], ['ghafir', 40], ['mumin', 40], ['fusilat', 41], ['hamimsajda', 41], ['dahr', 76], ['insan', 76], ['amma', 78], ['naba', 78], ['inshirah', 94], ['sharh', 94], ['alak', 96], ['ikra', 96], ['tabat', 111], ['lahab', 111], ['masad', 111], ['ikhlas', 112], ['tauhid', 112], ['fatiha', 1], ['tabarak', 67], ['mulk', 67]] as [string, number][])
  .forEach(([k, n]) => ALIAS.push([cle(k), n]))

/** Sourates possibles pour un nom ; plusieurs = ambigu. */
export function trouverSourate(nom: string): number[] {
  const n = normaliser(nom)
  const num = n.match(/^(?:sourate|surat|surah|sura)?\s*(\d{1,3})$/)
  if (num) { const v = Number(num[1]); return v >= 1 && v <= 114 ? [v] : [] }
  const k = cle(nom)
  if (k.length < 2) return []
  const exacts = [...new Set(ALIAS.filter(([a]) => a === k).map(([, s]) => s))]
  if (exacts.length) return exacts
  // Tolérance d'une lettre pour les noms assez longs (Baqarah/Bakara, Nissa/Nisa…).
  if (k.length >= 4) {
    const proches = [...new Set(ALIAS.filter(([a]) => Math.abs(a.length - k.length) <= 1 && distance(a, k) <= 1).map(([, s]) => s))]
    if (proches.length) return proches
  }
  return []
}
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

/** Découpe l'intervalle [début, fin) du mushaf en portions par sourate. */
function entre(debut: readonly [number, number], fin: readonly [number, number] | null): Portion[] {
  const r: Portion[] = []
  for (let s = debut[0]; s <= (fin ? fin[0] : 114); s++) {
    const de = s === debut[0] ? debut[1] : 1
    const a = fin && s === fin[0] ? fin[1] - 1 : nbVersets(s)
    if (a >= de) r.push({ s, de, a })
  }
  return r
}
export const portionsJuz = (j: number) => entre(DEBUT_JUZ[j - 1], j < 30 ? DEBUT_JUZ[j] : null)
export const portionsHizb = (h: number) => entre(DEBUT_HIZB[h - 1], h < 60 ? DEBUT_HIZB[h] : null)

function trouverJuz(t: string): number[] {
  const n = normaliser(t)
  const num = n.match(/^(\d{1,2})$/)
  if (num) { const v = Number(num[1]); return v >= 1 && v <= 30 ? [v] : [] }
  const k = n.replace(/\s+/g, '')
  const noms = JUZ_NOMS.map((x, i) => [normaliser(x).replace(/\s+/g, ''), i + 1] as const)
  const exacts = noms.filter(([x]) => x === k).map(([, i]) => i)
  if (exacts.length) return exacts
  const r = noms.filter(([x]) => x.startsWith(k) && k.length >= 4).map(([, i]) => i)
  if (r.length) return r
  if (/^a?m+a$/.test(k)) return [30]
  if (/^tabar[ae]k/.test(k)) return [29]
  if (/^(kad|qad)?sami/.test(k)) return [28]
  return []
}

const QUALITES: [RegExp, Qualite][] = [
  [/\b(revis|revoir|consolid|a retravailler|fragile|hesit)/, 'consolider'],
  [/\b(j apprends|apprendre|en cours|apprentissage|je commence|j ai commence)/, 'apprentissage'],
  [/\b(connais|connait|maitris|par coeur|memoris|acquis|je sais)/, 'maitrise'],
]

/** Analyse une phrase ; les morceaux sont séparés par « , », « ; », « et », « puis ». */
export function analyser(texte: string): Analyse {
  const r: Analyse = { portions: [], questions: [], compris: [] }
  const n0 = normaliser(texte)
  // Chaque morceau garde le niveau annoncé avant lui (« je connais X et Y, je révise Z »).
  const bruts = n0.split(/\s*(?:,|;|\bpuis\b|\bainsi que\b|\bet\b(?!\s+\d)|\+)\s*/).map((x) => x.trim()).filter(Boolean)
  let courant: Qualite | undefined
  for (const b of bruts) {
    for (const [re, q] of QUALITES) if (re.test(b)) { courant = q; break }
    if (!r.qualite && courant) r.qualite = courant
    const m = b.replace(/\b(j apprends|apprends|je|j|connais|connait|maitrise|maitrisee|sais|par coeur|bien|deja|aussi|reviser|revise|revoir|consolider|apprendre|en cours|memorise|memorisee|ai|appris|veux|voudrais|dois|il faut|encore|actuellement)\b/g, ' ').replace(/\s+/g, ' ').trim()
    const avant = r.portions.length; const avantC = r.compris.length
    lireMorceau(m, r)
    for (let i = avant; i < r.portions.length; i++) r.portions[i].q = courant
    for (let i = avantC; i < r.compris.length; i++) r.compris[i].q = courant
  }
  r.portions = fusionner(r.portions)
  return r
}

function lireMorceau(m0: string, r: Analyse) {
  const m = m0.replace(/\b(la|le|les|l|de|du|des|d|toute|tout|tous|toutes|entier|entiere|en|complet|complete|completement|integralement)\b/g, ' ').replace(/\s+/g, ' ').trim()
  if (!m) return
  const ajouter = (p: Portion[], quoi: string) => { r.portions.push(...p); r.compris.push({ texte: quoi }) }
  const sourate = (nom: string, contexte: string): number | null => {
    const l = trouverSourate(nom)
    if (l.length === 1) return l[0]
    r.questions.push(l.length ? `« ${contexte} » : de quelle sourate s’agit-il ? ${l.map(nomSourate).join(' ou ')} ?` : `Je n’ai pas reconnu la sourate « ${nom.trim()} ». Pouvez-vous l’écrire autrement ou donner son numéro ?`)
    return null
  }
  let x: RegExpMatchArray | null

  // Juz : « juz 30 », « juz amma », « juz 28 a 30 »
  if ((x = m.match(/^(?:juz|jouz|juzz|djuz|partie)s?\s+(.+?)(?:\s+(?:a|au|jusqu a)\s+(?:juz\s+)?(.+))?$/))) {
    const a = trouverJuz(x[1]); const b = x[2] ? trouverJuz(x[2]) : a
    if (a.length === 1 && b.length === 1 && b[0] >= a[0]) { for (let j = a[0]; j <= b[0]; j++) ajouter(portionsJuz(j), `Juz ${j}`); return }
    r.questions.push(`Je n’ai pas reconnu le juz « ${m0} ». Indiquez son numéro (1 à 30) ou son nom (‘Amma, Tabarak…).`); return
  }
  // Hizb : « hizb 59 », « hizb 1 a 4 », « 2 premiers hizb baqarah »
  if ((x = m.match(/^(?:(\d+)\s+)?(premiers?|derniers?)?\s*(?:(\d+)\s+)?hizbs?\s*(.*)$/)) && /hizb/.test(m)) {
    const nb = Number(x[1] ?? x[3] ?? (x[2] ? 1 : NaN))
    const reste = x[4].trim()
    const plage = reste.match(/^(\d+)(?:\s+(?:a|au|jusqu a)\s+(?:hizb\s+)?(\d+))?$/)
    if (!x[2] && plage) {
      const a = Number(plage[1]); const b = plage[2] ? Number(plage[2]) : a
      if (a >= 1 && b <= 60 && b >= a) { for (let h = a; h <= b; h++) ajouter(portionsHizb(h), `Hizb ${h}`); return }
    }
    if (x[2] && reste) {
      const s = sourate(reste, m0); if (s === null) return
      const hizbs = Array.from({ length: 60 }, (_, i) => i + 1).filter((h) => portionsHizb(h).some((p) => p.s === s))
      if (!Number.isFinite(nb) || nb < 1) { r.questions.push(`Combien de hizb de ${nomSourate(s)} ?`); return }
      const choisis = x[2].startsWith('premier') ? hizbs.slice(0, nb) : hizbs.slice(-nb)
      ajouter(choisis.flatMap((h) => portionsHizb(h).filter((p) => p.s === s)), `${nb} ${x[2].startsWith('premier') ? 'premier' : 'dernier'}${nb > 1 ? 's' : ''} hizb de ${nomSourate(s)}`); return
    }
    r.questions.push(`Je n’ai pas compris « ${m0} ». Indiquez par exemple « hizb 59 » ou « les deux premiers hizb d’Al-Baqara ».`); return
  }
  // « N premiers / derniers versets X »
  if ((x = m.match(/^(\d+)?\s*(premiers?|derniers?)\s+(\d+)?\s*(?:versets?|ayat|ayas?|aya)\s+(.+)$/))) {
    const nb = Number(x[1] ?? x[3] ?? NaN)
    const s = sourate(x[4], m0); if (s === null) return
    if (!Number.isFinite(nb)) { r.questions.push(`Combien de versets de ${nomSourate(s)} ?`); return }
    const t = nbVersets(s); const k = Math.min(nb, t)
    if (nb > t) r.questions.push(`${nomSourate(s)} ne compte que ${t} versets : j’ai retenu la sourate entière.`)
    ajouter([x[2].startsWith('premier') ? { s, de: 1, a: k } : { s, de: t - k + 1, a: t }], `${k} ${x[2].startsWith('premier') ? 'premiers' : 'derniers'} versets de ${nomSourate(s)}`); return
  }
  // « versets 1 a 20 X », « X versets 1 a 20 », « X 1 20 », « X : 1 20 », « X verset 5 »
  if ((x = m.match(/^(?:versets?|ayat|aya)\s+(\d+)(?:\s+(?:a|au|jusqu a)?\s*(\d+))?\s+(.+)$/)) || (x = m.match(/^(.+?)\s*:?\s*(?:versets?|ayat|aya)?\s+(\d+)(?:\s+(?:a|au|jusqu a)?\s*(\d+))?$/))) {
    const [nom, a1, b1] = /^(?:versets?|ayat|aya)\s/.test(m) ? [x[3], x[1], x[2]] : [x[1], x[2], x[3]]
    // « sourate 2 a 4 » : plage de sourates ; « sourate 2 » seule : une sourate entière (plus bas)
    if (/^(?:sourates?|surat|surah|sura)$/.test(nom.trim()) && b1) {
      const d = Number(a1); const f = Number(b1)
      if (d >= 1 && f <= 114 && f >= d) { for (let s = d; s <= f; s++) r.portions.push({ s, de: 1, a: nbVersets(s) }); r.compris.push({ texte: `Sourates ${d} à ${f}` }); return }
    }
    if (!/^(?:sourates?|surat|surah|sura)$/.test(nom.trim())) {
      const s = sourate(nom, m0); if (s === null) return
      const de = Number(a1); const a = b1 ? Number(b1) : de; const t = nbVersets(s)
      if (de < 1 || a < de || de > t) { r.questions.push(`${nomSourate(s)} compte ${t} versets : vérifiez les numéros « ${m0} ».`); return }
      ajouter([{ s, de, a: Math.min(a, t) }], `${nomSourate(s)}, versets ${de} à ${Math.min(a, t)}`); return
    }
  }
  // « sourate X jusqu a Y », « X a Y »
  if ((x = m.match(/^(?:sourates?\s+)?(.+?)\s+(?:jusqu a|jusqu|a|au)\s+(?:sourate\s+)?(.+)$/))) {
    const a = trouverSourate(x[1]); const b = trouverSourate(x[2])
    if (a.length === 1 && b.length === 1) {
      const [d, f] = a[0] <= b[0] ? [a[0], b[0]] : [b[0], a[0]]
      for (let s = d; s <= f; s++) r.portions.push({ s, de: 1, a: nbVersets(s) })
      r.compris.push({ texte: `De ${nomSourate(d)} à ${nomSourate(f)} (${f - d + 1} sourates entières)` }); return
    }
  }
  // Un juz nommé seul (« Tabarak », « Amma »), sinon une sourate entière
  const nomSeul = m.replace(/^sourates?\s+/, '')
  if (!/^sourate/.test(m)) {
    const j = trouverJuz(nomSeul); const so = trouverSourate(nomSeul)
    if (j.length === 1 && !so.length) { ajouter(portionsJuz(j[0]), `Juz ${j[0]}`); return }
    if (j.length === 1 && so.length === 1 && so[0] !== DEBUT_JUZ[j[0] - 1][0]) { r.questions.push(`« ${m0} » : parlez-vous du juz ${j[0]} en entier ou de la sourate ${nomSourate(so[0])} ? Écrivez « juz ${j[0]} » ou « sourate ${nomSourate(so[0])} ».`); return }
    if (j.length === 1 && so.length === 1) { r.questions.push(`« ${m0} » : parlez-vous du juz ${j[0]} en entier ou seulement de la sourate ${nomSourate(so[0])} ? Écrivez « juz ${j[0]} » ou « sourate ${nomSourate(so[0])} ».`); return }
  }
  const s = sourate(nomSeul, m0); if (s === null) return
  ajouter([{ s, de: 1, a: nbVersets(s) }], `${nomSourate(s)} en entier`)
}

function fusionner(l: Portion[]): Portion[] {
  const par = new Map<number, Portion[]>()
  l.forEach((p) => par.set(p.s, [...(par.get(p.s) ?? []), p]))
  // Deux passages qui se chevauchent avec des niveaux différents : le dernier énoncé l'emporte (appliqué dans l'ordre).
  return [...par.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, ps]) => {
    const t = [...ps].sort((a, b) => a.de - b.de); const r: Portion[] = []
    for (const p of t) { const d = r[r.length - 1]; if (d && d.q === p.q && p.de <= d.a + 1) d.a = Math.max(d.a, p.a); else r.push({ ...p }) }
    return r
  })
}

/** Applique une portion à l'état d'une sourate : les versets concernés prennent la nouvelle qualité. */
export function appliquer(passages: PassageMem[] | undefined, p: Portion, q: Qualite): PassageMem[] {
  const t = nbVersets(p.s)
  const v: (Qualite | undefined)[] = new Array(t + 1)
  for (const x of passages ?? []) for (let i = x.de; i <= Math.min(x.a, t); i++) v[i] = x.q
  for (let i = p.de; i <= p.a; i++) v[i] = q
  const r: PassageMem[] = []
  for (let i = 1; i <= t; i++) {
    if (!v[i]) continue
    const d = r[r.length - 1]
    if (d && d.q === v[i] && d.a === i - 1) d.a = i; else r.push({ de: i, a: i, q: v[i]! })
  }
  return r
}
export const libellePortion = (p: Portion) => (p.de === 1 && p.a === nbVersets(p.s) ? `${nomSourate(p.s)} · en entier (${p.a} versets)` : `${nomSourate(p.s)} · versets ${p.de} à ${p.a}`)
