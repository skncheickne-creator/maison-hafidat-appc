type P = { couleur?: string; taille?: number }

const base = (couleur: string, taille: number) => ({
  width: taille, height: taille, viewBox: '0 0 24 24', fill: 'none',
  stroke: couleur, strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  'aria-hidden': true
})

export const Maison = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><path d="M4 11l8-6 8 6v8h-5v-5H9v5H4z" /></svg>
)
export const Livre = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6z" /><path d="M12 6v14.5" /></svg>
)
export const Etagere = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><rect x="4" y="4" width="6" height="16" rx="1" /><rect x="12" y="4" width="4" height="16" rx="1" /><path d="M18 5l3 .8-3.6 14-3-.8" /></svg>
)
export const Bulle = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><path d="M4 6h16v10H9l-5 4z" /></svg>
)
export const Personne = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><circle cx="12" cy="9" r="4" /><path d="M5 20c1.5-4 4-6 7-6s5.5 2 7 6" /></svg>
)
export const Soleil = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></svg>
)
export const Groupe = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><circle cx="9" cy="9" r="3.5" /><path d="M3 19c1-3.5 3.3-5 6-5s5 1.5 6 5" /><path d="M16 6.5a3 3 0 0 1 0 5.5M18 14.5c1.4.7 2.4 2.2 3 4.5" /></svg>
)
export const Calendrier = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>
)
export const Points = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><circle cx="6" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="18" cy="12" r="1.2" /></svg>
)
export const Cloche = ({ couleur = 'currentColor', taille = 20 }: P) => (
  <svg {...base(couleur, taille)}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>
)
export const Retour = ({ couleur = 'currentColor', taille = 22 }: P) => (
  <svg {...base(couleur, taille)}><path d="M15 5l-7 7 7 7" /></svg>
)

export const Avatar = ({ taille = 46 }: { taille?: number }) => (
  <svg width={taille} height={taille} viewBox="0 0 46 46" role="img" aria-label="Avatar">
    <circle cx="23" cy="23" r="23" fill="#EAD3B5" />
    <path d="M9 40c2-9 8-14 14-14s12 5 14 14" fill="#6E2633" />
    <path d="M12 24c0-8 5-14 11-14s11 6 11 14c0 3-1 6-2 8H14c-1-2-2-5-2-8z" fill="#6E2633" />
    <ellipse cx="23" cy="22" rx="6.5" ry="7.5" fill="#B9825F" />
  </svg>
)
