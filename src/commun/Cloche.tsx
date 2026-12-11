import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Cloche as IconeCloche } from './Icones'
import LigneGlissable, { IconeArchive, IconeCorbeille } from './LigneGlissable'
import { quand, type Categorie, type NotifVue } from './Notifications'

// Cloche de l’en-tête : un toucher déroule le panneau des notifications, classées par catégorie.
export default function Cloche({ notifs, categories, marquer, archiver, supprimer, lienTout }: {
  notifs: NotifVue[]
  categories: Categorie[]
  marquer: (ids: string[]) => void
  archiver: (ids: string[]) => void
  supprimer: (ids: string[]) => void
  lienTout: string
}) {
  const [ouvert, setOuvert] = useState(false)
  const naviguer = useNavigate()
  const nonLues = notifs.filter((x) => !x.lue).length

  useEffect(() => {
    if (!ouvert) return
    const fermer = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false)
    document.addEventListener('keydown', fermer)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', fermer); document.body.style.overflow = '' }
  }, [ouvert])

  return (
    <>
      <button type="button" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} aria-haspopup="dialog"
        aria-label={`Notifications, ${nonLues} non lues`}
        style={{ position: 'relative', width: 44, height: 44, borderRadius: 22, border: '1px solid #E0C9AA', background: ouvert ? 'var(--beige-clair)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)', flexShrink: 0 }}>
        <IconeCloche />
        {nonLues > 0 && <span style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 10.5, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{nonLues}</span>}
      </button>

      {ouvert && (
        <div role="presentation" onClick={() => setOuvert(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 30, background: 'rgba(43,29,24,0.35)', animation: 'fondu 180ms ease-out' }}>
          <div role="dialog" aria-label="Notifications" onClick={(e) => e.stopPropagation()}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, maxWidth: 560, margin: '0 auto', maxHeight: '78dvh', display: 'flex', flexDirection: 'column', background: 'var(--beige)', borderRadius: '0 0 22px 22px', paddingTop: 'env(safe-area-inset-top)', animation: 'deroule 240ms ease-out', boxShadow: '0 10px 30px rgba(43,29,24,0.12)' }}>
            <div style={{ display: 'flex', alignItems: 'center', padding: '16px 20px 10px', gap: 8 }}>
              <h2 className="titre-section" style={{ flex: 1, fontSize: 25 }}>Notifications</h2>
              {nonLues > 0 && <button type="button" onClick={() => marquer(notifs.map((x) => x.id))} style={{ background: 'none', border: 0, color: 'var(--bordeaux)', fontSize: 13, padding: 8 }}>Tout lire</button>}
              <button type="button" onClick={() => setOuvert(false)} aria-label="Fermer" style={{ width: 40, height: 40, border: 0, background: 'none', fontSize: 22, color: 'var(--encre-douce)' }}>×</button>
            </div>

            <div style={{ overflowY: 'auto', padding: '0 20px 8px', overscrollBehavior: 'contain' }}>
              {nonLues === 0 && <p className="discret" style={{ fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18, margin: '4px 0 12px' }}>Tout est lu, alhamdoulillah.</p>}
              {categories.map((c) => {
                const items = notifs.filter((x) => x.categorie === c.cle && !x.lue)
                if (!items.length) return null
                return (
                  <section key={c.cle} style={{ marginBottom: 14 }}>
                    <h3 className="etiquette" style={{ display: 'flex', alignItems: 'center', gap: 8, color: c.couleur, margin: '6px 0 4px' }}>
                      <span style={{ width: 8, height: 8, borderRadius: 4, background: c.couleur }} />{c.nom} · {items.length}
                    </h3>
                    <ul className="liste">
                      {items.map((x) => (
                        <LigneGlissable key={x.id} actions={[{ libelle: 'Archiver', couleur: '#8A5A3C', icone: <IconeArchive />, faire: () => archiver([x.id]) }, { libelle: 'Supprimer', couleur: '#B3261E', icone: <IconeCorbeille />, faire: () => supprimer([x.id]) }]}>
                          <p style={{ margin: 0, fontSize: 14.5, fontWeight: 700 }}>{x.titre}</p>
                          {x.detail && <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>{x.detail}</p>}
                          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 14px', marginTop: 6, whiteSpace: 'nowrap' }}>
                            <span className="discret" style={{ fontSize: 12 }}>{quand(x.creeLe)}</span>
                            {x.lien && <button type="button" onClick={() => { marquer([x.id]); setOuvert(false); naviguer(x.lien!) }} style={{ background: 'none', border: 0, padding: 0, color: 'var(--bordeaux)', fontWeight: 700, fontSize: 13 }}>{x.action ?? 'Ouvrir'}</button>}
                            <button type="button" onClick={() => marquer([x.id])} style={{ background: 'none', border: 0, padding: 0, color: x.libelleLu ? 'var(--encre)' : 'var(--discret)', fontWeight: x.libelleLu ? 700 : 400, fontSize: 12.5 }}>{x.libelleLu ?? 'Marquer comme lue'}</button>
                          </div>
                        </LigneGlissable>
                      ))}
                    </ul>
                  </section>
                )
              })}
            </div>

            <Link to={lienTout} onClick={() => setOuvert(false)} style={{ display: 'block', textAlign: 'center', padding: '14px 20px 18px', borderTop: '1px solid var(--sable)', fontWeight: 700, fontSize: 14, textDecoration: 'none' }}>
              Voir toutes les notifications
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
