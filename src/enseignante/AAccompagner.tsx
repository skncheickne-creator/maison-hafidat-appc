import AvatarPerso from '../commun/AvatarPerso'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AvatarFemme, { type StyleAvatar } from '../commun/AvatarFemme'

export type EleveAAccompagner = { id: string; prenom: string; raison: string; avatar: StyleAvatar; lien?: string; action?: string; profil?: { avatar: string; photo?: string; prenom: string } }

const IconeBulle = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5z" /></svg>
)

// « À accompagner » : les élèves qui demandent une attention particulière, avec un accès direct à la messagerie.
export default function AAccompagner({ eleves, lienTout }: { eleves: EleveAAccompagner[]; lienTout: string }) {
  // Carrousel : une élève à la fois, glissement du doigt, points, défilement automatique (pause au toucher).
  const piste = useRef<HTMLUListElement>(null)
  const [actif, setActif] = useState(0)
  const [pause, setPause] = useState(false)
  const aller = (k: number) => { const el = piste.current; if (el) el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' }) }
  useEffect(() => {
    if (pause || eleves.length < 2) return
    const t = setInterval(() => aller((actif + 1) % eleves.length), 6000)
    return () => clearInterval(t)
  }, [actif, pause, eleves.length])
  return (
    <section className="section" style={{ background: '#F7E4C9', borderRadius: 10, padding: '18px 20px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h2 className="titre-section" style={{ color: 'var(--bordeaux)', fontSize: 24 }}>À accompagner</h2>
        <Link to={lienTout} aria-label="Voir toutes mes élèves" style={{ padding: 6, display: 'flex' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
        </Link>
      </div>
      {eleves.length > 0 && (
        <p className="discret" style={{ margin: '4px 0 0', fontSize: 14 }}>Ces élèves nécessitent une attention particulière.</p>
      )}

      {eleves.length === 0 ? (
        <p className="discret" style={{ margin: '16px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Toutes vos élèves sont à jour, alhamdoulillah.</p>
      ) : (
        <>
        <ul ref={piste} aria-roledescription="carrousel" aria-label="Élèves à accompagner"
          onScroll={(e) => { const el = e.currentTarget; setActif(Math.round(el.scrollLeft / el.clientWidth)) }}
          onPointerDown={() => setPause(true)} onPointerUp={() => setTimeout(() => setPause(false), 4000)}
          style={{ listStyle: 'none', margin: '30px 0 0', padding: 0, display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', overscrollBehaviorX: 'contain', scrollbarWidth: 'none' }}>
          {eleves.map((e) => (
            <li key={e.id} aria-label={e.prenom} style={{ flex: '0 0 100%', scrollSnapAlign: 'start', scrollSnapStop: 'always', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '0 4px' }}>
              {e.profil ? <AvatarPerso p={e.profil} taille={92} label={`Avatar de ${e.prenom}`} /> : <AvatarFemme style={e.avatar} taille={92} label={`Avatar de ${e.prenom}`} />}
              <p style={{ margin: '18px 0 0', fontFamily: 'var(--titre)', fontSize: 21, fontWeight: 600, color: 'var(--bordeaux)' }}>{e.prenom}</p>
              <p className="discret" style={{ margin: '14px 0 4px', fontSize: 13.5, lineHeight: 1.45, maxWidth: 240 }}>{e.raison}</p>
              <Link to={e.lien ?? `/enseignante/messages/${e.id}`} style={{ marginTop: 'auto', paddingTop: 26, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--bordeaux)', textUnderlineOffset: 3, paddingBottom: 6, paddingInline: 4 }}>
                {!e.lien && <IconeBulle />} {e.action ?? 'Lui écrire'}
              </Link>
            </li>
          ))}
        </ul>
        {eleves.length > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 2, paddingTop: 8 }}>
            {eleves.map((e, k) => (
              <button key={e.id} type="button" onClick={() => aller(k)} aria-label={`Voir ${e.prenom}`} aria-current={k === actif}
                style={{ width: 24, height: 24, border: 0, background: 'none', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ width: k === actif ? 18 : 5, height: 5, borderRadius: 3, background: k === actif ? 'var(--bordeaux)' : 'var(--sable-fonce)', transition: 'width 250ms' }} />
              </button>
            ))}
          </div>
        )}
        </>
      )}

    </section>
  )
}
