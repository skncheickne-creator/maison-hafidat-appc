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
//   etat             : diagnostic de l'administration (version, réglages présents)
//   evenement        : nouveau suivi → enseignante ; devoir donné ou corrigé → élève ; devoir rendu → enseignante ; mot de l'enseignante ou fiche → élève ; message → autres membres ;
//                      cours reporté, annulé, rattrapage prévu, lien changé → élève (et enseignante si l'administration agit) ;
//                      notification → écran
//
// Secrets : SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase. BREVO_API_KEY est facultatif.
// Les clés des notifications (VAPID) sont générées au premier appel et gardées dans la base.

import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const APPLICATION = 'https://app.maisonhafidat.com'
const VERSION = '2026-12-22 · diagnostic'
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
          lien: (PAGES[c.page] ?? PAGES.accueil)[q.type], action: c.bouton || 'Ouvrir', image: c.illustration && c.illustration !== 'aucune' ? `/notifications/${c.illustration}.png` : undefined, couleur: COULEURS[c.couleur] }, q.type === 'eleve' ? 'communication-admin' : 'ens-communication-admin')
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
    if (!(await autorise('relance-paiement', { type: 'eleve', id: eleve }))) continue // non concernée ou désactivée : ni notification ni e-mail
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
async function notifier(n: Omit<Notif, 'creeLe'>, regle?: string) {
  if (regle && !(await autorise(regle, n.pour))) return // réglage de l'administration ou choix de la personne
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

/* Journal des notifications sur l'écran (administration seulement, via le diagnostic) : chaque tentative d'envoi
   et la réponse du service d'envoi (Apple, Google, Mozilla, Microsoft), les appareils enregistrés ou réattribués,
   les échecs d'activation signalés par les appareils. « Accepté » signifie accepté par le service d'envoi,
   pas reçu ni lu sur le téléphone. Conservé 30 jours. */
const JOURNAL = 'journal_push'
const serviceDe = (endpoint: string) => {
  const h = (() => { try { return new URL(endpoint).host } catch { return '' } })()
  return h.includes('apple') ? 'Apple' : h.includes('google') ? 'Google' : h.includes('mozilla') ? 'Mozilla' : h.includes('windows') ? 'Microsoft' : h || 'inconnu'
}
const refAppareil = (endpoint: string) => `${serviceDe(endpoint)} …${endpoint.slice(-8)}`
async function journaliser(e: Record<string, unknown>) {
  const maintenant = new Date()
  const { error } = await serveur.from('enregistrements').insert({ collection: JOURNAL, cle: `${maintenant.toISOString()}-${crypto.randomUUID().slice(0, 8)}`, eleve: null, enseignante: null, donnees: { date: maintenant.toISOString(), ...e } })
  if (error) console.error('journal', error.message)
  if (Math.random() < 0.05) await serveur.from('enregistrements').delete().eq('collection', JOURNAL).lt('maj_le', new Date(Date.now() - 30 * 864e5).toISOString())
}

/* État technique des notifications, par compte (administration › diagnostic) : dernier état signalé par l'appareil,
   dernière synchronisation réussie, dernier échec d'activation, dernier envoi et sa réponse. Aucune donnée personnelle
   autre que l'identifiant du compte et le type d'appareil. Collection lue uniquement par la fonction serveur. */
const ETAT = 'etat_push'
async function majEtat(compte: string, m: Record<string, unknown>) {
  if (!compte) return
  const { data } = await serveur.from('enregistrements').select('donnees').eq('collection', ETAT).eq('cle', compte).maybeSingle()
  const { error } = await serveur.from('enregistrements').upsert({ collection: ETAT, cle: compte, eleve: null, enseignante: null, donnees: { ...(data?.donnees ?? {}), ...m } }, { onConflict: 'collection,cle' })
  if (error) console.error('etat', error.message)
}

async function pousser(comptes: string[], contenu: { id: string; titre: string; detail?: string; lien?: string; image?: string; action?: string }) {
  if (!comptes.length) return 0
  const { data: appareils } = await serveur.from('abonnements_push').select('endpoint, cles, compte').in('compte', comptes)
  if (!appareils?.length) return 0
  const v = await clesVapid()
  webpush.setVapidDetails('mailto:contact@maisonhafidat.com', v.publique, v.privee)
  let envoyes = 0
  for (const a of appareils as any[]) {
    const base = { type: 'envoi', compte: a.compte, appareil: refAppareil(a.endpoint), service: serviceDe(a.endpoint), notification: contenu.id, titre: contenu.titre }
    try {
      const r = await webpush.sendNotification({ endpoint: a.endpoint, keys: a.cles }, JSON.stringify(contenu), { TTL: 60 * 60 * 12 })
      envoyes++
      await journaliser({ ...base, resultat: 'accepte', statut: r?.statusCode ?? null })
      await majEtat(a.compte, { envoi: { le: new Date().toISOString(), resultat: 'accepte', statut: r?.statusCode ?? null, service: base.service, notification: contenu.id } })
    } catch (e: any) {
      const statut = e?.statusCode ?? null
      const raison = String(e?.body || e?.message || e).slice(0, 300)
      if (statut === 404 || statut === 410) await serveur.from('abonnements_push').delete().eq('endpoint', a.endpoint) // appareil désinscrit
      else console.error('push', statut, raison)
      await journaliser({ ...base, resultat: statut === 404 || statut === 410 ? 'expire' : 'rejete', statut, raison })
      await majEtat(a.compte, { envoi: { le: new Date().toISOString(), resultat: statut === 404 || statut === 410 ? 'expire' : 'rejete', statut, raison: raison.slice(0, 160), service: base.service, notification: contenu.id } })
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
    const pourEleve = (suffixe: string, titre: string, detail?: string) => notifier({ id: `seance-${cle}-${suffixe}`, pour: { type: 'eleve', id: s.eleve }, categorie: 'rappels', titre, detail, lien: '/eleve/planning', action: 'Voir mes cours' }, 'changement-cours')
    const pourEnseignante = (suffixe: string, titre: string) => (parAdmin && qui.enseignante ? notifier({ id: `seance-${cle}-${suffixe}-e`, pour: { type: 'enseignante', id: qui.enseignante }, categorie: 'rappels', titre, lien: '/enseignante/planning', action: 'Voir mon planning' }, 'ens-changement-cours') : Promise.resolve())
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
        lien: `/${type}/messages/${encodeURIComponent(chez)}`, action: 'Lire le message' }, type === 'eleve' ? 'nouveau-message' : 'ens-nouveau-message')
    }
    return
  }
  const eleve = l.eleve!
  const profil = await ligne('profil_eleve', eleve)
  const prenom = profil?.donnees?.prenom ?? 'Une élève'
  if (collection === 'suivi' && profil?.enseignante) {
    const date = l.donnees.date
    await notifier({ id: `suivi-${eleve}-${date}`, pour: { type: 'enseignante', id: profil.enseignante }, categorie: 'suivis',
      titre: `${prenom} a renseigné son suivi du ${dateCourte(date)}.`, lien: `/enseignante/eleves/${eleve}/suivis`, action: 'Consulter le suivi' }, 'ens-nouveau-suivi')
  }
  if (collection === 'suivi_commentaire') {
    const c = l.donnees
    await notifier({ id: `mot-${eleve}-${c.date}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs',
      titre: `${c.par} a commenté ton suivi du ${dateCourte(c.date)}.`, lien: '/eleve/suivi', action: 'Lire' }, 'mot-suivi')
  }
  if (collection === 'evaluation') {
    await notifier({ id: `evaluation-${cle}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs', titre: 'Ton résultat d’évaluation est disponible.',
      detail: l.donnees?.titre, lien: '/eleve/coran?onglet=cours&espace=evaluations', action: 'Voir mon résultat' }, 'resultat-evaluation')
  }
  if (collection === 'devoir') {
    const dv = l.donnees
    const type = (avant as { type?: string } | null)?.type
    const qui = await titreMoualima(eleve)
    if (type === 'nouveau') await notifier({ id: `devoir-${cle}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs', titre: `Nouveau devoir de ${qui.moualima}.`,
      detail: dv.titre, lien: `/eleve/devoirs/${cle}`, action: 'Voir le devoir' }, 'nouveau-devoir')
    if (type === 'correction') await notifier({ id: `devoir-${cle}-correction-${Date.now()}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs', titre: `${qui.moualima} a commenté ton devoir.`,
      detail: dv.titre, lien: `/eleve/devoirs/${cle}`, action: 'Lire' }, 'devoir-commente')
    return
  }
  if (collection === 'devoir_rendu' && profil?.enseignante) {
    const dv = await ligne('devoir', cle)
    const r = l.donnees
    await notifier({ id: `rendu-${cle}-${Date.now()}`, pour: { type: 'enseignante', id: profil.enseignante }, categorie: 'devoirs',
      titre: r.envoyeLe ? `${prenom} a rendu son devoir.` : `${prenom} a terminé son devoir.`, detail: dv?.donnees?.titre, lien: `/enseignante/eleves/${eleve}/devoirs/${cle}`, action: 'Voir' }, 'ens-devoir-rendu')
    return
  }
  if (collection === 'fiche') {
    await notifier({ id: `fiche-${cle}`, pour: { type: 'eleve', id: eleve }, categorie: 'devoirs', titre: 'Ta fiche de suivi est disponible.',
      detail: `Cours du ${dateCourte(l.donnees.date)}`, lien: `/eleve/coran/fiches/${cle}`, action: 'Consulter ma fiche' }, 'fiche-publiee')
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

async function alertes(recapSeul = false) {
  const aRelancer: { prenom: string; nom: string; jours: string[] }[] = []
  for (const e of await elevesActives()) {
    const jours = joursManquants(e.suivis, e.prog)
    if (jours.length < SEUIL_ALERTE) continue
    aRelancer.push({ prenom: e.prenom, nom: e.nom, jours })
    if (e.enseignante && !recapSeul)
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

/* ---------- Notifications gérées par l'administration (moteur toutes les 5 minutes) ---------- */
// Réglages : lignes « notif_auto » (modifications de l'administration), sinon les réglages par défaut ci-dessous.
// Niveau de chaque destinataire : ligne « notif_destinataire » calculée par l'administration (formule, groupe,
// exceptions), sinon la règle générale. Une notification facultative désactivée par la personne n'est pas envoyée.
// Anti-doublon : identifiant unique par notification, personne et jour (le serveur ignore un second envoi).

// <defauts> (généré par scripts/defauts-fonction.mjs : ne pas modifier à la main)
const NOTIFS_SYSTEME: any[] = [{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"revision-non-faite","page":"suivi","bouton":"Renseigner mon suivi","texteLibre":true,"majLe":"","id":"rappel-revision","nom":"Rappel de révision","description":"Un rappel si ta révision du jour n’est pas encore faite.","public":"eleves","declenchement":"programmee","titre":"Ta révision du jour","variantes":"revision","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"17:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"apprentissage-non-fait","page":"coran","bouton":"Voir mon programme","texteLibre":true,"majLe":"","id":"rappel-apprentissage","nom":"Rappel d’apprentissage","description":"Un rappel si ton apprentissage du jour n’est pas encore fait.","public":"eleves","declenchement":"programmee","titre":"Ton apprentissage du jour","variantes":"apprentissage","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":false,"contenu":"","heure":"16:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"jadid-non-fait","page":"coran","bouton":"Voir mon programme","texteLibre":true,"majLe":"","id":"rappel-jadid","nom":"Rappel du jadid","description":"Un rappel si ton jadid du jour n’est pas encore revu.","public":"eleves","declenchement":"programmee","titre":"Ton jadid","variantes":"jadid","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"20:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"suivi-non-renseigne","page":"suivi","bouton":"Renseigner mon suivi","texteLibre":true,"majLe":"","id":"rappel-suivi","nom":"Rappel du suivi quotidien","description":"Un rappel le soir si ton suivi du jour n’est pas renseigné.","public":"eleves","declenchement":"programmee","titre":"Ton suivi du jour","variantes":"suivi","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"17:30","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"devoir-a-rendre","page":"devoirs","bouton":"Voir mes devoirs","texteLibre":true,"majLe":"","id":"rappel-devoir","nom":"Rappel de devoir","description":"Un rappel la veille et le jour de l’échéance d’un devoir non rendu.","public":"eleves","declenchement":"programmee","titre":"Ton devoir","variantes":"devoirs","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"cours","bouton":"Voir mon cours","texteLibre":true,"majLe":"","id":"rappel-cours","nom":"Rappel avant le cours","description":"Un rappel avant chacun de tes cours.","public":"eleves","declenchement":"avant-cours","titre":"Ton cours approche","variantes":"cours","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"profil","bouton":"Voir mon abonnement","texteLibre":false,"majLe":"","id":"relance-paiement","nom":"Échéances de paiement","description":"Rappels de l’échéance et du règlement de ton abonnement.","public":"eleves","declenchement":"paiement","titre":"","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"cours","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"changement-cours","nom":"Changements de cours","description":"Cours déplacé, annulé, ajouté ou lien modifié.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"accueil","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"communication-admin","nom":"Communications de l’administration","description":"Informations importantes de Maison Hafidat.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"devoirs","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"nouveau-devoir","nom":"Nouveau devoir","description":"Quand ta Mouallima te donne un devoir.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"devoirs","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"devoir-commente","nom":"Devoir commenté","description":"Quand ta Mouallima commente ton devoir.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"coran","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"fiche-publiee","nom":"Fiche de suivi publiée","description":"Quand ta fiche est disponible après un cours.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"suivi","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"mot-suivi","nom":"Commentaire sur ton suivi","description":"Quand ta Mouallima commente ton suivi.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"accueil","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"resultat-evaluation","nom":"Résultat d’évaluation","description":"Quand ton résultat est disponible.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"messages","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"nouveau-message","nom":"Nouveaux messages","description":"Quand tu reçois un message.","public":"eleves","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"planning","bouton":"Voir mon planning","texteLibre":true,"majLe":"","id":"ens-rappel-cours","nom":"Rappel avant le cours","description":"Un rappel avant chacune de vos séances.","public":"enseignantes","declenchement":"avant-cours","titre":"Cours avec {prenom} à {heure}.","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"09:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"suivis-manquants","page":"eleves","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"ens-alerte-suivis","nom":"Alerte : suivis non renseignés","description":"Quand une de vos élèves n’a pas renseigné son suivi depuis plusieurs jours.","public":"enseignantes","declenchement":"programmee","titre":"","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"planning","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"ens-changement-cours","nom":"Changements de cours","description":"Cours déplacé, annulé ou ajouté par l’administration.","public":"enseignantes","declenchement":"evenement","titre":"","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"accueil","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"ens-communication-admin","nom":"Communications de l’administration","description":"Informations importantes de Maison Hafidat.","public":"enseignantes","declenchement":"evenement","titre":"","regle":{"defaut":"obligatoire","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"eleves","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"ens-nouveau-suivi","nom":"Nouveau suivi d’une élève","description":"Quand une de vos élèves renseigne son suivi.","public":"enseignantes","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"accueil","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"ens-devoir-rendu","nom":"Devoir rendu","description":"Quand une élève rend ou termine un devoir.","public":"enseignantes","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}},{"systeme":true,"actif":true,"contenu":"","heure":"18:00","frequence":"quotidienne","jours":[1,2,3,4,5,6,7],"jourDuMois":1,"minutesAvant":60,"condition":"aucune","page":"messages","bouton":"Ouvrir","texteLibre":false,"majLe":"","id":"ens-nouveau-message","nom":"Nouveaux messages","description":"Quand vous recevez un message.","public":"enseignantes","declenchement":"evenement","titre":"","regle":{"defaut":"facultative","formules":{},"groupes":{},"personnes":{}}}]
const VARIANTES_DEFAUT: Record<string, string[]> = {"revision":["As-tu pris le temps de faire ta révision aujourd’hui ?","Où en es-tu dans ta révision du jour ?","Un petit rappel pour préserver ce que tu as déjà mémorisé.","As-tu pu avancer dans tes révisions aujourd’hui ?","Tu avais prévu de réviser à quel moment aujourd’hui ?","Si tu n’as pas encore révisé, c’est sûrement le moment de t’y mettre.","Tu as pris un peu de retard ? Fais déjà ce que tu peux aujourd’hui.","N’attends pas d’avoir envie de réviser pour commencer.","Avant de terminer ta journée, pense à regarder ce qu’il te reste à réviser.","Tu n’as pas encore ouvert ton moushaf aujourd’hui ?","Ne laisse pas les révisions s’accumuler, tu sais à quel point il est difficile de rattraper ensuite.","N’oublie pas ton rendez-vous quotidien avec le Coran.","As-tu terminé la portion que ta Mouallima t’a programmée ?","Prends un moment aujourd’hui pour consolider tes acquis."],"apprentissage":["As-tu pu avancer dans ton apprentissage aujourd’hui ?","Ta nouvelle portion t’attend : quelques minutes suffisent pour commencer.","Où en es-tu dans ta mémorisation du jour ?","Un nouveau passage à apprendre aujourd’hui : qu’Allah te le facilite.","As-tu trouvé un moment calme pour ton apprentissage ?","Commence par quelques lignes, la suite viendra plus facilement.","Ton apprentissage du jour n’est pas encore fait ? Il est encore temps.","Chaque verset appris aujourd’hui est un trésor pour demain.","Pense à écouter ta portion avant de la mémoriser.","Un peu chaque jour, c’est ainsi que le Coran s’installe dans le cœur.","As-tu pu répéter ta nouvelle portion à voix haute ?","Ta Mouallima t’a préparé une portion pour aujourd’hui : tu y es presque."],"jadid":["As-tu revu ton jadid aujourd’hui ?","Ton jadid a besoin d’être répété pour bien rester.","Un petit passage sur ton jadid avant la fin de la journée ?","Ce que tu as appris récemment est encore fragile : prends-en soin aujourd’hui.","Pense à relire ton jadid, même rapidement.","Ton jadid du jour t’attend.","Répéter ton jadid aujourd’hui, c’est te faciliter la révision de demain.","As-tu pu réciter ton jadid sans regarder ?","Quelques minutes sur ton jadid, et il restera bien en place.","N’oublie pas ton jadid : c’est la base de tes prochaines révisions."],"suivi":["As-tu pensé à remplir ton suivi du jour ?","Ton suivi du jour t’attend, il ne prend qu’une minute.","Avant de dormir, prends un instant pour renseigner ta journée.","Comment s’est passée ta journée avec le Coran ? Note-le dans ton suivi.","Ton suivi aide ta Mouallima à mieux t’accompagner.","Un petit point sur ta journée ? Ton suivi est prêt.","Même si la journée a été chargée, ton suivi reste utile : remplis-le en toute sincérité.","Pense à indiquer ce que tu as pu faire aujourd’hui.","Ton suivi n’est pas encore renseigné : une minute suffit.","Termine ta journée en notant ton travail du jour.","Ce que tu as fait aujourd’hui compte : renseigne-le dans ton suivi.","Ton suivi du jour, c’est maintenant ?"],"devoirs":["Ton devoir est à rendre bientôt : as-tu pu le préparer ?","Un devoir t’attend dans ton application.","Pense à rendre ton devoir à temps.","As-tu pu avancer sur le devoir de ta Mouallima ?","Ton devoir n’est pas encore rendu : il est encore temps.","Un dernier effort pour ton devoir ?","Prends un moment aujourd’hui pour terminer ton devoir.","Ta Mouallima attend ton devoir avec plaisir.","N’oublie pas ton devoir : quelques minutes peuvent suffire.","Ton devoir est presque terminé ? Pense à l’envoyer."],"cours":["Ton cours avec {moualima} commence à {heure}.","Rendez-vous à {heure} pour ton cours avec {moualima}.","Prépare-toi : ton cours commence à {heure}.","Ton cours approche : {moualima} t’attend à {heure}.","Pense à préparer ton moushaf, ton cours commence à {heure}.","Ton cours de {heure} arrive bientôt.","Dans un moment, ton cours avec {moualima}. Qu’Allah te facilite.","Installe-toi au calme : ton cours commence à {heure}.","Un dernier regard sur ta révision avant ton cours de {heure} ?","Ton cours avec {moualima} est prévu à {heure}."],"paiement":["Petit rappel : ton abonnement arrive bientôt à échéance.","Pense à régler ton abonnement pour continuer sereinement.","Le règlement de ton abonnement est attendu.","Ton échéance approche : tu peux régler ton abonnement dès maintenant.","Un rappel concernant le règlement de ton abonnement.","N’oublie pas le règlement de ton abonnement.","Ton abonnement est à renouveler prochainement.","Pour garder ton accompagnement, pense à régler ton abonnement.","Une question sur ton abonnement ? L’administration est là pour t’aider.","Ton règlement nous permet de continuer à t’accompagner : merci de ta confiance."],"encouragement":["Chaque verset compte : continue à ton rythme.","La régularité vaut mieux que la quantité.","Qu’Allah te facilite ta mémorisation aujourd’hui.","Tu avances, même quand tu ne le remarques pas.","Un peu chaque jour, et le Coran prend place dans ton cœur.","Ne te compare pas : avance avec sincérité.","Les petits efforts réguliers font les grands résultats.","Ton effort d’aujourd’hui est précieux.","Reprends doucement si tu as fait une pause : l’essentiel est de revenir.","Ton cœur s’attache au Coran à chaque répétition.","Continue : chaque jour te rapproche de ton objectif.","Le meilleur moment pour reprendre, c’est maintenant."],"enseignantes":["Pense à remplir les fiches de tes cours du jour.","Des suivis de tes élèves attendent peut-être ton retour.","Un petit mot d’encouragement peut beaucoup aider tes élèves.","As-tu consulté les suivis de tes élèves aujourd’hui ?","Ton planning de la semaine est à jour ?","Une élève a peut-être besoin de ton attention aujourd’hui.","Pense à vérifier les devoirs rendus par tes élèves.","Merci pour ton engagement auprès des élèves de Maison Hafidat.","Pense à signaler toute difficulté à l’administration.","Prends un moment pour relire les dernières fiches de tes élèves."]}
// </defauts>

type Niveau = 'obligatoire' | 'facultative' | 'non-concernee'
type Config = { notifs: any[]; variantes: Record<string, { id: string; texte: string }[]>; niveaux: Map<string, Record<string, Niveau>>; coupees: Map<string, Set<string>> }
let configCache: Promise<Config> | null = null
function config(): Promise<Config> {
  configCache ??= (async () => {
    const [na, nv, nd, prefs, comptes] = await Promise.all([
      lignes('notif_auto'), lignes('notif_variantes'), lignes('notif_destinataire'),
      serveur.from('preferences_notif').select('compte, desactivees'),
      serveur.from('comptes').select('id, role, dossier').in('role', ['eleve', 'enseignante']),
    ])
    const modifs = new Map(na.map((l) => [l.cle, l.donnees]))
    const notifs = [
      ...NOTIFS_SYSTEME.map((n) => (modifs.has(n.id) ? { ...n, ...modifs.get(n.id), systeme: true, declenchement: n.declenchement, texteLibre: n.texteLibre } : n)),
      ...na.filter((l) => !NOTIFS_SYSTEME.some((s) => s.id === l.cle)).map((l) => l.donnees),
    ]
    const variantes: Config['variantes'] = Object.fromEntries(Object.entries(VARIANTES_DEFAUT).map(([cat, l]) => [cat, l.map((texte, i) => ({ id: `${cat}-${i + 1}`, texte }))]))
    for (const l of nv) if (Array.isArray(l.donnees?.variantes)) variantes[l.cle] = l.donnees.variantes
    const niveaux = new Map(nd.map((l) => [l.cle, (l.donnees?.niveaux ?? {}) as Record<string, Niveau>]))
    const dossierDe = new Map(((comptes.data ?? []) as any[]).map((c) => [c.id, `${c.role}:${c.dossier}`]))
    const coupees = new Map<string, Set<string>>()
    for (const p of (prefs.data ?? []) as any[]) {
      const cle = dossierDe.get(p.compte); if (!cle) continue
      coupees.set(cle, new Set([...(coupees.get(cle) ?? []), ...(p.desactivees ?? [])]))
    }
    return { notifs, variantes, niveaux, coupees }
  })()
  return configCache
}
const notifConfig = (c: Config, id: string) => c.notifs.find((n) => n.id === id)
function niveauDe(c: Config, n: any, pour: { type: string; id: string }): Niveau {
  if (!n?.actif) return 'non-concernee'
  if ((n.public === 'eleves') !== (pour.type === 'eleve')) return 'non-concernee'
  return c.niveaux.get(`${pour.type}:${pour.id}`)?.[n.id] ?? n.regle?.defaut ?? 'facultative'
}
/** La personne doit-elle recevoir cette notification (réglage de l'administration et choix personnel) ? */
async function autorise(id: string, pour: { type: string; id: string }) {
  const c = await config()
  const n = notifConfig(c, id)
  if (!n) return true
  const v = niveauDe(c, n, pour)
  if (v === 'non-concernee') return false
  return !(v === 'facultative' && c.coupees.get(`${pour.type}:${pour.id}`)?.has(id))
}

const remplirTexte = (t: string, v: Record<string, string>) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m).replace(/\s+([,.])/g, '$1').trim()
const fuseauDe = (texte?: string) => { const m = /^([A-Za-z]+\/[A-Za-z_\/-]+)/.exec(texte ?? ''); try { if (m) { new Intl.DateTimeFormat('fr', { timeZone: m[1] }); return m[1] } } catch { /* fuseau inconnu */ } return 'Europe/Paris' }
const heureDans = (fuseau: string, t: number) => new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, hour: '2-digit', minute: '2-digit' }).format(new Date(t)).replace(':', ' h ')

/** Occurrence due (date locale) d'une notification programmée, dans une fenêtre de rattrapage. */
function dueLe(n: any, fuseau: string, maintenant: number, fenetreMin: number): string | null {
  for (const decal of [0, -1]) {
    const { d, jour, jourDuMois } = dateDans(fuseau, maintenant + decal * 86400_000)
    if (n.frequence === 'mensuelle' ? jourDuMois !== (n.jourDuMois ?? 1) : n.frequence === 'hebdomadaire' && !(n.jours ?? []).includes(jour)) continue
    if (n.frequence !== 'mensuelle' && Array.isArray(n.jours) && n.jours.length && !n.jours.includes(jour)) continue
    const t = new Date(instantMural(d, n.heure ?? '09:00', fuseau)).getTime()
    if (maintenant >= t && maintenant - t < fenetreMin * 60000) return d
  }
  return null
}

/** Formulation tirée de la bibliothèque, sans reprendre les plus récentes reçues par cette personne. */
function choisirVariante(c: Config, cat: string, rotation: Record<string, string[]>) {
  const l = c.variantes[cat] ?? []
  if (!l.length) return null
  const recentes = rotation[cat] ?? []
  const garder = Math.min(l.length - 1, Math.max(1, Math.floor(l.length * 0.6)))
  const exclues = new Set(recentes.slice(-garder))
  const possibles = l.filter((v) => !exclues.has(v.id))
  const v = (possibles.length ? possibles : l)[Math.floor(Math.random() * (possibles.length || l.length))]
  rotation[cat] = [...recentes, v.id].slice(-30)
  return v.texte
}

async function moteurNotifs() {
  configCache = null
  const c = await config()
  const maintenant = Date.now()
  const { data: comptes } = await serveur.from('comptes').select('id, role, dossier, statut').eq('statut', 'actif').in('role', ['eleve', 'enseignante'])
  const actifs = ((comptes ?? []) as any[]).filter((x) => x.dossier)
  const eleves = new Set(actifs.filter((x) => x.role === 'eleve').map((x) => x.dossier as string))
  const enseignantes = new Set(actifs.filter((x) => x.role === 'enseignante').map((x) => x.dossier as string))
  const [profils, profilsE, programmes, rotations] = await Promise.all([lignes('profil_eleve'), lignes('profil_enseignante'), lignes('programme'), lignes('notif_rotation')])
  const profil = new Map(profils.map((p) => [p.cle, p])), profilE = new Map(profilsE.map((p) => [p.cle, p.donnees]))
  const prog = new Map(programmes.map((p) => [p.cle, p.donnees]))
  const rotation = new Map(rotations.map((r) => [r.cle, (r.donnees ?? {}) as Record<string, string[]>]))
  const rotationsModifiees = new Set<string>()
  const depuis = ajouterJours(aujourdhui(), -2)
  const [suivis, devoirs, rendus] = await Promise.all([lignes('suivi', (q) => q.gte('donnees->>date', depuis)), lignes('devoir'), lignes('devoir_rendu')])
  const suiviDe = new Map(suivis.map((s) => [`${s.eleve}:${s.donnees?.date}`, s.donnees]))
  const rendu = new Map(rendus.map((r) => [r.cle, r.donnees]))
  let coursDuJour: any[] | null = null
  const cours = async () => (coursDuJour ??= await seancesEntre(maintenant - 36 * 3600_000, maintenant + 36 * 3600_000))
  const compteur: Record<string, number> = {}
  const envoyer = async (n: any, pour: { type: 'eleve' | 'enseignante'; id: string }, id: string, titre: string, detail?: string) => {
    const { data: deja } = await serveur.from('enregistrements').select('cle').eq('collection', 'notification').eq('cle', id).maybeSingle()
    if (deja) return
    await notifier({ id, pour, categorie: n.public === 'eleves' ? 'rappels' : 'suivis', titre, detail: detail || undefined, lien: (PAGES_AUTO[n.page] ?? PAGES_AUTO.accueil)[pour.type], action: n.bouton || 'Ouvrir' })
    compteur[n.id] = (compteur[n.id] ?? 0) + 1
  }

  /** Condition liée à l'activité réelle de l'élève (programme actif, repos, suivi, devoirs, cours). */
  const remplit = async (condition: string, eleve: string, d: string) => {
    if (!condition || condition === 'aucune') return true
    const p = prog.get(eleve)
    if (['cours-aujourdhui', 'sans-cours-aujourdhui'].includes(condition)) {
      const n = (await cours()).filter((s) => s.eleve === eleve && s.statut === 'prevu' && dateDans(fuseauDe(profil.get(eleve)?.donnees?.fuseau), new Date(s.debut).getTime()).d === d).length
      return condition === 'cours-aujourdhui' ? n > 0 : n === 0
    }
    if (condition === 'devoir-a-rendre') {
      const demain = ajouterJours(d, 1)
      return devoirs.some((dv) => dv.eleve === eleve && dv.donnees?.echeance && dv.donnees.echeance >= d && dv.donnees.echeance <= demain && !rendu.get(dv.cle)?.envoyeLe && !rendu.get(dv.cle)?.faitLe)
    }
    if (!prevoitTravail(p, d)) return false // jour de repos ou rien de prévu (programme actif : habituel ou adapté)
    const s = suiviDe.get(`${eleve}:${d}`)
    if (condition === 'jour-de-travail') return true
    if (condition === 'suivi-non-renseigne') return !s
    const cats: Record<string, string[]> = { 'revision-non-faite': ['revision'], 'apprentissage-non-fait': ['apprentissage'], 'jadid-non-fait': ['jadid'] }
    const taches = (programmeActif(p, d)?.taches ?? []).filter((t: any) => t.date === d && cats[condition]?.includes(t.cat))
    if (!taches.length) return false // rien de ce type prévu aujourd'hui
    const resume = condition === 'revision-non-faite' ? s?.revision : condition === 'apprentissage-non-fait' ? s?.apprentissage : null
    if (resume === 'fait') return false
    return !taches.every((t: any) => s?.taches?.[t.id] === 'fait')
  }

  for (const n of c.notifs) {
    if (!n?.actif || n.declenchement !== 'programmee') continue
    const destinataires = n.public === 'eleves' ? [...eleves].map((id) => ({ type: 'eleve' as const, id })) : [...enseignantes].map((id) => ({ type: 'enseignante' as const, id }))
    for (const pour of destinataires) {
      if (!(await autorise(n.id, pour))) continue
      const fz = pour.type === 'eleve' ? fuseauDe(profil.get(pour.id)?.donnees?.fuseau) : fuseauDe(profilE.get(pour.id)?.fuseau)
      const d = dueLe(n, fz, maintenant, 180)
      if (!d) continue
      if (n.condition === 'suivis-manquants') { await alerteEnseignante(n, pour.id, d, profils, prog, eleves); continue }
      if (pour.type === 'eleve' && !(await remplit(n.condition, pour.id, d))) continue
      const id = `auto-${n.id}-${pour.id}-${d}`
      const { data: deja } = await serveur.from('enregistrements').select('cle').eq('collection', 'notification').eq('cle', id).maybeSingle()
      if (deja) continue
      const p = pour.type === 'eleve' ? profil.get(pour.id) : null
      const e = p?.enseignante ? profilE.get(p.enseignante) : null
      const v = { prenom: pour.type === 'eleve' ? (p?.donnees?.prenom ?? '') : (profilE.get(pour.id)?.prenom ?? ''), moualima: e ? `Moualima ${e.prenom}` : 'ta Mouallima' }
      const cle = `${pour.type}:${pour.id}`
      const rot = rotation.get(cle) ?? {}
      const texte = n.variantes ? choisirVariante(c, n.variantes, rot) : null
      if (texte) { rotation.set(cle, rot); rotationsModifiees.add(cle) }
      const titre = remplirTexte(texte ?? n.titre ?? n.nom, v)
      await envoyer(n, pour, id, titre, remplirTexte(texte ? n.contenu : n.contenu, v))
    }
  }

  // Rappels avant les cours (élève et enseignante), selon le délai choisi.
  for (const [idNotif, type] of [['rappel-cours', 'eleve'], ['ens-rappel-cours', 'enseignante']] as const) {
    const n = notifConfig(c, idNotif)
    if (!n?.actif) continue
    const avant = Math.max(5, Number(n.minutesAvant) || 60) * 60000
    for (const s of await seancesEntre(maintenant + avant - 15 * 60000, maintenant + avant + 5 * 60000)) {
      if (s.statut !== 'prevu' || !eleves.has(s.eleve)) continue
      const p = profil.get(s.eleve)
      const ens = p?.enseignante
      const pour = type === 'eleve' ? { type: 'eleve' as const, id: s.eleve } : ens && enseignantes.has(ens) ? { type: 'enseignante' as const, id: ens } : null
      if (!pour || !(await autorise(idNotif, pour))) continue
      const id = `cours-${s.id}-${type}`
      const { data: deja } = await serveur.from('enregistrements').select('cle').eq('collection', 'notification').eq('cle', id).maybeSingle()
      if (deja) continue
      const e = ens ? profilE.get(ens) : null
      const fz = type === 'eleve' ? fuseauDe(p?.donnees?.fuseau) : fuseauDe(e?.fuseau)
      const v = { prenom: p?.donnees?.prenom ?? '', moualima: e ? `Moualima ${e.prenom}` : 'ta Mouallima', heure: heureDans(fz, new Date(s.debut).getTime()) }
      const cle = `${pour.type}:${pour.id}`
      const rot = rotation.get(cle) ?? {}
      const texte = type === 'eleve' && n.variantes ? choisirVariante(c, n.variantes, rot) : null
      if (texte) { rotation.set(cle, rot); rotationsModifiees.add(cle) }
      await envoyer(n, pour, id, remplirTexte(texte ?? n.titre, v), remplirTexte(n.contenu || (type === 'eleve' && s.lien ? 'Le lien de connexion est dans ton application.' : ''), v))
    }
  }

  for (const cle of rotationsModifiees)
    await serveur.from('enregistrements').upsert({ collection: 'notif_rotation', cle, donnees: rotation.get(cle) }, { onConflict: 'collection,cle' })
  const perso = await rappelsPersonnels(maintenant)
  const annonces = await annoncesProgrammees()
  return { envois: compteur, rappelsPersonnels: perso, annonces }
}

const PAGES_AUTO: Record<string, { eleve: string; enseignante: string }> = {
  accueil: { eleve: '/eleve', enseignante: '/enseignante' }, suivi: { eleve: '/eleve/suivi', enseignante: '/enseignante/eleves' },
  coran: { eleve: '/eleve/coran', enseignante: '/enseignante/eleves' }, cours: { eleve: '/eleve/planning', enseignante: '/enseignante/planning' },
  devoirs: { eleve: '/eleve/devoirs', enseignante: '/enseignante/devoirs' }, messages: { eleve: '/eleve/messages', enseignante: '/enseignante/messages' },
  profil: { eleve: '/eleve/profil', enseignante: '/enseignante/profil' }, planning: { eleve: '/eleve/planning', enseignante: '/enseignante/planning' },
  eleves: { eleve: '/eleve', enseignante: '/enseignante/eleves' },
}

/** Alerte à l'enseignante pour chaque élève sans suivi depuis plusieurs jours (jours de repos non comptés), et récapitulatif à l'administration une fois par jour. */
async function alerteEnseignante(n: any, ens: string, d: string, profils: Ligne[], prog: Map<string, any>, eleves: Set<string>) {
  const siennes = profils.filter((p) => p.enseignante === ens && eleves.has(p.cle))
  if (!siennes.length) return
  const suivis = await lignes('suivi', (q) => q.in('eleve', siennes.map((p) => p.cle)).gte('donnees->>date', ajouterJours(d, -10)))
  for (const p of siennes) {
    const dates = new Set(suivis.filter((s) => s.eleve === p.cle).map((s) => s.donnees?.date))
    const jours = joursManquants(dates, prog.get(p.cle))
    if (jours.length < SEUIL_ALERTE) continue
    await notifier({ id: `alerte-${p.cle}-${jours[jours.length - 1]}`, pour: { type: 'enseignante', id: ens }, categorie: 'suivis',
      titre: `${p.donnees?.prenom ?? 'Une élève'} n’a pas renseigné son suivi depuis ${jours.length} jours.`, detail: 'Jours de repos non comptés.', lien: `/enseignante/eleves/${p.cle}/suivis`, action: 'Voir ses suivis' })
  }
  // Récapitulatif par e-mail à l'administration (une fois par jour, si la clé Brevo est enregistrée).
  const { error } = await serveur.from('enregistrements').insert({ collection: 'relance', cle: `recap-suivis-${d}`, donnees: { id: `recap-suivis-${d}`, date: d, motif: 'Récapitulatif des suivis non renseignés', par: 'Automatique' } })
  if (!error) await alertes(true)
}

/** Annonces arrivées à leur date de publication : notification à chaque destinataire, une seule fois
 *  (même identifiant que celui utilisé par l'administration pour une publication immédiate). */
async function annoncesProgrammees() {
  const auj = aujourdhui()
  let n = 0
  for (const l of await lignes('annonce_recue')) {
    const a = l.donnees
    if (!a?.notifier || !a.debut || a.debut > auj || (a.fin && a.fin < auj)) continue
    const pour = l.eleve ? { type: 'eleve' as const, id: l.eleve } : l.enseignante ? { type: 'enseignante' as const, id: l.enseignante } : null
    if (!pour) continue
    const id = `annonce-${a.id}-${pour.type}-${pour.id}`
    const { data: deja } = await serveur.from('enregistrements').select('cle').eq('collection', 'notification').eq('cle', id).maybeSingle()
    if (deja) continue
    const texte = String(a.texte ?? '')
    await notifier({ id, pour, categorie: 'institut', titre: `Annonce : ${a.titre}`, detail: texte.length > 140 ? texte.slice(0, 137) + '…' : texte || undefined, lien: `/${pour.type}`, action: 'Lire l’annonce' }, pour.type === 'eleve' ? 'communication-admin' : 'ens-communication-admin')
    n++
  }
  return n
}

/** Rappels personnels des élèves : envoyés une seule fois par occurrence, à l'heure de leur appareil. */
async function rappelsPersonnels(maintenant: number) {
  const { data: rappels, error } = await serveur.from('rappels_perso').select('id, compte, donnees, dernier_envoi')
  if (error || !rappels?.length) return 0
  const { data: actifs } = await serveur.from('comptes').select('id').eq('statut', 'actif').in('id', [...new Set(rappels.map((r: any) => r.compte))])
  const ok = new Set((actifs ?? []).map((c: any) => c.id))
  let n = 0
  for (const r of rappels as any[]) {
    const x = r.donnees
    if (!x?.actif || !ok.has(r.compte) || !x.heure || !x.date) continue
    const fz = fuseauDe(x.fuseau)
    let d: string | null = null
    for (const decal of [0, -1]) {
      const { d: jour, jour: js, jourDuMois } = dateDans(fz, maintenant + decal * 86400_000)
      if (jour < x.date) continue
      const debut = jourIso(x.date)
      const dernierDuMois = new Date(Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7), 0)).getUTCDate()
      const tombe = x.repetition === 'une-fois' ? jour === x.date : x.repetition === 'quotidien' ? true : x.repetition === 'jours' ? (x.jours ?? []).includes(js)
        : x.repetition === 'hebdo' ? js === debut : x.repetition === 'mensuel' ? jourDuMois === Math.min(Number(x.date.slice(8)), dernierDuMois) : false
      if (!tombe) continue
      const t = new Date(instantMural(jour, x.heure, fz)).getTime()
      if (maintenant >= t && maintenant - t < 90 * 60000) { d = jour; break }
    }
    if (!d) continue
    const occ = `${d}T${x.heure}`
    if (r.dernier_envoi === occ) continue
    // Réservation de l'occurrence avant l'envoi : deux traitements simultanés n'enverront pas deux fois.
    const { data: pris } = await serveur.from('rappels_perso').update({ dernier_envoi: occ }).eq('id', r.id).or(`dernier_envoi.is.null,dernier_envoi.neq.${occ}`).select('id')
    if (!pris?.length) continue
    await pousser([r.compte], { id: `perso-${r.id}-${occ}`, titre: x.titre, detail: x.description || undefined, lien: '/eleve/rappels' })
    n++
  }
  return n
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

Deno.serve(async (req) => {
  // Accès ouvert à toute adresse : chaque appel est authentifié par le jeton de la personne (en-tête Authorization,
  // jamais par cookie). Une adresse inattendue (ancien lien, adresse technique de l'hébergeur…) ne bloque donc plus les réponses.
  const entetes = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, x-region, traceparent, tracestate, baggage', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400' }
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes })
  const repondre = (statut: number, corps: unknown) => new Response(JSON.stringify(corps), { status: statut, headers: { ...entetes, 'Content-Type': 'application/json' } })
  try {
    configCache = null // réglages relus à chaque appel
    const corps = await req.json().catch(() => ({}))
    const jeton = req.headers.get('x-jeton')

    // Appels de la base (tâches planifiées et événements)
    if (jeton) {
      const { data } = await serveur.from('parametres_serveur').select('valeur').eq('cle', 'jeton_automatisations').maybeSingle()
      if (!data || data.valeur !== jeton) return repondre(403, { erreur: 'jeton' })
      // Les anciennes tâches planifiées passent désormais par le moteur (mêmes envois, sans doublon).
      if (['notifs_auto', 'rappel_soir', 'alertes', 'rappel_cours'].includes(corps.action)) return repondre(200, await moteurNotifs())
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
    if (corps.action === 'etat') {
      // Diagnostic de l'administration : version de la fonction et réglages présents (jamais leur valeur).
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      const { data: vapid } = await serveur.from('parametres_serveur').select('cle').in('cle', ['vapid_public', 'vapid_prive'])
      const { count: appareils } = await serveur.from('abonnements_push').select('endpoint', { count: 'exact', head: true })
      return repondre(200, { version: VERSION, brevo: !!Deno.env.get('BREVO_API_KEY'), vapid: (vapid ?? []).length === 2, appareils: appareils ?? 0 })
    }
    if (corps.action === 'campagnes') {
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      return repondre(200, await campagnes())
    }
    if (corps.action === 'essai-notif') {
      // Aperçu réel d'une notification, envoyé uniquement sur les appareils de l'administratrice qui le demande.
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      const n = await pousser([auth.user.id], { id: `apercu-${Date.now()}`, titre: String(corps.titre ?? '').slice(0, 160) || 'Maison Hafidat', detail: String(corps.detail ?? '').slice(0, 300) || undefined, lien: '/admin/automatisations' })
      return repondre(200, { envoyes: n })
    }
    if (corps.action === 'moteur') {
      // Lancement manuel du moteur par l'administration (mêmes règles, sans doublon).
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      return repondre(200, await moteurNotifs())
    }
    if (corps.action === 'appareil') {
      // Enregistrement de l'appareil pour la personne connectée. Un même téléphone n'a qu'un abonnement, partagé par
      // tous les comptes qui s'y connectent : il est rattaché au dernier compte connecté (jamais à deux comptes à la fois).
      const endpoint = String(corps.endpoint ?? ''), cles = corps.cles ?? {}
      if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || typeof cles.p256dh !== 'string' || typeof cles.auth !== 'string') return repondre(400, { erreur: 'abonnement-invalide' })
      const { data: avant } = await serveur.from('abonnements_push').select('compte').eq('endpoint', endpoint).maybeSingle()
      const { error } = await serveur.from('abonnements_push').upsert({ endpoint, compte: auth.user.id, cles: { p256dh: cles.p256dh, auth: cles.auth }, appareil: String(corps.appareil ?? '').slice(0, 200), cree_le: new Date().toISOString() }, { onConflict: 'endpoint' })
      if (error) { await journaliser({ type: 'appareil', evenement: 'refuse', compte: auth.user.id, appareil: refAppareil(endpoint), raison: error.message }); return repondre(500, { erreur: error.message }) }
      if (!avant || avant.compte !== auth.user.id) await journaliser({ type: 'appareil', evenement: avant ? 'reattribue' : 'nouveau', compte: auth.user.id, ancien: avant?.compte ?? null, appareil: refAppareil(endpoint), detail: String(corps.appareil ?? '').slice(0, 200) })
      await majEtat(auth.user.id, { etat: 'actif', synchro: new Date().toISOString(), appareil: String(corps.appareil ?? '').slice(0, 200), service: serviceDe(endpoint), origine: String(corps.origine ?? '').slice(0, 80) })
      if (avant && avant.compte !== auth.user.id) await majEtat(avant.compte, { etat: 'repris', le: new Date().toISOString() })
      return repondre(200, { ok: true, reattribue: !!avant && avant.compte !== auth.user.id })
    }
    if (corps.action === 'retirer-appareil') {
      // Déconnexion : l'appareil cesse de recevoir les notifications de ce compte.
      const endpoint = String(corps.endpoint ?? '')
      const { count } = await serveur.from('abonnements_push').delete({ count: 'exact' }).eq('endpoint', endpoint).eq('compte', auth.user.id)
      if (count) await journaliser({ type: 'appareil', evenement: 'retire', compte: auth.user.id, appareil: refAppareil(endpoint) })
      return repondre(200, { ok: true })
    }
    if (corps.action === 'rapport-appareil') {
      // Échec d'activation signalé par un appareil : visible dans le diagnostic de l'administration.
      const echec = { etape: String(corps.etape ?? '').slice(0, 40), cause: String(corps.cause ?? '').slice(0, 30), raison: String(corps.detail ?? '').slice(0, 300), origine: String(corps.origine ?? '').slice(0, 80), installee: !!corps.installee, duree: Number(corps.duree) || null }
      await journaliser({ type: 'activation', resultat: 'echec', compte: auth.user.id, ...echec, detail: String(corps.appareil ?? '').slice(0, 200) })
      await majEtat(auth.user.id, { etat: 'echec', echec: { le: new Date().toISOString(), ...echec, appareil: String(corps.appareil ?? '').slice(0, 200) } })
      return repondre(200, { ok: true })
    }
    if (corps.action === 'etat-appareil') {
      // État signalé par l'appareil (autorisation refusée, jamais demandée, application à installer…), au plus une fois par jour.
      const etat = String(corps.etat ?? '').slice(0, 20)
      if (!['refuse', 'inactif', 'installer-ios', 'indisponible', 'actif'].includes(etat)) return repondre(400, { erreur: 'etat' })
      await majEtat(auth.user.id, { etat, le: new Date().toISOString(), permission: String(corps.permission ?? '').slice(0, 12), appareil: String(corps.appareil ?? '').slice(0, 200), origine: String(corps.origine ?? '').slice(0, 80), installee: !!corps.installee })
      return repondre(200, { ok: true })
    }
    if (corps.action === 'essai-compte') {
      // Notification de test envoyée par l'administration à une personne précise (après confirmation dans l'interface).
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      const compte = String(corps.compte ?? '')
      const { count: appareils } = await serveur.from('abonnements_push').select('endpoint', { count: 'exact', head: true }).eq('compte', compte)
      const n = await pousser([compte], { id: `essai-admin-${Date.now()}`, titre: 'Maison Hafidat', detail: 'Notification de test : vos notifications fonctionnent sur cet appareil.', lien: '/' })
      await journaliser({ type: 'test', compte, par: auth.user.id, appareils: appareils ?? 0, acceptes: n })
      return repondre(200, { envoyes: n, appareils: appareils ?? 0 })
    }
    if (corps.action === 'etat-push') {
      // Diagnostic de l'administration : appareils abonnés, comptes associés, journal des derniers envois.
      const { data: moi } = await serveur.from('comptes').select('role, statut').eq('id', auth.user.id).maybeSingle()
      if (moi?.role !== 'admin' || moi.statut === 'suspendu') return repondre(403, { erreur: 'reserve-admin' })
      const { data: appareils } = await serveur.from('abonnements_push').select('endpoint, compte, appareil, cree_le').order('cree_le', { ascending: false })
      const { data: journal } = await serveur.from('enregistrements').select('donnees').eq('collection', JOURNAL).order('cle', { ascending: false }).limit(150)
      const ids = [...new Set([...(appareils ?? []).map((a: any) => a.compte), ...(journal ?? []).flatMap((j: any) => [j.donnees.compte, j.donnees.ancien]).filter(Boolean)])]
      const { data: etats } = await serveur.from('enregistrements').select('cle, donnees').eq('collection', ETAT)
      const { data: personnes } = await serveur.from('comptes').select('id, prenom, nom, role, email, statut').in('role', ['eleve', 'enseignante']).neq('statut', 'suspendu')
      const connus = new Set((personnes ?? []).map((c: any) => c.id))
      const autres = ids.filter((i) => !connus.has(i))
      const { data: comptesAutres } = autres.length ? await serveur.from('comptes').select('id, prenom, nom, role, email, statut').in('id', autres) : { data: [] }
      const comptes = [...(personnes ?? []), ...(comptesAutres ?? [])]
      const v = await clesVapid()
      return repondre(200, {
        version: VERSION, cle: v.publique.slice(0, 12),
        appareils: (appareils ?? []).map((a: any) => ({ appareil: refAppareil(a.endpoint), service: serviceDe(a.endpoint), compte: a.compte, detail: a.appareil, le: a.cree_le })),
        journal: (journal ?? []).map((j: any) => j.donnees),
        comptes,
        etats: (etats ?? []).map((e: any) => ({ compte: e.cle, ...e.donnees })),
      })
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
