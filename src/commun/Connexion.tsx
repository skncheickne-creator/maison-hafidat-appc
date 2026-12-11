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
      {/* Photo d'ambiance qui se fond dans le beige, sans bord net */}
      <div aria-hidden="true" style={{ position: 'relative', height: '44dvh', minHeight: 300, flexShrink: 0, overflow: 'hidden' }}>
        <img src="/images/ambiance.jpg" alt="" style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '62% 40%',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 45%, rgba(0,0,0,0.5) 70%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, #000 0%, #000 45%, rgba(0,0,0,0.5) 70%, transparent 100%)',
          animation: 'fondu 900ms ease-out',
        }} />
      </div>

      <div style={{ padding: '0 28px calc(env(safe-area-inset-bottom) + 28px)', display: 'flex', flexDirection: 'column', marginTop: -48, position: 'relative' }}>
        <h1 style={{ margin: 0, display: 'flex', justifyContent: 'center', animation: 'apparition 700ms ease-out' }}>
          <img src="/images/logo-maison-hafidat.png" alt="Maison Hafidat · Science de la mémorisation" width={250} height={173} style={{ width: 250, height: 'auto' }} />
        </h1>

        <figure key={i} style={{ margin: '30px 0 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', minHeight: 150, animation: 'apparition 500ms ease-out' }}>
          <p className="verset-ar" lang="ar" style={{ fontSize: 26, color: 'var(--bordeaux)', textAlign: 'center' }}>{v.arabe}</p>
          <p className="verset-fr" style={{ fontSize: 19, maxWidth: 330 }}>{v.traduction}</p>
          <figcaption className="verset-ref" style={{ color: '#9A7550', marginTop: 2 }}>{v.reference}</figcaption>
        </figure>

        <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '22px 0 26px' }}>
          <span style={{ flex: 1, height: 1, background: 'var(--sable)' }} />
          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M5 0C5.4 3.2 6.8 4.6 10 5 6.8 5.4 5.4 6.8 5 10 4.6 6.8 3.2 5.4 0 5 3.2 4.6 4.6 3.2 5 0Z" fill="#B48F68" /></svg>
          <span style={{ flex: 1, height: 1, background: 'var(--sable)' }} />
        </div>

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
          <button type="submit" className="bouton large" style={{ marginTop: 6 }}>Se connecter</button>
        </form>

        <p style={{ margin: '18px 0 0', textAlign: 'center', fontSize: 13, color: 'var(--discret)' }}>Accès réservé aux membres de Maison Hafidat</p>

        <div style={{ borderTop: '1px solid var(--sable)', paddingTop: 18, marginTop: 26 }}>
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
