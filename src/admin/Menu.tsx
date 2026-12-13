// Menu de l'administration (téléphone) : toutes les rubriques, avec l'état de chaque fonctionnalité.

import { Link } from 'react-router-dom'
import { peut, useAdmin } from './store'
import CadreAdmin, { BadgeEtat, ETATS, IA, RUBRIQUES } from './ui'

export default function MenuAdmin() {
  const d = useAdmin()
  const visibles = RUBRIQUES.filter((r) => r.cle !== 'accueil' && (!r.permission || peut(r.permission, d)))
  const groupes = [...new Set(visibles.map((r) => r.groupe))]
  return (
    <CadreAdmin actif="menu">
      <h1 className="titre-page a-titre">Menu</h1>
      {groupes.map((g) => (
        <section key={g} style={{ marginTop: 22 }}>
          <p className="etiquette" style={{ margin: '0 0 2px' }}>{g}</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable)' }}>
            {visibles.filter((r) => r.groupe === g).map((r) => (
              <li key={r.cle}>
                <Link to={r.lien} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 0', borderBottom: '1px solid var(--sable)', textDecoration: 'none', color: 'inherit' }}>
                  <span style={{ color: 'var(--bordeaux)', display: 'flex' }}>{r.icone}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700 }}>{r.nom}</span>
                    <span className="discret" style={{ display: 'block', fontSize: 12.5, marginTop: 1 }}>{r.detail}</span>
                  </span>
                  {r.etat !== 'demo' && <BadgeEtat etat={r.etat} court />}
                  <span style={{ color: 'var(--sable-fonce)', display: 'flex' }}>{IA.fleche}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section style={{ marginTop: 28 }}>
        <p className="etiquette">Légende</p>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
          {(Object.keys(ETATS) as (keyof typeof ETATS)[]).map((k) => (
            <li key={k} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}><BadgeEtat etat={k} court /><span className="discret">{{
              demo: 'Fonctionne avec les données de démonstration, sur cet appareil.',
              partiel: 'Une partie fonctionne ; le reste attend le serveur ou un service.',
              service: 'Interface prête ; nécessite un service d’envoi configuré et testé.',
              serveur: 'Interface prête ; l’exécution réelle nécessite le serveur.',
            }[k]}</span></li>
          ))}
        </ul>
      </section>
      <p style={{ marginTop: 30, textAlign: 'center' }}><Link to="/" style={{ fontSize: 13.5, color: 'var(--discret)' }}>Se déconnecter</Link></p>
    </CadreAdmin>
  )
}
