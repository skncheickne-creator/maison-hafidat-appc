// Connexion à Supabase Auth (comptes, e-mails de réinitialisation et d'invitation envoyés par Brevo).
// Seules l'adresse du projet et la clé publique (« publishable » / « anon ») sont dans l'application :
// elles sont faites pour être visibles dans le navigateur, les données restant protégées par les règles RLS.
// La clé secrète (« service_role » / « secret ») ne doit jamais apparaître ici.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const URL_PROJET = import.meta.env.VITE_SUPABASE_URL as string | undefined
const CLE_PUBLIQUE = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Vrai quand l'application connaît son projet Supabase. Sinon, les écrans gardent leur comportement de démonstration. */
export const authConfiguree = !!URL_PROJET && !!CLE_PUBLIQUE

/** Adresse et clé publique du projet (publiques par nature), pour les appels directs du diagnostic. */
export const PROJET = { url: URL_PROJET ?? '', cle: CLE_PUBLIQUE ?? '' }

let client: SupabaseClient | null = null

/** Client créé à la première utilisation, pour qu'il lise le lien reçu par e-mail au bon moment. */
export function supabase(): SupabaseClient {
  if (!authConfiguree) throw new Error('Supabase non configuré')
  client ??= createClient(URL_PROJET!, CLE_PUBLIQUE!, {
    auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
  })
  return client
}

/** Adresse de la page où l'on choisit son mot de passe (réinitialisation et invitation). */
export const PAGE_MOT_DE_PASSE = '/nouveau-mot-de-passe'

/**
 * Les liens d'invitation envoyés depuis le tableau de bord Supabase arrivent sur l'accueil de l'application
 * (« Site URL »). On les redirige vers la page du mot de passe avant tout affichage.
 */
export function redirigerLienRecu() {
  const { pathname, hash, search } = window.location
  const recu = /(^|[#&])(type=(invite|recovery|signup|magiclink)|error_code=)/.test(hash) || /[?&]error_code=/.test(search)
  if (recu && pathname !== PAGE_MOT_DE_PASSE) window.history.replaceState(null, '', PAGE_MOT_DE_PASSE + search + hash)
}

/** Messages d'erreur Supabase traduits pour les utilisatrices. */
export function messageErreur(e: { message?: string; code?: string; status?: number } | null | undefined): string {
  const m = `${e?.code ?? ''} ${e?.message ?? ''}`.toLowerCase()
  if (m.includes('rate') || e?.status === 429) return 'Trop de demandes en peu de temps. Patientez quelques minutes avant de réessayer.'
  if (m.includes('same_password') || m.includes('different from the old')) return 'Choisissez un mot de passe différent de l’ancien.'
  if (m.includes('weak') || m.includes('at least')) return 'Ce mot de passe est trop simple. Allongez-le ou ajoutez des chiffres.'
  if (m.includes('expired') || m.includes('invalid') || m.includes('otp')) return 'Ce lien n’est plus valable. Demandez-en un nouveau.'
  if (m.includes('fetch') || m.includes('network')) return 'Connexion impossible. Vérifiez votre accès à internet puis réessayez.'
  return 'Une erreur est survenue. Réessayez dans un instant.'
}
