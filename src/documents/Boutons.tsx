// Boutons « Télécharger en PDF » et « Imprimer » : de vrais fichiers PDF A4 générés sur l'appareil.

import { useState } from 'react'
import { imprimerPdf, telechargerPdf, type DocumentPdf } from './pdf'

export default function BoutonsPdf({ document: doc, nom, classe = 'a-btn-contour', classeSecondaire = 'a-btn-discret', imprimer = true }: { document: () => DocumentPdf; nom: string; classe?: string; classeSecondaire?: string; imprimer?: boolean }) {
  const [etat, setEtat] = useState<'' | 'pdf' | 'impr' | 'erreur'>('')
  const lancer = async (quoi: 'pdf' | 'impr') => {
    setEtat(quoi)
    try { if (quoi === 'pdf') await telechargerPdf(doc(), nom); else await imprimerPdf(doc()); setEtat('') } catch (e) { console.error('PDF', e); setEtat('erreur') }
  }
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <button type="button" className={classe} disabled={!!etat && etat !== 'erreur'} onClick={() => void lancer('pdf')}>{etat === 'pdf' ? 'Préparation du PDF…' : 'Télécharger en PDF'}</button>
      {imprimer && <button type="button" className={classeSecondaire} disabled={!!etat && etat !== 'erreur'} onClick={() => void lancer('impr')}>{etat === 'impr' ? 'Ouverture…' : 'Imprimer'}</button>}
      {etat === 'erreur' && <span role="alert" style={{ fontSize: 13, color: '#8A2A22' }}>Le PDF n’a pas pu être créé. Vérifiez la connexion puis réessayez.</span>}
    </span>
  )
}
