// Accompagnement de l'élève pour recevoir les notifications sur son téléphone, avec le niveau d'insistance choisi
// par l'administration (formule, groupe ou élève) :
// - invitation : proposée à l'ouverture, au plus une fois par jour (« Plus tard ») ;
// - insistant  : proposée à chaque ouverture de l'application tant que les notifications ne sont pas activées ;
// - bloquant   : l'application reste masquée tant que les notifications ne sont pas activées.
// Jamais bloquant sur un appareil qui ne peut pas recevoir de notifications (centre de notifications de l'application),
// ni quand l'activation échoue pour une raison technique (l'élève peut alors continuer).
// Si l'élève coupe les notifications dans les réglages du téléphone, l'écran revient, avec les instructions de son appareil.

import { useEffect, useState } from 'react'
import { MODE_REEL, cleLocale } from '../auth/local'
import { moiId } from '../auth/session'
import { FeuilleInstallation, plateforme, useInstallation } from '../commun/Installer'
import { useNotifsAuto, type Insistance } from './auto'
import { activerPush, etatPush, type EtatPush } from './push'

const CLE = 'mh-embarquement-notifs'
const reporteJusqua = () => { try { return Number(localStorage.getItem(cleLocale(CLE)) ?? 0) } catch { return 0 } }
let reporteSession = false   // « Plus tard » (insistant) : jusqu'à la prochaine ouverture de l'application
let contourneSession = false // activation impossible pour une raison technique : l'élève continue

function InstructionsReactivation() {
  const p = plateforme()
  const etapes = p === 'ios'
    ? ['Ouvre l’application Réglages de ton iPhone.', 'Touche « Notifications », puis « Maison Hafidat ».', 'Active « Autoriser les notifications ».', 'Reviens ici : l’écran se mettra à jour.']
    : p === 'android'
      ? ['Appuie longuement sur l’icône Maison Hafidat, puis sur « Infos sur l’appli » (ou ⓘ).', 'Touche « Notifications » et active-les.', 'Si l’application est ouverte dans Chrome : menu ⋮ › Paramètres › Paramètres des sites › Notifications › app.maisonhafidat.com › Autoriser.', 'Reviens ici : l’écran se mettra à jour.']
      : ['Clique sur le cadenas (ou l’icône de réglages) à gauche de l’adresse app.maisonhafidat.com.', 'Dans « Notifications », choisis « Autoriser ».', 'Recharge la page.']
  return (
    <div style={{ margin: '14px 0 0', padding: '12px 14px', borderRadius: 10, background: '#F2E2D0', fontSize: 13.5, lineHeight: 1.45 }}>
      <strong style={{ display: 'block', marginBottom: 4 }}>Les notifications sont désactivées sur cet appareil</strong>
      <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 3 }}>{etapes.map((e) => <li key={e}>{e}</li>)}</ol>
    </div>
  )
}

export default function EmbarquementNotifs() {
  const d = useNotifsAuto()
  const insistance: Insistance = d.destinataires[`eleve:${moiId('maryam')}`]?.autorisation ?? 'invitation'
  const [etat, setEtat] = useState<EtatPush | null>(null)
  const [ferme, setFerme] = useState(false)
  const [installer, setInstaller] = useState(false)
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [echecTechnique, setEchecTechnique] = useState(false)
  const { installee } = useInstallation()
  useEffect(() => {
    if (!MODE_REEL) return
    const verifier = () => { void etatPush().then(setEtat) }
    verifier()
    // Retour depuis les réglages du téléphone : l'état est vérifié à nouveau.
    const surRetour = () => { if (document.visibilityState === 'visible') verifier() }
    document.addEventListener('visibilitychange', surRetour)
    return () => document.removeEventListener('visibilitychange', surRetour)
  }, [])
  if (!etat || !['inactif', 'installer-ios', 'refuse'].includes(etat) || contourneSession) return null
  const bloquant = insistance === 'bloquant'
  if (!bloquant && (ferme || reporteSession || (insistance === 'invitation' && Date.now() < reporteJusqua()))) return null

  const plusTard = () => {
    if (insistance === 'invitation') { try { localStorage.setItem(cleLocale(CLE), String(Date.now() + 20 * 3600_000)) } catch { /* */ } }
    reporteSession = true
    setFerme(true)
  }
  const activer = async () => {
    setOccupe(true); setEchecTechnique(false)
    const r = await activerPush()
    setMessage(r.message)
    const e = await etatPush()
    setEtat(e)
    setOccupe(false)
    // Autorisation donnée mais enregistrement impossible (réseau, serveur) : on ne bloque pas l'élève.
    if (!r.ok && e !== 'refuse') setEchecTechnique(true)
  }
  const ios = plateforme() === 'ios'
  const etapes = [
    ...(ios ? [{ titre: 'Installer l’application', fait: installee || etat !== 'installer-ios', texte: 'Sur iPhone, les notifications ne fonctionnent qu’avec l’application installée sur l’écran d’accueil.' }] : []),
    { titre: 'Autoriser les notifications', fait: false, texte: 'Ton téléphone te demandera ton accord : choisis « Autoriser ».' },
  ]
  return (
    <div role="presentation" style={{ position: 'fixed', inset: 0, zIndex: 70, background: bloquant ? 'var(--beige, #FFF0DC)' : 'rgba(43,29,24,.42)', display: 'flex', alignItems: bloquant ? 'center' : 'flex-end', justifyContent: 'center', overflowY: 'auto' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="titre-embarquement" style={{ width: '100%', maxWidth: 560, background: '#FDF2EA', borderRadius: bloquant ? 18 : '18px 18px 0 0', padding: '0 0 calc(env(safe-area-inset-bottom) + 22px)', overflow: 'hidden', boxShadow: '0 -10px 30px rgba(43,29,24,.18)', margin: bloquant ? 16 : 0 }}>
        <img src="/notifications/rappel.png" alt="" style={{ display: 'block', width: '100%', aspectRatio: '2.4 / 1', objectFit: 'cover' }} />
        <div style={{ padding: '18px 24px 0' }}>
          <h2 id="titre-embarquement" style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600 }}>{bloquant ? 'Active tes notifications pour continuer' : 'Ne manque aucun rappel'}</h2>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, lineHeight: 1.5, color: 'var(--encre-douce)' }}>
            {bloquant ? 'Ton accompagnement à Maison Hafidat s’appuie sur les rappels : cours, suivi quotidien, informations importantes. Active les notifications sur ce téléphone pour accéder à ton espace.'
              : 'Rappels de suivi, cours, messages de ta Moualima : active les notifications sur ce téléphone, même application fermée.'}
          </p>
          {etat === 'refuse' ? <InstructionsReactivation /> : (
            <ol style={{ listStyle: 'none', margin: '16px 0 0', padding: 0, display: 'grid', gap: 12 }}>
              {etapes.map((e, i) => (
                <li key={e.titre} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, background: e.fait ? 'var(--olive)' : 'var(--bordeaux)', color: 'var(--beige)' }}>{e.fait ? '✓' : i + 1}</span>
                  <span><span style={{ display: 'block', fontWeight: 700, fontSize: 15 }}>{e.titre}</span><span className="discret" style={{ fontSize: 13 }}>{e.texte}</span></span>
                </li>
              ))}
            </ol>
          )}
          {message && <p role="status" style={{ margin: '12px 0 0', fontSize: 13.5 }}>{message}</p>}
          <div style={{ display: 'grid', gap: 8, marginTop: 18 }}>
            {etat === 'installer-ios'
              ? <button type="button" className="bouton" style={{ width: '100%', borderRadius: 8 }} onClick={() => setInstaller(true)}>Voir comment installer</button>
              : etat === 'inactif' && <button type="button" className="bouton" style={{ width: '100%', borderRadius: 8 }} disabled={occupe} onClick={activer}>{occupe ? 'Activation…' : 'Activer les notifications'}</button>}
            {etat === 'refuse' && <button type="button" className="bouton" style={{ width: '100%', borderRadius: 8 }} onClick={() => void etatPush().then(setEtat)}>J’ai réactivé les notifications</button>}
            {bloquant && echecTechnique && <button type="button" onClick={() => { contourneSession = true; setFerme(true) }} style={{ height: 44, border: 0, background: 'none', color: 'var(--discret)', font: '14px var(--texte)', cursor: 'pointer' }}>Continuer pour l’instant</button>}
            {!bloquant && <button type="button" onClick={plusTard} style={{ height: 44, border: 0, background: 'none', color: 'var(--discret)', font: '14px var(--texte)', cursor: 'pointer' }}>Plus tard</button>}
          </div>
        </div>
      </div>
      {installer && <FeuilleInstallation fermer={() => setInstaller(false)} />}
    </div>
  )
}
