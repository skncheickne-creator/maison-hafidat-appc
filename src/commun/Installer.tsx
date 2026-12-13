// Installation de l'application sur l'écran d'accueil.
// Android / Chrome / Edge : fenêtre d'installation du système (événement beforeinstallprompt).
// iPhone / iPad : pas de fenêtre système possible ; on affiche les étapes « Partager › Sur l'écran d'accueil ».

import { useEffect, useState, useSyncExternalStore } from 'react'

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
const IcMenu = <svg {...t}><circle cx="12" cy="5" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="12" cy="19" r="1.2" /></svg>

/** Fenêtre d'explication, quand le téléphone ne permet pas l'installation en un geste. */
export function FeuilleInstallation({ fermer }: { fermer: () => void }) {
  const p = plateforme()
  const navIos = /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent)
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && fermer()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [fermer])
  const etapes: [React.ReactNode, React.ReactNode][] = p === 'ios'
    ? [
        [IcPartager, <>Touche le bouton <strong>Partager</strong>{navIos ? ' (en haut ou en bas de l’écran, selon ton navigateur)' : ', en bas de l’écran'}.</>],
        [IcAjouter, <>Fais défiler et choisis <strong>« Sur l’écran d’accueil »</strong>.</>],
        [<span style={{ fontWeight: 700, fontSize: 13 }}>OK</span>, <>Touche <strong>« Ajouter »</strong> : l’icône Maison Hafidat apparaît sur ton écran d’accueil.</>],
      ]
    : p === 'android'
      ? [
          [IcMenu, <>Touche le menu <strong>⋮</strong> de ton navigateur, en haut à droite.</>],
          [IcAjouter, <>Choisis <strong>« Installer l’application »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong>.</>],
          [<span style={{ fontWeight: 700, fontSize: 13 }}>OK</span>, <>Confirme : l’icône Maison Hafidat apparaît sur ton écran d’accueil.</>],
        ]
      : [
          [IcAjouter, <>Dans la barre d’adresse de ton navigateur, clique sur l’icône <strong>Installer</strong>.</>],
          [IcMenu, <>Ou ouvre le menu du navigateur et choisis <strong>« Installer Maison Hafidat »</strong>.</>],
          [<span style={{ fontWeight: 700, fontSize: 13 }}>📱</span>, <>Sur téléphone, ouvre cette page dans ton navigateur pour l’ajouter à l’écran d’accueil.</>],
        ]
  return (
    <div role="presentation" onClick={fermer} style={{ position: 'fixed', inset: 0, background: 'rgba(43,29,24,.42)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50, animation: 'apparition 200ms ease-out' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="titre-installer" onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 560, background: '#FDF2EA', borderRadius: '18px 18px 0 0', padding: '22px 24px calc(env(safe-area-inset-bottom) + 24px)', boxShadow: '0 -10px 30px rgba(43,29,24,.18)' }}>
        <div aria-hidden="true" style={{ width: 40, height: 4, borderRadius: 2, background: '#D9C3AE', margin: '0 auto 16px' }} />
        <h2 id="titre-installer" style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, color: 'var(--encre)' }}>Installer l’application</h2>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: '#7A6A5E' }}>{p === 'ios' ? 'Sur iPhone et iPad, l’ajout se fait depuis le menu Partager' + (navIos ? '.' : ' de Safari.') : 'En trois gestes, Maison Hafidat s’ouvrira comme une application.'}</p>
        <ol style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, display: 'grid', gap: 14 }}>
          {etapes.map(([ic, txt], i) => (
            <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 15, lineHeight: 1.45, color: 'var(--encre)' }}>
              <span style={{ width: 38, height: 38, borderRadius: 19, background: '#F3E2D4', color: 'var(--bordeaux)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{ic}</span>
              <span>{txt}</span>
            </li>
          ))}
        </ol>
        <button type="button" onClick={fermer} style={{ marginTop: 22, width: '100%', height: 48, border: 0, borderRadius: 8, background: 'var(--bordeaux)', color: '#FDF2EA', font: '600 16px var(--texte)', cursor: 'pointer' }}>J’ai compris</button>
      </div>
    </div>
  )
}
