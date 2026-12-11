import { useEffect, useRef, useState, type ReactNode } from 'react'

type Action = { libelle: string; couleur: string; icone: ReactNode; faire: () => void }

const LARGEUR_ACTION = 76

// Ligne de liste qu’on fait glisser du pouce vers la gauche pour révéler des actions
// (archiver, supprimer…). Un glissement long déclenche directement la première action.
export default function LigneGlissable({ actions, children }: { actions: Action[]; children: ReactNode }) {
  const ligne = useRef<HTMLLIElement>(null)
  const depart = useRef<{ x: number; y: number; dx0: number; sens: 'h' | 'v' | null } | null>(null)
  const aBouge = useRef(false)
  const [dx, setDx] = useState(0)
  const [glisse, setGlisse] = useState(false)
  const [sortie, setSortie] = useState(false)
  const ouvert = -LARGEUR_ACTION * actions.length

  // Un toucher ailleurs referme la ligne.
  useEffect(() => {
    if (dx === 0) return
    const fermer = (e: PointerEvent) => { if (!ligne.current?.contains(e.target as Node)) setDx(0) }
    document.addEventListener('pointerdown', fermer)
    return () => document.removeEventListener('pointerdown', fermer)
  }, [dx])

  const declencher = (a: Action) => {
    setSortie(true)
    setTimeout(() => { a.faire(); setSortie(false); setDx(0) }, 220)
  }

  const bas = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-action-glissable]')) return
    depart.current = { x: e.clientX, y: e.clientY, dx0: dx, sens: null }
    aBouge.current = false
  }
  const deplace = (e: React.PointerEvent) => {
    const d = depart.current
    if (!d) return
    const mx = e.clientX - d.x, my = e.clientY - d.y
    if (!d.sens) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return
      d.sens = Math.abs(mx) > Math.abs(my) ? 'h' : 'v'
      if (d.sens === 'h') { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setGlisse(true); aBouge.current = true }
    }
    if (d.sens !== 'h') return
    const largeur = ligne.current?.offsetWidth ?? 360
    setDx(Math.min(0, Math.max(-largeur * 0.92, d.dx0 + mx)))
  }
  const haut = () => {
    const d = depart.current
    depart.current = null
    if (!d || d.sens !== 'h') return
    setGlisse(false)
    const largeur = ligne.current?.offsetWidth ?? 360
    if (dx < -largeur * 0.6) { setDx(-largeur); declencher(actions[0]) }
    else if (dx < ouvert / 2) setDx(ouvert)
    else setDx(0)
  }

  return (
    <li ref={ligne} style={{ position: 'relative', overflow: 'hidden', padding: 0, maxHeight: sortie ? 0 : 400, opacity: sortie ? 0 : 1, transition: sortie ? 'max-height 220ms ease, opacity 200ms ease' : undefined }}>
      <div aria-hidden={dx === 0} style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'flex-end' }}>
        {actions.map((a, k) => (
          <button key={a.libelle} type="button" data-action-glissable tabIndex={dx === 0 ? -1 : 0}
            onClick={() => declencher(a)}
            style={{
              width: k === 0 && dx < ouvert ? -dx - LARGEUR_ACTION * (actions.length - 1) : LARGEUR_ACTION,
              border: 0, background: a.couleur, color: '#FFF8EE', display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 11.5, fontWeight: 700, order: k === 0 ? 0 : 1
            }}>
            {a.icone}{a.libelle}
          </button>
        ))}
      </div>
      <div
        onPointerDown={bas} onPointerMove={deplace} onPointerUp={haut} onPointerCancel={haut}
        onClickCapture={(e) => { if (aBouge.current) { e.stopPropagation(); e.preventDefault(); aBouge.current = false } }}
        style={{ position: 'relative', background: 'var(--beige)', transform: `translateX(${dx}px)`, transition: glisse ? 'none' : 'transform 220ms ease', touchAction: 'pan-y', padding: '12px 0', userSelect: glisse ? 'none' : undefined }}>
        {children}
      </div>
    </li>
  )
}

export const IconeArchive = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10h14V9M10 13h4" /></svg>
)
export const IconeCorbeille = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
)
export const IconeRemettre = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
)
