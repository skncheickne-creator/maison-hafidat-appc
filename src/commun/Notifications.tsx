import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Retour } from './Icones'

export type Notif = {
  id: string
  categorie: string
  titre: string
  detail?: string
  quand: string
  lien?: string
  action?: string
  libelleLu?: string // texte du bouton qui marque comme traitée (par défaut « Marquer comme lue »)
  lue?: boolean
}

export type Categorie = { cle: string; nom: string; couleur: string }

// Écran de notifications classées par catégorie, commun aux espaces.
// En démonstration, l’état « lu » reste sur l’appareil ; il sera enregistré en base en phase 1.
export function useNotifications(espace: string, initiales: Notif[]) {
  const cle = 'notifs-lues-' + espace
  const lire = (): string[] => { try { return JSON.parse(localStorage.getItem(cle) ?? '[]') } catch { return [] } }
  const [lues, setLues] = useState<string[]>(lire)
  const marquer = (ids: string[]) => {
    const n = Array.from(new Set([...lues, ...ids]))
    setLues(n)
    try { localStorage.setItem(cle, JSON.stringify(n)) } catch { /* stockage indisponible */ }
  }
  const notifs = initiales.map((x) => ({ ...x, lue: x.lue || lues.includes(x.id) }))
  return { notifs, nonLues: notifs.filter((x) => !x.lue).length, marquer }
}

export default function Notifications({ espace, categories, initiales, retour }: { espace: string; categories: Categorie[]; initiales: Notif[]; retour: string }) {
  const [params, setParams] = useSearchParams()
  const naviguer = useNavigate()
  const filtre = params.get('categorie') ?? 'toutes'
  const { notifs, marquer } = useNotifications(espace, initiales)

  const visibles = categories.filter((c) => filtre === 'toutes' || c.cle === filtre)
  const nonLuesDe = (c: string) => notifs.filter((x) => x.categorie === c && !x.lue).length

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to={retour} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <h1 className="titre-page" style={{ flex: 1, fontSize: 30 }}>Notifications</h1>
        <button type="button" onClick={() => marquer(notifs.map((x) => x.id))} style={{ background: 'none', border: 0, color: 'var(--bordeaux)', fontSize: 13, padding: 8, whiteSpace: 'nowrap' }}>Tout lire</button>
      </header>

      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', margin: '14px -24px 0', padding: '0 24px 4px' }}>
        {[{ cle: 'toutes', nom: 'Toutes', couleur: '' }, ...categories].map((c) => {
          const n = c.cle === 'toutes' ? notifs.filter((x) => !x.lue).length : nonLuesDe(c.cle)
          return (
            <button key={c.cle} type="button" className={'puce' + (filtre === c.cle ? ' active' : '')} style={{ flexShrink: 0 }}
              onClick={() => setParams(c.cle === 'toutes' ? {} : { categorie: c.cle }, { replace: true })}>
              {c.nom}{n > 0 ? ` · ${n}` : ''}
            </button>
          )
        })}
      </div>

      {visibles.map((c) => {
        const items = notifs.filter((x) => x.categorie === c.cle)
        if (!items.length) return null
        return (
          <section key={c.cle} className="section">
            <h2 className="etiquette" style={{ display: 'flex', alignItems: 'center', gap: 8, color: c.couleur }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: c.couleur }} />{c.nom}
            </h2>
            <ul className="liste">
              {items.map((x) => (
                <li key={x.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', opacity: x.lue ? 0.62 : 1 }}>
                  <span aria-label={x.lue ? 'Lue' : 'Non lue'} style={{ marginTop: 7, width: 8, height: 8, borderRadius: 4, flexShrink: 0, background: x.lue ? 'transparent' : 'var(--bordeaux)', border: x.lue ? '1px solid var(--sable-fonce)' : 'none' }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 15, fontWeight: x.lue ? 400 : 700 }}>{x.titre}</p>
                    {x.detail && <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>{x.detail}</p>}
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 14px', marginTop: 6, whiteSpace: 'nowrap' }}>
                      <span className="discret" style={{ fontSize: 12 }}>{x.quand}</span>
                      {x.lien && (
                        <button type="button" onClick={() => { marquer([x.id]); naviguer(x.lien!) }} style={{ background: 'none', border: 0, padding: 0, color: 'var(--bordeaux)', fontWeight: 700, fontSize: 13 }}>{x.action ?? 'Ouvrir'}</button>
                      )}
                      {!x.lue && (
                        <button type="button" onClick={() => marquer([x.id])} style={{ background: 'none', border: 0, padding: 0, color: 'var(--discret)', fontSize: 12.5 }}>{x.libelleLu ?? 'Marquer comme lue'}</button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
