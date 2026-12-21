// Installation de l'application sur l'écran d'accueil.
// Android / Chrome / Edge : fenêtre d'installation du système (événement beforeinstallprompt).
// iPhone / iPad : pas de fenêtre système possible ; on affiche les étapes « Partager › Sur l'écran d'accueil ».

import { useEffect, useState, useSyncExternalStore } from 'react'
import { iconeOuverteDansSafari, masquerIndication } from './modeAutonome'

type InvitationInstallation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let invitation: InvitationInstallation | null = null
const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach((f) => f())

/** À appeler au démarrage : l'événement peut survenir avant l'affichage de la page de connexion. */
export function ecouterInstallation() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitation = e as InvitationInstallation; prevenir() })
  window.addEventListener('appinstalled', () => { invitation = null; prevenir() })
}

const estInstallee = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
export function plateforme(): 'ios' | 'android' | 'autre' {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'autre'
}

export function useInstallation() {
  const dispo = useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, () => invitation !== null)
  const [installee, setInstallee] = useState(estInstallee)
  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)')
    const maj = () => setInstallee(estInstallee())
    mq?.addEventListener?.('change', maj)
    return () => mq?.removeEventListener?.('change', maj)
  }, [])
  const installer = async (): Promise<'systeme' | 'instructions'> => {
    if (invitation) {
      const i = invitation
      await i.prompt()
      const { outcome } = await i.userChoice
      if (outcome === 'accepted') { invitation = null; prevenir() }
      return 'systeme'
    }
    return 'instructions'
  }
  return { installee, dispo, installer }
}

const t = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const IcPartager = <svg {...t}><path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11H5v10h14V11h-1" /></svg>
const IcAjouter = <svg {...t}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8v8M8 12h8" /></svg>
const IcTelechargerPetit = <svg {...t}><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M4 15.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3.5" /></svg>
/** Point d'interrogation dans un cercle (aide). */
export const IcAideRond = <svg {...t}><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6" /><circle cx="12" cy="17" r=".6" fill="currentColor" /></svg>
const IcReglages = <svg {...t}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></svg>
const IcMenu = <svg {...t}><circle cx="12" cy="5" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="12" cy="19" r="1.2" /></svg>

/** Adresse de l'application : l'icône doit être créée depuis cette adresse pour s'ouvrir comme une application. */
export const ADRESSE_APPLI = 'app.maisonhafidat.com'

export type Navigateur = 'safari' | 'chrome' | 'firefox' | 'edge' | 'samsung' | 'xiaomi' | 'opera' | 'integre' | 'autre'
/** Système, version d'iOS et navigateur, pour des instructions adaptées. */
export function contexteInstallation(ua = navigator.userAgent) {
  const sys = plateforme()
  const v = ua.match(/OS (\d+)[_.](\d+)/) ?? (sys === 'ios' ? ua.match(/Version\/(\d+)\.(\d+)/) : null)
  const ios = sys === 'ios' && v ? Number(v[1]) + Number(v[2]) / 10 : null
  // Navigateurs intégrés aux applications (Instagram, Facebook, TikTok, Snapchat, Google…) : pas d'installation possible.
  const integre = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|musical_ly|TikTok|BytedanceWebview|LinkedInApp|GSA\/|Pinterest/i.test(ua) || (sys === 'android' && /; wv\)/.test(ua))
  const nav: Navigateur = integre ? 'integre'
    : /EdgiOS|EdgA\/|Edg\//.test(ua) ? 'edge'
    : /SamsungBrowser/.test(ua) ? 'samsung'
    : /MiuiBrowser|XiaoMi\//i.test(ua) ? 'xiaomi'
    : /OPR\/|OPiOS|OPT\/|Opera/.test(ua) ? 'opera'
    : /CriOS|Chrome\//.test(ua) ? 'chrome'
    : /FxiOS|Firefox\//.test(ua) ? 'firefox'
    : sys === 'ios' && /Safari\//.test(ua) ? 'safari' : 'autre'
  // iPhone : seule Safari crée une vraie application avant iOS 16.4 ; depuis, Chrome, Edge et Firefox aussi.
  const iosAutreQueSafariAncien = sys === 'ios' && nav !== 'safari' && ios !== null && ios < 16.4
  return { sys, ios, nav, integre, iosAutreQueSafariAncien }
}

const IcPlus = IcAjouter
const IcOk = <span style={{ fontWeight: 700, fontSize: 13 }}>OK</span>
const IcBoussole = <svg {...t}><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>

/** Fenêtre d'explication, quand le téléphone ne permet pas l'installation en un geste. */
/** Fenêtre d'explication, quand le téléphone ne permet pas l'installation en un geste. */
export function FeuilleInstallation({ fermer, probleme = false }: { fermer: () => void; probleme?: boolean }) {
  const c = contexteInstallation()
  const p = c.sys
  const [copie, setCopie] = useState(false)
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && fermer()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [fermer])
  const copier = async () => { try { await navigator.clipboard.writeText(`https://${ADRESSE_APPLI}`); setCopie(true) } catch { setCopie(false) } }
  const autreAdresse = /maisonhafidat/i.test(location.hostname) && location.hostname !== ADRESSE_APPLI
  const navigateurConseille = p === 'ios' ? 'Safari' : 'Chrome'
  let titre = 'Installer l’application', intro = 'En trois gestes, Maison Hafidat s’ouvrira comme une application.'
  let etapes: [React.ReactNode, React.ReactNode][]
  if (c.integre || c.iosAutreQueSafariAncien || c.nav === 'xiaomi') {
    titre = c.nav === 'xiaomi' ? 'Installer depuis Chrome' : `Ouvrir la page dans ${navigateurConseille}`
    intro = c.integre ? 'Ce navigateur intégré à une application (Instagram, Facebook, TikTok…) ne permet pas l’installation.'
      : c.nav === 'xiaomi' ? 'Le navigateur Xiaomi n’installe pas les applications web de façon fiable.'
      : `Sur iOS ${c.ios?.toFixed(1).replace('.', ',')}, seule Safari crée une véritable application.`
    etapes = [
      [c.integre ? IcMenu : IcBoussole, c.integre ? <>Touche le menu <strong>⋯</strong> ou <strong>⋮</strong> en haut de l’écran, puis <strong>« Ouvrir dans {navigateurConseille} »</strong> (ou « Ouvrir dans le navigateur »).</> : <>Ouvre <strong>{navigateurConseille}</strong> et va sur <strong>{ADRESSE_APPLI}</strong> (tu peux copier le lien ci-dessous).</>],
      [IcPlus, p === 'ios' ? <>Dans Safari : <strong>Partager</strong> › <strong>« Sur l’écran d’accueil »</strong> › <strong>« Ajouter »</strong>.</> : <>Dans Chrome : menu <strong>⋮</strong> › <strong>« Installer l’application »</strong> (ou « Ajouter à l’écran d’accueil »).</>],
      [IcOk, <>Ouvre ensuite Maison Hafidat depuis sa nouvelle icône.</>],
    ]
  } else if (p === 'ios') {
    intro = c.nav === 'safari' ? 'Sur iPhone et iPad, l’ajout se fait depuis le menu Partager de Safari.' : 'Sur iPhone et iPad, l’ajout se fait depuis le menu Partager.'
    etapes = [
      [IcPartager, c.nav === 'safari' ? <>Touche le bouton <strong>Partager</strong> (carré avec une flèche), en bas de l’écran ou à côté de l’adresse.</>
        : c.nav === 'firefox' ? <>Touche le menu <strong>☰</strong>, puis <strong>Partager</strong>.</> : <>Touche le bouton <strong>Partager</strong> dans la barre d’adresse (en haut à droite).</>],
      [IcAjouter, <>Fais défiler et choisis <strong>« Sur l’écran d’accueil »</strong>. Si l’option <strong>« Ouvrir en tant qu’app web »</strong> apparaît, laisse-la activée.</>],
      [IcOk, <>Touche <strong>« Ajouter »</strong>, puis ouvre Maison Hafidat depuis sa nouvelle icône.</>],
    ]
  } else if (p === 'android') {
    etapes = c.nav === 'samsung' ? [
      [IcTelechargerPetit, <>Touche l’icône <strong>Installer</strong> dans la barre d’adresse, ou le menu <strong>☰</strong> en bas de l’écran.</>],
      [IcAjouter, <>Choisis <strong>« Ajouter la page à »</strong> › <strong>« Écran d’accueil »</strong>.</>],
      [IcOk, <>Confirme, puis ouvre Maison Hafidat depuis sa nouvelle icône.</>],
    ] : [
      [IcMenu, <>Touche le menu <strong>⋮</strong> de ton navigateur{c.nav === 'opera' ? '' : ', en haut à droite'}.</>],
      [IcAjouter, <>Choisis <strong>« Installer l’application »</strong>, <strong>« Installer »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong>.</>],
      [IcOk, <>Confirme : l’icône Maison Hafidat apparaît sur ton écran d’accueil.</>],
    ]
  } else {
    etapes = [
      [IcAjouter, <>Dans la barre d’adresse de ton navigateur (Chrome ou Edge), clique sur l’icône <strong>Installer</strong>.</>],
      [IcMenu, <>Ou ouvre le menu du navigateur et choisis <strong>« Installer Maison Hafidat »</strong>. Sur Mac avec Safari : <strong>Fichier › Ajouter au Dock</strong>.</>],
      [<span style={{ fontWeight: 700, fontSize: 13 }}>📱</span>, <>Sur téléphone, ouvre {ADRESSE_APPLI} dans ton navigateur pour l’ajouter à l’écran d’accueil.</>],
    ]
  }
  // « Un problème d'installation ? » : les cas courants, en quelques mots, dans la même présentation.
  if (probleme) {
    titre = 'Un problème d’installation\u00A0?'
    intro = 'Les solutions aux situations les plus fréquentes.'
    etapes = [
      [IcAideRond, <><strong>La barre d’adresse reste visible.</strong> Supprime l’icône, puis ajoute-la de nouveau depuis {navigateurConseille} sur {ADRESSE_APPLI}. Ton compte et tes données sont conservés.</>],
      [IcPartager, <><strong>« {p === 'ios' ? 'Sur l’écran d’accueil' : 'Installer l’application'} » n’apparaît pas.</strong> Ouvre la page dans {navigateurConseille} plutôt que dans Instagram, Facebook ou WhatsApp.</>],
      ...(p === 'ios' ? [[IcReglages, <><strong>Toujours dans Safari{'\u00A0'}?</strong> Réglages › Temps d’écran › Contenu et confidentialité : la limitation des sites web ouvre les applications installées dans Safari.</>] as [React.ReactNode, React.ReactNode]] : []),
    ]
  }
  return (
    <div role="presentation" onClick={fermer} style={{ position: 'fixed', inset: 0, background: 'rgba(43,29,24,.42)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50, animation: 'apparition 200ms ease-out' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="titre-installer" onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 560, maxHeight: '92dvh', overflowY: 'auto', background: '#FDF2EA', borderRadius: '18px 18px 0 0', padding: '22px max(24px, env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 24px) max(24px, env(safe-area-inset-left))', boxShadow: '0 -10px 30px rgba(43,29,24,.18)' }}>
        <div aria-hidden="true" style={{ width: 40, height: 4, borderRadius: 2, background: '#D9C3AE', margin: '0 auto 16px' }} />
        <h2 id="titre-installer" style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, color: 'var(--encre)' }}>{titre}</h2>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: '#7A6A5E' }}>{intro}</p>
        <ol style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, display: 'grid', gap: 14 }}>
          {etapes.map(([ic, txt], i) => (
            <li key={i} style={{ display: 'flex', alignItems: probleme ? 'flex-start' : 'center', gap: 14, fontSize: probleme ? 14.5 : 15, lineHeight: 1.45, color: 'var(--encre)' }}>
              <span style={{ width: 38, height: 38, borderRadius: 19, background: '#F3E2D4', color: 'var(--bordeaux)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{ic}</span>
              <span>{txt}</span>
            </li>
          ))}
        </ol>
        {autreAdresse && <p style={{ margin: '14px 0 0', fontSize: 13.5, lineHeight: 1.5, color: '#8A4B20' }}>Cette page n’est pas à l’adresse de l’application : installe-la depuis <strong>{ADRESSE_APPLI}</strong>, sinon elle s’ouvrira comme une page Internet.</p>}
        {(c.integre || c.iosAutreQueSafariAncien || c.nav === 'xiaomi' || autreAdresse) && (
          <button type="button" onClick={copier} style={{ marginTop: 14, height: 40, padding: '0 14px', border: '1px solid var(--bordeaux)', borderRadius: 8, background: 'none', color: 'var(--bordeaux)', font: '600 14px var(--texte)', cursor: 'pointer' }}>{copie ? 'Lien copié' : 'Copier le lien de l’application'}</button>
        )}
        <button type="button" onClick={fermer} style={{ marginTop: 22, width: '100%', height: 48, border: 0, borderRadius: 8, background: 'var(--bordeaux)', color: '#FDF2EA', font: '600 16px var(--texte)', cursor: 'pointer' }}>J’ai compris</button>
      </div>
    </div>
  )
}

/**
 * Indication discrète, affichée seulement quand l'icône de l'écran d'accueil s'est ouverte dans Safari au lieu du
 * mode plein écran (repéré automatiquement, voir commun/modeAutonome.ts).
 */
export function IndicationPleinEcran({ style }: { style?: React.CSSProperties }) {
  const [visible, setVisible] = useState(iconeOuverteDansSafari)
  if (!visible) return null
  return (
    <p role="note" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, lineHeight: 1.4, color: '#6B5A4E', ...style }}>
      <span style={{ flex: 1 }}>Pour l’ouvrir en plein écran : Safari › Partager › « Sur l’écran d’accueil ».</span>
      <button type="button" aria-label="Masquer" onClick={() => { masquerIndication(); setVisible(false) }} style={{ border: 0, background: 'none', color: '#8A7A6E', fontSize: 15, padding: '2px 6px', cursor: 'pointer' }}>✕</button>
    </p>
  )
}
