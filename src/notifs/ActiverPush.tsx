// Encadré « Recevoir les notifications sur ce téléphone », en tête de la page Notifications (élève et enseignante).

import { useEffect, useState } from 'react'
import { MODE_REEL } from '../auth/local'
import { activerPush, desactiverPush, etatPush, synchroniserAppareil, type EtatPush } from './push'

export default function ActiverPush() {
  const [etat, setEtat] = useState<EtatPush | null>(null)
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  useEffect(() => {
    // Téléphone déjà autorisé : l'appareil est relié au compte sans rien redemander.
    void etatPush().then(async (e) => {
      if (e !== 'a-retablir') { setEtat(e); return }
      const r = await synchroniserAppareil()
      setEtat(r.ok ? 'actif' : r.etat); if (!r.ok) setMessage(r.message)
    })
  }, [])
  if (!MODE_REEL || !etat || etat === 'indisponible') return null
  const cadre = { margin: '14px 0 4px', padding: '12px 14px', borderRadius: 10, background: '#EFE3D2', fontSize: 14, lineHeight: 1.5 } as const
  const bouton = { marginTop: 8, height: 36, padding: '0 14px', border: '1px solid var(--bordeaux)', borderRadius: 7, background: 'none', color: 'var(--bordeaux)', font: '700 13.5px var(--texte)', cursor: 'pointer' } as const
  if (etat === 'installer-ios') return <p style={cadre}>Pour recevoir les notifications sur votre iPhone, installez d’abord l’application : bouton Partager, puis « Sur l’écran d’accueil ». Ouvrez-la ensuite depuis son icône.</p>
  if (etat === 'refuse') return <p style={cadre}>Les notifications sont bloquées sur cet appareil. Pour les recevoir, autorisez-les dans les réglages du navigateur ou du téléphone.</p>
  return (
    <div style={cadre}>
      {etat === 'actif'
        ? <>Les notifications s’affichent sur cet appareil, même quand l’application est fermée.<br />
            <button type="button" style={{ ...bouton, borderColor: 'var(--sable-fonce)', color: 'var(--discret)' }} disabled={occupe} onClick={async () => { setOccupe(true); await desactiverPush(); setEtat('inactif'); setMessage(''); setOccupe(false) }}>Ne plus les recevoir ici</button></>
        : <>{etat === 'a-retablir' ? 'Cet appareil autorise les notifications, mais il n’est pas encore relié à votre compte.' : 'Recevez vos notifications sur cet appareil, même quand l’application est fermée.'}<br />
            <button type="button" style={bouton} disabled={occupe} onClick={async () => { setOccupe(true); const r = etat === 'a-retablir' ? await synchroniserAppareil({ essai: true }) : await activerPush(); setMessage(r.message); setEtat(r.etat); setOccupe(false) }}>{occupe ? 'Activation…' : etat === 'a-retablir' ? 'Relier cet appareil à mon compte' : 'Activer les notifications'}</button></>}
      {message && <p role="status" style={{ margin: '8px 0 0', fontSize: 13 }}>{message}</p>}
    </div>
  )
}
