import { useEffect, useRef, useState } from 'react'

export type Photo = { src: string; position?: string }

// Photos du carrousel (fournies par Maison Hafidat). « position » garde le sujet visible à droite du panneau.
export const photos: Record<string, Photo> = {
  arcadesOlivier: { src: '/images/carrousel/arcades-olivier.jpg', position: '58% 50%' },
  olivierOmbre: { src: '/images/carrousel/olivier-ombre.jpg', position: '78% 50%' },
  rideauArche: { src: '/images/carrousel/rideau-arche.jpg', position: '62% 50%' },
  coranPupitre: { src: '/images/carrousel/coran-pupitre.jpg', position: '74% 50%' },
  ombresArcades: { src: '/images/carrousel/ombres-arcades.jpg', position: '86% 50%' },
  patioOlivier: { src: '/images/carrousel/patio-olivier.jpg', position: '50% 50%' },
  olivierEtoffe: { src: '/images/carrousel/olivier-etoffe.jpg', position: '62% 50%' },
  livresPlume: { src: '/images/carrousel/livres-plume.jpg', position: '42% 50%' }
}

export type Diapo =
  | { type: 'texte-sacre'; arabe: string; traduction: string; reference: string; etiquette?: string }
  | { type: 'info'; titre: string; texte: string; detail?: string }

// Carrousel « premium » partagé par les espaces élève et enseignante :
// photo en plein cadre qui change en fondu, panneau bordeaux translucide à gauche (rappel, objectif, annonce).
// Avance seul toutes les 8 secondes ; points ou glissement du doigt pour naviguer.
export default function Carrousel({ diapos, images }: { diapos: Diapo[]; images: Photo[] }) {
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

  const imageDe = (k: number) => images[k % images.length]
  const diapo = diapos[d]
  const toutesImages = images.slice(0, Math.min(images.length, n))

  return (
    <section aria-roledescription="carrousel" aria-label="À la une" style={{ marginTop: 18 }}
      onPointerDown={(e) => { depart.current = e.clientX; setPause(true) }}
      onPointerUp={(e) => {
        if (depart.current !== null) { const dx = e.clientX - depart.current; if (Math.abs(dx) > 40) aller(d + (dx < 0 ? 1 : -1)) }
        depart.current = null; setPause(false)
      }}
      onPointerCancel={() => { depart.current = null; setPause(false) }}>
      <div style={{ position: 'relative', display: 'flex', minHeight: 318, borderRadius: 18, overflow: 'hidden', background: 'var(--bordeaux)', touchAction: 'pan-y' }}>
        {toutesImages.map((ph, k) => (
          <img key={ph.src} src={ph.src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: ph.position ?? '50% 50%', opacity: k === d % toutesImages.length ? 1 : 0, transform: k === d % toutesImages.length ? 'scale(1)' : 'scale(1.04)', transition: 'opacity 900ms ease, transform 1400ms ease' }} />
        ))}
        <div style={{ position: 'relative', width: '60%', padding: '22px 16px 22px 20px', display: 'flex', flexDirection: 'column', color: 'var(--beige)', minWidth: 0, background: 'rgba(110, 38, 51, 0.6)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}>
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
                <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 21, fontWeight: 600, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{diapo.texte}</p>
                {diapo.detail && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: '#FFF0DC', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{diapo.detail}</p>}
              </>
            )}
          </div>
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
