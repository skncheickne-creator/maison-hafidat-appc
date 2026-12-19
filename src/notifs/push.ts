// Notifications sur l'écran de l'appareil (même application fermée), par Web Push.
//
// Un appareil (une installation de l'application) n'a qu'UN abonnement, partagé par tous les comptes qui s'y
// connectent. Il est rattaché au compte connecté : à la connexion (ou au changement de compte) l'appareil est
// rattaché automatiquement au nouveau compte, et à la déconnexion il est détaché. Ainsi personne ne reçoit les
// notifications d'un autre compte, et une même personne reçoit les siennes sur chacun de ses appareils.
// iPhone : uniquement quand l'application est installée sur l'écran d'accueil.

import { supabase } from '../auth/client'
import { lireSession } from '../auth/session'

/**
 * - actif       : autorisé, abonné et rattaché au compte connecté ;
 * - a-retablir  : autorisé par le téléphone, mais l'abonnement est à (r)établir pour ce compte (fait sans redemander) ;
 * - inactif     : autorisation jamais demandée sur cet appareil ;
 * - refuse      : autorisation refusée dans les réglages ;
 * - installer-ios : iPhone/iPad, application à installer sur l'écran d'accueil ;
 * - indisponible : navigateur sans notifications.
 */
export type EtatPush = 'indisponible' | 'installer-ios' | 'refuse' | 'inactif' | 'a-retablir' | 'actif'
export type Etape = 'support' | 'autorisation' | 'service-worker' | 'cle' | 'abonnement' | 'enregistrement'
export type ResultatPush = { ok: boolean; etat: EtatPush; message: string; etape?: Etape; detail?: string; essai?: number }

const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installee = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const pris = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/* Mémoire de l'appareil (commune à tous les comptes, comme l'abonnement lui-même). */
const CLE_APPAREIL = 'mh-push-appareil'
const CLE_VAPID = 'mh-push-cle'
type Rattachement = { compte: string; endpoint: string; le: string }
const lireRattachement = (): Rattachement | null => { try { return JSON.parse(localStorage.getItem(CLE_APPAREIL) ?? 'null') } catch { return null } }
const ecrireRattachement = (r: Rattachement | null) => { try { if (r) localStorage.setItem(CLE_APPAREIL, JSON.stringify(r)); else localStorage.removeItem(CLE_APPAREIL) } catch { /* stockage indisponible */ } }
const compteConnecte = () => lireSession().session?.user.id ?? null

const delai = <T,>(p: Promise<T>, ms: number, quoi: string) => Promise.race([p, new Promise<never>((_, non) => setTimeout(() => non(new Error(`${quoi} : pas de réponse après ${ms / 1000} s`)), ms))])
const texteErreur = (e: unknown) => String((e as { message?: string })?.message ?? e).slice(0, 240)

async function inscription(): Promise<ServiceWorkerRegistration | undefined> {
  return (await navigator.serviceWorker.getRegistration('/')) ?? (await navigator.serviceWorker.getRegistration())
}

export async function etatPush(): Promise<EtatPush> {
  if (!pris()) return estIOS() && !installee() ? 'installer-ios' : 'indisponible'
  if (Notification.permission === 'denied') return 'refuse'
  if (Notification.permission !== 'granted') return estIOS() && !installee() ? 'installer-ios' : 'inactif'
  const abo = await (await inscription())?.pushManager.getSubscription().catch(() => null)
  const r = lireRattachement()
  return abo && r && r.endpoint === abo.endpoint && r.compte === compteConnecte() ? 'actif' : 'a-retablir'
}

const base64VersOctets = (b: string): Uint8Array<ArrayBuffer> => {
  const s = atob((b + '='.repeat((4 - (b.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}
const memesOctets = (a: ArrayBuffer | null | undefined, b: Uint8Array) => {
  if (!a) return true // clé non lisible sur ce navigateur : on ne peut pas conclure à une différence
  const x = new Uint8Array(a)
  return x.length === b.length && x.every((v, i) => v === b[i])
}

/** Appel de la fonction serveur ; une session expirée est renouvelée une fois. */
async function appeler(action: string, corps: Record<string, unknown> = {}): Promise<{ data?: Record<string, unknown>; statut?: number; erreur?: string }> {
  for (let essai = 0; essai < 2; essai++) {
    const { data, error } = await supabase().functions.invoke('automatisations', { body: { action, ...corps } })
    if (!error) return { data: data as Record<string, unknown> }
    const rep = (error as { context?: Response }).context
    const statut = rep && typeof rep.status === 'number' ? rep.status : undefined
    let erreur = error.message
    try { const j = rep ? await rep.clone().json() : null; if (j?.erreur) erreur = String(j.erreur) } catch { /* corps illisible */ }
    if (statut === 401 && essai === 0) { await supabase().auth.refreshSession().catch(() => null); continue }
    return { statut, erreur }
  }
  return { erreur: 'session' }
}

async function clePublique(): Promise<string> {
  const r = await appeler('cle-publique')
  const cle = r.data?.cle
  if (typeof cle === 'string' && cle.length > 40) { try { localStorage.setItem(CLE_VAPID, cle) } catch { /* */ } return cle }
  const enMemoire = (() => { try { return localStorage.getItem(CLE_VAPID) } catch { return null } })()
  if (enMemoire) return enMemoire // serveur momentanément injoignable : la clé ne change jamais une fois créée
  throw new Error(`clé du serveur indisponible (${r.statut ?? 'réseau'} ${r.erreur ?? ''})`.trim())
}

async function sAbonner(reg: ServiceWorkerRegistration, cle: Uint8Array<ArrayBuffer>, nouveau = false): Promise<PushSubscription> {
  let abo = await reg.pushManager.getSubscription()
  // Abonnement créé avec une autre clé (ancienne version) ou à renouveler : il ne pourrait rien recevoir.
  if (abo && (nouveau || !memesOctets(abo.options?.applicationServerKey, cle))) {
    // L'ancien abonnement est retiré du serveur (s'il est à ce compte) avant d'être remplacé : pas de doublon.
    await appeler('retirer-appareil', { endpoint: abo.endpoint }).catch(() => null)
    await abo.unsubscribe().catch(() => false); abo = null
  }
  if (abo) return abo
  try {
    return await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle })
  } catch (e) {
    // Un abonnement resté bloqué (ancienne clé) empêche parfois d'en créer un : on le retire et on réessaie une fois.
    const reste = await reg.pushManager.getSubscription()
    if (reste) { await reste.unsubscribe().catch(() => false); return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle }) }
    throw e
  }
}

/** Rattache l'abonnement au compte connecté. Repli si la fonction serveur n'est pas encore à jour. */
async function rattacher(reg: ServiceWorkerRegistration, abo: PushSubscription, cle: Uint8Array<ArrayBuffer>, compte: string): Promise<PushSubscription> {
  const j = abo.toJSON()
  const r = await appeler('appareil', { endpoint: abo.endpoint, cles: j.keys, appareil: navigator.userAgent.slice(0, 200) })
  if (r.data?.ok) return abo
  if (r.erreur !== 'action') throw new Error(`enregistrement refusé par le serveur (${r.statut ?? 'réseau'} ${r.erreur ?? ''})`.trim())
  // Fonction serveur d'avant le 19 décembre : écriture directe (ses propres appareils seulement).
  const ecrire = (a: PushSubscription) => supabase().from('abonnements_push').upsert({ endpoint: a.endpoint, compte, cles: a.toJSON().keys, appareil: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' })
  const { error } = await ecrire(abo)
  if (!error) return abo
  // Abonnement encore rattaché à un autre compte de ce téléphone : un nouvel abonnement remplace l'ancien.
  const neuf = await sAbonner(reg, cle, true)
  const { error: e2 } = await ecrire(neuf)
  if (e2) throw new Error(`enregistrement refusé par la base (${e2.message})`)
  return neuf
}

const MESSAGES: Record<Etape, string> = {
  support: 'Cet appareil ou ce navigateur ne permet pas les notifications.',
  autorisation: 'Les notifications ont été refusées. Vous pouvez les autoriser dans les réglages du téléphone ou du navigateur.',
  'service-worker': 'Le service de l’application n’a pas démarré sur cet appareil. Fermez complètement l’application, rouvrez-la, puis réessayez.',
  cle: 'Le serveur de Maison Hafidat n’a pas pu être joint. Vérifiez la connexion Internet : un nouvel essai aura lieu automatiquement.',
  abonnement: 'Le téléphone n’a pas accepté l’abonnement aux notifications. Fermez complètement l’application, rouvrez-la, puis réessayez.',
  enregistrement: 'L’appareil n’a pas pu être enregistré sur le serveur. Un nouvel essai aura lieu automatiquement à la prochaine ouverture.',
}

let enCours: Promise<ResultatPush> | null = null

/**
 * Établit ou rétablit les notifications pour le compte connecté.
 * `demander` : l'autorisation peut être demandée (geste de la personne) ; sinon, rien n'est demandé et l'appareil
 * n'est rattaché que s'il est déjà autorisé. `essai` : notification d'essai après réussite.
 */
export function synchroniserAppareil(o: { demander?: boolean; essai?: boolean } = {}): Promise<ResultatPush> {
  enCours ??= (async (): Promise<ResultatPush> => {
    let etape: Etape = 'support'
    try {
      if (!pris()) { const e = await etatPush(); return { ok: false, etat: e, etape, message: e === 'installer-ios' ? 'Installez d’abord l’application sur l’écran d’accueil.' : MESSAGES.support } }
      const compte = compteConnecte()
      if (!compte) return { ok: false, etat: 'a-retablir', etape: 'enregistrement', message: 'Connectez-vous pour recevoir vos notifications.' }
      etape = 'autorisation'
      let permission = Notification.permission
      if (permission === 'default' && o.demander) permission = await Notification.requestPermission()
      if (permission === 'denied') return { ok: false, etat: 'refuse', etape, message: MESSAGES.autorisation }
      if (permission !== 'granted') return { ok: false, etat: estIOS() && !installee() ? 'installer-ios' : 'inactif', etape, message: '' }
      etape = 'service-worker'
      const reg = (await inscription()) ?? await delai(navigator.serviceWorker.register('/sw.js', { scope: '/' }), 15000, 'service')
      await delai(navigator.serviceWorker.ready, 15000, 'service')
      etape = 'cle'
      const cle = base64VersOctets(await clePublique())
      etape = 'abonnement'
      let abo = await sAbonner(reg, cle)
      etape = 'enregistrement'
      abo = await rattacher(reg, abo, cle, compte)
      ecrireRattachement({ compte, endpoint: abo.endpoint, le: new Date().toISOString() })
      let envoyes: number | undefined
      if (o.essai) envoyes = Number((await appeler('essai')).data?.envoyes ?? 0)
      return { ok: true, etat: 'actif', message: o.essai && envoyes ? 'Les notifications sont activées sur cet appareil. Une notification d’essai vient d’être envoyée.' : 'Les notifications sont activées sur cet appareil.', essai: envoyes }
    } catch (e) {
      const detail = texteErreur(e)
      console.warn('Notifications', etape, e)
      // Échec visible par l'administration (diagnostic), pour en connaître la cause exacte.
      void appeler('rapport-appareil', { etape, detail, appareil: navigator.userAgent.slice(0, 200) }).catch(() => null)
      return { ok: false, etat: await etatPush().catch(() => 'a-retablir' as EtatPush), etape, detail, message: MESSAGES[etape] }
    }
  })().finally(() => { enCours = null })
  return enCours
}

/** Bouton « Activer les notifications » : demande l'autorisation si besoin, puis rattache l'appareil. */
export const activerPush = () => synchroniserAppareil({ demander: true, essai: true })

/** « Ne plus les recevoir ici » : l'abonnement de l'appareil est supprimé. */
export async function desactiverPush() {
  const abo = await (await inscription())?.pushManager.getSubscription()
  if (abo) {
    await appeler('retirer-appareil', { endpoint: abo.endpoint }).then((r) => (r.erreur === 'action' ? supabase().from('abonnements_push').delete().eq('endpoint', abo.endpoint) : null)).catch(() => null)
    await abo.unsubscribe()
  }
  ecrireRattachement(null)
}

/**
 * Déconnexion : l'appareil est détaché du compte (il ne recevra plus ses notifications), mais l'autorisation et
 * l'abonnement du téléphone restent, pour être rattachés automatiquement au prochain compte qui se connecte.
 */
export async function detacherAppareil() {
  try {
    if (!pris()) return
    const abo = await (await inscription())?.pushManager.getSubscription()
    if (abo) {
      const r = await delai(appeler('retirer-appareil', { endpoint: abo.endpoint }), 4000, 'retrait')
      if (r.erreur === 'action') await delai(Promise.resolve(supabase().from('abonnements_push').delete().eq('endpoint', abo.endpoint)), 4000, 'retrait')
    }
  } catch (e) { console.warn('Notifications (déconnexion)', e) }
  ecrireRattachement(null)
}

/** Rattachement automatique à l'ouverture et au changement de compte (sans rien demander à la personne). */
export async function retablirSiPossible(): Promise<ResultatPush | null> {
  if (!pris() || Notification.permission !== 'granted' || !compteConnecte()) return null
  const etat = await etatPush()
  const r = lireRattachement()
  // Déjà rattaché à ce compte : vérification au plus une fois toutes les 12 heures (l'abonnement peut changer côté téléphone).
  if (etat === 'actif' && r && Date.now() - Date.parse(r.le) < 12 * 3600_000) return null
  return synchroniserAppareil()
}
