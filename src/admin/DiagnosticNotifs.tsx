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
type Entree = { date: string; type: 'envoi' | 'appareil' | 'activation'; compte?: string; ancien?: string | null; appareil?: string; service?: string; notification?: string; titre?: string; resultat?: string; statut?: number | null; raison?: string; evenement?: string; etape?: string; detail?: string }
type Etat = { version: string; cle: string; appareils: Appareil[]; journal: Entree[]; comptes: Compte[] }

const ROLES: Record<string, string> = { admin: 'Administration', enseignante: 'Enseignante', eleve: 'Élève' }
const ETAPES: Record<string, string> = { support: 'appareil non compatible', autorisation: 'autorisation', 'service-worker': 'démarrage du service de l’application', cle: 'clé du serveur', abonnement: 'abonnement du téléphone', enregistrement: 'enregistrement sur le serveur' }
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
  if (e.type === 'activation') return { texte: `Activation échouée · étape « ${ETAPES[e.etape ?? ''] ?? e.etape} »${e.raison ? ` : ${e.raison}` : ''}`, ton: 'non' }
  const ev: Record<string, string> = { nouveau: 'Appareil relié', reattribue: 'Appareil repris par ce compte (changement de compte sur le même appareil)', retire: 'Appareil détaché (déconnexion ou désactivation)', refuse: `Enregistrement refusé${e.raison ? ` : ${e.raison}` : ''}` }
  return { texte: ev[e.evenement ?? ''] ?? e.evenement ?? 'Appareil', ton: e.evenement === 'refuse' ? 'non' : 'neutre' }
}

const TONS = { ok: ['#E3E8D5', '#3F4A26'], non: ['#F2D9D3', '#8A2A22'], neutre: ['#EFE3D3', '#5C4A3A'] } as const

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
    setEtat({ version: String(d.version ?? ''), cle: String(d.cle ?? ''), appareils: d.appareils, journal: d.journal, comptes: Array.isArray(d.comptes) ? d.comptes : [] })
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
