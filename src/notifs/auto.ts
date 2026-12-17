// Notifications automatiques gérées par l'administration : rappels programmés, notifications d'événements
// (messages, fiches, changements de cours…), bibliothèque de formulations, groupes d'élèves, règles
// « obligatoire / facultative / non concernée » par formule, groupe, élève ou enseignante, et niveau d'insistance
// pour l'autorisation des notifications.
//
// Le serveur (fonction « automatisations ») lit ces réglages et, pour chaque destinataire, la ligne
// « notif_destinataire » calculée ici par l'administration (niveaux effectifs). Les préférences des élèves
// (table « preferences_notif ») et leurs rappels personnels (table « rappels_perso ») sont à part.

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'
import { CATEGORIES_VARIANTES, VARIANTES_DEFAUT, type CategorieVariantes } from './variantesDefaut'

export * from './systeme'
import { NOTIFS_SYSTEME, base, regle, type Condition, type Insistance, type Niveau, type NotifAuto, type Page, type Public } from './systeme'

export interface Variante { id: string; texte: string }
export interface GroupeEleves { id: string; nom: string; eleves: string[] }
export interface ReglagesNotif {
  autorisation: { defaut: Insistance; formules: Record<string, Insistance>; groupes: Record<string, Insistance>; eleves: Record<string, Insistance> }
}
export interface ElementListe { id: string; nom: string; description: string; niveau: Exclude<Niveau, 'non-concernee'> }
/** Calculé par l'administration pour chaque destinataire ; lu par la personne concernée et par le serveur. */
export interface NotifDestinataire {
  pour: { type: 'eleve' | 'enseignante'; id: string }
  autorisation: Insistance
  niveaux: Record<string, Niveau>
  liste: ElementListe[]
}

export const NIVEAUX: Record<Niveau, string> = { obligatoire: 'Obligatoire', facultative: 'Facultative', 'non-concernee': 'Non concernée' }
export const INSISTANCES: Record<Insistance, { nom: string; detail: string }> = {
  invitation: { nom: 'Invitation', detail: 'Proposée à l’ouverture, au plus une fois par jour, avec « Plus tard ».' },
  insistant: { nom: 'Insistante', detail: 'Proposée à chaque ouverture tant que les notifications ne sont pas activées.' },
  bloquant: { nom: 'Obligatoire', detail: 'L’application reste bloquée tant que les notifications ne sont pas activées, si l’appareil le permet.' },
}
export const CONDITIONS: Record<Condition, string> = {
  aucune: 'Aucune : à toutes les destinataires concernées',
  'jour-de-travail': 'Seulement les jours où son programme prévoit du travail',
  'revision-non-faite': 'Seulement si sa révision du jour n’est pas encore faite',
  'apprentissage-non-fait': 'Seulement si son apprentissage du jour n’est pas encore fait',
  'jadid-non-fait': 'Seulement si son jadid du jour n’est pas encore fait',
  'suivi-non-renseigne': 'Seulement si son suivi du jour n’est pas encore renseigné',
  'devoir-a-rendre': 'Seulement si un devoir est à rendre aujourd’hui ou demain et n’est pas rendu',
  'cours-aujourdhui': 'Seulement si elle a un cours ce jour-là',
  'sans-cours-aujourdhui': 'Seulement si elle n’a pas de cours ce jour-là',
  'suivis-manquants': 'Seulement si une de ses élèves n’a pas renseigné son suivi depuis plusieurs jours',
}
export const CONDITIONS_PAR_PUBLIC: Record<Public, Condition[]> = {
  eleves: ['aucune', 'jour-de-travail', 'revision-non-faite', 'apprentissage-non-fait', 'jadid-non-fait', 'suivi-non-renseigne', 'devoir-a-rendre', 'cours-aujourdhui', 'sans-cours-aujourdhui'],
  enseignantes: ['aucune', 'suivis-manquants'],
}
export const PAGES: Record<Page, { nom: string; eleve: string; enseignante: string }> = {
  accueil: { nom: 'Accueil', eleve: '/eleve', enseignante: '/enseignante' },
  suivi: { nom: 'Suivi du jour', eleve: '/eleve/suivi', enseignante: '/enseignante/eleves' },
  coran: { nom: 'Mon Coran', eleve: '/eleve/coran', enseignante: '/enseignante/eleves' },
  cours: { nom: 'Mes cours', eleve: '/eleve/planning', enseignante: '/enseignante/planning' },
  devoirs: { nom: 'Mes devoirs', eleve: '/eleve/devoirs', enseignante: '/enseignante/devoirs' },
  messages: { nom: 'Messagerie', eleve: '/eleve/messages', enseignante: '/enseignante/messages' },
  profil: { nom: 'Profil et abonnement', eleve: '/eleve/profil', enseignante: '/enseignante/profil' },
  planning: { nom: 'Planning', eleve: '/eleve/planning', enseignante: '/enseignante/planning' },
  eleves: { nom: 'Mes élèves', eleve: '/eleve', enseignante: '/enseignante/eleves' },
}
export const JOURS = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
export const JOURS_COURTS = ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
export { CATEGORIES_VARIANTES, type CategorieVariantes }

export const nouvelleNotif = (publicVise: Public): NotifAuto => ({
  ...base, id: `na-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, systeme: false, nom: '', description: '', public: publicVise,
  declenchement: 'programmee', titre: '', heure: '09:00', page: 'accueil', bouton: 'Ouvrir', regle: regle('facultative'), majLe: new Date().toISOString(),
})

/* ---------- Données ---------- */

interface Donnees {
  notifs: Record<string, NotifAuto>        // réglages modifiés ou notifications ajoutées
  variantes: Record<string, Variante[]>    // par catégorie
  groupes: Record<string, GroupeEleves>
  reglages: ReglagesNotif
  destinataires: Record<string, NotifDestinataire> // lignes calculées (côté élève / enseignante : la sienne)
}
const REGLAGES_VIDE: ReglagesNotif = { autorisation: { defaut: 'invitation', formules: {}, groupes: {}, eleves: {} } }
const VIDE: Donnees = { notifs: {}, variantes: {}, groupes: {}, reglages: REGLAGES_VIDE, destinataires: {} }
const CLE = 'mh-notifs-auto'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { cache = { ...VIDE, ...JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } } catch { cache = { ...VIDE } }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireNotifsAuto = lire
export const injecterNotifsAuto = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterNotifsAuto = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useNotifsAuto = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

/** Toutes les notifications : celles de l'application (avec les réglages de l'administration) puis les ajoutées. */
export function toutesNotifs(d = lire()): NotifAuto[] {
  const systeme = NOTIFS_SYSTEME.map((n) => (d.notifs[n.id] ? { ...n, ...d.notifs[n.id], systeme: true, declenchement: n.declenchement, texteLibre: n.texteLibre } : n))
  const ajoutees = Object.values(d.notifs).filter((n) => !NOTIFS_SYSTEME.some((s) => s.id === n.id)).sort((a, b) => a.nom.localeCompare(b.nom))
  return [...systeme, ...ajoutees]
}
export const notifDe = (id: string, d = lire()) => toutesNotifs(d).find((n) => n.id === id)
export const enregistrerNotif = (n: NotifAuto) => { const d = lire(); ecrire({ ...d, notifs: { ...d.notifs, [n.id]: { ...n, majLe: new Date().toISOString() } } }) }
export const supprimerNotif = (id: string) => { const d = lire(); const { [id]: _, ...reste } = d.notifs; ecrire({ ...d, notifs: reste }) }

export const variantesDe = (cat: CategorieVariantes, d = lire()): Variante[] =>
  d.variantes[cat] ?? VARIANTES_DEFAUT[cat].map((texte, i) => ({ id: `${cat}-${i + 1}`, texte }))
export const enregistrerVariantes = (cat: CategorieVariantes, l: Variante[]) => { const d = lire(); ecrire({ ...d, variantes: { ...d.variantes, [cat]: l } }) }

export const enregistrerGroupe = (g: GroupeEleves) => { const d = lire(); ecrire({ ...d, groupes: { ...d.groupes, [g.id]: g } }) }
export function supprimerGroupe(id: string) {
  const d = lire()
  const { [id]: _, ...groupes } = d.groupes
  // La règle d'un groupe supprimé disparaît aussi.
  const notifs = Object.fromEntries(Object.entries(d.notifs).map(([k, n]) => { const { [id]: __, ...g } = n.regle.groupes; return [k, { ...n, regle: { ...n.regle, groupes: g } }] }))
  const { [id]: ___, ...ag } = d.reglages.autorisation.groupes
  ecrire({ ...d, groupes, notifs, reglages: { ...d.reglages, autorisation: { ...d.reglages.autorisation, groupes: ag } } })
}
export const enregistrerReglages = (r: ReglagesNotif) => { const d = lire(); ecrire({ ...d, reglages: r }) }

/* ---------- Calcul des niveaux ---------- */

const FORCE: Record<Niveau, number> = { obligatoire: 3, facultative: 2, 'non-concernee': 1 }
const FORCE_I: Record<Insistance, number> = { bloquant: 3, insistant: 2, invitation: 1 }

/** Niveau d'une notification pour une personne : exception individuelle, puis groupe (le plus exigeant), puis formule, puis règle générale. */
export function niveauPour(n: NotifAuto, qui: { type: 'eleve' | 'enseignante'; id: string }, formule?: string, groupes: string[] = []): Niveau {
  if (!n.actif) return 'non-concernee'
  if ((n.public === 'eleves') !== (qui.type === 'eleve')) return 'non-concernee'
  const perso = n.regle.personnes[`${qui.type}:${qui.id}`]
  if (perso) return perso
  const parGroupe = groupes.map((g) => n.regle.groupes[g]).filter(Boolean) as Niveau[]
  if (parGroupe.length) return parGroupe.sort((a, b) => FORCE[b] - FORCE[a])[0]
  if (formule && n.regle.formules[formule]) return n.regle.formules[formule]
  return n.regle.defaut
}
export function insistancePour(r: ReglagesNotif, eleve: string, formule?: string, groupes: string[] = []): Insistance {
  const a = r.autorisation
  if (a.eleves[eleve]) return a.eleves[eleve]
  const g = groupes.map((x) => a.groupes[x]).filter(Boolean) as Insistance[]
  if (g.length) return g.sort((x, y) => FORCE_I[y] - FORCE_I[x])[0]
  if (formule && a.formules[formule]) return a.formules[formule]
  return a.defaut
}
export const groupesDe = (eleve: string, d = lire()) => Object.values(d.groupes).filter((g) => g.eleves.includes(eleve)).map((g) => g.id)

export function calculerDestinataire(qui: { type: 'eleve' | 'enseignante'; id: string }, formule: string | undefined, d = lire()): NotifDestinataire {
  const groupes = qui.type === 'eleve' ? groupesDe(qui.id, d) : []
  const niveaux: Record<string, Niveau> = {}
  const liste: ElementListe[] = []
  for (const n of toutesNotifs(d)) {
    if ((n.public === 'eleves') !== (qui.type === 'eleve')) continue
    const v = niveauPour(n, qui, formule, groupes)
    niveaux[n.id] = v
    if (v !== 'non-concernee') liste.push({ id: n.id, nom: n.nom, description: n.description, niveau: v })
  }
  return { pour: qui, autorisation: qui.type === 'eleve' ? insistancePour(d.reglages, qui.id, formule, groupes) : 'invitation', niveaux, liste }
}

/* ---------- Aperçu ---------- */

export const remplir = (t: string, v: Record<string, string>) =>
  String(t ?? '').replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m).replace(/\s+([,.])/g, '$1').trim()

export function libelleProgrammation(n: Pick<NotifAuto, 'declenchement' | 'heure' | 'frequence' | 'jours' | 'jourDuMois' | 'minutesAvant'>) {
  if (n.declenchement === 'evenement') return 'Au moment où cela se produit'
  if (n.declenchement === 'paiement') return 'Selon l’échéancier des relances'
  if (n.declenchement === 'avant-cours') return `${n.minutesAvant} minutes avant chaque cours`
  const h = n.heure.replace(':', ' h ')
  if (n.frequence === 'mensuelle') return `Le ${n.jourDuMois}${n.jourDuMois === 1 ? 'er' : ''} de chaque mois à ${h}`
  const jours = [...n.jours].sort()
  if (n.frequence === 'quotidienne' || jours.length === 7) return `Chaque jour à ${h}`
  return `Le ${jours.map((j) => JOURS[j]).join(', ') || '—'} à ${h}`
}
