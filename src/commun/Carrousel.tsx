import { useEffect, useRef, useState } from 'react'

export type Diapo =
  | { type: 'texte-sacre'; arabe: string; traduction: string; reference: string; etiquette?: string; image?: string }
  | { type: 'info'; titre: string; texte: string; image?: string }

// Carrousel « premium » partagé par les espaces élève et enseignante :
// panneau bordeaux à gauche (rappel, objectif, annonce), photo à droite qui change en fondu.
// Avance seul toutes les 8 secondes ; flèche, points ou glissement du doigt pour naviguer.
export default function Carrousel({ diapos, images }: { diapos: Diapo[]; images: string[] }) {
  const [d, setD] = useState(0)
  const [pause, setPause] = useState(false)
  const depart = useRef<number | null>(null)
  const n = diapos.length
  const aller = (k: number) => setD(((k % n) + n) % n)

  useEffect(() => {
    if (pause) return
    const t = setInterval(() => setD((x) => (x + 1) % n), 8000)
    return () => clearInterval(t)
  }, [n, pause, d])

  const imageDe = (k: number) => diapos[k].image ?? images[k % images.length]
  const diapo = diapos[d]
  const toutesImages = Array.from(new Set(diapos.map((_, k) => imageDe(k))))

  return (
    <section aria-roledescription="carrousel" aria-label="À la une" style={{ marginTop: 18 }}
      onPointerDown={(e) => { depart.current = e.clientX; setPause(true) }}
      onPointerUp={(e) => {
        if (depart.current !== null) { const dx = e.clientX - depart.current; if (Math.abs(dx) > 40) aller(d + (dx < 0 ? 1 : -1)) }
        depart.current = null; setPause(false)
      }}
      onPointerCancel={() => { depart.current = null; setPause(false) }}>
      <div style={{ display: 'grid', gridTemplateColumns: '58fr 42fr', minHeight: 318, borderRadius: 18, overflow: 'hidden', background: 'var(--bordeaux)', touchAction: 'pan-y' }}>
        <div style={{ padding: '22px 16px 14px 20px', display: 'flex', flexDirection: 'column', color: 'var(--beige)', minWidth: 0 }}>
          <div key={d} aria-live="polite" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, animation: 'apparition 450ms ease-out' }}>
            {diapo.type === 'texte-sacre' ? (
              <>
                <p className="verset-ref" style={{ color: '#E9CFC0', letterSpacing: '0.14em' }}>{diapo.etiquette ?? 'Le rappel du jour'}</p>
                <p className="verset-ar" lang="ar" style={{ fontSize: 20, lineHeight: 1.65, textAlign: 'left', color: '#FFF0DC' }}>{diapo.arabe}</p>
                <p className="verset-fr" style={{ fontSize: 15.5, color: '#FFF0DC' }}>{diapo.traduction}</p>
                <p style={{ margin: 0, fontSize: 12, color: '#E9CFC0' }}>{diapo.reference}</p>
              </>
            ) : (
              <>
                <p className="verset-ref" style={{ color: '#E9CFC0', letterSpacing: '0.14em' }}>{diapo.titre}</p>
                <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 21, fontWeight: 600, lineHeight: 1.2 }}>{diapo.texte}</p>
              </>
            )}
          </div>
          <button type="button" onClick={() => aller(d + 1)} aria-label="Élément suivant"
            style={{ alignSelf: 'flex-end', marginTop: 10, width: 40, height: 40, flexShrink: 0, borderRadius: 20, border: 0, background: '#FFF8EE', color: 'var(--encre)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </div>
        <div style={{ position: 'relative' }}>
          {toutesImages.map((src) => (
            <img key={src} src={src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: src === imageDe(d) ? 1 : 0, transform: src === imageDe(d) ? 'scale(1)' : 'scale(1.04)', transition: 'opacity 700ms ease, transform 1200ms ease' }} />
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 2, paddingTop: 6 }}>
        {diapos.map((_, k) => (
          <button key={k} type="button" onClick={() => aller(k)} aria-label={`Élément ${k + 1} sur ${n}`} aria-current={k === d}
            style={{ width: 24, height: 24, border: 0, background: 'none', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ width: k === d ? 18 : 5, height: 5, borderRadius: 3, background: k === d ? 'var(--bordeaux)' : 'var(--sable-fonce)', transition: 'width 250ms' }} />
          </button>
        ))}
      </div>
    </section>
  )
}
