// Page ouverte depuis l'e-mail « Réinitialiser mon mot de passe » ou « Invitation » (envoyés par Brevo via Supabase).
// La personne choisit son mot de passe ; il est enregistré par Supabase Auth, puis elle revient à la connexion.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { authConfiguree, messageErreur, supabase } from '../auth/client'

const CREME = '#FDF2EA'
const champ = { width: '100%', height: 44, padding: '0 14px', border: '1px solid #CDB9A5', borderRadius: 9, background: 'rgba(255,255,255,.35)', font: '16px var(--texte)', color: 'var(--encre)', outline: 'none' } as const
const libelle = { display: 'block', fontSize: 14.5, fontWeight: 600, color: 'var(--encre)', marginBottom: 6 } as const
const bouton = { width: '100%', height: 46, border: 0, borderRadius: 7, background: '#771E2D', color: '#fff', font: '500 16px var(--texte)', cursor: 'pointer' } as const

type Etat = 'verification' | 'formulaire' | 'invalide' | 'termine'

// Lu une seule fois, avant que Supabase n'efface le lien de la barre d'adresse.
const lien = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1))
const estInvitation = lien.get('type') === 'invite' || lien.get('type') === 'signup'
const erreurLien = lien.get('error_code') || lien.get('error')
const installee = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export default function NouveauMotDePasse() {
  const [etat, setEtat] = useState<Etat>('verification')
  const [email, setEmail] = useState('')
  const [mdp, setMdp] = useState(''), [conf, setConf] = useState('')
  const [voir, setVoir] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    if (!authConfiguree || erreurLien) { setEtat('invalide'); return }
    const sb = supabase()
    let fini = false
    const pret = (mail?: string) => { if (fini) return; fini = true; setEmail(mail ?? ''); setEtat('formulaire') }
    const { data: abo } = sb.auth.onAuthStateChange((evt, session) => {
      if (session && (evt === 'PASSWORD_RECOVERY' || evt === 'SIGNED_IN' || evt === 'INITIAL_SESSION')) pret(session.user.email)
    })
    sb.auth.getSession().then(({ data }) => { if (data.session) pret(data.session.user.email) })
    const delai = setTimeout(() => { if (!fini) { fini = true; setEtat('invalide') } }, 8000)
    return () => { abo.subscription.unsubscribe(); clearTimeout(delai) }
  }, [])

  const regles = [[mdp.length >= 10, '10 caractères au moins'], [/[A-Za-zÀ-ÿ]/.test(mdp) && /\d/.test(mdp), 'des lettres et au moins un chiffre'], [!!mdp && mdp === conf, 'les deux saisies identiques']] as const
  const valide = regles.every(([ok]) => ok)

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!valide || envoi) return
    setEnvoi(true); setErreur('')
    const sb = supabase()
    const { error } = await sb.auth.updateUser({ password: mdp })
    if (error) { setErreur(messageErreur(error)); setEnvoi(false); return }
    await sb.rpc('activer_mon_compte') // passe le compte de « invité » à « actif » (sans effet s'il l'est déjà)
    await sb.auth.signOut()
    setEtat('termine')
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', minHeight: '100dvh', background: CREME, padding: 'calc(env(safe-area-inset-top) + clamp(18px, 5vh, 34px)) max(7.5%, env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 32px) max(7.5%, env(safe-area-inset-left))', display: 'flex', flexDirection: 'column' }}>
      <img src="/images/logo-complet-bordeaux.png" alt="Maison Hafidat · Science de la mémorisation" width={600} height={415} style={{ width: 132, height: 'auto', alignSelf: 'center' }} />

      {etat === 'verification' && <p role="status" style={{ marginTop: 40, textAlign: 'center', color: '#6B5A4E' }}>Vérification du lien…</p>}

      {etat === 'invalide' && (
        <section style={{ marginTop: 30, textAlign: 'center' }}>
          <h1 style={{ fontFamily: 'var(--titre)', fontWeight: 500, fontSize: 28, color: 'var(--bordeaux)', margin: 0 }}>Ce lien n’est plus valable</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--encre)', margin: '12px 0 22px' }}>
            {authConfiguree
              ? 'Il a peut-être déjà servi ou a expiré. Demandez un nouveau lien depuis la page de connexion, avec « Mot de passe oublié ? ».'
              : 'La gestion des mots de passe par e-mail n’est pas encore activée dans cette version.'}
          </p>
          <Link to={authConfiguree ? '/?oubli=1' : '/'} style={{ ...bouton, display: 'grid', placeItems: 'center', textDecoration: 'none' }}>{authConfiguree ? 'Demander un nouveau lien' : 'Retour à la connexion'}</Link>
        </section>
      )}

      {etat === 'formulaire' && (
        <form onSubmit={enregistrer} style={{ marginTop: 26 }}>
          <h1 style={{ fontFamily: 'var(--titre)', fontWeight: 500, fontSize: 28, lineHeight: 1.15, color: 'var(--bordeaux)', margin: 0, textAlign: 'center' }}>
            {estInvitation ? <>As salam aleyki,<br />créez votre mot de passe</> : 'Choisissez un nouveau mot de passe'}
          </h1>
          <p style={{ fontSize: 14.5, lineHeight: 1.55, color: '#6B5A4E', textAlign: 'center', margin: '10px 0 22px' }}>Il reste connu de vous seule. Personne à Maison Hafidat n’y a accès.</p>
          {email && <><span style={libelle}>Adresse e-mail</span><p style={{ ...champ, display: 'flex', alignItems: 'center', margin: '0 0 16px', background: '#F3E6D2' }}>{email}</p></>}
          <label style={libelle} htmlFor="mdp">Nouveau mot de passe</label>
          <div style={{ position: 'relative', marginBottom: 16 }}>
            <input id="mdp" type={voir ? 'text' : 'password'} autoComplete="new-password" value={mdp} onChange={(e) => setMdp(e.target.value)} style={{ ...champ, paddingRight: 64 }} />
            <button type="button" onClick={() => setVoir(!voir)} style={{ position: 'absolute', right: 6, top: 6, height: 32, padding: '0 10px', border: 0, background: 'none', font: '500 13px var(--texte)', color: 'var(--bordeaux)', cursor: 'pointer' }}>{voir ? 'Masquer' : 'Afficher'}</button>
          </div>
          <label style={libelle} htmlFor="conf">Confirmer le mot de passe</label>
          <input id="conf" type={voir ? 'text' : 'password'} autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} style={champ} />
          <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, fontSize: 13.5 }}>
            {regles.map(([ok, t]) => <li key={t} style={{ color: ok ? '#3F4A26' : '#8A7A6E', padding: '2px 0' }}>{ok ? '✓' : '·'} {t}</li>)}
          </ul>
          {erreur && <p role="alert" style={{ margin: '12px 0 0', fontSize: 14, color: '#8B1E2D' }}>{erreur}</p>}
          <button type="submit" disabled={!valide || envoi} style={{ ...bouton, marginTop: 20, opacity: !valide || envoi ? 0.55 : 1 }}>{envoi ? 'Enregistrement…' : 'Enregistrer mon mot de passe'}</button>
        </form>
      )}

      {etat === 'termine' && (
        <section style={{ marginTop: 30, textAlign: 'center' }}>
          <h1 style={{ fontFamily: 'var(--titre)', fontWeight: 500, fontSize: 28, color: 'var(--bordeaux)', margin: 0 }}>Mot de passe enregistré</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--encre)', margin: '12px 0 22px' }}>Vous pouvez maintenant vous connecter avec votre adresse e-mail et ce mot de passe.</p>
          {!installee && <p style={{ fontSize: 13.5, lineHeight: 1.55, color: '#6B5A4E', margin: '-10px 0 20px' }}>Ce lien s’est ouvert dans votre navigateur. Si l’application est installée sur votre écran d’accueil, ouvrez-la plutôt depuis son icône pour vous connecter.</p>}
          <Link to="/" style={{ ...bouton, display: 'grid', placeItems: 'center', textDecoration: 'none' }}>Aller à la connexion</Link>
        </section>
      )}
    </div>
  )
}
