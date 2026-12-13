// Lecture d'un export Notion (« Markdown et CSV », sous-pages incluses) de l'espace « Suivi élèves ».
// Structure reconnue : Moualima … / Élève / Mon tableau de bord / { Fiche de suivie (tableau), Révision du jour (base CSV), Mon programme }.
// Rien n'est modifié dans Notion : seul le fichier exporté est lu.

import JSZip from 'jszip'

export interface FicheNotion { date: string; revision: string; apprentissage: string; lecture: string; devoir: string; appreciation: string }
export interface RevisionNotion { date: string; faite: boolean; commentaireEleve: string; commentaireEnseignante: string }
export interface EleveNotion { cle: string; nom: string; enseignante: string; fiches: FicheNotion[]; revisions: RevisionNotion[]; programme?: string; datesIllisibles: number }
export interface AnalyseNotion { eleves: EleveNotion[]; fichiers: number; ignores: number }

const ID_NOTION = /\s+[0-9a-f]{32}$/i
/** Retire l'identifiant Notion, les émojis et les espaces superflus d'un nom de page. */
export const nettoyer = (s: string) => s.replace(/\.(md|csv)$/i, '').replace(ID_NOTION, '').replace(/_all$/, '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim()
const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const MOIS: Record<string, number> = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12,
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 }
/** Date au format AAAA-MM-JJ, ou null si illisible. */
export function lireDate(brut: string, anneeParDefaut = new Date().getFullYear()): string | null {
  const s = sansAccents(brut).replace(/[^\w/\-. ]/g, ' ').trim()
  const iso = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (iso) return fmt(+iso[1], +iso[2], +iso[3])
  const fr = s.match(/(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?/)
  if (fr) return fmt(fr[3] ? (fr[3].length === 2 ? 2000 + +fr[3] : +fr[3]) : anneeParDefaut, +fr[2], +fr[1])
  const lettres = s.match(/(\d{1,2})(?:er)?\s+([a-z]+)\s*(\d{4})?/) ?? null
  if (lettres && MOIS[lettres[2]]) return fmt(lettres[3] ? +lettres[3] : anneeParDefaut, MOIS[lettres[2]], +lettres[1])
  const en = s.match(/([a-z]+)\s+(\d{1,2}),?\s*(\d{4})?/)
  if (en && MOIS[en[1]]) return fmt(en[3] ? +en[3] : anneeParDefaut, MOIS[en[1]], +en[2])
  return null
}
const fmt = (a: number, m: number, j: number) => (m >= 1 && m <= 12 && j >= 1 && j <= 31 && a > 2000 && a < 2100 ? `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}` : null)

const texte = (c: string) => c.replace(/<br\s*\/?>/gi, '\n').replace(/\*\*|__/g, '').replace(/\\\|/g, '|').trim()

/** Lit le premier tableau Markdown d'une page. */
export function lireTableau(md: string): string[][] {
  const lignes = md.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('|'))
  return lignes.filter((l) => !/^\|[\s:|-]+\|$/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(texte))
}

/** Lit un CSV (guillemets et retours à la ligne gérés). */
export function lireCsv(csv: string): string[][] {
  const lignes: string[][] = []; let champ = '', ligne: string[] = [], guillemets = false
  const s = csv.replace(/^﻿/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (guillemets) { if (c === '"' && s[i + 1] === '"') { champ += '"'; i++ } else if (c === '"') guillemets = false; else champ += c }
    else if (c === '"') guillemets = true
    else if (c === ',') { ligne.push(champ); champ = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; ligne.push(champ); lignes.push(ligne); ligne = []; champ = '' }
    else champ += c
  }
  if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne) }
  return lignes.filter((l) => l.some((x) => x.trim()))
}

const colonne = (entetes: string[], ...mots: string[]) => entetes.findIndex((e) => mots.some((m) => sansAccents(e).includes(m)))

export async function analyserExport(fichiers: File[]): Promise<AnalyseNotion> {
  // Rassemble tous les fichiers, y compris ceux des archives imbriquées (« Part-1.zip »…).
  const entrees: { chemin: string; lire: () => Promise<string> }[] = []
  const ouvrirZip = async (donnees: Blob | ArrayBuffer, prefixe = '') => {
    const zip = await JSZip.loadAsync(donnees)
    for (const f of Object.values(zip.files)) {
      if (f.dir) continue
      if (/\.zip$/i.test(f.name)) await ouvrirZip(await f.async('arraybuffer'), prefixe + f.name + '/')
      else entrees.push({ chemin: prefixe + f.name, lire: () => f.async('string') })
    }
  }
  for (const f of fichiers) {
    if (/\.zip$/i.test(f.name)) await ouvrirZip(f)
    else entrees.push({ chemin: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name, lire: () => f.text() })
  }

  const eleves = new Map<string, EleveNotion>()
  let ignores = 0
  const annee = new Date().getFullYear()
  for (const e of entrees) {
    const segments = e.chemin.split('/').map(nettoyer).filter(Boolean)
    const iEns = segments.findIndex((s) => /^moualima\b/i.test(sansAccents(s)))
    if (iEns < 0 || iEns + 1 >= segments.length) { ignores++; continue }
    const enseignante = segments[iEns]
    const nom = segments[iEns + 1]
    const page = sansAccents(segments.at(-1)!)
    const cle = sansAccents(enseignante + '|' + nom)
    const el = eleves.get(cle) ?? { cle, nom, enseignante, fiches: [], revisions: [], datesIllisibles: 0 }
    eleves.set(cle, el)
    const contenu = await e.lire()
    if (/\.md$/i.test(e.chemin) && page.startsWith('fiche de suivi')) {
      const [entetes, ...lignes] = lireTableau(contenu)
      if (!entetes) continue
      const c = { date: colonne(entetes, 'date'), rev: colonne(entetes, 'revision'), app: colonne(entetes, 'apprentissage'), lec: colonne(entetes, 'lecture'), dev: colonne(entetes, 'devoir'), appr: colonne(entetes, 'appreciation') }
      for (const l of lignes) {
        const date = lireDate(l[c.date] ?? '', annee)
        if (!date) { if ((l[c.date] ?? '').trim()) el.datesIllisibles++; continue }
        el.fiches.push({ date, revision: l[c.rev] ?? '', apprentissage: l[c.app] ?? '', lecture: l[c.lec] ?? '', devoir: l[c.dev] ?? '', appreciation: l[c.appr] ?? '' })
      }
    } else if (/\.csv$/i.test(e.chemin) && !/_all\.csv$/i.test(e.chemin)) {
      const [entetes, ...lignes] = lireCsv(contenu)
      if (!entetes) continue
      const c = { date: colonne(entetes, 'date'), faite: colonne(entetes, 'faite', 'fait'), ce: colonne(entetes, 'commentaire eleve', 'ressenti'), cm: colonne(entetes, 'commentaire moualima', 'commentaire enseignante') }
      if (c.date < 0 || (c.faite < 0 && c.ce < 0)) { ignores++; continue }
      for (const l of lignes) {
        const date = lireDate(l[c.date] ?? '', annee)
        if (!date) { if ((l[c.date] ?? '').trim()) el.datesIllisibles++; continue }
        el.revisions.push({ date, faite: /^(yes|oui|true|__yes__)$/i.test((l[c.faite] ?? '').trim()), commentaireEleve: (l[c.ce] ?? '').trim(), commentaireEnseignante: (l[c.cm] ?? '').trim() })
      }
    } else if (/\.md$/i.test(e.chemin) && page.startsWith('mon programme')) {
      el.programme = contenu.match(/https?:\/\/[^\s)\]>]+/)?.[0]
    }
  }
  const liste = [...eleves.values()].filter((x) => x.fiches.length || x.revisions.length || x.programme)
  for (const x of liste) { x.fiches.sort((a, b) => a.date.localeCompare(b.date)); x.revisions.sort((a, b) => a.date.localeCompare(b.date)) }
  return { eleves: liste.sort((a, b) => a.enseignante.localeCompare(b.enseignante) || a.nom.localeCompare(b.nom)), fichiers: entrees.length, ignores }
}

/** Devine la catégorie d'un devoir. */
export function categorieDevoir(t: string): 'revision' | 'apprentissage' | 'tajwid' | 'prononciation' | 'tilawah' | 'methode' {
  const s = sansAccents(t)
  if (/tajwid|tajweed|ghunn|madd|idgham|ikhfa|nasil|qalqal/.test(s)) return 'tajwid'
  if (/prononc|makhraj|lettre/.test(s)) return 'prononciation'
  if (/lecture|lire|tilawa/.test(s)) return 'tilawah'
  if (/reflexion|programme|methode|organis/.test(s)) return 'methode'
  if (/apprend|memoris|nouvelle/.test(s)) return 'apprentissage'
  return 'revision'
}
