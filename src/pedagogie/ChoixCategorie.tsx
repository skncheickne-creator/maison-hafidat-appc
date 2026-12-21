// Choix d'une catégorie pédagogique, avec la possibilité d'en ajouter une quand aucune ne correspond.

import { useState } from 'react'
import { PALETTE_PEDA, creerCategoriePeda, infoCategorie, useCategoriesPeda } from './categories'

const champ = { height: 42, padding: '0 10px', border: '1px solid var(--sable-fonce)', borderRadius: 8, background: '#fff8', font: '15px var(--texte)', color: 'var(--encre)' } as const

export function Pastilles({ valeur, onChange }: { valeur: string; onChange: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Couleur" style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
      {PALETTE_PEDA.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={valeur === c} aria-label={c} onClick={() => onChange(c)}
          style={{ width: 28, height: 28, borderRadius: 14, background: c, border: valeur === c ? '3px solid var(--beige)' : '2px solid transparent', boxShadow: valeur === c ? `0 0 0 2px ${c}` : 'none', cursor: 'pointer' }} />
      ))}
    </div>
  )
}

/**
 * Liste déroulante des catégories actives (la valeur actuelle reste proposée même archivée).
 * `enseignante` : identifiant de l'enseignante qui peut ajouter une catégorie ; `admin` : l'administration le peut aussi.
 */
export default function ChoixCategorie({ valeur, onChange, enseignante, admin, largeur = 160, etiquette = 'Catégorie' }: {
  valeur: string; onChange: (cle: string) => void; enseignante?: string; admin?: boolean; largeur?: number | string; etiquette?: string
}) {
  const liste = useCategoriesPeda()
  const [ajout, setAjout] = useState(false)
  const [nom, setNom] = useState('')
  const [couleur, setCouleur] = useState(PALETTE_PEDA[6])
  const peutCreer = !!enseignante || !!admin
  const options = liste.filter((c) => !c.archivee || c.cle === valeur)
  const inconnue = valeur && !liste.some((c) => c.cle === valeur)
  const info = infoCategorie(valeur)
  const valider = () => {
    if (!nom.trim()) return
    const c = creerCategoriePeda(nom, couleur, enseignante && !admin ? { enseignante } : {})
    onChange(c.cle); setAjout(false); setNom('')
  }
  if (ajout) return (
    <div style={{ display: 'grid', gap: 8, padding: 10, border: '1px dashed var(--sable-fonce)', borderRadius: 10, width: '100%' }}>
      <input autoFocus aria-label="Nom de la nouvelle catégorie" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={40} placeholder="Ex. : Makharij, Révision du juz…" style={{ ...champ, width: '100%' }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); valider() } if (e.key === 'Escape') setAjout(false) }} />
      <Pastilles valeur={couleur} onChange={setCouleur} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="bouton" style={{ height: 38, padding: '0 14px' }} disabled={!nom.trim()} onClick={valider}>Ajouter la catégorie</button>
        <button type="button" onClick={() => setAjout(false)} style={{ border: 0, background: 'none', color: 'var(--encre-douce)', fontWeight: 700 }}>Annuler</button>
      </div>
    </div>
  )
  return (
    <select aria-label={etiquette} value={valeur} onChange={(e) => { if (e.target.value === '__nouvelle__') setAjout(true); else onChange(e.target.value) }}
      style={{ ...champ, width: largeur, flexShrink: 0, borderLeft: `4px solid ${info.couleur}` }}>
      {inconnue && <option value={valeur}>{info.nom}</option>}
      {options.map((c) => <option key={c.cle} value={c.cle}>{c.nom}{c.archivee ? ' (archivée)' : ''}</option>)}
      {peutCreer && <option value="__nouvelle__">＋ Nouvelle catégorie…</option>}
    </select>
  )
}

/** Petite étiquette colorée d'une catégorie. */
export function EtiquetteCategorie({ cle, garde }: { cle?: string; garde?: { catNom?: string; catCouleur?: string } }) {
  const i = infoCategorie(cle, garde)
  return <span style={{ display: 'inline-block', fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700, color: i.couleur }}>{i.nom}</span>
}
