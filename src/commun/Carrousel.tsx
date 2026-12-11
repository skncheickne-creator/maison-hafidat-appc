import { useEffect, useState } from 'react'

export type Diapo =
  | { type: 'texte-sacre'; arabe: string; traduction: string; reference: string }
  | { type: 'info'; titre: string; texte: string }

// Carrousel immersif partagé par les espaces élève et enseignante.
// Avance seul toutes les 8 secondes ; un toucher passe à l’élément suivant.
export default function Carrousel({ diapos, image, position = '50% 50%' }: { diapos: Diapo[]; image: string; position?: string }) {
  const [d, setD] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setD((n) => (n + 1) % diapos.length), 8000)
    return () => clearInterval(t)
  }, [diapos.length])
  const diapo = diapos[d]

  return (
    <section aria-label="À la une" style={{ marginTop: 18 }}>
      <button
        type="button"
        onClick={() => setD((n) => (n + 1) % diapos.length)}
        aria-label="Élément suivant"
        style={{ position: 'relative', display: 'block', width: '100%', height: 236, borderRadius: 18, overflow: 'hidden', border: 0, padding: 0, textAlign: 'left' }}
      >
        <img src={image} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: position }} />
        <div key={d} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: 'rgba(43,29,24,0.74)', padding: '16px 18px 14px', display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--beige)', animation: 'apparition 350ms ease-out' }}>
          {diapo.type === 'texte-sacre' ? (
            <>
              <p className="verset-ar" lang="ar" style={{ fontSize: 20 }}>{diapo.arabe}</p>
              <p className="verset-fr" style={{ fontSize: 17 }}>{diapo.traduction}</p>
              <p className="verset-ref" style={{ color: '#F0DCC2' }}>{diapo.reference}</p>
            </>
          ) : (
            <>
              <p className="verset-ref" style={{ color: '#F0DCC2' }}>{diapo.titre}</p>
              <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, lineHeight: 1.2 }}>{diapo.texte}</p>
            </>
          )}
        </div>
      </button>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 6, paddingTop: 10 }} aria-hidden="true">
        {diapos.map((_, k) => (
          <span key={k} style={{ width: k === d ? 18 : 5, height: 5, borderRadius: 3, background: k === d ? 'var(--bordeaux)' : 'var(--sable-fonce)', transition: 'width 250ms' }} />
        ))}
      </div>
    </section>
  )
}
