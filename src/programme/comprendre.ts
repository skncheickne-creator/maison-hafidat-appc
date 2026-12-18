// Compréhension des messages de l'élève → intentions structurées.
// Démonstration : analyse locale des formulations courantes, sans service extérieur.
// En production, ce fichier sera remplacé par un appel à une IA qui renverra exactement
// ces mêmes intentions (JSON) ; le moteur de règles, lui, ne change pas.

import { SOURATES } from '../donnees/mushaf'
import { ajouterJours, aujourdhuiIso, lundiDe, nbVersets, pagesJuz, versIso, type Passage } from './moteur'

export type CatCle = 'revision' | 'apprentissage' | 'jadid' | 'tilawah' | 'lecture' | 'recuperation'

export type Intention =
  | { type: 'acquis'; passages: Passage[] }
  | { type: 'revision'; sourates?: boolean; jours?: number[] }
  | { type: 'apprentissage'; quantite?: { valeur: number; unite: 'page' | 'verset' }; depart?: Passage; jours?: number[]; sens?: 'croissant' | 'decroissant' }
  | { type: 'jadid'; derniersJours?: number; passage?: Passage }
  | { type: 'passage'; cat: CatCle | string; passage?: Passage; mode?: 'quotidien' | 'repartir'; portee?: 'semaine' | 'periode'; jours?: number[]; nom?: string }
  | { type: 'repos'; jours: number[] }
  | { type: 'periode'; debut: string; fin: string }
  | { type: 'allege'; jours: number[] }
  | { type: 'deplacer'; cat: string; jours: number[] }
  | { type: 'retirer'; cat: string }
  | { type: 'valider' }
  | { type: 'oui' }
  | { type: 'non' }

export const normaliser = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘ʿʾ`´]/g, "'").replace(/œ/g, 'oe').replace(/\s+/g, ' ').trim()

const NOMBRES: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30 }
const nombre = (m: string) => NOMBRES[m] ?? Number(m)
const N = '(\\d+|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente)'

const JOURS_NOMS: [RegExp, number][] = [[/\blundis?\b/, 1], [/\bmardis?\b/, 2], [/\bmercredis?\b/, 3], [/\bjeudis?\b/, 4], [/\bvendredis?\b/, 5], [/\bsamedis?\b/, 6], [/\bdimanches?\b/, 0]]
/** Sens d'apprentissage évoqué : « à l'envers », « en partant de la fin », « d'An-Nas vers Al-Fatiha », « en remontant »… */
export function sensCite(t: string): 'croissant' | 'decroissant' | undefined {
  if (/(a l'envers|en partant de la fin|par la fin|en remontant|decroissant|ordre inverse|de (an-?)?nas vers|depuis (an-?)?nas|du dernier juz|du juz amma vers|de la fin vers le debut)/.test(t)) return 'decroissant'
  if (/(dans l'ordre du mushaf|ordre croissant|croissant|de (al-?)?fatiha vers|du debut vers la fin)/.test(t)) return 'croissant'
  return undefined
}

export function joursCites(t: string): number[] {
  const r = JOURS_NOMS.filter(([re]) => re.test(t)).map(([, j]) => j)
  if (/week-?end/.test(t)) r.push(6, 0)
  return [...new Set(r)]
}

/* ---------- Noms de sourates ---------- */

const cleNom = (n: string) => normaliser(n).replace(/^(al|an|ar|as|at|ad|adh|ash|az)-/, '').replace(/['\-\s]/g, '')
const ALIAS: [string, number][] = []
SOURATES.forEach(([nom], i) => ALIAS.push([cleNom(nom), i + 1]))
;([['fatiha', 1], ['fatihah', 1], ['baqarah', 2], ['imran', 3], ['alimran', 3], ['nissa', 4], ['maida', 5], ['maidah', 5], ['anam', 6], ['araf', 7], ['tawbah', 9], ['yassine', 36], ['yasine', 36], ['yasin', 36],
  ['taha', 20], ['rahmane', 55], ['waqia', 56], ['waqiah', 56], ['moulk', 67], ['mulk', 67], ['tabarak', 67], ['kalam', 68], ['qalam', 68], ['naba', 78], ['amma', 78], ['abasa', 80], ['kawthar', 108], ['kawsar', 108],
  ['ikhlas', 112], ['falaq', 113], ['nas', 114], ['kahf', 18], ['kahef', 18], ['maryam', 19], ['mariam', 19], ['mouzzammil', 73], ['muzzammil', 73], ['mulk', 67], ['jumua', 62], ['joumoua', 62], ['hujurat', 49], ['qadr', 97], ['asr', 103]] as [string, number][])
  .forEach((a) => ALIAS.push(a))
ALIAS.sort((x, y) => y[0].length - x[0].length)

/** Repère les sourates citées dans un texte, avec leur position. */
function souratesCitees(t: string): { s: number; i: number; fin: number }[] {
  const mots = [...t.matchAll(/[a-z'\-]+/g)]
  const r: { s: number; i: number; fin: number }[] = []
  for (let k = 0; k < mots.length; k++) {
    // essaie un, deux ou trois mots accolés (« al imran », « ya sin », « al ma'ida »)
    for (const n of [3, 2, 1]) {
      const grp = mots.slice(k, k + n)
      if (grp.length < n) continue
      const brut = grp.map((m) => m[0]).join('')
      const cle = brut.replace(/^(al|an|ar|as|at|ad|adh|ash|az)-?(?=[a-z]{3})/, '').replace(/['\-]/g, '')
      if (cle.length < 3) continue
      if (['page', 'pages', 'juz', 'jour', 'jours', 'semaine', 'lecture', 'revision', 'tilawah', 'sourate', 'sourates', 'verset', 'versets', 'mon', 'mes', 'les', 'des', 'une', 'par', 'pas', 'tous', 'avec', 'dans', 'sur', 'nas', 'asr'].includes(brut) && !(brut === 'nas' && /\b(an[- ]?)?nas\b/.test(t)) && !(brut === 'asr' && /sourate (al[- ]?)?asr/.test(t))) continue
      const hit = ALIAS.find(([a]) => a === cle)
      if (hit) { r.push({ s: hit[1], i: grp[0].index!, fin: grp[n - 1].index! + grp[n - 1][0].length }); k += n - 1; break }
    }
  }
  return r
}

/* ---------- Passages ---------- */

export function passagesCites(t: string): Passage[] {
  const r: { p: Passage; i: number }[] = []
  let m: RegExpExecArray | null
  const pris: [number, number][] = []
  const libre = (i: number, j: number) => !pris.some(([a, b]) => i < b && j > a)
  const prendre = (p: Passage, i: number, j: number) => { if (libre(i, j)) { r.push({ p, i }); pris.push([i, j]) } }

  const reNpremieres = new RegExp(`(?:les )?${N} premieres pages`, 'g')
  while ((m = reNpremieres.exec(t))) prendre({ type: 'pages', de: 1, a: Math.min(604, nombre(m[1])) }, m.index, m.index + m[0].length)
  const reNdernieres = new RegExp(`(?:les )?${N} dernieres pages`, 'g')
  while ((m = reNdernieres.exec(t))) prendre({ type: 'pages', de: 605 - Math.min(604, nombre(m[1])), a: 604 }, m.index, m.index + m[0].length)
  const reNjuz = new RegExp(`(?:les )?${N} premiers (?:juz|ajza'?)`, 'g')
  while ((m = reNjuz.exec(t))) prendre({ type: 'pages', de: 1, a: pagesJuz(Math.min(30, nombre(m[1])))[1] }, m.index, m.index + m[0].length)

  const rePages = /(?:de la |des |de )?pages? (\d{1,3}) (?:a|au|-|jusqu'a|jusqu'au) (?:la )?(?:page )?(\d{1,3})|\bp\.? ?(\d{1,3}) ?[-–] ?(\d{1,3})/g
  while ((m = rePages.exec(t))) {
    const a = Number(m[1] ?? m[3]), b = Number(m[2] ?? m[4])
    if (a >= 1 && b >= 1 && a <= 604 && b <= 604) prendre({ type: 'pages', de: Math.min(a, b), a: Math.max(a, b) }, m.index, m.index + m[0].length)
  }
  const rePage = /(?:la |a la |a partir de la )?page (\d{1,3})\b/g
  while ((m = rePage.exec(t))) { const a = Number(m[1]); if (a >= 1 && a <= 604) prendre({ type: 'pages', de: a, a }, m.index, m.index + m[0].length) }

  const reJuz = /juz'? ?('?amma|tabarak|\d{1,2})/g
  while ((m = reJuz.exec(t))) {
    const j = /amma/.test(m[1]) ? 30 : m[1] === 'tabarak' ? 29 : Number(m[1])
    if (j >= 1 && j <= 30) { const [a, b] = pagesJuz(j); prendre({ type: 'pages', de: a, a: b }, m.index, m.index + m[0].length) }
  }

  // Sourates : « de X à Y », « X → Y », « X versets 1 à 15 », « X »
  const sc = souratesCitees(t)
  for (let k = 0; k < sc.length; k++) {
    const x = sc[k], y = sc[k + 1]
    if (!libre(x.i, x.fin)) continue
    const entre = y ? t.slice(x.fin, y.i) : ''
    if (y && /^\s*(a|au|jusqu'a|jusqu'au|->|→|-)\s*(la sourate |sourate )?$/.test(entre)) {
      const [s1, s2] = x.s <= y.s ? [x.s, y.s] : [y.s, x.s]
      prendre({ type: 'versets', de: { s: s1, a: 1 }, a: { s: s2, a: nbVersets(s2) } }, x.i, y.fin); k++; continue
    }
    const apres = t.slice(x.fin, x.fin + 40)
    const v = /^[\s,]*(?:\(|:)?\s*(?:versets?|v\.?) ?(\d{1,3}) ?(?:a|au|-|–|jusqu'a|jusqu'au) ?(\d{1,3})/.exec(apres) ?? /^\s*(\d{1,3}) ?[-–] ?(\d{1,3})/.exec(apres)
    if (v) {
      const a = Math.max(1, Math.min(nbVersets(x.s), Number(v[1]))), b = Math.max(a, Math.min(nbVersets(x.s), Number(v[2])))
      prendre({ type: 'versets', de: { s: x.s, a }, a: { s: x.s, a: b } }, x.i, x.fin + v[0].length); continue
    }
    const v1 = /^[\s,]*(?:a partir du |au |du )?(?:verset|v\.?) ?(\d{1,3})/.exec(apres)
    if (v1) { const a = Math.max(1, Math.min(nbVersets(x.s), Number(v1[1]))); prendre({ type: 'versets', de: { s: x.s, a }, a: { s: x.s, a: nbVersets(x.s) } }, x.i, x.fin + v1[0].length); continue }
    prendre({ type: 'versets', de: { s: x.s, a: 1 }, a: { s: x.s, a: nbVersets(x.s) } }, x.i, x.fin)
  }
  return r.sort((a, b) => a.i - b.i).map((x) => x.p)
}

export function quantite(t: string): { valeur: number; unite: 'page' | 'verset' } | undefined {
  const avant = t.split(/au lieu d'?/)[0]
  if (/demi[- ]?page|1\/2 page|moitie d'une page|une moitie de page/.test(avant)) return { valeur: 0.5, unite: 'page' }
  let m = new RegExp(`${N} pages?\\b(?! \\d)`).exec(avant)
  if (m && !/premieres|dernieres/.test(avant.slice(m.index, m.index + m[0].length + 12))) return { valeur: nombre(m[1]), unite: 'page' }
  m = new RegExp(`${N} versets?`).exec(avant)
  if (m) return { valeur: nombre(m[1]), unite: 'verset' }
  return undefined
}

export function mode(t: string): { mode?: 'quotidien' | 'repartir'; portee?: 'semaine' | 'periode' } {
  if (/chaque jour|tous les jours|quotidien|par jour|le meme passage/.test(t)) return { mode: 'quotidien' }
  if (/(toute la periode|une seule fois|en tout|sur la periode)/.test(t)) return { mode: 'repartir', portee: 'periode' }
  if (/repart|sur la semaine|dans la semaine|chaque semaine|par semaine|etal/.test(t)) return { mode: 'repartir', portee: 'semaine' }
  return {}
}

const MOIS_N = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre']
function dateDe(j: number, mois: number | undefined, ref: string): string {
  const auj = new Date(Number(ref.slice(0, 4)), Number(ref.slice(5, 7)) - 1, Number(ref.slice(8, 10)), 12)
  const m = mois ?? auj.getMonth()
  let d = new Date(auj.getFullYear(), m, j, 12)
  if (d < new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - 1)) d = new Date(auj.getFullYear() + 1, m, j, 12)
  return versIso(d)
}

export function periodeCitee(t: string, ref = aujourdhuiIso()): { debut: string; fin: string } | undefined {
  const reMois = MOIS_N.join('|')
  let m = new RegExp(`du (\\d{1,2})(?:er)? ?(${reMois})? au (\\d{1,2})(?:er)? ?(${reMois})?`).exec(t)
  if (m) {
    const m2 = m[4] ? MOIS_N.indexOf(m[4]) : undefined
    const m1 = m[2] ? MOIS_N.indexOf(m[2]) : m2
    const debut = dateDe(Number(m[1]), m1, ref)
    let fin = dateDe(Number(m[3]), m2 ?? m1, ref)
    if (fin < debut) fin = dateDe(Number(m[3]), (m1 ?? new Date().getMonth()) + 1, ref)
    return { debut, fin }
  }
  m = /du (\d{1,2})\/(\d{1,2}) au (\d{1,2})\/(\d{1,2})/.exec(t)
  if (m) return { debut: dateDe(Number(m[1]), Number(m[2]) - 1, ref), fin: dateDe(Number(m[3]), Number(m[4]) - 1, ref) }
  const lundiCourant = lundiDe(ref)
  const debutSemaine = (lundi: string) => (lundi < ref ? ref : lundi)
  const weekend = [0, 6].includes(new Date(Number(ref.slice(0, 4)), Number(ref.slice(5, 7)) - 1, Number(ref.slice(8, 10)), 12).getDay())
  // le week-end, « cette semaine » désigne la semaine qui commence
  if (/cette semaine/.test(t)) return weekend ? { debut: ajouterJours(lundiCourant, 7), fin: ajouterJours(lundiCourant, 13) } : { debut: debutSemaine(lundiCourant), fin: ajouterJours(lundiCourant, 6) }
  if (/semaine prochaine/.test(t)) return { debut: ajouterJours(lundiCourant, 7), fin: ajouterJours(lundiCourant, 13) }
  m = new RegExp(`(?:pendant|pour|sur) (?:les )?${N} (semaines?|mois)`).exec(t)
  if (m) {
    const n = nombre(m[1]); const debut = [0, 6].includes(new Date().getDay()) ? ajouterJours(lundiCourant, 7) : ref
    return { debut, fin: ajouterJours(debut, (m[2].startsWith('mois') ? 30 * n : 7 * n) - 1) }
  }
  if (/ce mois/.test(t)) { const d = new Date(); return { debut: ref, fin: versIso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) } }
  return undefined
}

const CATS: [RegExp, CatCle][] = [
  [/tilawa/, 'tilawah'], [/\blecture|\blire\b/, 'lecture'], [/recuper|rattrap/, 'recuperation'], [/jadid|recent/, 'jadid'],
  [/revis|revoir|repasser/, 'revision'], [/appren|memoris(?!e )|nouveau/, 'apprentissage'],
]
export const catCitee = (t: string): CatCle | undefined => CATS.find(([re]) => re.test(t))?.[1]

/** Découpe un message en propositions et en tire des intentions. */
export function comprendre(message: string, ref = aujourdhuiIso()): Intention[] {
  const t = normaliser(message)
  const r: Intention[] = []
  if (/^(oui|ok|d'accord|parfait|ca me va|c'est bon|exactement|volontiers|avec plaisir)\b/.test(t) && t.length < 40) r.push({ type: 'oui' })
  if (/^(non|pas besoin|non merci)\b/.test(t) && t.length < 40) r.push({ type: 'non' })
  if (/\b(valide|je valide|enregistre)\b/.test(t)) r.push({ type: 'valider' })

  const per = periodeCitee(t, ref)
  if (per) r.push({ type: 'periode', ...per })

  const propositions = t.split(/[.;!?\n]+|,? (?:et puis|puis|ensuite|aussi)\b|,? et (?=(?:je|j'|faire|apprendre|reviser|revoir|ma|mon|garder|lire|une|la tilawah|la lecture|consacrer|memoriser)\b)|, (?=(?:je|j'|faire|apprendre|reviser|revoir|garder|lire|consacrer|memoriser|ma |mon )\b)/).map((x) => x.trim()).filter(Boolean)
  for (const p of propositions) {
    const jours = joursCites(p)
    const cat = catCitee(p)

    if (/repos|off\b|libre|ne (?:pas )?travailler|pause/.test(p) && jours.length) { r.push({ type: 'repos', jours }); continue }
    if (/aucun (?:jour de )?repos|pas de (?:jour de )?repos|sans repos/.test(p)) { r.push({ type: 'repos', jours: [] }); continue }
    if (/allege|moins charg|plus leger/.test(p) && jours.length) { r.push({ type: 'allege', jours }); continue }
    if (/(deplace|bouge|mets?|passe)/.test(p) && cat && jours.length && !/repos/.test(p)) { r.push({ type: 'deplacer', cat, jours }); continue }
    if (/(supprime|retire|enleve|plus de|pas de) /.test(p) && cat) { r.push({ type: 'retirer', cat }); continue }
    if (/sourates? entieres?|par sourate/.test(p)) { r.push({ type: 'revision', sourates: true }); continue }
    if (/par pages?\b/.test(p) && /revis/.test(p)) { r.push({ type: 'revision', sourates: false }); continue }

    const passages = passagesCites(p)
    if (/(je connais|je sais|j'ai memorise|j'ai appris|mes acquis|je maitrise|deja memorise|deja appris)/.test(p) && passages.length) {
      r.push({ type: 'acquis', passages })
      if (/revis|revoir/.test(p)) r.push({ type: 'revision', ...(jours.length ? { jours } : {}) })
      continue
    }
    if (!cat) continue
    if (cat === 'revision') {
      if (passages.length && /\b(mes|les)? ?acquis\b/.test(p) === false && !/ensemble|tout|tous/.test(p)) r.push({ type: 'acquis', passages })
      r.push({ type: 'revision', ...(jours.length ? { jours } : {}) }); continue
    }
    if (cat === 'apprentissage') {
      const q = quantite(p)
      r.push({ type: 'apprentissage', ...(q ? { quantite: q } : {}), ...(passages[0] ? { depart: passages[0] } : {}), ...(jours.length ? { jours } : {}), ...(sensCite(p) ? { sens: sensCite(p) } : {}) }); continue
    }
    if (cat === 'jadid') {
      const m = new RegExp(`${N} (?:derniers )?jours`).exec(p)
      r.push({ type: 'jadid', ...(m ? { derniersJours: nombre(m[1]) } : {}), ...(passages[0] ? { passage: passages[0] } : {}) }); continue
    }
    r.push({ type: 'passage', cat, ...(passages[0] ? { passage: passages[0] } : {}), ...mode(p), ...(jours.length ? { jours } : {}) })
  }
  return r
}
