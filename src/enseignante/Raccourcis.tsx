import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

export type Raccourci = { vers: string; nombre: number; libelle: string; action: string; icone: ReactNode }

const trait = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }

export const IconeCours = () => <svg {...trait}><rect x="4" y="5" width="16" height="15" rx="1.5" /><path d="M4 9.5h16M9 3v4M15 3v4" /><path d="M8.5 14h3" /></svg>
export const IconeSuivi = () => <svg {...trait}><path d="M6 4h9l3 3v13H6z" /><path d="M9 12l2 2 4-4" /></svg>
export const IconeMessage = () => <svg {...trait}><path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4 3.5V16H5.5A1.5 1.5 0 0 1 4 14.5z" /></svg>

const Fleche = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
)

// Bande de raccourcis : défilement horizontal manuel sur téléphone (le suivant dépasse pour inviter au geste),
// trois colonnes côte à côte sur ordinateur.
export default function Raccourcis({ elements }: { elements: Raccourci[] }) {
  return (
    <nav aria-label="Raccourcis" className="raccourcis">
      {elements.map((r) => (
        <Link key={r.vers} to={r.vers} className="raccourci" aria-label={`${r.nombre} ${r.libelle} — ${r.action}`}>
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--encre-douce)' }}>
            {r.icone}
            <span style={{ color: 'var(--discret)' }}><Fleche /></span>
          </span>
          <span style={{ display: 'block', marginTop: 18, fontFamily: 'var(--titre)', fontSize: 46, fontWeight: 500, lineHeight: 0.9, color: 'var(--bordeaux)', fontVariantNumeric: 'lining-nums tabular-nums', letterSpacing: '0.01em' }}>
            {String(r.nombre).padStart(2, '0')}
          </span>
          <span style={{ display: 'block', marginTop: 10, fontSize: 14.5, color: 'var(--encre)' }}>{r.libelle}</span>
          <span style={{ display: 'block', marginTop: 3, fontSize: 12.5, color: 'var(--discret)' }}>{r.action}</span>
        </Link>
      ))}
    </nav>
  )
}
