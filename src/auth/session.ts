// Session réelle : qui est connectée, avec quel rôle (table « comptes » de Supabase).
// Les comptes sont créés par la fonction serveur « inviter », appelée depuis l'administration.

import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import { authConfiguree, supabase } from './client'

export type Role = 'eleve' | 'enseignante' | 'admin'
export type StatutCompte = 'invite' | 'actif' | 'suspendu'
export interface Compte { id: string; email: string; role: Role; prenom: string | null; nom: string | null; dossier: string | null; statut: StatutCompte; invite_le: string | null; active_le: string | null }
interface Etat { pret: boolean; session: Session | null; compte: Compte | null; donneesPretes: boolean }

let etat: Etat = { pret: !authConfiguree, session: null, compte: null, donneesPretes: !authConfiguree }
const abonnes = new Set<() => void>()
const publier = (e: Partial<Etat>) => { etat = { ...etat, ...e }; abonnes.forEach((f) => f()) }
let demarre = false
let generation = 0 // change à chaque déconnexion : une lecture lancée avant est ignorée

async function lireCompte(id: string): Promise<Compte | null> {
  const { data } = await supabase().from('comptes').select('*').eq('id', id).maybeSingle()
  return (data as Compte | null) ?? null
}

function demarrer() {
  if (demarre || !authConfiguree) return
  demarre = true
  supabase().auth.onAuthStateChange((evt, session) => {
    if (evt === 'PASSWORD_RECOVERY') return
    const avant = etat.session?.user.id
    if (!session) { generation++; return publier({ pret: true, session: null, compte: null }) }
    if (session.user.id === avant && etat.compte) return publier({ session })
    // Lecture différée : Supabase déconseille d'appeler l'API à l'intérieur de ce rappel.
    const g = generation
    setTimeout(async () => { const compte = await lireCompte(session.user.id); if (g === generation) publier({ pret: true, session, compte }) }, 0)
  })
}

/** Lecture directe (hors composant) de la session en cours. */
export const lireSession = () => etat
/** Signale que les données partagées ont été chargées depuis Supabase (voir donnees/synchro.ts). */
export const marquerDonneesPretes = () => publier({ donneesPretes: true })

/** Dossier de la personne connectée (ex. « salma-idrissi »). En démonstration : la personne fictive indiquée. */
export const moiId = (demo: string) => (authConfiguree ? etat.compte?.dossier ?? '' : demo)

export function useSession(): Etat {
  demarrer()
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, () => etat)
}

export const espaceDe = (role: Role) => (role === 'admin' ? '/admin' : role === 'enseignante' ? '/enseignante' : '/eleve')

export type ResultatConnexion = { ok: true; espace: string } | { ok: false; message: string }

export async function seConnecter(email: string, motDePasse: string): Promise<ResultatConnexion> {
  const sb = supabase()
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: motDePasse })
  if (error) {
    const m = `${error.code ?? ''} ${error.message}`.toLowerCase()
    if (m.includes('banned')) return { ok: false, message: 'Votre accès est suspendu. Contactez l’administration de Maison Hafidat.' }
    if (m.includes('not confirmed')) return { ok: false, message: 'Votre compte n’est pas encore activé. Ouvrez le lien d’invitation reçu par e-mail.' }
    if (error.status === 429 || m.includes('rate')) return { ok: false, message: 'Trop de tentatives. Patientez quelques minutes avant de réessayer.' }
    if (m.includes('fetch') || m.includes('network')) return { ok: false, message: 'Connexion impossible. Vérifiez votre accès à internet puis réessayez.' }
    return { ok: false, message: 'Adresse e-mail ou mot de passe incorrect.' }
  }
  const compte = await lireCompte(data.user.id)
  if (!compte || compte.statut === 'suspendu') {
    await sb.auth.signOut()
    return { ok: false, message: compte ? 'Votre accès est suspendu. Contactez l’administration de Maison Hafidat.' : 'Ce compte n’est pas encore relié à Maison Hafidat. Contactez l’administration.' }
  }
  if (compte.statut === 'invite') await sb.rpc('activer_mon_compte')
  publier({ pret: true, session: data.session, compte: { ...compte, statut: 'actif' } })
  return { ok: true, espace: espaceDe(compte.role) }
}

export async function seDeconnecter() {
  generation++
  // Session pas encore relue (déconnexion demandée dès l'ouverture) : on la lit, pour détacher l'appareil.
  const avait = !!etat.session || (authConfiguree && !!(await supabase().auth.getSession().catch(() => null))?.data.session)
  // L'appareil cesse de recevoir les notifications de ce compte (avant de perdre la session qui l'autorise).
  if (avait && authConfiguree) await import('../notifs/push').then((m) => m.detacherAppareil()).catch(() => null)
  publier({ pret: true, session: null, compte: null })
  if (authConfiguree) await supabase().auth.signOut()
  // Rechargement complet : aucune donnée de la personne précédente ne reste en mémoire sur l'appareil.
  if (avait) window.location.replace('/')
}

/* ---------- Administration : comptes réels ---------- */

let comptes: Record<string, Compte> = {}
const abonnesComptes = new Set<() => void>()
let comptesCharges = false

/** Recharge la liste des comptes (lisible par l'administration seulement, règle RLS). */
export async function chargerComptes() {
  if (!authConfiguree) return
  const { data } = await supabase().from('comptes').select('*')
  comptes = Object.fromEntries(((data as Compte[] | null) ?? []).map((c) => [c.email.toLowerCase(), c]))
  comptesCharges = true
  abonnesComptes.forEach((f) => f())
}

/** Comptes réels indexés par adresse e-mail. */
export function useComptes(): Record<string, Compte> {
  if (!comptesCharges) { comptesCharges = true; void chargerComptes() }
  return useSyncExternalStore((f) => { abonnesComptes.add(f); return () => abonnesComptes.delete(f) }, () => comptes)
}

const ERREURS: Record<string, string> = {
  'deja-actif': 'Ce compte est déjà activé : la personne peut se connecter (ou utiliser « Mot de passe oublié ? »).',
  'reserve-admin': 'Seule l’administration peut envoyer des invitations.',
  'non-connecte': 'Votre session a expiré. Reconnectez-vous.',
  email: 'Adresse e-mail invalide.',
  introuvable: 'Aucun compte n’existe encore pour cette adresse.',
  'soi-meme': 'Vous ne pouvez pas suspendre votre propre accès.',
}

const enCours = new Map<string, Promise<{ ok: boolean; message?: string; enAttente?: boolean }>>()

/**
 * Appelle la fonction serveur « Inviter » (Edge Function Supabase, qui détient la clé secrète).
 * Si la réponse du serveur ne revient pas (coupure, délai, serveur saturé) alors que l'action a pu réussir,
 * on relit l'état réel du compte au lieu d'afficher une fausse erreur. Un deuxième clic pendant l'envoi est ignoré.
 */
export function actionCompte(corps: { action: 'inviter' | 'suspendre' | 'reactiver'; email: string; role?: Role; prenom?: string; nom?: string; dossier?: string }) {
  const cle = `${corps.action}:${corps.email.trim().toLowerCase()}`
  const deja = enCours.get(cle)
  if (deja) return deja
  const p = executerAction(corps).finally(() => enCours.delete(cle))
  enCours.set(cle, p)
  return p
}

async function executerAction(corps: { action: 'inviter' | 'suspendre' | 'reactiver'; email: string; role?: Role; prenom?: string; nom?: string; dossier?: string }): Promise<{ ok: boolean; message?: string; enAttente?: boolean }> {
  if (!authConfiguree) return { ok: false, message: 'Le service de comptes n’est pas configuré.' }
  const email = corps.email.trim().toLowerCase()
  const debut = Date.now()
  const { data, error } = await supabase().functions.invoke('Inviter', { body: corps })
  if (!error) { await chargerComptes(); return { ok: true, message: (data as { message?: string })?.message } }

  let code = ''
  try { code = (await (error as { context?: Response }).context?.clone().json())?.erreur ?? '' } catch { /* réponse illisible */ }
  if (code) {
    if (/rate limit/i.test(code)) return { ok: false, message: 'Trop d’e-mails envoyés en peu de temps. Réessayez dans une heure.' }
    return { ok: false, message: ERREURS[code] ?? `Envoi impossible : ${code}` }
  }
  // Réponse perdue : on vérifie dans la base ce qui s'est réellement passé.
  await new Promise((r) => setTimeout(r, 1500))
  await chargerComptes()
  const c = comptes[email]
  const recent = (iso: string | null) => !!iso && new Date(iso).getTime() >= debut - 60_000
  if (corps.action === 'inviter' && c && (recent(c.invite_le) || c.statut === 'actif'))
    return { ok: true, message: c.statut === 'actif' ? 'Le compte est relié à cette fiche.' : `Invitation envoyée à ${email}.` }
  if (corps.action === 'suspendre' && c?.statut === 'suspendu') return { ok: true }
  if (corps.action === 'reactiver' && c && c.statut !== 'suspendu') return { ok: true }
  return { ok: false, enAttente: true, message: 'La réponse du serveur n’est pas encore arrivée. L’action a peut-être abouti : vérifiez le statut dans un instant avant de recommencer.' }
}
