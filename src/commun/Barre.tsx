import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'

export type Onglet = { vers: string; libelle: string; icone: ReactNode; fin?: boolean }

export default function Barre({ onglets, label, espace, masquerSurMobile }: { onglets: Onglet[]; label: string; espace?: string; masquerSurMobile?: boolean }) {
  return (
    <nav className={'barre' + (espace ? ' espace-barre' : '') + (masquerSurMobile ? ' barre-masquee-mobile' : '')} aria-label={label}>
      {espace && (
        <span className="barre-marque" aria-hidden="true">
          <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, lineHeight: 1, color: 'var(--bordeaux)' }}>Maison Hafidat</span>
          <span style={{ display: 'block', marginTop: 6, fontSize: 10.5, letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--discret)' }}>{espace}</span>
        </span>
      )}
      {onglets.map((o) => (
        <NavLink key={o.vers} to={o.vers} end={o.fin} className={({ isActive }) => (isActive ? 'active' : '')}>
          {o.icone}
          {o.libelle}
        </NavLink>
      ))}
    </nav>
  )
}
