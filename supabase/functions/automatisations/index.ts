// Maison Hafidat · fonction serveur « automatisations » (Supabase › Edge Functions, nom exact en minuscules)
// Appelée par la base (tâches planifiées et événements, protégée par un jeton généré dans la base)
// et par l'application (clé publique des notifications, notification d'essai, protégées par la connexion).
//
//   rappel_soir  20 h : rappel aux élèves qui n'ont pas renseigné leur suivi, les jours où leur programme actif prévoit du travail
//   alertes       9 h : élèves sans suivi depuis 2 jours ou plus (repos exclus) → notification à l'enseignante,
//                       et récapitulatif par e-mail à l'administration si la clé Brevo est configurée (facultatif)
//   envoyer-emails   : e-mails écrits dans l'administration (un par destinataire, prénom remplacé, pièces jointes)
//   evenement        : nouveau suivi → enseignante ; mot de l'enseignante ou fiche → élève ; message → autres membres ;
//                      notification → écran
//
// Secrets : SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase. BREVO_API_KEY est facultatif.
// Les clés des notifications (VAPID) sont générées au premier appel et gardées dans la base.

import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const APPLICATION = 'https://app.maisonhafidat.com'
const SEUIL_ALERTE = 2
const serveur = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })

type Ligne = { collection: string; cle: string; eleve: string | null; enseignante: string | null; donnees: any }
type Notif = { id: string; pour: { type: 'eleve' | 'enseignante'; id: string }; categorie: string; titre: string; detail?: string; lien?: string; action?: string; creeLe: string }

/* ---------- Dates (heure de Dakar = UTC) ---------- */
const aujourdhui = () => new Date().toISOString().slice(0, 10)
const ajouterJours = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const jourSemaine = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay()
const dateCourte = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/* ---------- Lecture ---------- */
async function lignes(collection: string, filtre?: (q: any) => any): Promise<Ligne[]> {
  const tout: Ligne[] = []
  for (let depuis = 0; ; depuis += 1000) {
    let q = serveur.from('enregistrements').select('collection, cle, eleve, enseignante, donnees').eq('collection', collection)
    if (filtre) q = filtre(q)
    const { data, error } = await q.range(depuis, depuis + 999)
    if (error) throw error
    tout.push(...(data as Ligne[]))
    if (!data || data.length < 1000) return tout
  }
}
const ligne = async (collection: string, cle: string) =>
  (await serveur.from('enregistrements').select('collection, cle, eleve, enseignante, donnees').eq('collection', collection).eq('cle', cle).maybeSingle()).data as Ligne | null

/* ---------- Programme actif, jours de repos et suivis manquants (même règle que l'application) ---------- */
// Un programme alternatif (adapté) couvre certaines dates ou est activé à la main : il remplace alors le programme
// habituel pour les tâches et les jours de repos. Un suivi n'est attendu que les jours où le programme actif prévoit du travail.
function programmeActif(prog: any, date: string) {
  if (!prog) return null
  const per = (prog.adapte?.periodes ?? []).find((x: any) => x.debut && x.fin && x.debut <= date && date <= x.fin) ?? prog.adapte?.manuel
  return per ? { ...prog, parametres: { ...prog.parametres, repos: per.repos ?? [] }, taches: per.taches ?? [] } : prog
}
function estRepos(prog: any, date: string) {
  const p = programmeActif(prog, date)
  return !!p && (p.parametres?.repos ?? []).includes(jourSemaine(date)) && !(p.taches ?? []).some((t: any) => t.date === date)
}
function prevoitTravail(prog: any, date: string) {
  const p = programmeActif(prog, date)
  return !!p && !estRepos(prog, date) && (p.taches ?? []).some((t: any) => t.date === date)
}
function joursManquants(suivis: Set<string>, prog: any, n = 7): string[] {
  const dernier = new Date().getUTCHours() >= 12 ? ajouterJours(aujourdhui(), -1) : ajouterJours(aujourdhui(), -2)
  const jours: string[] = []
  for (let k = 0; k < n; k++) {
    const d = ajouterJours(dernier, -k)
    if (!suivis.has(d) && prevoitTravail(prog, d)) jours.push(d)
  }
  return jours
}

/* ---------- Création des notifications (une seule fois par identifiant) ---------- */
async function notifier(n: Omit<Notif, 'creeLe'>) {
  const donnees: Notif = { ...n, creeLe: new Date().toISOString() }
  const { error } = await serveur.from('enregistrements').upsert({
    collection: 'notification', cle: n.id,
    eleve: n.pour.type === 'eleve' ? n.pour.id : null, enseignante: n.pour.type === 'enseignante' ? n.pour.id : null, donnees,
  }, { onConflict: 'collection,cle', ignoreDuplicates: true })
  if (error) console.error('notification', n.id, error.message)
}

/* ---------- Notifications sur l'écran ---------- */
async function clesVapid() {
  const { data } = await serveur.from('parametres_serveur').select('cle, valeur').in('cle', ['vapid_public', 'vapid_prive'])
  const m = Object.fromEntries((data ?? []).map((x: any) => [x.cle, x.valeur]))
  if (m.vapid_public && m.vapid_prive) return { publique: m.vapid_public as string, privee: m.vapid_prive as string }
  const k = webpush.generateVAPIDKeys()
  await serveur.from('parametres_serveur').upsert([{ cle: 'vapid_public', valeur: k.publicKey }, { cle: 'vapid_prive', valeur: k.privateKey }], { onConflict: 'cle', ignoreDuplicates: true })
  return clesVapid()
}

async function pousser(comptes: string[], contenu: { id: string; titre: string; detail?: string; lien?: string }) {
  if (!comptes.length) return 0
  const { data: appareils } = await serveur.from('abonnements_push').select('endpoint, cles').in('compte', comptes)
  if (!appareils?.length) return 0
  const v = await clesVapid()
  webpush.setVapidDetails('mailto:contact@maisonhafidat.com', v.publique, v.privee)
  let envoyes = 0
  for (const a of appareils as any[]) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: a.cles }, JSON.stringify(contenu), { TTL: 60 * 60 * 12 })
      envoyes++
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await serveur.from('abonnements_push').delete().eq('endpoint', a.endpoint) // appareil désinscrit
      else console.error('push', e?.statusCode, e?.body ?? String(e))
    }
  }
  return envoyes
}

const comptesDe = async (type: 'eleve' | 'enseignante', dossier: string) =>
  ((await serveur.from('comptes').select('id').eq('role', type).eq('dossier', dossier).eq('statut', 'actif')).data ?? []).map((c: any) => c.id as string)

/* ---------- Actions ---------- */

async function nomDePartie(p: string) {
  if (p === 'direction') return 'l’administration'
  const [type, id] = p.split(':')
  const l = await ligne(type === 'eleve' ? 'profil_eleve' : 'profil_enseignante', id)
  return type === 'eleve' ? (l?.donnees?.prenom ?? 'une élève') : `Moualima ${l?.donnees?.prenom ?? ''}`.trim()
}

async function evenement(collection: string, cle: string) {
  const l = await ligne(collection, cle)
  if (!l) return
  if (collection === 'notification') {
    const n = l.donnees as Notif
    await pousser(await comptesDe(n.pour.type, n.pour.id), { id: n.id, titre: n.titre, detail: n.detail, lien: n.lien })
    return
  }
  if (collection === 'message') {
    // Nouveau message : chaque autre membre (sauf la direction) est notifié. Seul le nom de l'expéditrice est affiché.
    const m = l.donnees as { conv: string; membres: string[]; de: string; nomGroupe?: string }
    const nom = await nomDePartie(m.de)
    for (const p of m.membres) {
      if (p === m.de || p === 'direction') continue
      const [type, id] = p.split(':') as ['eleve' | 'enseignante', string]
      const chez = m.conv.startsWith('groupe-') ? m.conv : m.de
      await notifier({ id: `message-${cle}-${id}`, pour: { type, id }, categorie: 'messages', titre: m.nomGroupe ? `Nouveau message dans « ${m.nomGroupe} »` : `Nouveau message de ${nom}`,
        lien: `/${type}/messages/${encodeURIComponent(chez)}`, action: 'Lire le message' })
    }
    return
  }
  const eleve = l.eleve!
  const profil = await ligne('profil_eleve', eleve)
  const prenom = profil?.donnees?.prenom ?? 'Une élève'
  if (collection === 'suivi' && profil?.enseignante) {
    const date = l.donnees.date
    await notifier({ id: `suivi-${eleve}-${date}`, pour: { type: 'enseignante', id: profil.enseignante }, categorie: 'suivis',
      titre: `${prenom} a renseigné son suivi du ${dateCourte(date)}.`, lien: `/enseignante/eleves/${eleve}/suivis`, action: 'Consulter le suivi' })
  }
  if (collection === 'suivi_commentaire') {
    const c = l.donnees
    await notifier({ id: `mot-${eleve}-${c.date}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs',
      titre: `${c.par} a commenté ton suivi du ${dateCourte(c.date)}.`, lien: '/eleve/suivi', action: 'Lire' })
  }
  if (collection === 'fiche') {
    await notifier({ id: `fiche-${cle}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs', titre: 'Ta fiche de suivi est disponible.',
      detail: `Cours du ${dateCourte(l.donnees.date)}`, lien: `/eleve/coran/fiches/${cle}`, action: 'Consulter ma fiche' })
  }
}

/** Élèves actives (compte activé), avec leur profil, leur programme et les dates de leurs suivis. */
async function elevesActives() {
  const { data: comptes } = await serveur.from('comptes').select('dossier').eq('role', 'eleve').eq('statut', 'actif')
  const ids = new Set((comptes ?? []).map((c: any) => c.dossier).filter(Boolean))
  const [profils, programmes, suivis] = await Promise.all([lignes('profil_eleve'), lignes('programme'), lignes('suivi')])
  const prog = new Map(programmes.map((p) => [p.cle, p.donnees]))
  const dates = new Map<string, Set<string>>()
  for (const s of suivis) { if (!dates.has(s.eleve!)) dates.set(s.eleve!, new Set()); dates.get(s.eleve!)!.add(s.donnees.date) }
  return profils.filter((p) => ids.has(p.cle)).map((p) => ({ id: p.cle, prenom: p.donnees.prenom as string, nom: p.donnees.nom as string, enseignante: p.enseignante, prog: prog.get(p.cle), suivis: dates.get(p.cle) ?? new Set<string>() }))
}

async function rappelSoir() {
  const auj = aujourdhui()
  let n = 0
  for (const e of await elevesActives()) {
    if (e.suivis.has(auj) || !prevoitTravail(e.prog, auj)) continue // déjà renseigné, jour de repos ou rien de prévu : aucun rappel
    await notifier({ id: `rappel-${e.id}-${auj}`, pour: { type: 'eleve', id: e.id }, categorie: 'rappels',
      titre: `${e.prenom}, pense à renseigner ton suivi du jour.`, detail: 'Il ne te prend qu’une minute, qu’Allah te facilite.', lien: '/eleve/suivi', action: 'Renseigner mon suivi' })
    n++
  }
  return { rappels: n }
}

async function alertes() {
  const aRelancer: { prenom: string; nom: string; jours: string[] }[] = []
  for (const e of await elevesActives()) {
    const jours = joursManquants(e.suivis, e.prog)
    if (jours.length < SEUIL_ALERTE) continue
    aRelancer.push({ prenom: e.prenom, nom: e.nom, jours })
    if (e.enseignante)
      await notifier({ id: `alerte-${e.id}-${jours[jours.length - 1]}`, pour: { type: 'enseignante', id: e.enseignante }, categorie: 'suivis',
        titre: `${e.prenom} n’a pas renseigné son suivi depuis ${jours.length} jours.`, detail: 'Jours de repos non comptés.', lien: `/enseignante/eleves/${e.id}/suivis`, action: 'Voir ses suivis' })
  }
  // Récapitulatif par e-mail à l'administration (facultatif : seulement si la clé Brevo est enregistrée dans Supabase).
  const cle = Deno.env.get('BREVO_API_KEY')
  if (cle && aRelancer.length) {
    const { data: admins } = await serveur.from('comptes').select('email').eq('role', 'admin').eq('statut', 'actif')
    const liste = aRelancer.map((x) => `<li><strong>${x.prenom} ${x.nom}</strong> : ${x.jours.length} jours sans suivi</li>`).join('')
    for (const a of admins ?? []) {
      await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: { 'api-key': cle, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Maison Hafidat', email: 'contact@maisonhafidat.com' }, to: [{ email: (a as any).email }],
          subject: `Suivis non renseignés : ${aRelancer.length} élève${aRelancer.length > 1 ? 's' : ''} à accompagner`,
          htmlContent: `<p>As salam aleyki,</p><p>Ces élèves n’ont pas renseigné leur suivi depuis ${SEUIL_ALERTE} jours ou plus (jours de repos non comptés) :</p><ul>${liste}</ul><p><a href="${APPLICATION}/admin/pedagogie?statut=non-renseigne">Ouvrir le suivi pédagogique</a></p>`,
        }),
      }).catch((e) => console.error('brevo', e))
    }
  }
  return { alertes: aRelancer.length }
}

/* ---------- E-mails écrits dans l'administration ---------- */

type Destinataire = { email: string; nom?: string; variables?: Record<string, string> }
const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

async function envoyerEmails(corps: { destinataires: Destinataire[]; objet: string; html: string; pieces?: { nom: string; ref: string }[] }) {
  const cle = Deno.env.get('BREVO_API_KEY')
  if (!cle) return { statut: 503, corps: { erreur: 'cle-brevo' } }
  const destinataires = (corps.destinataires ?? []).filter((d) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email ?? '')).slice(0, 300)
  if (!destinataires.length || !corps.objet?.trim()) return { statut: 400, corps: { erreur: 'vide' } }
  // Pièces jointes : lues dans le stockage privé (10 Mo au total au maximum).
  const pieces: { name: string; content: string }[] = []
  let total = 0
  for (const p of corps.pieces ?? []) {
    if (!p.ref?.startsWith('sb:')) continue
    const { data } = await serveur.storage.from('fichiers').download(p.ref.slice(3))
    if (!data) continue
    const octets = new Uint8Array(await data.arrayBuffer())
    total += octets.length
    if (total > 10 * 1024 * 1024) return { statut: 400, corps: { erreur: 'pieces-trop-lourdes' } }
    let bin = ''; for (let i = 0; i < octets.length; i += 0x8000) bin += String.fromCharCode(...octets.subarray(i, i + 0x8000))
    pieces.push({ name: p.nom, content: btoa(bin) })
  }
  const remplacer = (t: string, v: Record<string, string> = {}, html = false) =>
    t.replace(/\{(prenom|nom|enseignante|formule|date)\}/g, (_, k) => { const x = k === 'date' ? new Date().toLocaleDateString('fr-FR', { timeZone: 'UTC' }) : v[k] ?? ''; return html ? echapper(x) : x })
  let envoyes = 0; const echecs: string[] = []
  for (const d of destinataires) {
    const rep = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': cle, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Maison Hafidat', email: 'contact@maisonhafidat.com' }, replyTo: { email: 'contact@maisonhafidat.com', name: 'Maison Hafidat' },
        to: [{ email: d.email, ...(d.nom ? { name: d.nom } : {}) }],
        subject: remplacer(corps.objet, d.variables),
        htmlContent: `<div style="font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#2b1d17">${remplacer(corps.html, d.variables, true)}</div><p style="font-family:Georgia,serif;font-size:13px;color:#7a6a5e;margin-top:28px">Maison Hafidat · <a href="${APPLICATION}" style="color:#6e2633">app.maisonhafidat.com</a></p>`,
        ...(pieces.length ? { attachment: pieces } : {}),
      }),
    }).catch(() => null)
    if (rep?.ok) envoyes++; else echecs.push(d.email)
  }
  return { statut: 200, corps: { envoyes, echecs } }
}

/* ---------- Point d'entrée ---------- */

const ORIGINES = [APPLICATION, 'http://localhost:5173', 'http://localhost:4173']
Deno.serve(async (req) => {
  const origine = req.headers.get('origin') ?? ''
  const entetes = { 'Access-Control-Allow-Origin': ORIGINES.includes(origine) ? origine : APPLICATION, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' }
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes })
  const repondre = (statut: number, corps: unknown) => new Response(JSON.stringify(corps), { status: statut, headers: { ...entetes, 'Content-Type': 'application/json' } })
  try {
    const corps = await req.json().catch(() => ({}))
    const jeton = req.headers.get('x-jeton')

    // Appels de la base (tâches planifiées et événements)
    if (jeton) {
      const { data } = await serveur.from('parametres_serveur').select('valeur').eq('cle', 'jeton_automatisations').maybeSingle()
      if (!data || data.valeur !== jeton) return repondre(403, { erreur: 'jeton' })
      if (corps.action === 'rappel_soir') return repondre(200, await rappelSoir())
      if (corps.action === 'alertes') return repondre(200, await alertes())
      if (corps.action === 'evenement') { await evenement(corps.collection, corps.cle); return repondre(200, { ok: true }) }
      return repondre(400, { erreur: 'action' })
    }

    // Appels de l'application (personne connectée)
    const { data: auth } = await serveur.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''))
    if (!auth?.user) return repondre(401, { erreur: 'non-connecte' })
    if (corps.action === 'cle-publique') return repondre(200, { cle: (await clesVapid()).publique })
    if (corps.action === 'envoyer-emails') {
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      const r = await envoyerEmails(corps)
      return repondre(r.statut, r.corps)
    }
    if (corps.action === 'essai') {
      const n = await pousser([auth.user.id], { id: 'essai', titre: 'Maison Hafidat', detail: 'Les notifications sont bien activées sur cet appareil.', lien: '/' })
      return repondre(200, { envoyes: n })
    }
    return repondre(400, { erreur: 'action' })
  } catch (e) {
    console.error(e)
    return repondre(500, { erreur: String(e) })
  }
})
