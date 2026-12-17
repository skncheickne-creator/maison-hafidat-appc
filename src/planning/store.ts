// Planning des cours individuels.
// - Créneau : cours récurrent d'une élève (jour, heure, durée, lien), défini par l'administration, dans le fuseau
//   horaire de la personne qui l'a créé ; chacune le voit ensuite à son heure locale.
// - Séance : un cours précis. Les séances d'un créneau sont calculées ; elles ne sont enregistrées que lorsqu'il se passe
//   quelque chose (statut, report, rattrapage, lien changé). Une séance ponctuelle (rattrapage, cours ajouté) est
//   toujours enregistrée.
// Lecture : l'élève et son enseignante (règle du serveur) ; l'administration voit tout.

import { useSyncExternalStore } from 'react'
import { MODE_REEL, cleLocale, demoOu } from '../auth/local'
import { lireProfils } from '../profil/store'
import { lireEquipe } from '../profil/equipe'

/** Lien de visioconférence par défaut de l'enseignante de l'élève (fiche de l'enseignante). */
export const enseignanteDe = (eleve: string) => lireProfils().eleves[eleve]?.enseignanteId ?? (MODE_REEL ? '' : 'amina')
export const lienParDefaut = (eleve: string) => lireEquipe().enseignantes[enseignanteDe(eleve)]?.lienVisio || undefined

export type StatutSeance = 'prevu' | 'effectue' | 'annule' | 'absence-eleve' | 'absence-enseignante' | 'reporte' | 'a-rattraper' | 'rattrape'
export const STATUTS_SEANCE: Record<StatutSeance, { nom: string; fond: string; encre: string }> = {
  prevu: { nom: 'Prévu', fond: '#EFE3D3', encre: '#5C4A3A' },
  effectue: { nom: 'Effectué', fond: '#E3E8D5', encre: '#3F4A26' },
  annule: { nom: 'Annulé', fond: '#EADCDC', encre: '#6E2633' },
  'absence-eleve': { nom: 'Absence de l’élève', fond: '#F1DFC9', encre: '#7A4A1E' },
  'absence-enseignante': { nom: 'Absence de l’enseignante', fond: '#F1DFC9', encre: '#7A4A1E' },
  reporte: { nom: 'Reporté', fond: '#E1E5EA', encre: '#3F5A6B' },
  'a-rattraper': { nom: 'À rattraper', fond: '#F5E1C8', encre: '#8A5A1C' },
  rattrape: { nom: 'Rattrapé', fond: '#E3E8D5', encre: '#3F4A26' },
}

export interface Creneau {
  id: string; eleve: string
  jour: number // 1 = lundi … 7 = dimanche
  heure: string // « 18:00 », heure murale dans `fuseau`
  duree: number // minutes
  fuseau: string
  lien?: string
  debut: string // AAAA-MM-JJ
  fin?: string
  actif: boolean
  creeLe: string
  /** L'administration a confirmé que l'heure et son fuseau sont justes : plus aucun avertissement. */
  fuseauConfirme?: boolean
}

export interface Historique { le: string; par: string; action: string }
export interface Seance {
  id: string; eleve: string
  debut: string // ISO (instant)
  duree: number
  lien?: string
  statut: StatutSeance
  creneau?: string
  /** Date d'origine de la séance dans son créneau (clé de l'occurrence). */
  origine?: string
  /** Report : séance qui la remplace ; rattrapage : séance d'origine. */
  reporteeVers?: string
  remplace?: string
  rattrapageDe?: string
  rattrapeePar?: string
  note?: string
  historique: Historique[]
}

interface Donnees { creneaux: Record<string, Creneau>; seances: Record<string, Seance> }

/* ---------- Heures et fuseaux ---------- */

/** Décalage (minutes) d'un fuseau à un instant donné. */
function decalage(fuseau: string, instant: number) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(instant)).map((x) => [x.type, x.value]))
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - instant) / 60000
  } catch { return -new Date(instant).getTimezoneOffset() }
}
/** Instant correspondant à une date et une heure murales dans un fuseau. */
export function instantMural(date: string, heure: string, fuseau: string) {
  const [a, m, j] = date.split('-').map(Number); const [h, mi] = heure.split(':').map(Number)
  const brut = Date.UTC(a, m - 1, j, h, mi)
  let t = brut - decalage(fuseau, brut) * 60000
  t = brut - decalage(fuseau, t) * 60000 // second passage : changement d'heure
  return new Date(t).toISOString()
}
export const fuseauLocal = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris' } catch { return 'Europe/Paris' } }
export const jourLocal = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const heureLocale = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')
export const heureChamp = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
export const finDe = (s: Seance) => new Date(new Date(s.debut).getTime() + s.duree * 60000).toISOString()
export const JOURS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
const ajouterJours = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const jourSemaine = (d: string) => { const j = new Date(d + 'T12:00:00Z').getUTCDay(); return j === 0 ? 7 : j }
export const aujourdhui = () => jourLocal(new Date().toISOString())

/* ---------- Démonstration ---------- */

function demo(): Donnees {
  const lundi = (() => { const t = aujourdhui(); return ajouterJours(t, 1 - jourSemaine(t)) })()
  const c = (id: string, eleve: string, jour: number, heure: string): Creneau => ({ id, eleve, jour, heure, duree: 45, fuseau: 'Europe/Paris', lien: 'https://meet.google.com/', debut: ajouterJours(lundi, -28), actif: true, creeLe: '2026-09-01T09:00:00Z' })
  const creneaux = [c('cr-maryam-1', 'maryam', 1, '18:00'), c('cr-maryam-2', 'maryam', 4, '18:00'), c('cr-safiya', 'safiya', 2, '10:00'), c('cr-khadija', 'khadija', 3, '19:30'), c('cr-imane', 'imane', jourSemaine(aujourdhui()), '14:30')]
  const passe = ajouterJours(lundi, -7)
  const s: Seance = { id: `cr-maryam-1:${passe}`, eleve: 'maryam', debut: instantMural(passe, '18:00', 'Europe/Paris'), duree: 45, statut: 'effectue', creneau: 'cr-maryam-1', origine: passe, historique: [{ le: passe + 'T19:00:00Z', par: 'Moualima Amina', action: 'Cours effectué' }] }
  const passe2 = ajouterJours(lundi, -4)
  const s2: Seance = { id: `cr-maryam-2:${passe2}`, eleve: 'maryam', debut: instantMural(passe2, '18:00', 'Europe/Paris'), duree: 45, statut: 'a-rattraper', creneau: 'cr-maryam-2', origine: passe2, note: 'Absence de l’enseignante', historique: [{ le: passe2 + 'T17:00:00Z', par: 'Administration', action: 'À rattraper' }] }
  return { creneaux: Object.fromEntries(creneaux.map((x) => [x.id, x])), seances: { [s.id]: s, [s2.id]: s2 } }
}

/* ---------- Stockage ---------- */

const CLE = 'mh-planning'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? JSON.parse(b) : demoOu<Donnees>(demo(), { creneaux: {}, seances: {} }) } catch { cache = { creneaux: {}, seances: {} } }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lirePlanning = lire
export const injecterPlanning = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterPlanning = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const usePlanning = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

/* ---------- Calcul des séances ---------- */

/** Toutes les séances entre deux dates (incluses, jours locaux), créneaux et séances enregistrées réunis. */
export function seancesEntre(du: string, au: string, d: Donnees = lire(), garder: (eleve: string) => boolean = () => true): Seance[] {
  const out: Record<string, Seance> = {}
  for (const c of Object.values(d.creneaux)) {
    if (!c.actif || !garder(c.eleve)) continue
    // Une journée de marge de chaque côté : un cours du soir à Montréal tombe le lendemain à Paris.
    for (let j = ajouterJours(du, -1); j <= ajouterJours(au, 1); j = ajouterJours(j, 1)) {
      if (jourSemaine(j) !== c.jour || j < c.debut || (c.fin && j > c.fin)) continue
      const id = `${c.id}:${j}`
      out[id] = { id, eleve: c.eleve, debut: instantMural(j, c.heure, c.fuseau), duree: c.duree, lien: c.lien, statut: 'prevu', creneau: c.id, origine: j, historique: [] }
    }
  }
  for (const s of Object.values(d.seances)) {
    if (!garder(s.eleve)) continue
    // Une séance enregistrée remplace l'occurrence calculée (statut, lien, report), même hors de la période.
    if (out[s.id] || (!s.creneau || d.creneaux[s.creneau]?.actif !== false)) out[s.id] = s
  }
  return Object.values(out).filter((s) => { const j = jourLocal(s.debut); return j >= du && j <= au }).sort((a, b) => a.debut.localeCompare(b.debut))
    .map((s) => (s.lien ? s : { ...s, lien: lienParDefaut(s.eleve) }))
}
export const prochainesSeances = (eleve: string, n = 3, d: Donnees = lire()) => {
  const t = aujourdhui(); const now = Date.now()
  return seancesEntre(t, ajouterJours(t, 60), d, (e) => e === eleve).filter((s) => s.statut === 'prevu' && new Date(finDe(s)).getTime() > now).slice(0, n)
}
export const rejoignable = (s: Seance) => !!s.lien && peutRejoindre(s)
export const ajouterJoursA = ajouterJours

/* ---------- Écriture ---------- */

const nouvelId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const trace = (s: Seance, par: string, action: string): Seance => ({ ...s, historique: [...s.historique, { le: new Date().toISOString(), par, action }] })

export function enregistrerCreneau(c: Omit<Creneau, 'id' | 'creeLe' | 'fuseau'> & { id?: string; fuseau?: string }) {
  const d = lire(); const id = c.id ?? nouvelId('cr')
  const avant = d.creneaux[id]
  ecrire({ ...d, creneaux: { ...d.creneaux, [id]: { ...avant, ...c, id, fuseau: c.fuseau ?? avant?.fuseau ?? fuseauLocal(), creeLe: avant?.creeLe ?? new Date().toISOString() } as Creneau } })
  return id
}
/** Arrêter un créneau à partir d'une date : les séances passées et leur historique sont gardés. */
export function arreterCreneau(id: string, dernierJour: string) {
  const d = lire(); const c = d.creneaux[id]; if (!c) return
  ecrire({ ...d, creneaux: { ...d.creneaux, [id]: { ...c, fin: dernierJour } } })
}
export function supprimerCreneau(id: string) {
  const d = lire(); const { [id]: _, ...reste } = d.creneaux
  ecrire({ ...d, creneaux: reste, seances: Object.fromEntries(Object.entries(d.seances).filter(([, s]) => s.creneau !== id || s.statut !== 'prevu')) })
}

function poser(s: Seance, ...autres: Seance[]) {
  const d = lire()
  ecrire({ ...d, seances: { ...d.seances, [s.id]: s, ...Object.fromEntries(autres.map((x) => [x.id, x])) } })
}

export function changerStatut(s: Seance, statut: StatutSeance, par: string, note?: string) {
  const d = lire()
  let maj = trace({ ...s, statut, note: note ?? s.note }, par, STATUTS_SEANCE[statut].nom + (note ? ` : ${note}` : ''))
  const liees: Seance[] = []
  // Un rattrapage effectué marque la séance d'origine comme rattrapée.
  if (s.rattrapageDe && statut === 'effectue') {
    const o = d.seances[s.rattrapageDe]; if (o) liees.push(trace({ ...o, statut: 'rattrape' }, par, 'Rattrapé'))
  }
  if (s.rattrapageDe && s.statut === 'effectue' && statut !== 'effectue') {
    const o = d.seances[s.rattrapageDe]; if (o?.statut === 'rattrape') liees.push(trace({ ...o, statut: 'a-rattraper' }, par, 'À rattraper'))
  }
  if (statut === 'prevu') maj = { ...maj, note: undefined }
  poser(maj, ...liees)
}

export function modifierLien(s: Seance, lien: string, par: string) { poser(trace({ ...s, lien: lien || undefined }, par, 'Lien de connexion modifié')) }

/** Reporter : la séance devient « Reportée » et une nouvelle séance prend sa place à la date choisie. */
export function reporter(s: Seance, date: string, heure: string, par: string) {
  const id = nouvelId('se')
  const nouvelle: Seance = { id, eleve: s.eleve, debut: instantMural(date, heure, fuseauLocal()), duree: s.duree, lien: s.lien, statut: 'prevu', remplace: s.id, historique: [{ le: new Date().toISOString(), par, action: `Report du cours du ${dateCourteFr(s.debut)}` }] }
  poser(trace({ ...s, statut: 'reporte', reporteeVers: id }, par, `Reporté au ${dateCourteFr(nouvelle.debut)}`), nouvelle)
  return id
}

/** Planifier le rattrapage d'une séance annulée ou manquée. */
export function planifierRattrapage(s: Seance, date: string, heure: string, par: string) {
  const id = nouvelId('se')
  const r: Seance = { id, eleve: s.eleve, debut: instantMural(date, heure, fuseauLocal()), duree: s.duree, lien: s.lien, statut: 'prevu', rattrapageDe: s.id, historique: [{ le: new Date().toISOString(), par, action: `Rattrapage du cours du ${dateCourteFr(s.debut)}` }] }
  poser(trace({ ...s, statut: s.statut === 'prevu' ? 'a-rattraper' : s.statut === 'rattrape' ? 'a-rattraper' : s.statut, rattrapeePar: id }, par, `Rattrapage prévu le ${dateCourteFr(r.debut)}`), r)
  return id
}

/** Ajouter un cours ponctuel (hors créneau). */
export function ajouterSeance(eleve: string, date: string, heure: string, duree: number, lien: string | undefined, par: string) {
  const id = nouvelId('se')
  poser({ id, eleve, debut: instantMural(date, heure, fuseauLocal()), duree, lien, statut: 'prevu', historique: [{ le: new Date().toISOString(), par, action: 'Cours ajouté' }] })
  return id
}

export function supprimerSeance(id: string) { const d = lire(); const { [id]: _, ...reste } = d.seances; ecrire({ ...d, seances: reste }) }

export const dateCourteFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' à ' + heureLocale(iso)

/** Cours passés (un an) des élèves retenues, du plus récent au plus ancien, avec leur statut affichable. */
export function historiqueCours(garder: (eleve: string) => boolean, d: Donnees = lire()) {
  const t = aujourdhui()
  return seancesEntre(ajouterJours(t, -365), t, d, garder).filter((s) => new Date(s.debut).getTime() <= Date.now()).reverse()
    .map((s) => ({ s, statut: s.statut === 'prevu' ? { nom: 'À renseigner', fond: '#F5E1C8', encre: '#8A5A1C' } : STATUTS_SEANCE[s.statut] }))
}
export const libelleCours = (s: Seance) => `${new Date(s.debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · ${heureLocale(s.debut)}`

/* ---------- Fuseaux de référence et liens de visioconférence ---------- */

export const FUSEAUX_REFERENCE: [string, string][] = [
  ['Europe/Paris', 'France'], ['Africa/Dakar', 'Sénégal'], ['Europe/Brussels', 'Belgique'], ['Europe/Zurich', 'Suisse'], ['Europe/London', 'Royaume-Uni'],
  ['Africa/Casablanca', 'Maroc'], ['Africa/Algiers', 'Algérie'], ['Africa/Tunis', 'Tunisie'], ['Africa/Abidjan', 'Côte d’Ivoire'], ['Africa/Bamako', 'Mali'],
  ['America/Montreal', 'Québec'], ['Asia/Dubai', 'Émirats arabes unis'], ['Asia/Riyadh', 'Arabie saoudite'],
]
export const nomFuseau = (f: string) => FUSEAUX_REFERENCE.find(([k]) => k === f)?.[1] ?? f.split('/').pop()?.replace(/_/g, ' ') ?? f
/** Convertit l'heure murale d'un créneau dans un autre fuseau (pour une date donnée). */
export function heureDans(date: string, heure: string, de: string, vers: string) {
  const iso = instantMural(date, heure, de)
  return new Intl.DateTimeFormat('fr-FR', { timeZone: vers, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))
}
export function reinterpreterCreneau(id: string, fuseau: string, garderHeureAffichee: boolean) {
  const d = lire(); const c = d.creneaux[id]; if (!c) return
  const heure = garderHeureAffichee ? c.heure : heureDans(aujourdhui(), c.heure, c.fuseau, fuseau)
  ecrire({ ...d, creneaux: { ...d.creneaux, [id]: { ...c, fuseau, heure, fuseauConfirme: true } } })
}
export function confirmerFuseau(id: string) { const d = lire(); const c = d.creneaux[id]; if (c) ecrire({ ...d, creneaux: { ...d.creneaux, [id]: { ...c, fuseauConfirme: true } } }) }
/** Heure de fin « HH:MM » d'un créneau, dans son propre fuseau. */
export const finCreneau = (c: Creneau) => { const [h, m] = c.heure.split(':').map(Number); const t = h * 60 + m + c.duree; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }
/** Remplace un lien de visioconférence dans les créneaux et les cours à venir d'une liste d'élèves. */
export function remplacerLien(eleves: string[], ancien: string | undefined, nouveau: string) {
  const d = lire(); const ids = new Set(eleves); const maintenant = new Date().toISOString()
  const pareil = (l?: string) => (ancien ? l === ancien : !l)
  let n = 0
  const creneaux = Object.fromEntries(Object.entries(d.creneaux).map(([k, c]) => { if (ids.has(c.eleve) && pareil(c.lien)) { n++; return [k, { ...c, lien: nouveau || undefined }] } return [k, c] }))
  const seances = Object.fromEntries(Object.entries(d.seances).map(([k, x]) => (ids.has(x.eleve) && x.debut > maintenant && x.statut === 'prevu' && pareil(x.lien) ? [k, { ...x, lien: nouveau || undefined }] : [k, x])))
  ecrire({ creneaux, seances })
  return n
}
/** Créneaux qui se chevauchent pour la même élève ou pour des élèves de la même enseignante (prochaine occurrence). */
export function conflits(c: Pick<Creneau, 'eleve' | 'jour' | 'heure' | 'duree' | 'fuseau'> & { id?: string }, memeEnseignante: (eleve: string) => boolean, d: Donnees = lire()) {
  const t = aujourdhui(); const j = ajouterJours(t, ((c.jour - jourSemaine(t)) + 7) % 7)
  const debut = new Date(instantMural(j, c.heure, c.fuseau)).getTime(); const fin = debut + c.duree * 60000
  return Object.values(d.creneaux).filter((x) => x.id !== c.id && x.actif && (!x.fin || x.fin >= t) && (x.eleve === c.eleve || memeEnseignante(x.eleve)) && x.jour === c.jour && (() => {
    const a = new Date(instantMural(j, x.heure, x.fuseau)).getTime(); return a < fin && a + x.duree * 60000 > debut
  })())
}

/** État d'un cours et fenêtre pour le rejoindre : 15 minutes avant le début, jusqu'à 30 minutes après la fin (retard, prolongation). */
export function etatCours(s: Seance, maintenant = Date.now()): 'avenir' | 'bientot' | 'encours' | 'termine' | 'annule' {
  if (['annule', 'reporte', 'absence-enseignante'].includes(s.statut)) return 'annule'
  const debut = new Date(s.debut).getTime(); const fin = debut + s.duree * 60000
  if (maintenant < debut - 15 * 60000) return 'avenir'
  if (maintenant < debut) return 'bientot'
  if (maintenant < fin) return 'encours'
  return 'termine'
}
/** Le lien est accessible à tout moment (avant, pendant, après le cours) ; seule une séance annulée ou reportée le masque.
 *  L'admission dans la visioconférence reste gérée par Google Meet. */
export const peutRejoindre = (s: Seance, maintenant = Date.now()) => etatCours(s, maintenant) !== 'annule'
