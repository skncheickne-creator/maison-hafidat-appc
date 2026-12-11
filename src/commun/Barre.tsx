import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'

export type Onglet = { vers: string; libelle: string; icone: ReactNode; fin?: boolean }

export default function Barre({ onglets, label }: { onglets: Onglet[]; label: string }) {
  return (
    <nav className="barre" aria-label={label}>
      {onglets.map((o) => (
        <NavLink key={o.vers} to={o.vers} end={o.fin} className={({ isActive }) => (isActive ? 'active' : '')}>
          {o.icone}
          {o.libelle}
        </NavLink>
      ))}
    </nav>
  )
}
