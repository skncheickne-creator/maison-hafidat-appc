// Maintien du mode autonome (application installée sur l'écran d'accueil, sans barre du navigateur).
// Sur iPhone, une page ouverte DANS la fenêtre de l'application à une autre adresse (fichier du stockage, PDF,
// site externe) fait apparaître la barre d'adresse de Safari, et l'application peut rester ensuite sur cette page.
// Les anciennes versions d'iOS ouvrent même Safari pour un simple lien interne qui recharge la page.
// Ici : les liens externes, les fichiers et les PDF s'ouvrent toujours à part (l'application reste derrière),
// et les liens internes restent dans l'application, sans rechargement.

const externe = (a: HTMLAnchorElement) => {
  try {
    const u = new URL(a.href, location.href)
    if (u.protocol === 'mailto:' || u.protocol === 'tel:' || u.protocol === 'sms:') return false
    // Autre adresse, fichier en mémoire, ou fichier du site (document, image) : ouvert à part.
    return u.origin !== location.origin || u.protocol === 'blob:' || u.protocol === 'data:' || /\.[a-z0-9]{2,5}$/i.test(u.pathname)
  } catch { return false }
}

/** Ouvre une adresse à part (feuille Safari sur iPhone, nouvel onglet ailleurs), sans quitter l'application. */
export function ouvrirAPart(url: string, fenetre?: Window | null) {
  if (fenetre && !fenetre.closed) { fenetre.location.href = url; return }
  const a = document.createElement('a')
  a.href = url; a.target = '_blank'; a.rel = 'noopener'
  document.body.appendChild(a); a.click(); a.remove()
}

export function garderModeAutonome() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element | null)?.closest?.('a') as HTMLAnchorElement | null
    if (!a || !a.getAttribute('href')) return
    if (externe(a)) {
      // Fichier ou site externe : jamais dans la fenêtre de l'application.
      if (a.target !== '_blank') { a.target = '_blank'; a.rel = 'noopener' }
      return
    }
    // Lien interne qui rechargerait la page : navigation dans l'application (le routeur suit l'historique).
    const h = a.getAttribute('href')!
    if (a.target === '_blank' || a.hasAttribute('download') || h.startsWith('#') || !h.startsWith('/')) return
    e.preventDefault()
    history.pushState(null, '', h)
    dispatchEvent(new PopStateEvent('popstate'))
  }) // phase de remontée : les liens du routeur (déjà traités, defaultPrevented) ne sont pas touchés
}

/**
 * Icône de l'écran d'accueil ouverte dans Safari au lieu du mode autonome (l'adresse de départ de l'icône porte
 * « source=icone »). Seul cas où une indication est utile ; mémorisé pour la durée de la visite.
 */
const CLE = 'mh-icone-navigateur'
export function noterOuverture() {
  try {
    const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const autonome = (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
    if (new URLSearchParams(location.search).get('source') === 'icone') {
      if (iphone && !autonome) sessionStorage.setItem(CLE, '1')
      // L'indication technique est retirée de l'adresse affichée.
      const u = new URL(location.href); u.searchParams.delete('source'); history.replaceState(history.state, '', u.pathname + u.search + u.hash)
    }
  } catch { /* stockage indisponible */ }
}
export const iconeOuverteDansSafari = () => { try { return sessionStorage.getItem(CLE) === '1' } catch { return false } }
export const masquerIndication = () => { try { sessionStorage.setItem(CLE, 'vu') } catch { /* */ } }
