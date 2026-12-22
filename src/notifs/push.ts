// Notifications sur l'écran de l'appareil (même application fermée), par Web Push.
//
// Un appareil (une installation de l'application) n'a qu'UN abonnement, partagé par tous les comptes qui s'y
// connectent. Il est rattaché au compte connecté : à la connexion (ou au changement de compte) l'appareil est
// rattaché automatiquement au nouveau compte, et à la déconnexion il est détaché. Ainsi personne ne reçoit les
// notifications d'un autre compte, et une même personne reçoit les siennes sur chacun de ses appareils.
// iPhone : uniquement quand l'application est installée sur l'écran d'accueil.
//
// Robustesse (22 décembre) :
// - chaque opération du navigateur ou du réseau a un délai maximal : l'activation ne reste jamais suspendue ;
// - une tentative en arrière-plan restée bloquée ne bloque plus le bouton (chaque geste repart d'une tentative neuve
//   si la précédente dure depuis plus de quelques secondes) ;
// - la clé publique est intégrée à l'application (elle est publique et ne change jamais) : l'activation ne dépend
//   plus d'un premier appel au serveur ;
// - si la fonction serveur est injoignable, l'appareil est enregistré directement dans la base (ses propres
//   appareils seulement, règles d'accès existantes) ;
// - chaque échec est classé par cause, avec un message précis, et signalé à l'administration (diagnostic).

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
/** Cause précise d'un échec, pour accompagner la personne (et l'administration) sans message générique. */
export type Cause = 'non-compatible' | 'installer-ios' | 'refuse' | 'sans-reponse' | 'service-worker' | 'service-push' | 'reseau' | 'serveur' | 'session' | 'inconnue'
export type ResultatPush = { ok: boolean; etat: EtatPush; message: string; etape?: Etape; cause?: Cause; detail?: string; essai?: number; reutilise?: boolean }

/** Clé publique des notifications (VAPID) : publique par nature, créée une fois pour toutes sur le serveur. */
export const CLE_PUBLIQUE_INTEGREE = 'BCaCgNTOcnw7CkWl72n9ol-F8ynadZIlr93vckoXp552qEcAGwdDJDDqagbgRaxTZ0VoszmizL60kNho5wkSnN8'

/** Délais maximaux (ms). L'autorisation attend la réponse de la personne : délai plus long. */
export const DELAIS = { permission: 60_000, inscription: 8_000, service: 15_000, cleServeur: 6_000, reseau: 15_000, abonnement: 20_000, retrait: 8_000, total: 90_000 }

export const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const estAndroid = () => /android/i.test(navigator.userAgent)
const installee = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const pris = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/* Mémoire de l'appareil (commune à tous les comptes, comme l'abonnement lui-même). */
const CLE_APPAREIL = 'mh-push-appareil'
const CLE_VAPID = 'mh-push-cle'
const CLE_SIGNAL = 'mh-push-signal'
type Rattachement = { compte: string; endpoint: string; le: string }
const lireRattachement = (): Rattachement | null => { try { return JSON.parse(localStorage.getItem(CLE_APPAREIL) ?? 'null') } catch { return null } }
const ecrireRattachement = (r: Rattachement | null) => { try { if (r) localStorage.setItem(CLE_APPAREIL, JSON.stringify(r)); else localStorage.removeItem(CLE_APPAREIL) } catch { /* stockage indisponible */ } }
const compteConnecte = () => lireSession().session?.user.id ?? null

/** Erreur classée : étape et cause connues. */
class EchecPush extends Error {
  constructor(public cause2: Cause, message: string) { super(message) }
}
const delai = <T,>(p: Promise<T>, ms: number, cause: Cause, quoi: string) => {
  let t: ReturnType<typeof setTimeout>
  return Promise.race([p, new Promise<never>((_, non) => { t = setTimeout(() => non(new EchecPush(cause, `${quoi} : pas de réponse après ${Math.round(ms / 1000)} s`)), ms) })]).finally(() => clearTimeout(t))
}
const texteErreur = (e: unknown) => String((e as { message?: string })?.message ?? e).slice(0, 240)

async function inscription(): Promise<ServiceWorkerRegistration | undefined> {
  const r = await delai(navigator.serviceWorker.getRegistration('/'), DELAIS.inscription, 'service-worker', 'service de l’application').catch(() => undefined)
  return r ?? await delai(navigator.serviceWorker.getRegistration(), DELAIS.inscription, 'service-worker', 'service de l’application').catch(() => undefined)
}
const abonnementActuel = async (reg?: ServiceWorkerRegistration) =>
  reg ? delai(reg.pushManager.getSubscription(), DELAIS.inscription, 'service-push', 'abonnement du téléphone').catch(() => null) : null

export async function etatPush(): Promise<EtatPush> {
  if (!pris()) return estIOS() && !installee() ? 'installer-ios' : 'indisponible'
  if (Notification.permission === 'denied') return 'refuse'
  if (Notification.permission !== 'granted') return estIOS() && !installee() ? 'installer-ios' : 'inactif'
  const abo = await abonnementActuel(await inscription())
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

type Reponse = { data?: Record<string, unknown>; statut?: number; erreur?: string; injoignable?: boolean }
/** Appel de la fonction serveur, avec délai ; une session expirée est renouvelée une fois. `injoignable` : aucune réponse lisible (réseau). */
async function appeler(action: string, corps: Record<string, unknown> = {}, ms = DELAIS.reseau): Promise<Reponse> {
  for (let essai = 0; essai < 2; essai++) {
    try {
      const { data, error } = await delai(supabase().functions.invoke('automatisations', { body: { action, ...corps }, timeout: ms }), ms + 1000, 'reseau', 'serveur')
      if (!error) return { data: data as Record<string, unknown> }
      const rep = (error as { context?: Response }).context
      const statut = rep && typeof rep.status === 'number' ? rep.status : undefined
      let erreur = error.message
      try { const j = rep ? await rep.clone().json() : null; if (j?.erreur) erreur = String(j.erreur) } catch { /* corps illisible */ }
      if (statut === 401 && essai === 0) { await delai(supabase().auth.refreshSession(), DELAIS.reseau, 'session', 'session').catch(() => null); continue }
      return { statut, erreur, injoignable: statut === undefined }
    } catch (e) { return { erreur: texteErreur(e), injoignable: true } }
  }
  return { erreur: 'session', statut: 401 }
}

/** Clé publique : celle du serveur si elle répond vite, sinon celle mémorisée, sinon celle intégrée (identiques). */
async function clePublique(): Promise<string> {
  const r = await appeler('cle-publique', {}, DELAIS.cleServeur)
  const cle = r.data?.cle
  if (typeof cle === 'string' && cle.length > 40) { try { localStorage.setItem(CLE_VAPID, cle) } catch { /* */ } return cle }
  try { const m = localStorage.getItem(CLE_VAPID); if (m) return m } catch { /* */ }
  return CLE_PUBLIQUE_INTEGREE
}

/** Erreur d'abonnement du navigateur → cause lisible. */
function causeAbonnement(e: unknown): EchecPush {
  if (e instanceof EchecPush) return e
  const nom = (e as { name?: string })?.name ?? ''
  const m = texteErreur(e)
  if (nom === 'NotAllowedError') return new EchecPush(Notification.permission === 'denied' ? 'refuse' : 'service-push', m)
  if (nom === 'InvalidStateError') return new EchecPush('service-worker', m)
  return new EchecPush('service-push', m) // AbortError « push service error », service Google/Apple indisponible…
}

async function sAbonner(reg: ServiceWorkerRegistration, cle: Uint8Array<ArrayBuffer>, nouveau = false): Promise<PushSubscription> {
  let abo = await abonnementActuel(reg)
  // Abonnement créé avec une autre clé (ancienne version) ou à renouveler : il ne pourrait rien recevoir.
  if (abo && (nouveau || !memesOctets(abo.options?.applicationServerKey, cle))) {
    // L'ancien abonnement est retiré du serveur (s'il est à ce compte) avant d'être remplacé : pas de doublon.
    await appeler('retirer-appareil', { endpoint: abo.endpoint }, DELAIS.retrait).catch(() => null)
    await delai(abo.unsubscribe(), DELAIS.retrait, 'service-push', 'désabonnement').catch(() => false); abo = null
  }
  if (abo) return abo
  const creer = () => delai(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle }), DELAIS.abonnement, 'service-push', 'service de notifications du téléphone')
  try {
    return await creer()
  } catch (e) {
    // Un abonnement resté bloqué (ancienne clé) empêche parfois d'en créer un : on le retire et on réessaie une fois.
    const reste = await abonnementActuel(reg)
    if (reste) { await delai(reste.unsubscribe(), DELAIS.retrait, 'service-push', 'désabonnement').catch(() => false); try { return await creer() } catch (e2) { throw causeAbonnement(e2) } }
    throw causeAbonnement(e)
  }
}

/** Écriture directe dans la base (ses propres appareils seulement), quand la fonction serveur ne répond pas. */
const ecrireDirect = (a: PushSubscription, compte: string) =>
  delai(Promise.resolve(supabase().from('abonnements_push').upsert({ endpoint: a.endpoint, compte, cles: a.toJSON().keys, appareil: navigator.userAgent.slice(0, 200), cree_le: new Date().toISOString() }, { onConflict: 'endpoint' })), DELAIS.reseau, 'reseau', 'base de données')

/** Rattache l'abonnement au compte connecté : par la fonction serveur, sinon directement dans la base. */
async function rattacher(reg: ServiceWorkerRegistration, abo: PushSubscription, cle: Uint8Array<ArrayBuffer>, compte: string): Promise<PushSubscription> {
  const j = abo.toJSON()
  const r = await appeler('appareil', { endpoint: abo.endpoint, cles: j.keys, appareil: navigator.userAgent.slice(0, 200), origine: location.origin })
  if (r.data?.ok) return abo
  if (r.statut === 401) throw new EchecPush('session', 'session expirée')
  if (!r.injoignable && r.erreur !== 'action') throw new EchecPush('serveur', `enregistrement refusé par le serveur (${r.statut ?? ''} ${r.erreur ?? ''})`.trim())
  // Fonction injoignable (réseau, filtrage) ou ancienne : écriture directe.
  const { error } = await ecrireDirect(abo, compte)
  if (!error) return abo
  // Abonnement encore rattaché à un autre compte de ce téléphone : un nouvel abonnement remplace l'ancien.
  const neuf = await sAbonner(reg, cle, true)
  const { error: e2 } = await ecrireDirect(neuf, compte)
  if (e2) throw new EchecPush(r.injoignable ? 'reseau' : 'serveur', `enregistrement impossible (${r.erreur ?? ''} · ${e2.message})`)
  return neuf
}

/** Service de l'application actif (nécessaire à l'abonnement) ; réinscrit une fois s'il ne démarre pas. */
async function serviceActif(): Promise<ServiceWorkerRegistration> {
  let reg = await inscription()
  for (let essai = 0; essai < 2; essai++) {
    if (!reg) reg = await delai(navigator.serviceWorker.register('/sw.js', { scope: '/' }), DELAIS.service, 'service-worker', 'service de l’application')
    if (reg.active) return reg
    try {
      return await delai(navigator.serviceWorker.ready, DELAIS.service, 'service-worker', 'service de l’application')
    } catch (e) {
      if (essai) throw e
      await delai(reg.update(), DELAIS.service, 'service-worker', 'mise à jour du service').catch(() => null)
      if (reg.active) return reg
      reg = undefined
    }
  }
  throw new EchecPush('service-worker', 'service de l’application inactif')
}

/** Messages adaptés à la cause (et à l'appareil). */
export function messageCause(c: Cause): string {
  switch (c) {
    case 'non-compatible': return 'Ce navigateur ne permet pas les notifications. Ouvrez l’application dans Chrome (Android) ou installez-la sur l’écran d’accueil (iPhone).'
    case 'installer-ios': return 'Sur iPhone, installez d’abord l’application : Safari › Partager › « Sur l’écran d’accueil », puis ouvrez-la depuis son icône.'
    case 'refuse': return estIOS()
      ? 'Les notifications sont refusées pour Maison Hafidat. Réglages › Notifications › Maison Hafidat › Autoriser les notifications, puis revenez ici.'
      : 'Les notifications sont bloquées pour Maison Hafidat. Paramètres du téléphone › Applications › Maison Hafidat (ou Chrome) › Notifications : autorisez-les, puis revenez ici.'
    case 'sans-reponse': return 'La demande d’autorisation n’a pas reçu de réponse. Si aucune fenêtre ne s’est affichée, autorisez les notifications de Maison Hafidat dans les réglages du téléphone, puis touchez « Réessayer ».'
    case 'service-worker': return 'Le service de l’application n’a pas démarré. Fermez complètement l’application, rouvrez-la, puis touchez « Réessayer ».'
    case 'service-push': return estAndroid()
      ? 'Le service de notifications du téléphone (Google) n’a pas répondu. Vérifiez la connexion, que les « Services Google Play » sont à jour, et que l’économiseur de batterie ou de données ne bloque pas Chrome. Puis touchez « Réessayer ».'
      : estIOS() ? 'Le service de notifications d’Apple n’a pas répondu. Vérifiez la connexion Internet, puis touchez « Réessayer ».'
        : 'Le service de notifications du navigateur n’a pas répondu. Vérifiez la connexion Internet, puis touchez « Réessayer ».'
    case 'reseau': return 'Le serveur de Maison Hafidat n’a pas pu être joint. Vérifiez la connexion Internet (Wi-Fi ou données mobiles), puis touchez « Réessayer ».'
    case 'serveur': return 'Le serveur de Maison Hafidat n’a pas pu enregistrer cet appareil. Réessayez dans quelques minutes : l’administration voit cet incident dans son diagnostic.'
    case 'session': return 'Votre session a expiré. Déconnectez-vous puis reconnectez-vous, et les notifications se relieront automatiquement.'
    default: return 'L’activation n’a pas abouti. Touchez « Réessayer » ; si cela se reproduit, l’administration voit le détail dans son diagnostic.'
  }
}
const CAUSE_ETAPE: Partial<Record<Etape, Cause>> = { 'service-worker': 'service-worker', abonnement: 'service-push', cle: 'reseau', enregistrement: 'reseau' }

/** Signale à l'administration un état de l'appareil (au plus une fois par jour et par changement). */
function signaler(etat: string, compte: string | null, extra: Record<string, unknown> = {}) {
  if (!compte) return
  try {
    const cle = `${compte}|${etat}|${extra.cause ?? ''}`
    const s = JSON.parse(localStorage.getItem(CLE_SIGNAL) ?? 'null') as { cle: string; le: number } | null
    if (s && s.cle === cle && Date.now() - s.le < 24 * 3600_000 && etat !== 'echec') return
    localStorage.setItem(CLE_SIGNAL, JSON.stringify({ cle, le: Date.now() }))
  } catch { /* */ }
  void appeler('etat-appareil', { etat, origine: location.origin, installee: installee(), permission: 'Notification' in window ? Notification.permission : 'absente', appareil: navigator.userAgent.slice(0, 200), ...extra }, 8000).catch(() => null)
}

let enCours: { p: Promise<ResultatPush>; debut: number; geste: boolean } | null = null

/**
 * Établit ou rétablit les notifications pour le compte connecté.
 * `demander` : l'autorisation peut être demandée (geste de la personne) ; sinon, rien n'est demandé et l'appareil
 * n'est rattaché que s'il est déjà autorisé. `essai` : notification d'essai après réussite. `verifier` : contrôle
 * complet auprès du serveur même si l'appareil semble relié (bouton « Tester mes notifications »).
 */
export function synchroniserAppareil(o: { demander?: boolean; essai?: boolean; verifier?: boolean } = {}): Promise<ResultatPush> {
  const geste = !!(o.demander || o.essai || o.verifier)
  // Une tentative récente est partagée ; une tentative ancienne (ou d'arrière-plan quand la personne agit) ne bloque jamais le bouton.
  if (enCours && (Date.now() - enCours.debut < 4000 || (enCours.geste && geste))) return enCours.p
  const debut = Date.now()
  // L'autorisation est demandée immédiatement, dans le geste de la personne (exigé par Safari) : aucune attente avant.
  const demande = pris() && o.demander && Notification.permission === 'default' ? Notification.requestPermission() : null
  const p = delai(executer(o, demande), DELAIS.total + (demande ? DELAIS.permission : 0), 'inconnue', 'activation')
    .catch((e): ResultatPush => {
      const cause = e instanceof EchecPush ? e.cause2 : 'inconnue'
      return { ok: false, etat: 'a-retablir', cause, message: messageCause(cause), detail: texteErreur(e) }
    })
    .finally(() => { if (enCours?.debut === debut) enCours = null })
  enCours = { p, debut, geste }
  return p
}

async function executer(o: { demander?: boolean; essai?: boolean; verifier?: boolean }, demande: Promise<NotificationPermission> | null): Promise<ResultatPush> {
  let etape: Etape = 'support'
  const debut = Date.now()
  const compte = compteConnecte()
  try {
    if (!pris()) {
      const e = await etatPush()
      const cause: Cause = e === 'installer-ios' ? 'installer-ios' : 'non-compatible'
      signaler(e, compte)
      return { ok: false, etat: e, etape, cause, message: messageCause(cause) }
    }
    if (!compte) return { ok: false, etat: 'a-retablir', etape: 'enregistrement', cause: 'session', message: 'Connectez-vous pour recevoir vos notifications.' }
    etape = 'autorisation'
    let permission = Notification.permission
    if (demande) permission = await delai(demande, DELAIS.permission, 'sans-reponse', 'demande d’autorisation')
    if (permission === 'denied') { signaler('refuse', compte); return { ok: false, etat: 'refuse', etape, cause: 'refuse', message: messageCause('refuse') } }
    if (permission !== 'granted') {
      if (demande) throw new EchecPush('sans-reponse', 'autorisation restée en attente')
      const e: EtatPush = estIOS() && !installee() ? 'installer-ios' : 'inactif'
      signaler(e, compte)
      return { ok: false, etat: e, etape, message: '' }
    }
    etape = 'service-worker'
    const reg = await serviceActif()
    etape = 'cle'
    const cle = base64VersOctets(await clePublique())
    etape = 'abonnement'
    const existant = await abonnementActuel(reg)
    const r0 = lireRattachement()
    // Abonnement valide déjà relié à ce compte (contrôlé il y a moins de 12 h) : réutilisé tel quel.
    if (!o.verifier && !o.essai && existant && memesOctets(existant.options?.applicationServerKey, cle) && r0 && r0.endpoint === existant.endpoint && r0.compte === compte && Date.now() - Date.parse(r0.le) < 12 * 3600_000) {
      return { ok: true, etat: 'actif', message: 'Les notifications sont activées sur cet appareil.', reutilise: true }
    }
    let abo = await sAbonner(reg, cle)
    etape = 'enregistrement'
    abo = await rattacher(reg, abo, cle, compte)
    ecrireRattachement({ compte, endpoint: abo.endpoint, le: new Date().toISOString() })
    let envoyes: number | undefined
    if (o.essai) envoyes = Number((await appeler('essai')).data?.envoyes ?? 0)
    return {
      ok: true, etat: 'actif', essai: envoyes, reutilise: !!existant && existant.endpoint === abo.endpoint,
      message: o.essai && envoyes ? 'Les notifications fonctionnent sur cet appareil. Une notification d’essai vient d’être envoyée : elle doit apparaître dans quelques secondes.'
        : o.essai ? 'L’appareil est relié à votre compte. La notification d’essai n’a pas pu partir pour le moment ; les prochaines notifications arriveront normalement.'
        : 'Les notifications sont activées sur cet appareil.',
    }
  } catch (e) {
    const cause: Cause = e instanceof EchecPush ? e.cause2 : (CAUSE_ETAPE[etape] ?? 'inconnue')
    const detail = texteErreur(e)
    console.warn('Notifications', etape, cause, e)
    // Échec visible par l'administration (diagnostic), avec la cause exacte, l'adresse de la page et la durée.
    void appeler('rapport-appareil', { etape, cause, detail, appareil: navigator.userAgent.slice(0, 200), origine: location.origin, installee: installee(), duree: Date.now() - debut }, 8000).catch(() => null)
    return { ok: false, etat: await delai(etatPush(), 5000, 'inconnue', 'état').catch(() => 'a-retablir' as EtatPush), etape, cause, detail, message: messageCause(cause) }
  }
}

/** Bouton « Activer les notifications » : demande l'autorisation si besoin, puis rattache l'appareil. */
export const activerPush = () => synchroniserAppareil({ demander: true, essai: true })
/** « Tester mes notifications » : contrôle complet et notification d'essai, sans redemander l'autorisation si elle est déjà donnée. */
export const testerPush = () => synchroniserAppareil({ demander: true, essai: true, verifier: true })

/** « Ne plus les recevoir ici » : l'abonnement de l'appareil est supprimé. */
export async function desactiverPush() {
  const abo = await abonnementActuel(await inscription())
  if (abo) {
    await appeler('retirer-appareil', { endpoint: abo.endpoint }, DELAIS.retrait).then((r) => (r.erreur === 'action' || r.injoignable ? supabase().from('abonnements_push').delete().eq('endpoint', abo.endpoint) : null)).catch(() => null)
    await delai(abo.unsubscribe(), DELAIS.retrait, 'service-push', 'désabonnement').catch(() => false)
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
    const abo = await abonnementActuel(await inscription())
    if (abo) {
      const r = await appeler('retirer-appareil', { endpoint: abo.endpoint }, 4000)
      if (r.erreur === 'action' || r.injoignable) await delai(Promise.resolve(supabase().from('abonnements_push').delete().eq('endpoint', abo.endpoint)), 4000, 'reseau', 'retrait')
    }
  } catch (e) { console.warn('Notifications (déconnexion)', e) }
  ecrireRattachement(null)
}

/** Rattachement automatique à l'ouverture et au changement de compte (sans rien demander à la personne). */
export async function retablirSiPossible(): Promise<ResultatPush | null> {
  if (!pris() || !compteConnecte()) return null
  if (Notification.permission !== 'granted') { signaler(Notification.permission === 'denied' ? 'refuse' : estIOS() && !installee() ? 'installer-ios' : 'inactif', compteConnecte()); return null }
  const etat = await etatPush()
  const r = lireRattachement()
  // Déjà rattaché à ce compte : vérification au plus une fois toutes les 12 heures (l'abonnement peut changer côté téléphone).
  if (etat === 'actif' && r && Date.now() - Date.parse(r.le) < 12 * 3600_000) return null
  return synchroniserAppareil()
}
