// Maison Hafidat · fonction serveur « Inviter » (nom exact, avec majuscule) (Supabase › Edge Functions)
// Réservée à l'administration : envoie l'invitation (e-mail Brevo via Supabase), suspend ou réactive un accès.
// La clé secrète SUPABASE_SERVICE_ROLE_KEY est fournie automatiquement par Supabase : elle ne quitte jamais le serveur.

import { createClient } from 'npm:@supabase/supabase-js@2'

const APPLICATION = 'https://app.maisonhafidat.com'
const ORIGINES = [APPLICATION, 'http://localhost:5173', 'http://localhost:4173']
const ROLES = ['eleve', 'enseignante', 'admin']

Deno.serve(async (req) => {
  const origine = req.headers.get('origin') ?? ''
  const entetes = {
    'Access-Control-Allow-Origin': ORIGINES.includes(origine) ? origine : APPLICATION,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes })
  const repondre = (statut: number, corps: Record<string, unknown>) =>
    new Response(JSON.stringify(corps), { status: statut, headers: { ...entetes, 'Content-Type': 'application/json' } })

  try {
    const serveur = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    // 1. Qui appelle ? Il faut une administratrice connectée et active.
    const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: auth } = await serveur.auth.getUser(jeton)
    if (!auth?.user) return repondre(401, { erreur: 'non-connecte' })
    const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
    if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })

    const corps = await req.json().catch(() => ({}))
    const email = String(corps.email ?? '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return repondre(400, { erreur: 'email' })
    const { data: existant } = await serveur.from('comptes').select('id, statut, active_le').eq('email', email).maybeSingle()

    // 2. Inviter (ou renvoyer l'invitation)
    if (corps.action === 'inviter') {
      const role = String(corps.role ?? '')
      if (!ROLES.includes(role)) return repondre(400, { erreur: 'role' })
      const fiche = { email, role, prenom: corps.prenom ?? null, nom: corps.nom ?? null, dossier: corps.dossier ?? null, invite_par: auth.user.id }
      // Compte déjà activé : pas de nouvel e-mail, on le relie simplement à cette fiche.
      if (existant?.statut === 'actif') {
        await serveur.from('comptes').update({ role, prenom: fiche.prenom, nom: fiche.nom, dossier: fiche.dossier }).eq('id', existant.id)
        return repondre(200, { ok: true, message: 'Ce compte était déjà activé : il est maintenant relié à cette fiche. La personne peut se connecter.' })
      }

      const { data, error } = await serveur.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${APPLICATION}/nouveau-mot-de-passe`,
        data: { prenom: corps.prenom ?? '' },
      })
      if (error) {
        // Adresse déjà inscrite dans Supabase (compte créé avant) : on la relie simplement à Maison Hafidat.
        if ((error as { code?: string }).code === 'email_exists' || /already been registered/i.test(error.message)) {
          const { data: id } = await serveur.rpc('id_utilisateur', { adresse: email })
          if (!id) return repondre(400, { erreur: error.message })
          await serveur.from('comptes').upsert({ id, ...fiche, statut: 'actif', active_le: new Date().toISOString() })
          return repondre(200, { ok: true, message: 'Cette adresse avait déjà un compte : il est maintenant relié. La personne peut se connecter ou utiliser « Mot de passe oublié ? ».' })
        }
        return repondre(400, { erreur: error.message })
      }
      await serveur.from('comptes').upsert({ id: data.user.id, ...fiche, statut: 'invite', invite_le: new Date().toISOString() })
      return repondre(200, { ok: true, message: `Invitation envoyée à ${email}.` })
    }

    // 3. Suspendre ou réactiver l'accès (les données sont conservées)
    if (corps.action === 'suspendre' || corps.action === 'reactiver') {
      if (!existant) return repondre(404, { erreur: 'introuvable' })
      if (existant.id === auth.user.id) return repondre(400, { erreur: 'soi-meme' })
      const suspendre = corps.action === 'suspendre'
      const { error } = await serveur.auth.admin.updateUserById(existant.id, { ban_duration: suspendre ? '876000h' : 'none' })
      if (error) return repondre(400, { erreur: error.message })
      await serveur.from('comptes').update({ statut: suspendre ? 'suspendu' : existant.active_le ? 'actif' : 'invite' }).eq('id', existant.id)
      return repondre(200, { ok: true })
    }

    return repondre(400, { erreur: 'action' })
  } catch (e) {
    return repondre(500, { erreur: String(e) })
  }
})
