// Encadré « Recevoir les notifications sur ce téléphone », en tête de la page Notifications (élève et enseignante).
// Le bouton ne reste jamais sur « Activation… » : chaque étape a un délai maximal (push.ts) ; en cas d'échec, le
// message dit précisément quoi faire et le bouton devient « Réessayer ». « Tester mes notifications » (discret)
// vérifie l'appareil auprès du serveur et envoie une notification d'essai à soi-même.

import { useEffect, useState } from 'react'
import { MODE_REEL } from '../auth/local'
import { activerPush, desactiverPush, etatPush, synchroniserAppareil, testerPush, type EtatPush } from './push'

export default function ActiverPush() {
  const [etat, setEtat] = useState<EtatPush | null>(null)
  const [message, setMessage] = useState('')
  const [reussi, setReussi] = useState(false)
  const [occupe, setOccupe] = useState<'' | 'activation' | 'test' | 'retrait'>('')
  useEffect(() => {
    // Téléphone déjà autorisé : l'appareil est relié au compte sans rien redemander.
    void etatPush().then(async (e) => {
      if (e !== 'a-retablir') { setEtat(e); return }
      setEtat(e)
      const r = await synchroniserAppareil()
      setEtat(r.ok ? 'actif' : r.etat); if (!r.ok) setMessage(r.message)
    })
  }, [])
  if (!MODE_REEL || !etat || etat === 'indisponible') return null
  const cadre = { margin: '14px 0 4px', padding: '12px 14px', borderRadius: 10, background: '#EFE3D2', fontSize: 14, lineHeight: 1.5 } as const
  const bouton = { marginTop: 8, height: 36, padding: '0 14px', border: '1px solid var(--bordeaux)', borderRadius: 7, background: 'none', color: 'var(--bordeaux)', font: '700 13.5px var(--texte)', cursor: 'pointer' } as const
  const lien = { marginTop: 8, padding: '4px 0', border: 0, background: 'none', color: 'var(--encre-douce)', font: '13px var(--texte)', textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: '#C9B49E', cursor: 'pointer' } as const
  const lancer = async (quoi: 'activation' | 'test') => {
    setOccupe(quoi); setMessage(''); setReussi(false)
    const r = quoi === 'test' ? await testerPush() : etat === 'a-retablir' ? await synchroniserAppareil({ essai: true }) : await activerPush()
    setMessage(r.message); setReussi(r.ok); setEtat(r.etat); setOccupe('')
  }
  const statut = message && <p role="status" style={{ margin: '8px 0 0', fontSize: 13, color: reussi ? 'var(--olive, #3F4A26)' : 'var(--encre)' }}>{message}</p>
  if (etat === 'installer-ios') return <p style={cadre}>Pour recevoir les notifications sur votre iPhone, installez d’abord l’application : bouton Partager, puis « Sur l’écran d’accueil ». Ouvrez-la ensuite depuis son icône.</p>
  if (etat === 'refuse') return (
    <div style={cadre}>
      Les notifications sont bloquées sur cet appareil. Pour les recevoir, autorisez-les dans les réglages du téléphone (Notifications › Maison Hafidat), puis revenez ici.<br />
      <button type="button" style={bouton} disabled={!!occupe} onClick={() => void etatPush().then(setEtat)}>J’ai autorisé les notifications</button>
    </div>
  )
  return (
    <div style={cadre}>
      {etat === 'actif'
        ? <>Les notifications s’affichent sur cet appareil, même quand l’application est fermée.<br />
            <span style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" style={lien} disabled={!!occupe} onClick={() => void lancer('test')}>{occupe === 'test' ? 'Vérification…' : 'Tester mes notifications'}</button>
              <button type="button" style={{ ...lien, color: 'var(--discret)' }} disabled={!!occupe} onClick={async () => { setOccupe('retrait'); await desactiverPush(); setEtat('inactif'); setMessage(''); setOccupe('') }}>Ne plus les recevoir ici</button>
            </span></>
        : <>{etat === 'a-retablir' ? 'Cet appareil autorise les notifications, mais il n’est pas encore relié à votre compte.' : 'Recevez vos notifications sur cet appareil, même quand l’application est fermée.'}<br />
            <button type="button" style={bouton} disabled={!!occupe} onClick={() => void lancer('activation')}>{occupe ? 'Activation…' : message ? 'Réessayer' : etat === 'a-retablir' ? 'Relier cet appareil à mon compte' : 'Activer les notifications'}</button></>}
      {statut}
    </div>
  )
}
