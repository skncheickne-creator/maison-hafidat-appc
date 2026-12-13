// Page de connexion : photo des arcades et logo bordeaux, versets en carrousel, formulaire, installation.
// Connexion réelle par Supabase Auth : le rôle du compte (table « comptes ») ouvre l'espace élève, enseignante
// ou administration. Sans projet Supabase configuré (développement local), l'ancien accès de démonstration reste affiché.

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authConfiguree, messageErreur, PAGE_MOT_DE_PASSE, supabase } from '../auth/client'
import { espaceDe, seConnecter, seDeconnecter, useSession } from '../auth/session'
import { versets } from '../donnees/demo'
import { FeuilleInstallation, useInstallation } from './Installer'

const CREME = '#FDF2EA'
const t = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const IcMail = <svg width="21" height="21" viewBox="0 0 24 24" {...t}><rect x="3" y="5.5" width="18" height="13" rx="1.6" /><path d="M3.6 6.4 12 12.6l8.4-6.2" /></svg>
const IcCadenas = <svg width="21" height="21" viewBox="0 0 24 24" {...t}><rect x="5" y="10.5" width="14" height="10" rx="1.8" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /><path d="M12 14.6v2.2" /></svg>
const IcOeil = <svg width="24" height="24" viewBox="0 0 24 24" {...t}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></svg>
const IcOeilBarre = <svg width="24" height="24" viewBox="0 0 24 24" {...t}><path d="M4 4l16 16" /><path d="M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.2 7.4A16.6 16.6 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9 9 0 0 0 4-.9" /><path d="M9.9 10a2.8 2.8 0 0 0 4 4" /></svg>
const IcTelecharger = <svg width="23" height="23" viewBox="0 0 24 24" {...t}><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M4 15.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3.5" /></svg>
const IcExterne = <svg width="21" height="21" viewBox="0 0 24 24" {...t}><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>

const Ligne = () => <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'linear-gradient(to right, transparent, #D8C3AE, transparent)' }} />

export default function Connexion() {
  const naviguer = useNavigate()
  const [email, setEmail] = useState('')
  const [voir, setVoir] = useState(false)
  const [params, setParams] = useSearchParams()
  const [mdp, setMdp] = useState('')
  const [connexion, setConnexion] = useState<{ envoi: boolean; erreur?: string }>({ envoi: false })
  const { pret, session, compte } = useSession()
  const sortie = params.get('deconnexion') === '1'
  useEffect(() => {
    if (sortie) { void seDeconnecter().then(() => setParams({}, { replace: true })); return }
    if (pret && session && compte && compte.statut !== 'suspendu') naviguer(espaceDe(compte.role), { replace: true })
  }, [sortie, pret, session, compte, naviguer, setParams])
  const [oubli, setOubli] = useState(params.get('oubli') === '1')
  const [lien, setLien] = useState<{ etat: 'repos' | 'envoi' | 'envoye' | 'erreur'; texte?: string }>({ etat: 'repos' })
  const [feuille, setFeuille] = useState(false)
  const { installee, installer } = useInstallation()
  const [iv, setIv] = useState(0)
  useEffect(() => {
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t = setInterval(() => setIv((n) => (n + 1) % versets.length), reduit ? 14000 : 9000)
    return () => clearInterval(t)
  }, [])

  const champ = { width: '100%', height: 44, padding: '0 14px', border: '1px solid #CDB9A5', borderRadius: 9, background: 'rgba(255,255,255,.35)', font: '16px var(--texte)', color: 'var(--encre)', outline: 'none' } as const
  const libelle = { display: 'flex', alignItems: 'center', gap: 10, fontSize: 14.5, fontWeight: 600, color: 'var(--encre)', marginBottom: 6 } as const

  // Envoie l'e-mail de réinitialisation (Supabase Auth → Brevo). La réponse est la même, que l'adresse ait un compte ou non.
  const demanderLien = async () => {
    const e = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { setLien({ etat: 'erreur', texte: 'Saisissez d’abord votre adresse e-mail ci-dessus.' }); return }
    setLien({ etat: 'envoi' })
    const { error } = await supabase().auth.resetPasswordForEmail(e, { redirectTo: window.location.origin + PAGE_MOT_DE_PASSE })
    setLien(error && (error.status === 429 || /rate|fetch|network/i.test(error.message)) ? { etat: 'erreur', texte: messageErreur(error) } : { etat: 'envoye' })
  }

  const connecter = async () => {
    const e = email.trim().toLowerCase()
    if (authConfiguree) {
      if (!e || !mdp) { setConnexion({ envoi: false, erreur: 'Saisissez votre adresse e-mail et votre mot de passe.' }); return }
      setConnexion({ envoi: true })
      const r = await seConnecter(e, mdp)
      if (r.ok) naviguer(r.espace, { replace: true })
      else setConnexion({ envoi: false, erreur: r.message })
      return
    }
    naviguer(e.startsWith('admin') ? '/admin' : /^(enseignante|moualima)/.test(e) ? '/enseignante' : '/eleve')
  }

  return (
    <div className="connexion" style={{ maxWidth: 560, margin: '0 auto', minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: CREME, overflowX: 'hidden' }}>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <img src="/images/connexion-arcades.webp" alt="" width={941} height={775} style={{ display: 'block', width: '100%', height: 'auto' }} />
        <img src="/images/logo-complet-bordeaux.png" alt="Maison Hafidat · Science de la mémorisation" width={600} height={415}
          style={{ position: 'absolute', left: '10.6%', top: '21%', width: '24.4%', height: 'auto', filter: 'drop-shadow(0 0 5px rgba(253,242,234,.45))' }} />
      </div>

      <main style={{ position: 'relative', marginTop: 'calc(-11.3% + 22px)', padding: '0 7.5%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'grid' }} aria-live="polite">
          {versets.map((v, n) => (
            <figure key={v.reference} aria-hidden={n !== iv} style={{ gridArea: '1 / 1', margin: 0, textAlign: 'center', alignSelf: 'center', opacity: n === iv ? 1 : 0, transition: 'opacity 900ms ease-in-out', pointerEvents: n === iv ? 'auto' : 'none' }}>
              <p lang="ar" dir="rtl" style={{ margin: 0, fontFamily: 'var(--arabe)', fontSize: 'clamp(24px, 6.6vw, 32px)', lineHeight: 1.6, color: 'var(--bordeaux)' }}>{v.arabe}</p>
              <p style={{ margin: '2px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 'clamp(15.5px, 4.1vw, 19px)', lineHeight: 1.3, color: 'var(--encre)' }}>{v.traduction}</p>
              <figcaption style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '9px 0 0' }}>
                <Ligne /><span style={{ fontSize: 11, letterSpacing: '.22em', color: '#6B5A4E', whiteSpace: 'nowrap', textTransform: 'uppercase' }}>{v.reference}</span><Ligne />
              </figcaption>
            </figure>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); connecter() }} style={{ marginTop: 20, display: 'flex', flexDirection: 'column' }}>
          <label htmlFor="cnx-email" style={libelle}><span style={{ color: 'var(--encre)', display: 'flex' }}>{IcMail}</span>Adresse e-mail</label>
          <input id="cnx-email" type="email" autoComplete="email" inputMode="email" placeholder="prenom@exemple.fr" value={email} onChange={(e) => setEmail(e.target.value)} style={champ} />

          <label htmlFor="cnx-mdp" style={{ ...libelle, marginTop: 14 }}><span style={{ color: 'var(--encre)', display: 'flex' }}>{IcCadenas}</span>Mot de passe</label>
          <div style={{ position: 'relative' }}>
            <input id="cnx-mdp" type={voir ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={mdp} onChange={(e) => setMdp(e.target.value)} style={{ ...champ, paddingRight: 50 }} />
            <button type="button" onClick={() => setVoir(!voir)} aria-label={voir ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={voir}
              style={{ position: 'absolute', right: 4, top: 0, width: 44, height: 44, border: 0, background: 'none', color: 'var(--encre)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              {voir ? IcOeilBarre : IcOeil}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={() => { setOubli(!oubli); setLien({ etat: 'repos' }) }} style={{ border: 0, background: 'none', padding: '4px 0', font: '500 13.5px var(--texte)', color: 'var(--bordeaux)', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>Mot de passe oublié ?</button>
          </div>
          {oubli && !authConfiguree && <p role="status" style={{ margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.5, color: '#6B5A4E', textAlign: 'right' }}>La réinitialisation par e-mail sera disponible à la mise en service des comptes.</p>}
          {oubli && authConfiguree && (
            <div role="status" style={{ margin: '8px 0 0', padding: '12px 14px', border: '1px solid #E2CFBC', borderRadius: 9, background: 'rgba(255,255,255,.4)', fontSize: 13.5, lineHeight: 1.55, color: 'var(--encre)' }}>
              {lien.etat === 'envoye' ? (
                <p style={{ margin: 0 }}>Si un compte existe pour <strong>{email.trim().toLowerCase()}</strong>, un e-mail vient de partir avec un lien pour choisir un nouveau mot de passe. Il n’est valable que peu de temps. Pensez à regarder dans les courriers indésirables.</p>
              ) : (
                <>
                  <p style={{ margin: 0 }}>Saisissez votre adresse e-mail ci-dessus : nous vous enverrons un lien pour choisir un nouveau mot de passe.</p>
                  {lien.etat === 'erreur' && <p role="alert" style={{ margin: '6px 0 0', color: '#8B1E2D' }}>{lien.texte}</p>}
                  <button type="button" onClick={demanderLien} disabled={lien.etat === 'envoi'} style={{ marginTop: 10, height: 38, padding: '0 16px', border: '1px solid #771E2D', borderRadius: 7, background: 'none', color: '#771E2D', font: '600 14px var(--texte)', cursor: 'pointer' }}>{lien.etat === 'envoi' ? 'Envoi…' : 'Recevoir le lien'}</button>
                </>
              )}
            </div>
          )}

          {connexion.erreur && <p role="alert" style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.5, color: '#8B1E2D' }}>{connexion.erreur}</p>}
          <button type="submit" disabled={connexion.envoi} style={{ opacity: connexion.envoi ? 0.7 : 1, marginTop: 16, height: 46, border: 0, borderRadius: 7, background: '#771E2D', color: CREME, font: '600 16.5px var(--texte)', cursor: 'pointer', boxShadow: '0 2px 0 rgba(0,0,0,.04)' }}>{connexion.envoi ? 'Connexion…' : 'Se connecter'}</button>
        </form>

        <p style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '18px 0 0', fontSize: 12.5, color: 'var(--encre)' }}>
          <Ligne /><span style={{ whiteSpace: 'nowrap' }}>Accès réservé aux membres de Maison Hafidat</span><Ligne />
        </p>

        {!installee && (
          <button type="button" onClick={async () => { if ((await installer()) === 'instructions') setFeuille(true) }}
            style={{ alignSelf: 'center', marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 12, border: 0, background: 'none', padding: '8px 4px', color: 'var(--bordeaux)', font: '500 16px var(--texte)', cursor: 'pointer' }}>
            <span style={{ color: 'var(--encre)', display: 'flex' }}>{IcTelecharger}</span>
            Installer l’application
            <span style={{ display: 'flex' }}>{IcExterne}</span>
          </button>
        )}
        {!authConfiguree && <div style={{ marginTop: 18, borderTop: '1px solid #E3D2C1', paddingTop: 14, textAlign: 'center' }}>
          <p style={{ margin: '0 0 10px', fontSize: 10.5, letterSpacing: '.14em', textTransform: 'uppercase', color: '#7A6A5E' }}>Démonstration · données fictives</p>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
            {([['/eleve', 'Élève'], ['/enseignante', 'Enseignante'], ['/admin', 'Administration']] as const).map(([lien, nom]) => (
              <Link key={lien} to={lien} style={{ height: 34, padding: '0 10px', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--bordeaux)', borderRadius: 7, color: 'var(--bordeaux)', fontSize: 12.5, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>{nom}</Link>
            ))}
          </div>
        </div>}
      </main>

      <img src="/images/connexion-drape.webp" alt="" aria-hidden="true" width={941} height={161}
        style={{ display: 'block', width: '100%', height: 'auto', marginTop: 'auto', paddingTop: 6, flexShrink: 0 }} />

      {feuille && <FeuilleInstallation fermer={() => setFeuille(false)} />}
    </div>
  )
}
