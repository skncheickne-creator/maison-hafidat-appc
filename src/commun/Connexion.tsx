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
    <div style={{ maxWidth: 560, margin: '0 auto', minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', height: '40dvh', minHeight: 260, flexShrink: 0 }}>
        <img src="/images/ambiance.jpg" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '62% 50%' }} />
        <div style={{ position: 'absolute', left: 24, top: 'calc(env(safe-area-inset-top) + 24px)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="/icons/icon-192.png" alt="" width={40} height={40} style={{ borderRadius: 20 }} />
          <span style={{ fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, color: 'var(--beige)' }}>Maison Hafidat</span>
        </div>
      </div>

      <div style={{ padding: '26px 28px calc(env(safe-area-inset-bottom) + 28px)', display: 'flex', flexDirection: 'column', gap: 22 }}>
        <figure key={i} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8, borderBottom: '1px solid var(--sable)', paddingBottom: 20, animation: 'apparition 400ms ease-out' }}>
          <p className="verset-ar" lang="ar" style={{ fontSize: 23, color: 'var(--bordeaux)' }}>{v.arabe}</p>
          <p className="verset-fr" style={{ fontSize: 18 }}>{v.traduction}</p>
          <figcaption className="verset-ref discret">{v.reference}</figcaption>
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

        <p style={{ margin: 0, textAlign: 'center', fontSize: 12, color: 'var(--discret)' }}>Accès réservé aux membres de Maison Hafidat</p>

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
