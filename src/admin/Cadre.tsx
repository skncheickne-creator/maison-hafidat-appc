// Cadre commun de l'administration : barre latérale et zone principale.

import { Link } from 'react-router-dom'

const RUBRIQUES: [string, string | null][] = [
  ['Vue d’ensemble', '/admin'], ['Personnes', null], ['Pédagogie', null], ['Abonnements', '/admin/abonnements'], ['Contenus', '/admin/contenus'], ['Documents', '/admin/documents'], ['Messages automatiques', null], ['Réglages', null],
]

export default function CadreAdmin({ actif, children }: { actif: string; children: React.ReactNode }) {
  return (
    <div className="admin">
      <aside>
        <p style={{ margin: '0 0 28px', fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600, color: 'var(--beige)' }}>Maison Hafidat</p>
        <nav aria-label="Administration" style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14 }}>
          {RUBRIQUES.map(([r, lien]) => {
            const style = { padding: '10px 12px', borderRadius: 8, textDecoration: 'none', color: r === actif ? 'var(--beige)' : '#F0DCC2', background: r === actif ? 'rgba(255,240,220,0.12)' : 'transparent', fontWeight: r === actif ? 700 : 400 }
            return lien ? <Link key={r} to={lien} aria-current={r === actif ? 'page' : undefined} style={style}>{r}</Link>
              : <a key={r} href="#" onClick={(e) => e.preventDefault()} style={{ ...style, opacity: 0.75 }}>{r}</a>
          })}
          <Link to="/" style={{ padding: '10px 12px', marginTop: 16, color: '#F0DCC2', fontSize: 13 }}>Quitter la démo</Link>
        </nav>
      </aside>
      <main>{children}</main>
    </div>
  )
}
