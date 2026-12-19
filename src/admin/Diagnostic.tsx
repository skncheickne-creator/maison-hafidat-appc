// Administration › Diagnostic : vérifie depuis votre session ce qui est réellement installé (scripts SQL, stockage,
// tâches planifiées, fonction serveur, e-mails Brevo, notifications). Ne lit aucune donnée d'élève, n'envoie rien.

import { useEffect, useState, type ReactNode } from 'react'
import { MODE_REEL } from '../auth/local'
import { supabase, PROJET } from '../auth/client'
import { etatPush } from '../notifs/push'
import { lireErreursSynchro } from '../donnees/synchro'
import CadreAdmin, { EnTeteAdmin, Note, Section } from './ui'
import DiagnosticNotifs from './DiagnosticNotifs'

type Etat = 'ok' | 'non' | 'inconnu'
interface Ligne { nom: string; etat: Etat; detail: string; action?: string }
const TACHES: Record<string, string> = {
  'mh-rappel-soir': 'Rappel du suivi (soir)', 'mh-alertes': 'Alertes aux enseignantes (matin)', 'mh-rappel-cours': 'Rappel avant les cours',
  'mh-campagnes': 'Notifications programmées', 'mh-paiements': 'Rappels de paiement',
}
const VERSION_ATTENDUE = '2026-12-19 · appareils'

type EtatFonction = { version: string; brevo: boolean; vapid: boolean }
const NOM_FONCTION = 'Fonction serveur « automatisations » (depuis cet appareil)'

/** Appel direct de la fonction, en deux temps, pour nommer la cause exacte d'un échec :
 *  1. avec votre connexion (comme le fait l'application) ;
 *  2. si la requête n'a pas pu partir, sans connexion : la fonction doit alors répondre « non-connecte ». */
async function sonderFonction(sb: ReturnType<typeof supabase>): Promise<{ ligne: Ligne; etat?: EtatFonction }> {
  const url = `${PROJET.url.replace(/\/+$/, '')}/functions/v1/automatisations`
  const appel = async (jeton?: string) => {
    const ctrl = new AbortController(); const minuteur = window.setTimeout(() => ctrl.abort(), 15000)
    try {
      const r = await fetch(url, { method: 'POST', signal: ctrl.signal, body: JSON.stringify({ action: 'etat' }),
        headers: { 'Content-Type': 'application/json', apikey: PROJET.cle, ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) } })
      const texte = await r.text()
      let corps: Record<string, unknown> = {}
      try { corps = JSON.parse(texte) } catch { /* réponse non JSON */ }
      return { statut: r.status, corps, texte: texte.slice(0, 160) }
    } catch (e) {
      return { echec: (e as Error)?.name === 'AbortError' ? 'délai de 15 secondes dépassé' : String((e as Error)?.message ?? e) }
    } finally { window.clearTimeout(minuteur) }
  }
  const { data: s, error: es } = await sb.auth.getSession()
  const jeton = s.session?.access_token
  if (es || !jeton) return { ligne: { nom: NOM_FONCTION, etat: 'inconnu', detail: `Session illisible sur cet appareil${es ? ` : ${es.message}` : ''}. Déconnectez-vous puis reconnectez-vous.` } }
  const r = await appel(jeton)
  if ('echec' in r) {
    const r2 = await appel()
    const joignable = !('echec' in r2) && r2.statut === 401
    return { ligne: { nom: NOM_FONCTION, etat: 'non', detail: joignable
      ? `La fonction est en ligne et répond, mais la demande portant votre connexion n'a pas abouti (${r.echec}). Cause probable : la fonction s'interrompt en traitant votre demande — l'onglet « Logs » de la fonction dans Supabase en donne le détail.`
      : `La fonction n'a pas pu être jointe depuis cet appareil (${r.echec}${'echec' in r2 ? '' : ` ; sans connexion : réponse ${r2.statut}`}). Vérifiez la connexion Internet de l'appareil, un bloqueur de contenu ou un VPN.` } }
  }
  const code = String(r.corps.erreur ?? '')
  if (r.statut === 200 && typeof r.corps.version === 'string') {
    const e = r.corps as unknown as EtatFonction
    return { etat: e, ligne: { nom: NOM_FONCTION, etat: e.version === VERSION_ATTENDUE ? 'ok' : 'non', detail: `Version ${e.version}${e.version === VERSION_ATTENDUE ? '' : ` (attendue : ${VERSION_ATTENDUE})`}.`,
      action: e.version === VERSION_ATTENDUE ? undefined : 'Remplacer le code par celui du fichier « 16 - Fonction automatisations.ts » : Supabase › Edge Functions › automatisations › Code, puis « Deploy ». Les notifications fonctionnent déjà sans cela ; la mise à jour ajoute le détail des envois ci-dessous.' } }
  }
  const detail = code === 'action' ? 'Ancienne version installée : elle ne connaît pas le diagnostic.'
    : r.statut === 401 ? `La fonction ne reconnaît pas votre connexion (401${code ? ` · ${code}` : ''}). Déconnectez-vous puis reconnectez-vous ; si cela persiste, vérifiez que « Verify JWT » est désactivé.`
      : r.statut === 403 ? 'La fonction répond mais ce compte n’est pas reconnu comme administration (403).'
        : `Réponse ${r.statut}${code ? ` · ${code}` : ''}${!code && r.texte ? ` : ${r.texte}` : ''}.`
  return { ligne: { nom: NOM_FONCTION, etat: 'non', detail } }
}

/** Vérification indépendante du navigateur : la base appelle elle-même la fonction, comme pour les rappels et les notifications. */
async function verifierDepuisLaBase(sb: ReturnType<typeof supabase>): Promise<Ligne> {
  const nom = 'Automatisations (appel réel depuis la base)'
  const { data: essaiId, error } = await sb.rpc('verifier_automatisations')
  if (error) {
    const absent = /verifier_automatisations|PGRST202|Could not find/i.test(`${error.code} ${error.message}`)
    return { nom, etat: absent ? 'non' : 'inconnu', detail: absent ? 'Vérification disponible après le script SQL 12.' : `Vérification impossible : ${error.message}`, action: absent ? 'Exécuter le script SQL 12 dans Supabase › SQL Editor.' : undefined }
  }
  await new Promise((ok) => window.setTimeout(ok, 5000)) // la base envoie l'appel juste après sa demande
  const { data } = await sb.rpc('reponses_automatisations', { essai: essaiId ?? null })
  const rep = ((data ?? []) as { statut: number | null; delai: boolean; erreur: string; le: string; est_essai: boolean }[])
  const essai = rep.find((x) => x.est_essai)
  const derniere = essai ?? rep[0]
  if (!derniere) return { nom, etat: 'inconnu', detail: 'Aucune réponse enregistrée pour le moment : touchez « Vérifier à nouveau » dans une minute.' }
  const quand = new Date(derniere.le).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  if (derniere.statut === 200) return { nom, etat: 'ok', detail: `La base joint la fonction : réponse 200 (${quand}). Rappels et notifications automatiques opérationnels.` }
  return { nom, etat: 'non', detail: `Dernière réponse de la fonction à la base : ${derniere.delai ? 'délai dépassé' : derniere.statut ?? 'aucune'}${derniere.erreur ? ` · ${derniere.erreur}` : ''} (${quand}).` }
}

async function diagnostiquer(): Promise<Ligne[]> {
  const l: Ligne[] = []
  const sb = supabase()
  const { data: d, error } = await sb.rpc('etat_installation')
  if (error) {
    const absent = /etat_installation|PGRST202|Could not find/i.test(`${error.code} ${error.message}`)
    l.push({ nom: 'Script SQL 11 (finalisation)', etat: absent ? 'non' : 'inconnu', detail: absent ? 'Non installé.' : `Vérification impossible : ${error.message}`, action: absent ? 'Exécuter le script 11 dans Supabase › SQL Editor (voir le guide).' : undefined })
    const { error: e10 } = await sb.rpc('resultats_sondage', { id_sondage: '__diagnostic__' })
    const absent10 = !!e10 && /resultats_sondage|PGRST202|Could not find/i.test(`${e10.code} ${e10.message}`)
    l.push({ nom: 'Script SQL 10 (évolutions)', etat: e10 ? (absent10 ? 'non' : 'inconnu') : 'ok', detail: e10 ? (absent10 ? 'Non installé.' : e10.message) : 'Installé.' })
  } else {
    const x = d as { script10: boolean; fichiers: boolean; jeton: boolean; declencheur: boolean; taches: { nom: string; horaire: string; active: boolean }[]; appareils: number }
    l.push({ nom: 'Script SQL 10 (évolutions)', etat: x.script10 ? 'ok' : 'non', detail: x.script10 ? 'Installé.' : 'Non installé.' })
    l.push({ nom: 'Script SQL 11 (finalisation)', etat: 'ok', detail: 'Installé : devoirs, évaluations, correction de l’enregistrement des nouvelles lignes.' })
    l.push({ nom: 'Stockage privé des fichiers', etat: x.fichiers ? 'ok' : 'non', detail: x.fichiers ? 'Espace « fichiers » privé présent.' : 'Espace « fichiers » absent ou public.' })
    l.push({ nom: 'Lien entre la base et la fonction serveur', etat: x.jeton && x.declencheur ? 'ok' : 'non', detail: x.jeton && x.declencheur ? 'Jeton et déclencheur des notifications présents.' : 'Jeton ou déclencheur manquant (script 5).' })
    for (const [k, nom] of Object.entries(TACHES)) {
      const t = x.taches.find((y) => y.nom === k)
      l.push({ nom: `Tâche planifiée : ${nom}`, etat: t?.active ? 'ok' : 'non', detail: t ? `${t.active ? 'Active' : 'Désactivée'} · ${t.horaire} (heure UTC)` : 'Absente.' })
    }
    l.push({ nom: 'Appareils abonnés aux notifications', etat: x.appareils > 0 ? 'ok' : 'inconnu', detail: `${x.appareils} appareil${x.appareils > 1 ? 's' : ''}.` })
  }
  const f = await sonderFonction(sb)
  l.push(f.ligne)
  if (f.etat) {
    const x = f.etat
    l.push({ nom: 'E-mails (clé Brevo)', etat: x.brevo ? 'ok' : 'non', detail: x.brevo ? 'Clé enregistrée dans Supabase.' : 'Clé absente : les e-mails ne partent pas.' })
    l.push({ nom: 'Clés des notifications (VAPID)', etat: x.vapid ? 'ok' : 'inconnu', detail: x.vapid ? 'Générées.' : 'Elles seront créées au premier abonnement.' })
  }
  l.push(await verifierDepuisLaBase(sb))
  // Script 13 : tables des préférences et des rappels personnels (l'administration n'en lit aucun contenu).
  const { error: e13 } = await sb.from('rappels_perso').select('id', { count: 'exact', head: true })
  const { error: e13b } = await sb.from('preferences_notif').select('compte', { count: 'exact', head: true })
  l.push({ nom: 'Script SQL 13 (notifications et rappels personnels)', etat: e13 || e13b ? 'non' : 'ok', detail: e13 || e13b ? 'Pas encore installé.' : 'Installé : préférences, rappels personnels, vérification toutes les 5 minutes.', action: e13 || e13b ? 'Après avoir déployé la fonction 8, exécuter le script SQL 13 dans Supabase › SQL Editor.' : undefined })
  // Essai d'écriture réel, sur une ligne technique sans aucune donnée personnelle, aussitôt supprimée.
  const essai = { collection: 'diagnostic', cle: 'essai-ecriture', eleve: null, enseignante: null, donnees: { le: new Date().toISOString() } }
  const { error: ee } = await sb.from('enregistrements').upsert(essai, { onConflict: 'collection,cle' })
  const { error: es } = ee ? { error: null } : await sb.from('enregistrements').delete().eq('collection', 'diagnostic').eq('cle', 'essai-ecriture')
  l.push({ nom: 'Enregistrement des modifications', etat: ee || es ? 'non' : 'ok', detail: ee ? `Le serveur refuse l’écriture : ${ee.message}` : es ? `Écriture acceptée, suppression refusée : ${es.message}` : 'Essai d’écriture et de suppression réussi.' })
  const refus = lireErreursSynchro()
  l.push({ nom: 'Envois en attente sur cet appareil', etat: refus.length ? 'non' : 'ok', detail: refus.length ? refus.map((r) => `${r.collection} : ${r.message}`).join(' · ') : 'Aucun refus du serveur.', action: refus.some((r) => r.collection === 'message') ? 'Exécuter le script SQL 12 dans Supabase › SQL Editor (messages du groupe pédagogique).' : undefined })
  const n = await etatPush().catch(() => 'inconnu')
  const textes: Record<string, string> = { actif: 'Activées et reliées à ce compte.', 'a-retablir': 'Autorisées par l’appareil, à relier à ce compte (fait automatiquement à l’ouverture).', inactif: 'Autorisation jamais demandée sur cet appareil.', refuse: 'Refusées dans les réglages de l’appareil.', 'installer-ios': 'iPhone : application à installer sur l’écran d’accueil.', indisponible: 'Navigateur sans notifications.' }
  l.push({ nom: 'Notifications sur cet appareil', etat: n === 'actif' ? 'ok' : n === 'refuse' ? 'non' : 'inconnu', detail: textes[n] ?? 'État inconnu.' })
  return l
}

const PASTILLE: Record<Etat, [string, string, string]> = { ok: ['#E3E8D5', '#3F4A26', 'Opérationnel'], non: ['#F2D9D3', '#8A2A22', 'À faire'], inconnu: ['#EFE3D3', '#5C4A3A', 'À vérifier'] }

export default function DiagnosticAdmin() {
  const [lignes, setLignes] = useState<Ligne[] | null>(null)
  const [encours, setEncours] = useState(false)
  const lancer = async () => { setEncours(true); try { setLignes(await diagnostiquer()) } finally { setEncours(false) } }
  useEffect(() => { if (MODE_REEL) void lancer() }, [])
  let contenu: ReactNode
  if (!MODE_REEL) contenu = <Note>Démonstration : le diagnostic interroge l’installation réelle et ne fonctionne que dans l’application en ligne.</Note>
  else if (!lignes) contenu = <p className="discret" role="status">Vérification en cours…</p>
  else contenu = (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
      {lignes.map((x) => (
        <li key={x.nom} className="a-carte" style={{ padding: '10px 14px', display: 'grid', gap: 4 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
            <strong style={{ fontWeight: 700, fontSize: 14.5 }}>{x.nom}</strong>
            <span className="a-badge" style={{ background: PASTILLE[x.etat][0], color: PASTILLE[x.etat][1] }}>{PASTILLE[x.etat][2]}</span>
          </span>
          <span className="discret" style={{ fontSize: 13 }}>{x.detail}</span>
          {x.action && <span style={{ fontSize: 13 }}>{x.action}</span>}
        </li>
      ))}
    </ul>
  )
  return (
    <CadreAdmin actif="parametres">
      <EnTeteAdmin titre="Diagnostic" surtitre="Paramètres" retour="/admin/parametres" actions={MODE_REEL ? <button type="button" className="a-btn-contour" disabled={encours} onClick={() => void lancer()}>{encours ? 'Vérification…' : 'Vérifier à nouveau'}</button> : undefined} />
      <Section titre="Installation">{contenu}</Section>
      {MODE_REEL && <DiagnosticNotifs />}
      <Note>Ce diagnostic ne lit aucune donnée d’élève et n’envoie aucun message. Le guide des dernières interventions indique quoi faire pour chaque ligne « À faire ».</Note>
    </CadreAdmin>
  )
}
