// Menu de l'administration (téléphone) : rubriques regroupées, sans doublon avec la barre du bas.

import { Link } from 'react-router-dom'
import { peut, useAdmin } from './store'
import CadreAdmin, { BadgeEtat, GROUPE_QUOTIDIEN, IA, RUBRIQUES } from './ui'

export default function MenuAdmin() {
  const d = useAdmin()
  const visibles = RUBRIQUES.filter((r) => !r.cache && r.groupe !== GROUPE_QUOTIDIEN && (!r.permission || peut(r.permission, d)))
  const groupes = [...new Set(visibles.map((r) => r.groupe))]
  return (
    <CadreAdmin actif="menu">
      <h1 className="titre-page a-titre">Menu</h1>
      {groupes.map((g) => (
        <section key={g} style={{ marginTop: 22 }} aria-label={g}>
          <p className="etiquette" style={{ margin: '0 0 2px' }}>{g}</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable)' }}>
            {visibles.filter((r) => r.groupe === g).map((r) => (
              <li key={r.cle}>
                <Link to={r.lien} className="a-menu-lien">
                  <span className="a-menu-ic">{r.icone}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>{r.nom}</span>
                  {r.etat !== 'demo' && <BadgeEtat etat={r.etat} court />}
                  <span style={{ color: 'var(--sable-fonce)', display: 'flex' }}>{IA.fleche}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p style={{ marginTop: 32, textAlign: 'center' }}>
        <Link to="/?deconnexion=1" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--discret)' }}>{IA.deconnexion}Se déconnecter</Link>
      </p>
    </CadreAdmin>
  )
}
