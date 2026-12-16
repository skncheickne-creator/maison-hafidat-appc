// Maison Hafidat · fonction serveur « automatisations » (Supabase › Edge Functions, nom exact en minuscules)
// Appelée par la base (tâches planifiées et événements, protégée par un jeton généré dans la base)
// et par l'application (clé publique des notifications, notification d'essai, protégées par la connexion).
//
//   rappel_soir  20 h : rappel aux élèves qui n'ont pas renseigné leur suivi, les jours où leur programme actif prévoit du travail
//   alertes       9 h : élèves sans suivi depuis 2 jours ou plus (repos exclus) → notification à l'enseignante,
//                       et récapitulatif par e-mail à l'administration si la clé Brevo est configurée (facultatif)
//   envoyer-emails   : e-mails écrits dans l'administration (un par destinataire, prénom remplacé, pièces jointes)
//   paiements     8 h : rappel avant échéance, demande de paiement, relances, alerte à l'administration (une fois par étape)
//   campagnes     toutes les 15 min (et à la demande de l'administration) : notifications personnalisées programmées
//   rappel_cours  toutes les 30 min : « ton cours commence dans une heure » à l'élève et à son enseignante
//   rediger          : assistant de rédaction de l'administration (clé ANTHROPIC_API_KEY, facultative)
//   evenement        : nouveau suivi → enseignante ; mot de l'enseignante ou fiche → élève ; message → autres membres ;
//                      cours reporté, annulé, rattrapage prévu, lien changé → élève (et enseignante si l'administration agit) ;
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
type Notif = { id: string; pour: { type: 'eleve' | 'enseignante'; id: string }; categorie: string; titre: string; detail?: string; lien?: string; action?: string; creeLe: string; image?: string; couleur?: string }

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

/* ---------- Planning des cours (même calcul que l'application) ---------- */
function decalage(fuseau: string, instant: number) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(instant)).map((x) => [x.type, x.value]))
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - instant) / 60000
  } catch { return 0 }
}
function instantMural(date: string, heure: string, fuseau: string) {
  const [a, m, j] = date.split('-').map(Number); const [h, mi] = heure.split(':').map(Number)
  const brut = Date.UTC(a, m - 1, j, h, mi)
  let t = brut - decalage(fuseau, brut) * 60000
  t = brut - decalage(fuseau, t) * 60000
  return new Date(t).toISOString()
}
const jourIso = (d: string) => { const j = jourSemaine(d); return j === 0 ? 7 : j }
/** Séances (calculées et enregistrées) qui commencent entre deux instants. */
async function seancesEntre(de: number, a: number) {
  const [creneaux, enregistrees] = await Promise.all([lignes('creneau'), lignes('seance')])
  const out = new Map<string, any>()
  for (const { donnees: c } of creneaux) {
    if (!c.actif) continue
    for (let j = ajouterJours(new Date(de).toISOString().slice(0, 10), -1); j <= ajouterJours(new Date(a).toISOString().slice(0, 10), 1); j = ajouterJours(j, 1)) {
      if (jourIso(j) !== c.jour || j < c.debut || (c.fin && j > c.fin)) continue
      out.set(`${c.id}:${j}`, { id: `${c.id}:${j}`, eleve: c.eleve, debut: instantMural(j, c.heure, c.fuseau), duree: c.duree, lien: c.lien, statut: 'prevu' })
    }
  }
  for (const { donnees: x } of enregistrees) out.set(x.id, x)
  return [...out.values()].filter((x) => { const t = new Date(x.debut).getTime(); return t > de && t <= a })
}
const titreMoualima = async (eleve: string) => {
  const p = await ligne('profil_eleve', eleve)
  const e = p?.enseignante ? await ligne('profil_enseignante', p.enseignante) : null
  return { prenom: p?.donnees?.prenom ?? 'Ton élève', enseignante: p?.enseignante ?? null, moualima: e ? `Moualima ${e.donnees?.prenom}` : 'ton enseignante' }
}

async function rappelCours() {
  const maintenant = Date.now()
  let n = 0
  for (const s of await seancesEntre(maintenant + 45 * 60000, maintenant + 75 * 60000)) {
    if (s.statut !== 'prevu') continue
    const qui = await titreMoualima(s.eleve)
    await notifier({ id: `cours-${s.id}-eleve`, pour: { type: 'eleve', id: s.eleve }, categorie: 'rappels', titre: `Ton cours avec ${qui.moualima} commence dans une heure.`,
      detail: s.lien ? 'Le lien de connexion est sur ta page d’accueil.' : undefined, lien: '/eleve', action: 'Voir mon cours' })
    if (qui.enseignante) await notifier({ id: `cours-${s.id}-enseignante`, pour: { type: 'enseignante', id: qui.enseignante }, categorie: 'rappels',
      titre: `Cours avec ${qui.prenom} dans une heure.`, lien: '/enseignante/planning', action: 'Voir mon planning' })
    n++
  }
  return { rappels: n }
}

/* ---------- Notifications personnalisées (campagnes) ---------- */
const PAGES: Record<string, { eleve: string; enseignante: string }> = {
  accueil: { eleve: '/eleve', enseignante: '/enseignante' }, suivi: { eleve: '/eleve/suivi', enseignante: '/enseignante/eleves' },
  coran: { eleve: '/eleve/coran', enseignante: '/enseignante/eleves' }, cours: { eleve: '/eleve/coran?onglet=cours', enseignante: '/enseignante/planning' },
  ressources: { eleve: '/eleve/ressources', enseignante: '/enseignante' }, messages: { eleve: '/eleve/messages', enseignante: '/enseignante/messages' },
  profil: { eleve: '/eleve/profil', enseignante: '/enseignante/profil' }, planning: { eleve: '/eleve/coran?onglet=cours', enseignante: '/enseignante/planning' },
}
const COULEURS: Record<string, string> = { bordeaux: '#6E2633', olive: '#5E6B3A', ardoise: '#3F5A6B', or: '#A3803F' }
/** Date (AAAA-MM-JJ) et jour de la semaine (1 = lundi) d'un instant dans un fuseau. */
function dateDans(fuseau: string, t: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]))
  const d = `${p.year}-${p.month}-${p.day}`
  return { d, jour: jourIso(d), jourDuMois: Number(p.day) }
}
/** Occurrence due maintenant (clé et instant), ou rien. Fenêtre de rattrapage : 6 heures. */
function occurrenceDue(c: any, maintenant: number): { cle: string } | null {
  const f = c.fuseau || 'Europe/Paris'
  if (c.frequence === 'maintenant') return { cle: 'maintenant-' + (c.majLe ?? '') }
  if (c.frequence === 'une-fois') {
    const t = new Date(instantMural(c.date, c.heure, f)).getTime()
    return maintenant >= t && maintenant - t < 6 * 3600_000 ? { cle: 'une-fois-' + c.date + '-' + c.heure } : null
  }
  for (const decalageJours of [0, -1]) { // aujourd'hui, ou hier soir si l'heure vient de passer minuit
    const { d, jour, jourDuMois } = dateDans(f, maintenant + decalageJours * 86400_000)
    if ((c.date && d < c.date) || (c.fin && d > c.fin)) continue
    if (c.frequence === 'hebdomadaire' && !(c.jours ?? []).includes(jour)) continue
    if (c.frequence === 'mensuelle' && jourDuMois !== (c.jourDuMois ?? 1)) continue
    const t = new Date(instantMural(d, c.heure, f)).getTime()
    if (maintenant >= t && maintenant - t < 6 * 3600_000) return { cle: d }
  }
  return null
}
async function resoudreCible(c: any): Promise<{ eleves: string[]; enseignantes: string[] }> {
  const { data: comptes } = await serveur.from('comptes').select('role, dossier, statut').eq('statut', 'actif')
  const eleves = (comptes ?? []).filter((x: any) => x.role === 'eleve' && x.dossier).map((x: any) => x.dossier as string)
  const ens = (comptes ?? []).filter((x: any) => x.role === 'enseignante' && x.dossier).map((x: any) => x.dossier as string)
  const actifsE = new Set(eleves), actifsT = new Set(ens)
  const cible = c.cible ?? {}
  switch (cible.type) {
    case 'toutes-eleves': return { eleves, enseignantes: [] }
    case 'toutes-enseignantes': return { eleves: [], enseignantes: ens }
    case 'institut': return { eleves, enseignantes: ens }
    case 'eleves-enseignante': {
      const profils = await lignes('profil_eleve')
      return { eleves: profils.filter((p) => p.enseignante === cible.id && actifsE.has(p.cle)).map((p) => p.cle), enseignantes: [] }
    }
    case 'formule': {
      const abos = await lignes('abonnement')
      return { eleves: abos.filter((a) => a.donnees?.formule === cible.formule && actifsE.has(a.cle)).map((a) => a.cle), enseignantes: [] }
    }
    default: return { eleves: (c.destinataires?.eleves ?? []).filter((x: string) => actifsE.has(x)), enseignantes: (c.destinataires?.enseignantes ?? []).filter((x: string) => actifsT.has(x)) }
  }
}
async function remplitCondition(condition: string, eleve: string, jour: string) {
  if (!condition || condition === 'aucune') return true
  if (condition === 'jour-de-travail' || condition === 'suivi-non-renseigne') {
    const prog = (await ligne('programme', eleve))?.donnees
    if (!prevoitTravail(prog, jour)) return false
    if (condition === 'jour-de-travail') return true
    const suivis = await lignes('suivi', (q) => q.eq('eleve', eleve))
    return !suivis.some((s) => s.donnees?.date === jour)
  }
  const debut = new Date(jour + 'T00:00:00Z').getTime() - 12 * 3600_000
  const cours = (await seancesEntre(debut, debut + 36 * 3600_000)).filter((s) => s.eleve === eleve && s.statut === 'prevu' && new Date(s.debut).toISOString().slice(0, 10) === jour)
  return condition === 'cours-aujourdhui' ? cours.length > 0 : cours.length === 0
}

async function campagnes() {
  const maintenant = Date.now()
  let envoyees = 0
  const envois = new Set((await lignes('campagne_envoi')).map((e) => e.cle))
  for (const { donnees: c } of await lignes('campagne_notif')) {
    if (!c?.actif || c.modele) continue
    const occ = occurrenceDue(c, maintenant)
    if (!occ) continue
    const cleEnvoi = `${c.id}:${occ.cle}`
    if (envois.has(cleEnvoi)) continue
    // On réserve l'envoi d'abord : deux traitements simultanés n'enverront pas deux fois.
    const { error: dejaPris } = await serveur.from('enregistrements').insert({ collection: 'campagne_envoi', cle: cleEnvoi, donnees: { id: cleEnvoi, campagne: c.id, le: new Date().toISOString(), nombre: 0, statut: 'envoye' } })
    if (dejaPris) continue
    let n = 0
    try {
      const dest = await resoudreCible(c)
      const jour = dateDans(c.fuseau || 'Europe/Paris', maintenant).d
      const qui = [...dest.eleves.map((id) => ({ type: 'eleve' as const, id })), ...dest.enseignantes.map((id) => ({ type: 'enseignante' as const, id }))]
      for (const q of qui) {
        if (q.type === 'eleve' && !(await remplitCondition(c.condition, q.id, jour))) continue
        const p = await ligne(q.type === 'eleve' ? 'profil_eleve' : 'profil_enseignante', q.id)
        const prenom = p?.donnees?.prenom ?? ''
        const perso = (t: string) => String(t ?? '').replace(/\{prenom\}/g, prenom).replace(/\s+,/g, ',').trim()
        await notifier({ id: `campagne-${cleEnvoi}-${q.id}`, pour: q, categorie: 'institut', titre: perso(c.titre), detail: perso(c.contenu),
          lien: (PAGES[c.page] ?? PAGES.accueil)[q.type], action: c.bouton || 'Ouvrir', image: c.illustration && c.illustration !== 'aucune' ? `/notifications/${c.illustration}.png` : undefined, couleur: COULEURS[c.couleur] })
        n++
      }
      await serveur.from('enregistrements').update({ donnees: { id: cleEnvoi, campagne: c.id, le: new Date().toISOString(), nombre: n, statut: n ? 'envoye' : 'aucun-destinataire' } }).eq('collection', 'campagne_envoi').eq('cle', cleEnvoi)
      // Un envoi « maintenant » ne part qu'une fois : la notification est ensuite suspendue.
      if (c.frequence === 'maintenant') await serveur.from('enregistrements').update({ donnees: { ...c, actif: false } }).eq('collection', 'campagne_notif').eq('cle', c.id)
    } catch (e) {
      await serveur.from('enregistrements').update({ donnees: { id: cleEnvoi, campagne: c.id, le: new Date().toISOString(), nombre: n, statut: 'erreur', detail: String(e).slice(0, 200) } }).eq('collection', 'campagne_envoi').eq('cle', cleEnvoi)
    }
    envoyees += n
  }
  return { envoyees }
}

/* ---------- Suivi automatique des paiements ---------- */
const ecart = (de: string, a: string) => Math.round((new Date(a + 'T12:00:00Z').getTime() - new Date(de + 'T12:00:00Z').getTime()) / 86400_000)
const dateLongueFr = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

async function emailA(email: string, objet: string, texte: string) {
  const cle = Deno.env.get('BREVO_API_KEY'); if (!cle || !email) return false
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': cle, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: 'Maison Hafidat', email: 'contact@maisonhafidat.com' }, to: [{ email }], subject: objet,
      htmlContent: `<div style="font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#2b1d17"><p>${echapper(texte)}</p></div><p style="font-family:Georgia,serif;font-size:13px;color:#7a6a5e;margin-top:28px">Maison Hafidat · <a href="${APPLICATION}" style="color:#6e2633">app.maisonhafidat.com</a></p>` }) }).catch(() => null)
  return !!r?.ok
}

async function paiements() {
  const reglage = (await ligne('reglage', 'relances-paiement'))?.donnees
  if (!reglage?.actif) return { relances: 0, inactif: true }
  const auj = aujourdhui()
  const [abos, formules, dossiers, profils] = await Promise.all([lignes('abonnement'), lignes('formule'), lignes('dossier_eleve'), lignes('profil_eleve')])
  const { data: comptes } = await serveur.from('comptes').select('dossier, email, statut').eq('role', 'eleve')
  const actifs = new Map<string, string>((comptes ?? []).filter((c: any) => c.statut === 'actif' && c.dossier).map((c: any) => [c.dossier as string, c.email as string]))
  const statutDossier = new Map(dossiers.map((x) => [x.cle, x.donnees?.statut]))
  const prenoms = new Map(profils.map((p) => [p.cle, p.donnees?.prenom ?? '']))
  const tarifs: Record<string, any> = Object.fromEntries(formules.map((f) => [f.cle, f.donnees]))
  let n = 0; const retards: string[] = []
  for (const { cle: eleve, donnees: a } of abos) {
    if (!a?.renouvellement || !actifs.has(eleve) || a.relancesSuspendues || (a.statut === 'À jour' && ecart(auj, a.renouvellement) > reglage.joursAvant)) continue
    if (['ancienne', 'suspendue'].includes(statutDossier.get(eleve))) continue
    const jours = ecart(a.renouvellement, auj) // > 0 : échéance dépassée
    const montantBrut = tarifs[a.formule]?.tarifs?.[a.periodicite] ?? tarifs[a.formule]?.tarif
    const v: Record<string, string> = { prenom: prenoms.get(eleve) ?? '', formule: a.formule ?? '', montant: montantBrut ? `${Number(montantBrut).toLocaleString('fr-FR')} €` : 'le montant de ton abonnement', echeance: dateLongueFr(a.renouvellement) }
    const remplir = (t: string) => String(t ?? '').replace(/\{(prenom|formule|montant|echeance)\}/g, (_: string, k: string) => v[k] ?? '')
    let etape: string | null = null; let statut: string | null = null
    if (a.statut === 'À jour' && jours === -reglage.joursAvant) etape = 'avant'
    else if (jours >= 0 && a.statut !== 'À jour') {
      if (jours >= reglage.relance2) { etape = 'relance2'; statut = 'En retard' }
      else if (jours >= reglage.relance1) { etape = 'relance1'; statut = 'En retard' }
      else { etape = 'demande'; statut = 'En attente' }
      if (jours >= reglage.alerteAdmin) retards.push(`${v.prenom} (${v.montant}, échéance du ${v.echeance})`)
    } else if (jours >= 0 && a.statut === 'À jour') { etape = 'demande'; statut = 'En attente' } // échéance atteinte : le paiement devient attendu
    if (!etape) continue
    const id = `paiement-${eleve}-${a.renouvellement}-${etape}`
    const { data: deja } = await serveur.from('enregistrements').select('cle').eq('collection', 'relance').eq('cle', id).maybeSingle()
    if (statut && statut !== a.statut) await serveur.from('enregistrements').update({ donnees: { ...a, statut } }).eq('collection', 'abonnement').eq('cle', eleve)
    if (deja) continue
    const m = reglage.messages?.[etape] ?? { titre: 'Maison Hafidat', texte: '' }
    await notifier({ id, pour: { type: 'eleve', id: eleve }, categorie: 'institut', titre: remplir(m.titre), detail: remplir(m.texte), lien: '/eleve/profil', action: 'Voir mon abonnement' })
    const parEmail = reglage.email ? await emailA(actifs.get(eleve) ?? '', remplir(m.titre), remplir(m.texte)) : false
    await serveur.from('enregistrements').insert({ collection: 'relance', cle: id, eleve, donnees: { id, eleve, date: auj, motif: `${({ avant: 'Rappel avant échéance', demande: 'Demande de paiement', relance1: 'Première relance', relance2: 'Deuxième relance' } as Record<string, string>)[etape]} (échéance du ${v.echeance})`, canal: parEmail ? 'Notification et e-mail' : 'Notification', par: 'Automatique' } })
    n++
  }
  if (retards.length) {
    const idA = `retards-${auj}`
    await serveur.from('enregistrements').upsert({ collection: 'notification_admin', cle: idA, donnees: { id: idA, titre: `${retards.length} paiement${retards.length > 1 ? 's' : ''} en retard depuis ${reglage.alerteAdmin} jours ou plus`, detail: retards.join(' · '), lien: '/admin/abonnements?filtre=En%20retard', date: auj, lu: false } }, { onConflict: 'collection,cle', ignoreDuplicates: true })
    const { data: admins } = await serveur.from('comptes').select('email').eq('role', 'admin').eq('statut', 'actif')
    if (reglage.email) for (const x of admins ?? []) await emailA((x as any).email, 'Paiements en retard', `Paiements en retard depuis ${reglage.alerteAdmin} jours ou plus : ${retards.join(' ; ')}.`)
  }
  return { relances: n, retards: retards.length }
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

async function pousser(comptes: string[], contenu: { id: string; titre: string; detail?: string; lien?: string; image?: string; action?: string }) {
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

async function evenement(collection: string, cle: string, avant?: { statut?: string; debut?: string; lien?: string } | null) {
  const l = await ligne(collection, cle)
  if (!l) return
  if (collection === 'seance') {
    const s = l.donnees
    const { data: auteur } = await serveur.from('enregistrements').select('maj_par').eq('collection', 'seance').eq('cle', cle).maybeSingle()
    const { data: c } = auteur?.maj_par ? await serveur.from('comptes').select('role').eq('id', auteur.maj_par).maybeSingle() : { data: null }
    const parAdmin = c?.role === 'admin'
    const qui = await titreMoualima(s.eleve)
    const quand = `${dateCourte(new Date(s.debut).toISOString().slice(0, 10))}`
    const pourEleve = (suffixe: string, titre: string, detail?: string) => notifier({ id: `seance-${cle}-${suffixe}`, pour: { type: 'eleve', id: s.eleve }, categorie: 'rappels', titre, detail, lien: '/eleve/coran?onglet=cours', action: 'Voir mes cours' })
    const pourEnseignante = (suffixe: string, titre: string) => (parAdmin && qui.enseignante ? notifier({ id: `seance-${cle}-${suffixe}-e`, pour: { type: 'enseignante', id: qui.enseignante }, categorie: 'rappels', titre, lien: '/enseignante/planning', action: 'Voir mon planning' }) : Promise.resolve())
    const nouveau = !avant
    if (nouveau && s.remplace) { await pourEleve('report', `Ton cours avec ${qui.moualima} est déplacé.`, `Nouvelle date : ${quand}. L’heure exacte est dans ton application.`); await pourEnseignante('report', `Cours de ${qui.prenom} déplacé au ${quand}.`) }
    else if (nouveau && s.rattrapageDe) { await pourEleve('rattrapage', `Un cours de rattrapage est prévu avec ${qui.moualima}.`, `Le ${quand}. L’heure exacte est dans ton application.`); await pourEnseignante('rattrapage', `Rattrapage prévu avec ${qui.prenom} le ${quand}.`) }
    else if (nouveau && !s.creneau && s.statut === 'prevu') { await pourEleve('ajout', `Un cours a été ajouté avec ${qui.moualima}.`, `Le ${quand}.`); await pourEnseignante('ajout', `Cours ajouté avec ${qui.prenom} le ${quand}.`) }
    if (s.statut !== (avant?.statut ?? 'prevu')) {
      if (s.statut === 'annule' || s.statut === 'absence-enseignante') { await pourEleve(s.statut, `Ton cours du ${quand} n’aura pas lieu.`, 'Un rattrapage te sera proposé si besoin.'); await pourEnseignante(s.statut, `Cours de ${qui.prenom} du ${quand} : ${s.statut === 'annule' ? 'annulé' : 'absence de l’enseignante'}.`) }
      if (s.statut === 'absence-eleve' && parAdmin) await pourEnseignante(s.statut, `${qui.prenom} : absence signalée pour le cours du ${quand}.`)
    }
    // Lien changé (une séance d'un créneau n'est enregistrée la première fois que pour un changement : ici, son lien).
    if (s.lien && s.statut === 'prevu' && ((avant && avant.lien !== s.lien) || (nouveau && s.creneau))) await pourEleve(`lien-${Date.now()}`, `Le lien de ton cours du ${quand} a changé.`, 'Le nouveau lien est dans ton application.')
    return
  }
  if (collection === 'notification') {
    const n = l.donnees as Notif
    await pousser(await comptesDe(n.pour.type, n.pour.id), { id: n.id, titre: n.titre, detail: n.detail, lien: n.lien, image: n.image ? APPLICATION + n.image : undefined, action: n.image ? n.action : undefined })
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
  if (collection === 'evaluation') {
    await notifier({ id: `evaluation-${cle}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs', titre: 'Ton résultat d’évaluation est disponible.',
      detail: l.donnees?.titre, lien: '/eleve/coran?onglet=cours&espace=evaluations', action: 'Voir mon résultat' })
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

/* ---------- Assistant de rédaction (administration) ---------- */
const CONSIGNES: Record<string, string> = {
  corriger: 'Corrige uniquement l’orthographe, la grammaire, la ponctuation et la typographie française. Ne change ni le sens, ni le ton, ni la longueur.',
  reformuler: 'Reformule le texte de façon plus claire et plus fluide, sans changer le sens ni rallonger.',
  raccourcir: 'Raccourcis nettement le texte en gardant l’essentiel.',
  developper: 'Développe un peu le texte pour qu’il soit plus complet et plus clair, sans délayer.',
  chaleureux: 'Rends le texte plus chaleureux et bienveillant, sans excès.',
  professionnel: 'Rends le texte plus professionnel et soigné, en restant humain.',
  ferme: 'Rends le texte plus ferme et plus clair sur ce qui est attendu, tout en restant respectueux et bienveillant.',
  simplifier: 'Simplifie le vocabulaire et les phrases pour qu’ils soient compris facilement.',
  rediger: 'Rédige le texte à partir des idées données.',
  libre: 'Applique la demande de l’administration.',
}
const SYSTEME = `Tu aides l'administration de Maison Hafidat, un institut d'enseignement et de mémorisation du Coran destiné aux femmes, à écrire ses textes (annonces, notifications, e-mails, messages, règlements, relances, descriptions).
Écris en français, d'une plume naturelle, humaine, bienveillante et professionnelle, adaptée à un institut d'enseignement du Coran pour femmes. Vouvoiement ou tutoiement : garde celui du texte d'origine ; à défaut, tutoie les élèves et vouvoie les enseignantes.
Évite les formulations artificielles, les répétitions, le ton commercial, les points d'exclamation en série et les émojis (aucun, sauf s'il y en avait déjà). Les formules islamiques usuelles (in sha Allah, qu'Allah te facilite…) sont bienvenues avec mesure.
Conserve tels quels les éléments entre accolades comme {prenom}, {montant}, {echeance}, {formule}, et la mise en forme **gras**, les listes « - » et les liens [texte](adresse).
Réponds uniquement avec le texte proposé, sans guillemets, sans titre ni commentaire.`

async function rediger(c: { type?: string; texte?: string; consigne?: string; contexte?: string }) {
  const cle = Deno.env.get('ANTHROPIC_API_KEY')
  if (!cle) return { statut: 503, corps: { erreur: 'cle-ia' } }
  const texte = String(c.texte ?? '').slice(0, 8000), consigne = String(c.consigne ?? '').slice(0, 1000)
  const demande = [
    c.contexte ? `Contexte : ${String(c.contexte).slice(0, 300)}` : '',
    `Consigne : ${CONSIGNES[c.type ?? 'libre'] ?? CONSIGNES.libre}`,
    consigne ? (c.type === 'rediger' ? `Idées : ${consigne}` : `Demande : ${consigne}`) : '',
    texte ? `Texte :\n${texte}` : '',
  ].filter(Boolean).join('\n\n')
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'x-api-key': cle, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('ANTHROPIC_MODELE') || 'claude-haiku-5-5', max_tokens: 1500, system: SYSTEME, messages: [{ role: 'user', content: demande }] }),
  }).catch(() => null)
  if (!r?.ok) { console.error('ia', r?.status, await r?.text().catch(() => '')); return { statut: 502, corps: { erreur: 'ia' } } }
  const j = await r.json()
  return { statut: 200, corps: { texte: (j.content ?? []).map((x: any) => x.text ?? '').join('').trim() } }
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
      if (corps.action === 'rappel_cours') return repondre(200, await rappelCours())
      if (corps.action === 'campagnes') return repondre(200, await campagnes())
      if (corps.action === 'paiements') return repondre(200, await paiements())
      if (corps.action === 'evenement') { await evenement(corps.collection, corps.cle, corps.avant); return repondre(200, { ok: true }) }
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
    if (corps.action === 'rediger') {
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      const r = await rediger(corps)
      return repondre(r.statut, r.corps)
    }
    if (corps.action === 'campagnes') {
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      return repondre(200, await campagnes())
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
