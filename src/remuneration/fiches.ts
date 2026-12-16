// Fiches de rémunération (refonte) : plusieurs fiches par enseignante et par mois, chacune pour un groupe d'élèves
// et une date de versement. Calcul automatique selon les modalités de l'enseignante (pourcentage, fixe, horaire, séance).
//
//  - Prévisionnel : ce que l'enseignante doit recevoir si toutes les élèves de la fiche règlent leur accompagnement.
//  - Confirmé     : la part des élèves dont le paiement du mois est reçu, plus les ajustements.
//  - En attente   : prévisionnel − confirmé.
//  - Versé        : somme des versements enregistrés (partiels possibles).
//  - Restant      : prévisionnel − versé.
//
// Une élève n'apparaît que dans une seule fiche par mois et par enseignante : aucun double comptage.
// Collections : « groupe_versement » et « fiche_remuneration » (administration seulement) ;
// « releve_enseignante » (copie sans pourcentage, ni montants par élève, ni part de l'institut) pour l'enseignante.

import { arrondi, modalitesDe, lireRemuneration, type Ajustement, type Modalites } from './store'
import { seancesEntre } from '../planning/store'
import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'

export interface GroupeVersement { id: string; enseignante: string; nom: string; eleves: string[]; jour: number; actif: boolean; creeLe: string }
export interface LigneFiche { eleve: string; nom: string; base: number; baseManuelle?: boolean; statutManuel?: 'recu' | 'attente' }
export interface Versement { id: string; montant: number; date: string; note?: string }
export interface FicheRem {
  id: string
  reference: string
  enseignante: string
  mois: string // AAAA-MM
  groupe?: string
  libelle: string
  lignes: LigneFiche[]
  dateVersement: string
  datePrevue: string // date d'origine (pour signaler un décalage)
  inclutFixe: boolean // le montant fixe mensuel n'est porté que par une seule fiche du mois
  ajustements: Ajustement[]
  versements: Versement[]
  valideLe?: string
  verseLe?: string
  envoyeLe?: string
  noteInterne?: string
  creeLe: string; majLe: string
}
export type StatutFiche = 'previsionnel' | 'attente' | 'confirme' | 'prevu' | 'decale' | 'partiel' | 'verse'
export const STATUTS_FICHE: Record<StatutFiche, { nom: string; fond: string; encre: string }> = {
  previsionnel: { nom: 'Prévisionnel', fond: '#EFE3D3', encre: '#5C4A3A' },
  attente: { nom: 'En attente', fond: '#F5E1C8', encre: '#8A5A1C' },
  confirme: { nom: 'Confirmé', fond: '#E1E5EA', encre: '#3F5A6B' },
  prevu: { nom: 'Versement prévu', fond: '#E6E0EC', encre: '#4F3F6B' },
  decale: { nom: 'Versement décalé', fond: '#F2D9D3', encre: '#8A2A22' },
  partiel: { nom: 'Partiellement versé', fond: '#E8EBD9', encre: '#55602F' },
  verse: { nom: 'Versé', fond: '#E3E8D5', encre: '#3F4A26' },
}

/** Contexte de calcul, fourni par l'administration : élèves, tarifs mensuels, paiements. */
export interface Contexte {
  nomEleve: (id: string) => string
  /** Montant d'accompagnement mensuel par défaut (tarif de la formule ramené au mois). */
  baseEleve: (id: string) => number
  /** Le paiement couvrant ce mois est-il reçu ? */
  paiementRecu: (id: string, mois: string) => boolean
}

export interface Calcul {
  lignes: (LigneFiche & { part: number; recu: boolean })[]
  prevision: number; confirme: number; attente: number; verse: number; restant: number
  ajustements: number; seancesPrevues: number; seancesComptees: number; heuresPrevues: number; heuresComptees: number
  statut: StatutFiche; pourcentVerse: number
}

const finMois = (mois: string) => { const [a, m] = mois.split('-').map(Number); return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) }
const COMPTES = ['effectue', 'absence-eleve', 'a-rattraper', 'rattrape']

export function calculer(f: FicheRem, ctx: Contexte, m: Modalites = modalitesDe(f.enseignante), maintenant = new Date().toISOString().slice(0, 10)): Calcul {
  const ids = new Set(f.lignes.map((l) => l.eleve))
  const seances = ids.size ? seancesEntre(`${f.mois}-01`, finMois(f.mois), undefined, (e) => ids.has(e)).filter((s) => !s.rattrapageDe) : []
  const prevues = seances.filter((s) => !['annule', 'absence-enseignante', 'reporte'].includes(s.statut))
  const comptees = seances.filter((s) => COMPTES.includes(s.statut))
  const heures = (l: typeof seances) => arrondi(l.reduce((t, s) => t + s.duree, 0) / 60)
  const lignes = f.lignes.map((l) => {
    const recu = l.statutManuel ? l.statutManuel === 'recu' : ctx.paiementRecu(l.eleve, f.mois)
    const part = m.mode === 'pourcentage' ? arrondi(l.base * m.pourcentage / 100) : 0
    return { ...l, part, recu }
  })
  const aj = arrondi(f.ajustements.reduce((t, a) => t + a.montant, 0))
  let prevBase = 0; let confBase = 0
  if (m.mode === 'pourcentage') { prevBase = lignes.reduce((t, l) => t + l.part, 0); confBase = lignes.filter((l) => l.recu).reduce((t, l) => t + l.part, 0) }
  else if (m.mode === 'fixe') { prevBase = f.inclutFixe ? m.montantFixe : 0; confBase = prevBase }
  else if (m.mode === 'horaire') { prevBase = heures(prevues) * m.tauxHoraire; confBase = heures(comptees) * m.tauxHoraire }
  else { prevBase = prevues.length * m.tarifSeance; confBase = comptees.length * m.tarifSeance }
  const prevision = arrondi(prevBase + aj)
  const verseTotal = f.versements.reduce((t, v) => t + v.montant, 0)
  const confirme = arrondi(Math.min(prevision, Math.max(confBase + aj, verseTotal)))
  const verse = arrondi(f.versements.reduce((t, v) => t + v.montant, 0))
  const restant = arrondi(Math.max(0, prevision - verse))
  const statut: StatutFiche = f.verseLe || (prevision > 0 && verse >= prevision) ? 'verse'
    : verse > 0 ? 'partiel'
      : f.dateVersement > f.datePrevue ? 'decale'
        : f.valideLe ? 'prevu'
          : prevision > 0 && confirme >= prevision ? 'confirme'
            : confirme > 0 ? 'attente' : 'previsionnel'
  void maintenant
  return { lignes, prevision, confirme, attente: arrondi(prevision - confirme), verse, restant, ajustements: aj, seancesPrevues: prevues.length, seancesComptees: comptees.length, heuresPrevues: heures(prevues), heuresComptees: heures(comptees), statut, pourcentVerse: prevision > 0 ? Math.min(100, Math.round((verse / prevision) * 100)) : 0 }
}

/** Copie destinée à l'enseignante : jamais de pourcentage, de part de l'institut ni de montant par élève. */
export interface CopieFiche {
  id: string; type: 'fiche'; reference: string; enseignante: string; mois: string; libelle: string; statutPro: string
  nbEleves: number; prenoms: string[]; prestations: string[]
  prevision: number; confirme: number; verse: number; restant: number
  ajustements: Ajustement[]; versements: Versement[]
  dateVersement: string; datePrevue: string; statut: StatutFiche; definitive: boolean; majLe: string
}
export function copiePour(f: FicheRem, c: Calcul, m: Modalites): CopieFiche {
  const prestations = m.mode === 'pourcentage' ? [`Accompagnement de ${f.lignes.length} élève${f.lignes.length > 1 ? 's' : ''}`]
    : m.mode === 'fixe' ? ['Rémunération mensuelle']
      : [`${c.seancesComptees} séance${c.seancesComptees > 1 ? 's' : ''} effectuée${c.seancesComptees > 1 ? 's' : ''} sur ${c.seancesPrevues} prévue${c.seancesPrevues > 1 ? 's' : ''}${m.mode === 'horaire' ? ` (${c.heuresComptees} h)` : ''}`]
  return {
    id: `fiche:${f.id}`, type: 'fiche', reference: f.reference, enseignante: f.enseignante, mois: f.mois, libelle: f.libelle, statutPro: m.statutPro,
    nbEleves: f.lignes.length, prenoms: f.lignes.map((l) => l.nom.split(' ')[0]), prestations,
    prevision: c.prevision, confirme: c.confirme, verse: c.verse, restant: c.restant, ajustements: f.ajustements, versements: f.versements,
    dateVersement: f.dateVersement, datePrevue: f.datePrevue, statut: c.statut, definitive: c.statut === 'verse', majLe: f.majLe,
  }
}

/* ---------- Données ---------- */

interface Donnees { groupes: Record<string, GroupeVersement>; fiches: Record<string, FicheRem> }
const pad = (n: number) => String(n).padStart(2, '0')
const moisDe = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
const demo = (): Donnees => {
  const mois = moisDe(new Date())
  const g1: GroupeVersement = { id: 'gv-amina-5', enseignante: 'amina', nom: 'Versement du 5', eleves: ['maryam', 'safiya', 'nour'], jour: 5, actif: true, creeLe: '2026-11-01T10:00:00Z' }
  const g2: GroupeVersement = { id: 'gv-amina-16', enseignante: 'amina', nom: 'Versement du 16', eleves: ['khadija'], jour: 16, actif: true, creeLe: '2026-11-01T10:00:00Z' }
  return { groupes: { [g1.id]: g1, [g2.id]: g2 }, fiches: {} }
}
const CLE = 'mh-fiches-remuneration'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { groupes: {}, fiches: {}, ...JSON.parse(b) } : demoOu<Donnees>(demo(), { groupes: {}, fiches: {} }) } catch { cache = { groupes: {}, fiches: {} } }
  return cache!
}
function ecrire(d: Donnees) { cache = d; try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* */ } abonnes.forEach((f) => f()) }
export const lireFiches = lire
export const injecterFiches = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterFiches = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useFiches = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const nouvelId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export function enregistrerGroupe(g: GroupeVersement) { const d = lire(); ecrire({ ...d, groupes: { ...d.groupes, [g.id]: g } }) }
export function supprimerGroupe(id: string) { const d = lire(); const { [id]: _, ...r } = d.groupes; ecrire({ ...d, groupes: r }) }
export function enregistrerFiche(f: FicheRem) { const d = lire(); ecrire({ ...d, fiches: { ...d.fiches, [f.id]: { ...f, majLe: new Date().toISOString() } } }) }
export function supprimerFiche(id: string) { const d = lire(); const { [id]: _, ...r } = d.fiches; ecrire({ ...d, fiches: r }) }

export const fichesDe = (ens: string, mois?: string, d = lire()) => Object.values(d.fiches).filter((f) => f.enseignante === ens && (!mois || f.mois === mois)).sort((a, b) => a.dateVersement.localeCompare(b.dateVersement))
/** Élèves déjà présentes dans une autre fiche de cette enseignante pour ce mois (pour éviter le double comptage). */
export const elevesPrises = (ens: string, mois: string, sauf?: string, d = lire()) => new Set(fichesDe(ens, mois, d).filter((f) => f.id !== sauf).flatMap((f) => f.lignes.map((l) => l.eleve)))
const dateDans = (mois: string, jour: number) => { const fin = Number(finMois(mois).slice(8)); return `${mois}-${pad(Math.min(jour, fin))}` }

/** Crée les brouillons manquants d'un mois à partir des groupes de versement actifs (récurrence mensuelle). */
export function genererBrouillons(ens: string, mois: string, ctx: Contexte): number {
  const d = lire()
  const groupes = Object.values(d.groupes).filter((g) => g.enseignante === ens && g.actif).sort((a, b) => a.jour - b.jour)
  let n = 0; const fiches = { ...d.fiches }
  const existantes = Object.values(fiches).filter((f) => f.enseignante === ens && f.mois === mois)
  const prises = new Set(existantes.flatMap((f) => f.lignes.map((l) => l.eleve)))
  // Fiches encore en brouillon issues d'un groupe : elles suivent la composition actuelle du groupe.
  for (const f of existantes) {
    const g = f.groupe ? d.groupes[f.groupe] : undefined
    if (!g || f.valideLe || f.versements.length || f.verseLe) continue
    const autres = new Set(existantes.filter((x) => x.id !== f.id).flatMap((x) => x.lignes.map((l) => l.eleve)))
    const voulues = g.eleves.filter((e) => !autres.has(e))
    const lignes = voulues.map((e) => f.lignes.find((l) => l.eleve === e) ?? { eleve: e, nom: ctx.nomEleve(e), base: ctx.baseEleve(e) })
    if (JSON.stringify(lignes) !== JSON.stringify(f.lignes)) { fiches[f.id] = { ...f, lignes, majLe: new Date().toISOString() }; n++ }
  }
  groupes.forEach((g, i) => {
    const id = `${ens}:${mois}:${g.id}`
    if (fiches[id] || !g.eleves.length) return
    const eleves = g.eleves.filter((e) => !prises.has(e))
    eleves.forEach((e) => prises.add(e))
    const date = dateDans(mois, g.jour)
    const ordre = existantes.length + n + 1
    fiches[id] = {
      id, reference: `MH-REM-${mois.replace('-', '')}-${ens.slice(0, 6).toUpperCase()}-${ordre}`, enseignante: ens, mois, groupe: g.id, libelle: g.nom,
      lignes: eleves.map((e) => ({ eleve: e, nom: ctx.nomEleve(e), base: ctx.baseEleve(e) })), dateVersement: date, datePrevue: date,
      inclutFixe: i === 0 && !existantes.some((f) => f.inclutFixe), ajustements: [], versements: [], creeLe: new Date().toISOString(), majLe: new Date().toISOString(),
    }
    n++
  })
  if (n) ecrire({ ...d, fiches })
  return n
}

/** Actualise les montants d'accompagnement non modifiés à la main (fiches non versées). */
export function actualiser(f: FicheRem, ctx: Contexte): FicheRem {
  if (f.verseLe) return f
  const lignes = f.lignes.map((l) => (l.baseManuelle ? l : { ...l, nom: ctx.nomEleve(l.eleve) || l.nom, base: ctx.baseEleve(l.eleve) }))
  return JSON.stringify(lignes) === JSON.stringify(f.lignes) ? f : { ...f, lignes }
}

export const lireModalites = (ens: string) => modalitesDe(ens, lireRemuneration())
