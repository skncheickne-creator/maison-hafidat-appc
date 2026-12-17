// Préférences de notifications et rappels personnels de la personne connectée.
// Rangés dans deux tables à part (« preferences_notif » et « rappels_perso ») : chacune ne lit et n'écrit que les
// siens. Les rappels personnels ne sont lisibles ni par les enseignantes, ni par les autres élèves, ni par
// l'administration ; seul le serveur les lit pour les envoyer à l'heure prévue, même application fermée.

import { useEffect, useSyncExternalStore } from 'react'
import { MODE_REEL, cleLocale } from '../auth/local'
import { supabase } from '../auth/client'
import { lireSession } from '../auth/session'

export type Repetition = 'une-fois' | 'quotidien' | 'jours' | 'hebdo' | 'mensuel'
export interface RappelPerso {
  id: string
  titre: string
  description?: string
  date: string     // AAAA-MM-JJ : date (une fois) ou premier jour
  heure: string    // HH:MM, heure de l'appareil
  repetition: Repetition
  jours: number[]  // « certains jours » : 1 = lundi … 7 = dimanche
  actif: boolean
  fuseau: string
  creeLe: string
}
export const REPETITIONS: Record<Repetition, string> = {
  'une-fois': 'Une seule fois', quotidien: 'Tous les jours', jours: 'Certains jours', hebdo: 'Toutes les semaines', mensuel: 'Tous les mois',
}

interface Donnees { charge: boolean; desactivees: string[]; rappels: Record<string, RappelPerso> }
const CLE = 'mh-personnel-notifs'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  try { cache = { charge: false, desactivees: [], rappels: {}, ...JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } } catch { cache = { charge: false, desactivees: [], rappels: {} } }
  return cache!
}
function ecrire(d: Donnees) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lirePersonnel = lire
export const usePersonnel = () => {
  const d = useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
  useEffect(() => { void chargerPersonnel() }, [])
  return d
}

let chargement: Promise<void> | null = null
/** Charge (une fois par ouverture) les préférences et les rappels depuis le serveur. */
export function chargerPersonnel(forcer = false): Promise<void> {
  if (!MODE_REEL || !lireSession().compte) return Promise.resolve()
  if (chargement && !forcer) return chargement
  chargement = (async () => {
    const sb = supabase()
    const [p, r] = await Promise.all([
      sb.from('preferences_notif').select('desactivees').maybeSingle(),
      sb.from('rappels_perso').select('id, donnees'),
    ])
    if (p.error && r.error) { chargement = null; return }
    ecrire({
      charge: true,
      desactivees: p.error ? lire().desactivees : ((p.data?.desactivees as string[] | undefined) ?? []),
      rappels: r.error ? lire().rappels : Object.fromEntries((r.data ?? []).map((x) => [x.id as string, x.donnees as RappelPerso])),
    })
  })()
  return chargement
}

export type Resultat = { ok: boolean; erreur?: string }
const echec = (m?: string): Resultat => ({ ok: false, erreur: m && /fetch|network/i.test(m) ? 'Pas de connexion Internet.' : m && /does not exist|schema cache/i.test(m) ? 'Fonction pas encore installée (script SQL 13).' : 'L’enregistrement n’a pas abouti. Réessaie dans un instant.' })

/** Active ou désactive une notification facultative. Confirmé seulement si le serveur l'a enregistré. */
export async function changerPreference(id: string, activee: boolean): Promise<Resultat> {
  const avant = lire()
  const desactivees = activee ? avant.desactivees.filter((x) => x !== id) : [...new Set([...avant.desactivees, id])]
  if (!MODE_REEL) { ecrire({ ...avant, desactivees }); return { ok: true } }
  const compte = lireSession().session?.user.id
  const { error } = await supabase().from('preferences_notif').upsert({ compte, desactivees, maj: new Date().toISOString() }, { onConflict: 'compte' })
  if (error) return echec(error.message)
  ecrire({ ...lire(), desactivees })
  return { ok: true }
}

export async function enregistrerRappel(r: RappelPerso): Promise<Resultat> {
  if (!MODE_REEL) { ecrire({ ...lire(), rappels: { ...lire().rappels, [r.id]: r } }); return { ok: true } }
  const compte = lireSession().session?.user.id
  // Un rappel modifié repart de zéro : l'occurrence du jour peut être renvoyée si son heure a changé.
  const { error } = await supabase().from('rappels_perso').upsert({ id: r.id, compte, donnees: r, dernier_envoi: null, maj: new Date().toISOString() }, { onConflict: 'id' })
  if (error) return echec(error.message)
  ecrire({ ...lire(), rappels: { ...lire().rappels, [r.id]: r } })
  return { ok: true }
}

export async function supprimerRappel(id: string): Promise<Resultat> {
  if (MODE_REEL) {
    const { error } = await supabase().from('rappels_perso').delete().eq('id', id)
    if (error) return echec(error.message)
  }
  const { [id]: _, ...reste } = lire().rappels
  ecrire({ ...lire(), rappels: reste })
  return { ok: true }
}

/* ---------- Calendrier des rappels ---------- */

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const jourIso = (d: Date) => (d.getDay() === 0 ? 7 : d.getDay())

/** Le rappel tombe-t-il ce jour-là (date locale de l'appareil) ? */
export function tombeLe(r: RappelPerso, jour: Date): boolean {
  const j = iso(jour)
  if (j < r.date) return false
  const debut = new Date(r.date + 'T12:00')
  switch (r.repetition) {
    case 'une-fois': return j === r.date
    case 'quotidien': return true
    case 'jours': return r.jours.includes(jourIso(jour))
    case 'hebdo': return jourIso(jour) === jourIso(debut)
    case 'mensuel': {
      const dernier = new Date(jour.getFullYear(), jour.getMonth() + 1, 0).getDate()
      return jour.getDate() === Math.min(debut.getDate(), dernier) // le 31 tombe le dernier jour des mois plus courts
    }
  }
}

/** Prochaine occurrence (dans les 400 jours), ou rien. */
export function prochaine(r: RappelPerso, maintenant = new Date()): Date | null {
  if (!r.actif) return null
  const [h, m] = r.heure.split(':').map(Number)
  for (let k = 0; k < 400; k++) {
    const jour = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + k, h, m)
    if (jour > maintenant && tombeLe(r, jour)) return jour
  }
  return null
}

/** Rappels déjà passés aujourd'hui : montrés dans le centre de notifications de l'application. */
export function rappelsPassesAujourdhui(d = lire(), maintenant = new Date()) {
  return Object.values(d.rappels).filter((r) => r.actif && tombeLe(r, maintenant)).map((r) => {
    const [h, m] = r.heure.split(':').map(Number)
    return { r, quand: new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate(), h, m) }
  }).filter((x) => x.quand <= maintenant)
}

export function libelleRappel(r: RappelPerso) {
  const h = r.heure.replace(':', ' h ')
  const date = (x: string) => new Date(x + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
  switch (r.repetition) {
    case 'une-fois': return `Le ${date(r.date)} à ${h}`
    case 'quotidien': return `Tous les jours à ${h}`
    case 'jours': return `${r.jours.slice().sort().map((j) => ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][j]).join(', ')} à ${h}`
    case 'hebdo': return `Chaque ${new Date(r.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' })} à ${h}`
    case 'mensuel': { const j = Number(r.date.slice(8)); return `Le ${j}${j === 1 ? 'er' : ''} de chaque mois à ${h}` }
  }
}
export const fuseauAppareil = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris' } catch { return 'Europe/Paris' } }
export const nouvelIdRappel = () => `rp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export const aujourdhuiLocal = () => iso(new Date())
