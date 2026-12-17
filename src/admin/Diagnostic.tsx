// Administration › Diagnostic : vérifie depuis votre session ce qui est réellement installé (scripts SQL, stockage,
// tâches planifiées, fonction serveur, e-mails Brevo, notifications). Ne lit aucune donnée d'élève, n'envoie rien.

import { useEffect, useState, type ReactNode } from 'react'
import { MODE_REEL } from '../auth/local'
import { supabase } from '../auth/client'
import { etatPush } from '../notifs/push'
import { lireErreursSynchro } from '../donnees/synchro'
import CadreAdmin, { EnTeteAdmin, Note, Section } from './ui'

type Etat = 'ok' | 'non' | 'inconnu'
interface Ligne { nom: string; etat: Etat; detail: string; action?: string }
const TACHES: Record<string, string> = {
  'mh-rappel-soir': 'Rappel du suivi (soir)', 'mh-alertes': 'Alertes aux enseignantes (matin)', 'mh-rappel-cours': 'Rappel avant les cours',
  'mh-campagnes': 'Notifications programmées', 'mh-paiements': 'Rappels de paiement',
}
const VERSION_ATTENDUE = '2026-12-16 · finalisation'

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
  const { data: f, error: ef } = await sb.functions.invoke('automatisations', { body: { action: 'etat' } })
  if (ef || !f) {
    // Détail précis de la réponse, pour savoir s'il s'agit d'une ancienne version, d'une erreur ou d'un problème d'accès.
    let code = ''; let statut = 0; let texte = ''
    const rep = (ef as { context?: unknown })?.context
    if (rep instanceof Response) {
      statut = rep.status
      try { texte = (await rep.clone().text()).slice(0, 160); code = JSON.parse(texte)?.erreur ?? '' } catch { /* réponse non lisible */ }
    } else texte = String((ef as Error)?.message ?? '').slice(0, 160)
    const detail = code === 'action' ? 'Ancienne version installée : le nouveau code n’est pas encore déployé.'
      : statut === 401 ? 'La fonction répond mais refuse la connexion (401). Vérifiez que « Verify JWT » est bien désactivé.'
        : statut === 403 ? 'La fonction répond mais refuse l’accès (403) : ce compte n’est pas reconnu comme administration.'
          : statut >= 500 ? `La fonction a rencontré une erreur (${statut}). Consultez l’onglet « Logs » de la fonction dans Supabase.`
            : statut ? `Réponse inattendue (${statut}${code ? ` · ${code}` : ''}).`
              : `Fonction injoignable${texte ? ` : ${texte}` : ''}.`
    l.push({ nom: 'Fonction serveur « automatisations »', etat: 'non', detail, action: code === 'action' || statut === 404 ? 'Dans Supabase › Edge Functions › automatisations › Code : coller le fichier 7 puis cliquer sur « Deploy updates ».' : undefined })
  } else {
    const x = f as { version: string; brevo: boolean; vapid: boolean }
    l.push({ nom: 'Fonction serveur « automatisations »', etat: x.version === VERSION_ATTENDUE ? 'ok' : 'non', detail: `Version ${x.version}${x.version === VERSION_ATTENDUE ? '' : ` (attendue : ${VERSION_ATTENDUE})`}.` })
    l.push({ nom: 'E-mails (clé Brevo)', etat: x.brevo ? 'ok' : 'non', detail: x.brevo ? 'Clé enregistrée dans Supabase.' : 'Clé absente : les e-mails ne partent pas.' })
    l.push({ nom: 'Clés des notifications (VAPID)', etat: x.vapid ? 'ok' : 'inconnu', detail: x.vapid ? 'Générées.' : 'Elles seront créées au premier abonnement.' })
  }
  // Essai d'écriture réel, sur une ligne technique sans aucune donnée personnelle, aussitôt supprimée.
  const essai = { collection: 'diagnostic', cle: 'essai-ecriture', eleve: null, enseignante: null, donnees: { le: new Date().toISOString() } }
  const { error: ee } = await sb.from('enregistrements').upsert(essai, { onConflict: 'collection,cle' })
  const { error: es } = ee ? { error: null } : await sb.from('enregistrements').delete().eq('collection', 'diagnostic').eq('cle', 'essai-ecriture')
  l.push({ nom: 'Enregistrement des modifications', etat: ee || es ? 'non' : 'ok', detail: ee ? `Le serveur refuse l’écriture : ${ee.message}` : es ? `Écriture acceptée, suppression refusée : ${es.message}` : 'Essai d’écriture et de suppression réussi.' })
  const refus = lireErreursSynchro()
  l.push({ nom: 'Envois en attente sur cet appareil', etat: refus.length ? 'non' : 'ok', detail: refus.length ? refus.map((r) => `${r.collection} : ${r.message}`).join(' · ') : 'Aucun refus du serveur.', action: refus.some((r) => r.collection === 'message') ? 'Exécuter le script SQL 12 dans Supabase › SQL Editor (messages du groupe pédagogique).' : undefined })
  const n = await etatPush().catch(() => 'inconnu')
  l.push({ nom: 'Notifications sur cet appareil', etat: n === 'actif' ? 'ok' : n === 'refuse' ? 'non' : 'inconnu', detail: n === 'actif' ? 'Activées.' : n === 'refuse' ? 'Refusées dans le navigateur.' : 'Non activées sur cet appareil.' })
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
      <Note>Ce diagnostic ne lit aucune donnée d’élève et n’envoie aucun message. Le guide des dernières interventions indique quoi faire pour chaque ligne « À faire ».</Note>
    </CadreAdmin>
  )
}
