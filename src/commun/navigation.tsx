// Navigation : retour à l'écran précédent (avec ses filtres et sa position), et brouillons des formulaires.

import { useEffect, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Toutes les flèches « Retour » de l'application ramènent à l'écran précédent quand il existe
 * (filtres et onglets compris, puisqu'ils sont dans l'adresse), sinon à leur rubrique.
 */
export function installerRetourIntelligent() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
    const lien = (e.target as Element | null)?.closest?.('a[aria-label="Retour"], a.a-retour')
    if (!lien) return
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) { e.preventDefault(); window.history.back() }
  }, true)
}

/** Garde la position de défilement de chaque écran et la rétablit au retour. */
const positions = new Map<string, number>()
export function MemoireDefilement() {
  const lieu = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    const garder = () => positions.set(lieu.key, window.scrollY)
    window.addEventListener('scroll', garder, { passive: true })
    return () => window.removeEventListener('scroll', garder)
  }, [lieu.key])
  useLayoutEffect(() => {
    if (type === 'POP' && positions.has(lieu.key)) {
      const y = positions.get(lieu.key)!
      // deux images : le temps que la page retrouve sa hauteur
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)))
    } else if (type !== 'POP') window.scrollTo(0, 0)
  }, [lieu.key, type])
  return null
}

/** Formulaire dont la saisie est conservée si l'on quitte la page (jusqu'à l'envoi ou la fermeture de l'onglet). */
export function useBrouillon<T>(cle: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>, () => void] {
  const [v, setV] = useState<T>(() => {
    try { const b = sessionStorage.getItem('brouillon:' + cle); return b ? { ...initial, ...JSON.parse(b) } : initial } catch { return initial }
  })
  useEffect(() => { try { sessionStorage.setItem('brouillon:' + cle, JSON.stringify(v)) } catch { /* stockage indisponible */ } }, [cle, v])
  const effacer = () => { try { sessionStorage.removeItem('brouillon:' + cle) } catch { /* rien */ } }
  return [v, setV, effacer]
}

/** Vrai sur ordinateur et tablette en paysage (navigation latérale, affichages à plusieurs volets). */
export function useBureau() {
  const requete = '(min-width: 1024px)'
  const [b, setB] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(requete).matches)
  useEffect(() => {
    const m = window.matchMedia?.(requete); if (!m) return
    const f = () => setB(m.matches)
    m.addEventListener?.('change', f)
    return () => m.removeEventListener?.('change', f)
  }, [])
  return b
}
