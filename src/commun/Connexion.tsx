import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { versets } from '../donnees/demo'

export default function Connexion() {
  const naviguer = useNavigate()
  const [i, setI] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % versets.length), 9000)
    return () => clearInterval(t)
  }, [])

  const v = versets[i]

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--beige)' }}>
      <div style={{ position: 'relative', height: '46dvh', minHeight: 330, flexShrink: 0, overflow: 'hidden' }}>
        <img src="/images/ambiance.jpg" alt="" style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '62% 50%',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%)',
        }} />
        <div style={{ position: 'absolute', left: 26, top: 'calc(env(safe-area-inset-top) + 14px)', display: 'flex', alignItems: 'center', gap: 14 }}>
          <span aria-hidden="true" style={{ width: 52, height: 52, borderRadius: '50%', background: '#FCF5EF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.18)', flexShrink: 0 }}>
            <img src="/images/logo-embleme.png" alt="" style={{ height: 40, width: 'auto', marginTop: -3 }} />
          </span>
          <span style={{ fontFamily: 'var(--titre)', fontSize: 32, fontWeight: 500, color: '#FFFAF2', textShadow: '0 1px 6px rgba(0,0,0,0.25)' }}>Maison Hafidat</span>
        </div>
      </div>

      <div style={{ padding: '0 26px calc(env(safe-area-inset-bottom) + 28px)', display: 'flex', flexDirection: 'column', gap: 22, marginTop: -18, position: 'relative' }}>
        <figure key={i} style={{ margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center', borderBottom: '1px solid var(--sable)', paddingBottom: 20, animation: 'apparition 400ms ease-out' }}>
          <p className="verset-ar" lang="ar" style={{ fontSize: 26, color: 'var(--bordeaux)', textAlign: 'center' }}>{v.arabe}</p>
          <p className="verset-fr" style={{ fontSize: 19 }}>{v.traduction}</p>
          <figcaption className="verset-ref discret" style={{ letterSpacing: '0.2em' }}>{v.reference}</figcaption>
        </figure>

        <form
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          onSubmit={(e) => { e.preventDefault(); naviguer('/eleve') }}
        >
          <label className="champ">Adresse e-mail
            <input type="email" autoComplete="email" placeholder="prenom@exemple.fr" />
          </label>
          <label className="champ">Mot de passe
            <input type="password" autoComplete="current-password" placeholder="••••••••" />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <a href="#" onClick={(e) => e.preventDefault()} style={{ fontSize: 13 }}>Mot de passe oublié ?</a>
          </div>
          <button type="submit" className="bouton large">Se connecter</button>
        </form>

        <p style={{ margin: 0, textAlign: 'center', fontSize: 13, color: 'var(--encre)' }}>Accès réservé aux membres de Maison Hafidat</p>

        <div style={{ borderTop: '1px solid var(--sable)', paddingTop: 16 }}>
          <p className="etiquette" style={{ textAlign: 'center' }}>Version de démonstration · données fictives</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link className="bouton-contour" to="/eleve">Espace élève</Link>
            <Link className="bouton-contour" to="/enseignante">Espace enseignante</Link>
            <Link className="bouton-contour" to="/admin">Administration</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
