// Ressources (espace élève) : dernières publications, bibliothèque avec recherche et filtres, et lecteur.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { dateCourte } from '../programme/moteur'
import { tailleLisible, useUrl } from './fichiers'
import { eleveConnectee, LIBELLES_TYPE, triees, useBibliotheque, visiblePour, type Fichier, type Ressource } from './store'
import { EntreeFormations } from '../formations/Pages'

const LecteurPdf = lazy(() => import('./LecteurPdf'))

export function Couverture({ f, style, rayon = 8 }: { f: Fichier; style?: React.CSSProperties; rayon?: number }) {
  const url = useUrl(f.ref)
  const [chargee, setChargee] = useState(false)
  return (
    <div style={{ aspectRatio: String(f.ratio ?? 0.75), borderRadius: rayon, overflow: 'hidden', background: '#EFDDC4', boxShadow: 'inset 0 0 0 1px rgba(43,29,24,0.06)', ...style }}>
      {url && <img src={url} alt="" loading="lazy" onLoad={() => setChargee(true)}
        style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', opacity: chargee ? 1 : 0, transition: 'opacity 400ms ease' }} />}
    </div>
  )
}

const meta = (r: Ressource) => `${r.categorie} · ${r.contenu.type === 'carrousel' ? `Carrousel · ${r.contenu.fichiers.length} images` : LIBELLES_TYPE[r.contenu.type]}`
const estNouvelle = (r: Ressource) => Date.now() - new Date(r.publieLe).getTime() < 7 * 24 * 3600 * 1000

export function Ressources() {
  const { ressources, categories } = useBibliotheque()
  const visibles = useMemo(() => triees(ressources.filter((r) => visiblePour(r, eleveConnectee()))), [ressources])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const cats = categories.filter((c) => visibles.some((r) => r.categorie === c))
  const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const filtrees = visibles.filter((r) => (!cat || r.categorie === cat) && (!q.trim() || norm(`${r.titre} ${r.description} ${r.categorie}`).includes(norm(q.trim()))))
  const HAUTEUR = 214

  return (
    <div className="ecran">
      <h1 className="titre-page">Ressources</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 14 }}>Les supports préparés pour t’accompagner dans ton apprentissage.</p>
      <EntreeFormations role="eleve" />

      {visibles.length > 0 && (
        <section style={{ marginTop: 24 }} aria-label="Dernières publications">
          <h2 className="titre-section">Dernières publications</h2>
          <div style={{ display: 'flex', gap: 14, overflowX: 'auto', scrollSnapType: 'x mandatory', margin: '12px -24px 0', padding: '0 24px 6px', scrollPaddingLeft: 24, scrollbarWidth: 'none', overscrollBehaviorX: 'contain' }}>
            {visibles.slice(0, 6).map((r) => (
              <Link key={r.id} to={`/eleve/ressources/${r.id}`} style={{ flex: '0 0 auto', width: Math.round(HAUTEUR * (r.couverture.ratio ?? 0.75)), scrollSnapAlign: 'start', textDecoration: 'none', color: 'var(--encre)' }}>
                <div style={{ position: 'relative' }}>
                  <Couverture f={r.couverture} style={{ height: HAUTEUR, aspectRatio: 'auto' }} />
                  {estNouvelle(r) && <span style={{ position: 'absolute', top: 8, left: 8, fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, background: 'var(--beige)', color: 'var(--bordeaux)', padding: '3px 7px', borderRadius: 8 }}>Nouveau</span>}
                </div>
                <p style={{ margin: '8px 0 0', fontFamily: 'var(--titre)', fontSize: 17, fontWeight: 600, lineHeight: 1.15, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.titre}</p>
                <p className="discret" style={{ margin: '3px 0 0', fontSize: 11.5 }}>{dateCourte(r.publieLe.slice(0, 10))}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section style={{ marginTop: 26 }} aria-label="Ma bibliothèque">
        <h2 className="titre-section">Ma bibliothèque</h2>
        <label style={{ position: 'relative', display: 'block', marginTop: 12 }}>
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Rechercher une ressource</span>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--discret)" strokeWidth="1.8" strokeLinecap="round" style={{ position: 'absolute', left: 14, top: 15 }}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Titre, thème…"
            style={{ width: '100%', height: 48, borderRadius: 24, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 16px 0 40px', font: '16px var(--texte)', color: 'var(--encre)' }} />
        </label>
        <div role="group" aria-label="Catégories" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '10px -24px 0', padding: '0 24px 2px', scrollbarWidth: 'none' }}>
          {[null, ...cats].map((c) => (
            <button key={c ?? 'toutes'} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={'puce' + (cat === c ? ' active' : '')} style={{ flexShrink: 0, height: 34 }}>{c ?? 'Toutes'}</button>
          ))}
        </div>

        {filtrees.length === 0 ? (
          <p className="discret" style={{ marginTop: 22, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>{visibles.length ? 'Aucune ressource ne correspond.' : 'Aucune ressource pour le moment.'}</p>
        ) : (
          <div className="biblio-colonnes" style={{ marginTop: 16, columnCount: 2, columnGap: 14 }}>
            {filtrees.map((r) => (
              <Link key={r.id} to={`/eleve/ressources/${r.id}`} style={{ display: 'inline-block', width: '100%', breakInside: 'avoid', marginBottom: 18, textDecoration: 'none', color: 'var(--encre)', animation: 'apparition 260ms ease-out' }}>
                <Couverture f={r.couverture} />
                <p style={{ margin: '8px 0 0', fontFamily: 'var(--titre)', fontSize: 18, fontWeight: 600, lineHeight: 1.12 }}>{r.titre}</p>
                <p className="discret" style={{ margin: '3px 0 0', fontSize: 11.5 }}>{meta(r)}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <p style={{ marginTop: 10, fontSize: 12, color: 'var(--bordeaux)' }}>Ces ressources sont réservées aux élèves de Maison Hafidat. Merci de ne pas les partager.</p>
    </div>
  )
}

/* ---------- Lecteur ---------- */

function Diapo({ f }: { f: Fichier }) {
  const url = useUrl(f.ref)
  return (
    <div style={{ flex: '0 0 100%', scrollSnapAlign: 'center', scrollSnapStop: 'always', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
      {url && <img src={url} alt={f.nom} draggable={false} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block', userSelect: 'none' }} />}
    </div>
  )
}

function Carrousel({ fichiers }: { fichiers: Fichier[] }) {
  const piste = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const ratio = fichiers[0]?.ratio ?? 0.8
  const aller = (k: number) => { const el = piste.current; if (el) el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' }) }
  useEffect(() => {
    const el = piste.current; if (!el) return
    const maj = () => setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
    el.addEventListener('scroll', maj, { passive: true }); return () => el.removeEventListener('scroll', maj)
  }, [])
  const fleche = (sens: -1 | 1) => (
    <button type="button" aria-label={sens < 0 ? 'Image précédente' : 'Image suivante'} onClick={() => aller(i + sens)} disabled={sens < 0 ? i === 0 : i === fichiers.length - 1}
      style={{ position: 'absolute', top: '50%', [sens < 0 ? 'left' : 'right']: 8, transform: 'translateY(-50%)', width: 34, height: 34, borderRadius: 17, border: 0, background: 'rgba(255,248,238,0.88)', color: 'var(--encre)', display: (sens < 0 ? i === 0 : i === fichiers.length - 1) ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={sens < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>
    </button>
  )
  return (
    <div>
      <div style={{ position: 'relative', margin: '0 -24px' }}>
        <div ref={piste} aria-roledescription="carrousel" tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') aller(i + 1); if (e.key === 'ArrowLeft') aller(i - 1) }}
          style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', overscrollBehaviorX: 'contain', aspectRatio: String(ratio), maxHeight: '72dvh', background: '#F3E6D3' }}>
          {fichiers.map((f, k) => <Diapo key={f.ref + k} f={f} />)}
        </div>
        {fichiers.length > 1 && <span style={{ position: 'absolute', top: 10, right: 12, fontSize: 11.5, fontWeight: 700, background: 'rgba(43,29,24,0.6)', color: '#FFF3E4', padding: '3px 9px', borderRadius: 11 }}>{i + 1} / {fichiers.length}</span>}
        {fichiers.length > 1 && <>{fleche(-1)}{fleche(1)}</>}
      </div>
      {fichiers.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
          {fichiers.map((_, k) => <button key={k} type="button" aria-label={`Image ${k + 1}`} onClick={() => aller(k)} style={{ width: k === i ? 16 : 6, height: 6, padding: 0, border: 0, borderRadius: 3, background: k === i ? 'var(--bordeaux)' : 'var(--sable-fonce)', transition: 'width 250ms' }} />)}
        </div>
      )}
    </div>
  )
}

function Media({ f, type, poster }: { f: Fichier; type: 'video' | 'audio'; poster?: string | null }) {
  const url = useUrl(f.ref)
  if (!url) return null
  return type === 'video'
    ? <video src={url} controls playsInline preload="metadata" poster={poster ?? undefined} style={{ width: '100%', borderRadius: 10, background: '#2B1D18', display: 'block' }} />
    : <audio src={url} controls preload="metadata" style={{ width: '100%', display: 'block' }} />
}

function Telecharger({ f }: { f: Fichier }) {
  const url = useUrl(f.ref)
  return url ? <a href={url} download={f.nom} target="_blank" rel="noopener" className="bouton-contour" style={{ height: 40 }}>Télécharger{f.taille ? ` · ${tailleLisible(f.taille)}` : ''}</a> : null
}

export function LecteurRessource() {
  const { id } = useParams()
  const { ressources } = useBibliotheque()
  const r = ressources.find((x) => x.id === id && visiblePour(x, eleveConnectee()))
  const couv = useUrl(r?.couverture.ref)
  if (!r) return (
    <div className="ecran">
      <Link to="/eleve/ressources" style={{ color: 'var(--encre)' }}>‹ Ressources</Link>
      <p style={{ marginTop: 24, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 20 }}>Cette ressource n’est plus disponible.</p>
    </div>
  )
  const f0 = r.contenu.fichiers[0]
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to="/eleve/ressources" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p className="etiquette" style={{ margin: 0 }}>{r.categorie}</p>
      </header>
      <h1 className="titre-page" style={{ fontSize: 30 }}>{r.titre}</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 12.5 }}>{meta(r)} · publiée le {dateCourte(r.publieLe.slice(0, 10))}{r.majLe ? `, mise à jour le ${dateCourte(r.majLe.slice(0, 10))}` : ''}</p>
      {r.description && <p style={{ margin: '14px 0 0', fontSize: 15, lineHeight: 1.55, color: 'var(--encre-douce)' }}>{r.description}</p>}

      <div style={{ marginTop: 20 }}>
        {r.contenu.type === 'carrousel' && <Carrousel fichiers={r.contenu.fichiers} />}
        {r.contenu.type === 'pdf' && f0 && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}><Telecharger f={f0} /></div>
            <Suspense fallback={<p className="discret" style={{ fontSize: 13 }}>Ouverture du document…</p>}><LecteurPdf fichier={f0} /></Suspense>
          </>
        )}
        {r.contenu.type === 'video' && f0 && <Media f={f0} type="video" poster={couv} />}
        {r.contenu.type === 'audio' && f0 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
            <Couverture f={r.couverture} style={{ width: '68%' }} />
            <Media f={f0} type="audio" />
          </div>
        )}
      </div>
      <p style={{ marginTop: 26, fontSize: 12, color: 'var(--bordeaux)' }}>Ressource réservée aux élèves de Maison Hafidat. Merci de ne pas la partager.</p>
    </div>
  )
}
