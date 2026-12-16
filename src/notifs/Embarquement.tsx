// Accompagnement guidé de l'élève pour recevoir les notifications sur son téléphone.
// Non bloquant : iOS n'autorise les notifications qu'une fois l'application installée sur l'écran d'accueil et après un
// geste de la personne ; un téléphone ancien ou un refus dans les réglages ne doit pas empêcher d'utiliser l'application.
// La fenêtre revient à l'ouverture tant que les notifications ne sont pas activées (au plus une fois par jour après « Plus tard »).

import { useEffect, useState } from 'react'
import { MODE_REEL, cleLocale } from '../auth/local'
import { FeuilleInstallation, plateforme, useInstallation } from '../commun/Installer'
import { activerPush, etatPush, type EtatPush } from './push'

const CLE = 'mh-embarquement-notifs'
const reporteJusqua = () => { try { return Number(localStorage.getItem(cleLocale(CLE)) ?? 0) } catch { return 0 } }

export default function EmbarquementNotifs() {
  const [etat, setEtat] = useState<EtatPush | null>(null)
  const [ouvert, setOuvert] = useState(false)
  const [installer, setInstaller] = useState(false)
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const { installee } = useInstallation()
  useEffect(() => {
    if (!MODE_REEL) return
    void etatPush().then((e) => { setEtat(e); setOuvert(['inactif', 'installer-ios', 'refuse'].includes(e) && Date.now() > reporteJusqua()) })
  }, [])
  if (!ouvert || !etat) return null
  const plusTard = () => { try { localStorage.setItem(cleLocale(CLE), String(Date.now() + 20 * 3600_000)) } catch { /* */ } setOuvert(false) }
  const ios = plateforme() === 'ios'
  const etapes = [
    ...(ios ? [{ titre: 'Installer l’application', fait: installee || etat !== 'installer-ios', texte: 'Sur iPhone, les notifications ne fonctionnent qu’avec l’application installée sur l’écran d’accueil.' }] : []),
    { titre: 'Autoriser les notifications', fait: etat === 'actif', texte: 'Ton téléphone te demandera ton accord : choisis « Autoriser ».' },
  ]
  return (
    <div role="presentation" style={{ position: 'fixed', inset: 0, zIndex: 55, background: 'rgba(43,29,24,.42)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="titre-embarquement" style={{ width: '100%', maxWidth: 560, background: '#FDF2EA', borderRadius: '18px 18px 0 0', padding: '0 0 calc(env(safe-area-inset-bottom) + 22px)', overflow: 'hidden', boxShadow: '0 -10px 30px rgba(43,29,24,.18)' }}>
        <img src="/notifications/rappel.png" alt="" style={{ display: 'block', width: '100%', aspectRatio: '2.4 / 1', objectFit: 'cover' }} />
        <div style={{ padding: '18px 24px 0' }}>
          <h2 id="titre-embarquement" style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600 }}>Ne manque aucun rappel</h2>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, lineHeight: 1.5, color: 'var(--encre-douce)' }}>Rappels de suivi, cours, messages de ta Moualima : active les notifications sur ce téléphone, même application fermée.</p>
          <ol style={{ listStyle: 'none', margin: '16px 0 0', padding: 0, display: 'grid', gap: 12 }}>
            {etapes.map((e, i) => (
              <li key={e.titre} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, background: e.fait ? 'var(--olive)' : 'var(--bordeaux)', color: 'var(--beige)' }}>{e.fait ? '✓' : i + 1}</span>
                <span><span style={{ display: 'block', fontWeight: 700, fontSize: 15 }}>{e.titre}</span><span className="discret" style={{ fontSize: 13 }}>{e.texte}</span></span>
              </li>
            ))}
          </ol>
          {etat === 'refuse' && <p style={{ margin: '14px 0 0', padding: '10px 12px', borderRadius: 8, background: '#F2E2D0', fontSize: 13.5 }}>Les notifications sont bloquées pour cette application. Ouvre les réglages de ton téléphone (ou du navigateur), cherche Maison Hafidat et autorise les notifications.</p>}
          {message && <p role="status" style={{ margin: '12px 0 0', fontSize: 13.5 }}>{message}</p>}
          <div style={{ display: 'grid', gap: 8, marginTop: 18 }}>
            {etat === 'installer-ios'
              ? <button type="button" className="bouton" style={{ width: '100%', borderRadius: 8 }} onClick={() => setInstaller(true)}>Voir comment installer</button>
              : etat === 'inactif' && <button type="button" className="bouton" style={{ width: '100%', borderRadius: 8 }} disabled={occupe}
                  onClick={async () => { setOccupe(true); const r = await activerPush(); setMessage(r.message); const e = await etatPush(); setEtat(e); setOccupe(false); if (e === 'actif') setTimeout(() => setOuvert(false), 1600) }}>{occupe ? 'Activation…' : 'Activer les notifications'}</button>}
            <button type="button" onClick={plusTard} style={{ height: 44, border: 0, background: 'none', color: 'var(--discret)', font: '14px var(--texte)', cursor: 'pointer' }}>Plus tard</button>
          </div>
        </div>
      </div>
      {installer && <FeuilleInstallation fermer={() => setInstaller(false)} />}
    </div>
  )
}
