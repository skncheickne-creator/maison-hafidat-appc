// Administration › Diagnostic › Notifications sur l'écran : appareils abonnés et comptes associés, dernier
// rattachement, abonnements expirés, échecs d'activation signalés par les appareils, dernières tentatives d'envoi
// et réponse du service d'envoi. Réservé à l'administration (la fonction serveur le vérifie).
// « Accepté » = pris en charge par le service d'envoi (Apple, Google…) : la réception sur le téléphone
// n'est jamais confirmée au serveur, elle n'est donc jamais présentée comme acquise.

import { useEffect, useState } from 'react'
import { supabase } from '../auth/client'
import ActiverPush from '../notifs/ActiverPush'
import { Note, Section } from './ui'

type Compte = { id: string; prenom: string | null; nom: string | null; role: string; email: string; statut: string }
type Appareil = { appareil: string; service: string; compte: string; detail: string | null; le: string }
type Entree = { date: string; type: 'envoi' | 'appareil' | 'activation' | 'test'; cause?: string; origine?: string; acceptes?: number; appareils?: number; compte?: string; ancien?: string | null; appareil?: string; service?: string; notification?: string; titre?: string; resultat?: string; statut?: number | null; raison?: string; evenement?: string; etape?: string; detail?: string }
type EtatCompte = {
  compte: string; etat?: string; synchro?: string; le?: string; appareil?: string; origine?: string; permission?: string
  echec?: { le: string; etape?: string; cause?: string; raison?: string; origine?: string; appareil?: string }
  envoi?: { le: string; resultat: string; statut?: number | null; raison?: string; service?: string }
}
type Etat = { version: string; cle: string; appareils: Appareil[]; journal: Entree[]; comptes: Compte[]; etats: EtatCompte[] }

const ROLES: Record<string, string> = { admin: 'Administration', enseignante: 'Enseignante', eleve: 'Élève' }
const ETAPES: Record<string, string> = { support: 'appareil non compatible', autorisation: 'autorisation', 'service-worker': 'démarrage du service de l’application', cle: 'clé du serveur', abonnement: 'abonnement du téléphone', enregistrement: 'enregistrement sur le serveur' }
const CAUSES: Record<string, string> = { 'sans-reponse': 'demande d’autorisation sans réponse', 'service-push': 'service de notifications du téléphone (Google ou Apple) sans réponse', reseau: 'serveur injoignable depuis l’appareil', serveur: 'enregistrement refusé par le serveur', 'service-worker': 'service de l’application non démarré', session: 'session expirée', refuse: 'autorisation refusée', 'non-compatible': 'navigateur non compatible', 'installer-ios': 'application non installée (iPhone)', inconnue: 'cause indéterminée' }
const ADRESSE = 'https://app.maisonhafidat.com'
type Ton = 'ok' | 'non' | 'neutre'
/** Statut technique d'un compte, du plus utile au moins utile pour accompagner la personne. */
function statutDe(e: EtatCompte | undefined, appareils: number): { texte: string; ton: Ton; aide?: string } {
  const apresSynchro = (d?: string) => !!d && (!e?.synchro || d > e.synchro)
  if (appareils > 0) {
    if (e?.envoi?.resultat === 'rejete' && apresSynchro(e.envoi.le)) return { texte: 'Erreur technique', ton: 'non', aide: `Dernier envoi rejeté par le service d’envoi${e.envoi.statut ? ` (${e.envoi.statut})` : ''}.` }
    if (e?.etat === 'echec' && apresSynchro(e.echec?.le)) return { texte: 'Activation incomplète', ton: 'non', aide: `Dernière vérification échouée : ${CAUSES[e.echec?.cause ?? ''] ?? e.echec?.etape ?? ''}.` }
    if (e?.envoi?.resultat === 'accepte') return { texte: 'Opérationnelles lors du dernier contrôle', ton: 'ok' }
    return { texte: 'Appareil relié', ton: 'ok', aide: 'Aucun envoi depuis le rattachement.' }
  }
  if (e?.etat === 'refuse') return { texte: 'Autorisation refusée', ton: 'non', aide: 'Les notifications sont bloquées dans les réglages du téléphone.' }
  if (e?.envoi?.resultat === 'expire') return { texte: 'Abonnement expiré', ton: 'non', aide: 'Il sera recréé automatiquement à la prochaine ouverture de l’application.' }
  if (e?.etat === 'echec') return { texte: 'Activation incomplète', ton: 'non', aide: CAUSES[e.echec?.cause ?? ''] ? `Cause : ${CAUSES[e.echec!.cause!]}.` : undefined }
  if (e?.etat === 'installer-ios') return { texte: 'Application à installer (iPhone)', ton: 'neutre' }
  if (e?.etat === 'inactif') return { texte: 'Notifications pas encore autorisées', ton: 'neutre' }
  if (e?.etat === 'repris') return { texte: 'Appareil repris par un autre compte', ton: 'neutre', aide: 'Un autre compte s’est connecté sur son appareil.' }
  if (e?.etat === 'indisponible') return { texte: 'Navigateur non compatible', ton: 'non' }
  return { texte: 'Appareil non enregistré', ton: 'neutre' }
}
const RESULTATS: Record<string, string> = { accepte: 'accepté par le service d’envoi', rejete: 'rejeté', expire: 'abonnement expiré' }

/** État technique par compte, avec notification de test ciblée (confirmée avant l'envoi). */
function EtatParCompte({ etat, nom }: { etat: Etat; nom: (id?: string | null) => string }) {
  const [role, setRole] = useState<'eleve' | 'enseignante'>('eleve')
  const [aVerifier, setAVerifier] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [envoi, setEnvoi] = useState<Record<string, string>>({})
  const lignes = etat.comptes.filter((c) => c.role === role && c.statut !== 'suspendu')
    .map((c) => {
      const e = etat.etats.find((x) => x.compte === c.id)
      const app = etat.appareils.filter((a) => a.compte === c.id)
      return { c, e, app, s: statutDe(e, app.length) }
    })
    .filter((l) => (!aVerifier || l.s.ton !== 'ok') && (!recherche.trim() || nom(l.c.id).toLowerCase().includes(recherche.trim().toLowerCase())))
    .sort((a, b) => ({ non: 0, neutre: 1, ok: 2 }[a.s.ton] - { non: 0, neutre: 1, ok: 2 }[b.s.ton]) || nom(a.c.id).localeCompare(nom(b.c.id)))
  const tester = async (c: Compte) => {
    const qui = [c.prenom, c.nom].filter(Boolean).join(' ') || c.email
    if (!window.confirm(`Envoyer une notification de test à ${qui} ?

Elle recevra : « Notification de test : vos notifications fonctionnent sur cet appareil. »`)) return
    setEnvoi((x) => ({ ...x, [c.id]: 'Envoi…' }))
    const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'essai-compte', compte: c.id }, timeout: 20000 })
    const d = data as { envoyes?: number; appareils?: number } | null
    let code = ''
    if (error) { try { code = String((await (error as { context?: Response }).context?.clone().json())?.erreur ?? '') } catch { /* */ } }
    setEnvoi((x) => ({ ...x, [c.id]: code === 'action' ? 'Disponible après la mise à jour de la fonction serveur (fichier 18).' : error ? 'L’envoi n’a pas pu être lancé. Réessayez.' : !d?.appareils ? 'Aucun appareil enregistré : rien n’a été envoyé.' : d.envoyes ? `Acceptée par le service d’envoi sur ${d.envoyes} appareil${d.envoyes > 1 ? 's' : ''} sur ${d.appareils}.` : 'Refusée par le service d’envoi : voir le détail ci-dessous après actualisation.' }))
  }
  return (
    <div className="a-carte" style={{ padding: '10px 14px', display: 'grid', gap: 8, minWidth: 0 }}>
      <strong style={{ fontSize: 14.5 }}>État par compte</strong>
      {etat.version < '2026-12-22' && <Note ton="alerte">La fonction serveur installée ({etat.version}) ne fournit pas encore l’état détaillé par compte ni le test ciblé. Déployez le fichier « 18 - Fonction automatisations.ts » (Supabase › Edge Functions › automatisations › Code).</Note>}
      <span className="discret" style={{ fontSize: 12.5 }}>Seuls des éléments techniques sont conservés : type d’appareil, dates et résultats. « Opérationnelles » signifie que le dernier envoi a été accepté par Apple ou Google : la réception elle-même n’est jamais confirmée au serveur.</span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {([['eleve', 'Élèves'], ['enseignante', 'Enseignantes']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={role === k} onClick={() => setRole(k)} className={role === k ? 'a-btn' : 'a-btn-contour'} style={{ height: 30, fontSize: 12.5 }}>{l}</button>)}
        <button type="button" aria-pressed={aVerifier} onClick={() => setAVerifier(!aVerifier)} className={aVerifier ? 'a-btn' : 'a-btn-contour'} style={{ height: 30, fontSize: 12.5 }}>À vérifier</button>
        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher" aria-label="Rechercher un compte" style={{ height: 30, flex: '1 1 140px', minWidth: 0, borderRadius: 7, border: '1px solid var(--sable-fonce)', padding: '0 10px', font: '13px var(--texte)', background: 'var(--beige-clair)' }} />
      </div>
      {lignes.length === 0 ? <span className="discret" style={{ fontSize: 13 }}>Aucun compte à afficher.</span> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid' }}>
          {lignes.map(({ c, e, app, s }) => (
            <li key={c.id} style={{ borderTop: '1px solid var(--sable)', padding: '9px 0', display: 'grid', gap: 3, fontSize: 13, minWidth: 0, overflowWrap: 'anywhere' }}>
              <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700 }}>{[c.prenom, c.nom].filter(Boolean).join(' ') || c.email}</span>
                <span className="a-badge" style={{ background: TONS[s.ton][0], color: TONS[s.ton][1], whiteSpace: 'normal' }}>{s.texte}</span>
              </span>
              {s.aide && <span className="discret">{s.aide}</span>}
              {app.length > 0 && <span className="discret">{app.map((a) => typeAppareil(a.detail)).join(' · ')}</span>}
              {!app.length && (e?.appareil || e?.echec?.appareil) && <span className="discret">{typeAppareil(e.echec?.appareil ?? e.appareil)}</span>}
              <span className="discret">Dernière synchronisation : {e?.synchro ? quand(e.synchro) : app[0] ? quand(app[0].le) : 'jamais'}{e?.envoi ? ` · Dernier envoi : ${quand(e.envoi.le)}, ${RESULTATS[e.envoi.resultat] ?? e.envoi.resultat}` : ''}</span>
              {(e?.echec?.origine || e?.origine) && (e?.echec?.origine ?? e?.origine) !== ADRESSE && <span style={{ color: '#8A2A22' }}>Application ouverte depuis une autre adresse : {e?.echec?.origine ?? e?.origine}</span>}
              <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="a-btn-contour" style={{ height: 28, fontSize: 12.5 }} disabled={!app.length || envoi[c.id] === 'Envoi…'} onClick={() => void tester(c)} title={app.length ? '' : 'Aucun appareil enregistré'}>Envoyer une notification de test</button>
                {envoi[c.id] && <span role="status" style={{ fontSize: 12.5 }}>{envoi[c.id]}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const quand = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Type d'appareil lisible d'après l'identifiant du navigateur. */
export function typeAppareil(ua: string | null | undefined): string {
  const u = ua ?? ''
  const appareil = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Macintosh/.test(u) && /Mobile/.test(u)) ? 'iPad' : /Android/.test(u) ? (/Mobile/.test(u) ? 'Téléphone Android' : 'Tablette Android') : /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC Windows' : /Linux/.test(u) ? 'Ordinateur Linux' : 'Appareil'
  const nav = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : ''
  return nav ? `${appareil} · ${nav}` : appareil
}

function libelleEntree(e: Entree): { texte: string; ton: 'ok' | 'non' | 'neutre' } {
  if (e.type === 'envoi') {
    if (e.resultat === 'accepte') return { texte: `Accepté par le service d’envoi ${e.service ?? ''}`.trim(), ton: 'ok' }
    if (e.resultat === 'expire') return { texte: `Abonnement expiré (${e.statut}) : appareil retiré`, ton: 'neutre' }
    return { texte: `Rejeté par le service d’envoi${e.statut ? ` (${e.statut})` : ''}${e.raison ? ` : ${e.raison}` : ''}`, ton: 'non' }
  }
  if (e.type === 'activation') return { texte: `Activation échouée · ${e.cause && CAUSES[e.cause] ? CAUSES[e.cause] : `étape « ${ETAPES[e.etape ?? ''] ?? e.etape} »`}${e.raison ? ` : ${e.raison}` : ''}${e.origine && e.origine !== ADRESSE ? ` · adresse ${e.origine}` : ''}`, ton: 'non' }
  if (e.type === 'test') return { texte: `Notification de test envoyée par l’administration : ${e.acceptes ?? 0} acceptée(s) sur ${e.appareils ?? 0} appareil(s)`, ton: e.acceptes ? 'ok' : 'neutre' }
  const ev: Record<string, string> = { nouveau: 'Appareil relié', reattribue: 'Appareil repris par ce compte (changement de compte sur le même appareil)', retire: 'Appareil détaché (déconnexion ou désactivation)', refuse: `Enregistrement refusé${e.raison ? ` : ${e.raison}` : ''}` }
  return { texte: ev[e.evenement ?? ''] ?? e.evenement ?? 'Appareil', ton: e.evenement === 'refuse' ? 'non' : 'neutre' }
}

const TONS: Record<Ton, readonly [string, string]> = { ok: ['#E3E8D5', '#3F4A26'], non: ['#F2D9D3', '#8A2A22'], neutre: ['#EFE3D3', '#5C4A3A'] } as const

export default function DiagnosticNotifs() {
  const [etat, setEtat] = useState<Etat | null>(null)
  const [erreur, setErreur] = useState('')
  const [filtre, setFiltre] = useState<'tout' | 'envoi' | 'erreurs' | 'appareil'>('tout')
  const charger = async () => {
    setErreur('')
    const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'etat-push' } })
    if (error) {
      let code = ''
      try { code = String((await (error as { context?: Response }).context?.clone().json())?.erreur ?? '') } catch { /* */ }
      setErreur(code === 'action' ? 'La fonction serveur installée est antérieure au 19 décembre : elle ne fournit pas encore ce détail. Déployez la fonction 16 (Supabase › Edge Functions › automatisations › Code).' : `Détail indisponible : ${code || error.message}`)
      return
    }
    const d = data as Partial<Etat> | null
    if (!d || !Array.isArray(d.appareils) || !Array.isArray(d.journal)) {
      setErreur('La fonction serveur installée ne fournit pas encore ce détail. Déployez la fonction 16 (Supabase › Edge Functions › automatisations › Code).')
      return
    }
    setEtat({ version: String(d.version ?? ''), cle: String(d.cle ?? ''), appareils: d.appareils, journal: d.journal, comptes: Array.isArray(d.comptes) ? d.comptes : [], etats: Array.isArray(d.etats) ? d.etats : [] })
  }
  useEffect(() => { void charger() }, [])
  const nom = (id?: string | null) => {
    const c = etat?.comptes.find((x) => x.id === id)
    return c ? `${[c.prenom, c.nom].filter(Boolean).join(' ') || c.email} · ${ROLES[c.role] ?? c.role}${c.statut === 'suspendu' ? ' (suspendu)' : ''}` : id ? 'Compte supprimé' : '—'
  }
  const journal = (etat?.journal ?? []).filter((e) => filtre === 'tout' || (filtre === 'envoi' ? e.type === 'envoi' : filtre === 'appareil' ? e.type !== 'envoi' : libelleEntree(e).ton === 'non'))
  const envois = (etat?.journal ?? []).filter((e) => e.type === 'envoi')
  const stats = { acceptes: envois.filter((e) => e.resultat === 'accepte').length, rejetes: envois.filter((e) => e.resultat === 'rejete').length, expires: envois.filter((e) => e.resultat === 'expire').length }

  return (
    <Section titre="Notifications sur l’écran" action={<button type="button" className="a-btn-contour" onClick={() => void charger()}>Actualiser</button>}>
      <div style={{ display: 'grid', gap: 14, minWidth: 0 }}>
        <div className="a-carte" style={{ padding: '10px 14px', minWidth: 0 }}>
          <strong style={{ fontSize: 14.5 }}>Cet appareil</strong>
          <ActiverPush />
        </div>
        {erreur && <Note ton="alerte">{erreur}</Note>}
        {!etat && !erreur && <p className="discret" role="status">Chargement…</p>}
        {etat && (
          <>
            <EtatParCompte etat={etat} nom={nom} />
            <div className="a-carte" style={{ padding: '10px 14px', display: 'grid', gap: 6 }}>
              <strong style={{ fontSize: 14.5 }}>Appareils abonnés ({etat.appareils.length})</strong>
              {etat.appareils.length === 0 ? <span className="discret" style={{ fontSize: 13 }}>Aucun appareil abonné pour le moment.</span> : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid' }}>
                  {etat.appareils.map((a) => (
                    <li key={a.appareil + a.compte} style={{ borderTop: '1px solid var(--sable)', padding: '7px 0', display: 'grid', gap: 2, fontSize: 13, minWidth: 0 }}>
                      <span style={{ fontWeight: 700 }}>{nom(a.compte)}</span>
                      <span>{typeAppareil(a.detail)} <span className="discret">· {a.appareil}</span></span>
                      <span className="discret">Dernier rattachement : {quand(a.le)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <span className="discret" style={{ fontSize: 12.5, overflowWrap: 'anywhere' }}>Un appareil n’est relié qu’au dernier compte qui s’y est connecté ; il est détaché à la déconnexion. Fonction {etat.version} · clé {etat.cle}…</span>
            </div>
            <div className="a-carte" style={{ padding: '10px 14px', display: 'grid', gap: 8 }}>
              <strong style={{ fontSize: 14.5 }}>Dernières tentatives et événements</strong>
              <span className="discret" style={{ fontSize: 13 }}>Sur les {envois.length} derniers envois : {stats.acceptes} acceptés par le service d’envoi, {stats.rejetes} rejetés, {stats.expires} abonnements expirés. « Accepté » signifie pris en charge par Apple, Google ou Mozilla : la réception sur le téléphone ne peut pas être confirmée par le serveur.</span>
              <div role="radiogroup" aria-label="Filtrer" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {([['tout', 'Tout'], ['erreurs', 'Erreurs'], ['envoi', 'Envois'], ['appareil', 'Appareils et activations']] as const).map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={filtre === k} onClick={() => setFiltre(k)} className={filtre === k ? 'a-btn' : 'a-btn-contour'} style={{ height: 30, fontSize: 12.5 }}>{l}</button>
                ))}
              </div>
              {journal.length === 0 ? <span className="discret" style={{ fontSize: 13 }}>Rien à afficher.</span> : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                  {journal.slice(0, 80).map((e, i) => {
                    const l = libelleEntree(e)
                    return (
                      <li key={e.date + i} style={{ borderTop: '1px solid var(--sable)', paddingTop: 6, display: 'grid', gap: 2, fontSize: 13, minWidth: 0, overflowWrap: 'anywhere' }}>
                        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
                          <span className="discret" style={{ whiteSpace: 'nowrap' }}>{quand(e.date)}</span>
                          <span className="a-badge" style={{ background: TONS[l.ton][0], color: TONS[l.ton][1], whiteSpace: 'normal', overflowWrap: 'anywhere', textAlign: 'left' }}>{l.texte}</span>
                        </span>
                        <span>{nom(e.compte)}{e.type === 'appareil' && e.evenement === 'reattribue' && e.ancien ? ` (auparavant : ${nom(e.ancien)})` : ''}{e.titre ? ` · « ${e.titre} »` : ''}</span>
                        {(e.appareil || e.detail) && <span className="discret">{[e.detail ? typeAppareil(e.detail) : '', e.appareil].filter(Boolean).join(' · ')}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </Section>
  )
}
