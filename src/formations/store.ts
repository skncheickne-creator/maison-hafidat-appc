// Formations et séminaires : un espace distinct des ressources.
// Une formation a une couverture, une description et des parties (chapitres ou séances) avec date, lien Zoom,
// vidéo ou replay (fichier ou lien), supports. L'accès se donne à toutes les élèves ou à certaines personnes.
// Fichiers rangés dans formation/<id>/ : seules les personnes qui ont accès à la formation peuvent les ouvrir.

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import type { Fichier } from '../ressources/store'

export interface Partie {
  id: string
  titre: string
  description?: string
  date?: string // AAAA-MM-JJ
  heure?: string // HH:MM, heure de l'administration
  duree?: number
  lienDirect?: string // Zoom, Meet…
  video?: Fichier // vidéo ou replay importé (50 Mo au maximum sur l'offre gratuite)
  lienVideo?: string // replay hébergé ailleurs (YouTube non répertorié, Vimeo, Drive…)
  supports: Fichier[]
}
export interface Formation {
  id: string
  type: 'seminaire' | 'formation'
  titre: string
  description: string
  couverture?: Fichier
  parties: Partie[]
  acces: { eleves: 'toutes' | string[]; enseignantes: boolean }
  fuseau: string
  archivee: boolean
  publiee: boolean
  creeLe: string
  majLe: string
}

const DEMO: Record<string, Formation> = {
  'fo-tajwid': {
    id: 'fo-tajwid', type: 'seminaire', titre: 'Les bases du tajwid', description: 'Deux séances en ligne pour poser les règles essentielles de la récitation : points d’articulation, nûn sâkina et tanwîn, prolongations.',
    couverture: { ref: '/images/ambiance.jpg', nom: 'couverture.jpg', type: 'image/jpeg', ratio: 1.5 },
    parties: [
      { id: 'p1', titre: 'Séance 1 · Les points d’articulation', date: '2027-01-10', heure: '10:00', duree: 120, lienDirect: 'https://zoom.us/', lienVideo: '', supports: [] },
      { id: 'p2', titre: 'Séance 2 · Nûn sâkina et tanwîn', date: '2027-01-17', heure: '10:00', duree: 120, lienDirect: 'https://zoom.us/', supports: [] },
    ],
    acces: { eleves: 'toutes', enseignantes: true }, fuseau: 'Europe/Paris', archivee: false, publiee: true, creeLe: '2026-12-01T09:00:00Z', majLe: '2026-12-01T09:00:00Z',
  },
}

const CLE = 'mh-formations'
const abonnes = new Set<() => void>()
let cache: Record<string, Formation> | null = null
function lire() {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? JSON.parse(b) : demoOu(DEMO, {}) } catch { cache = {} }
  return cache!
}
function ecrire(d: Record<string, Formation>) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireFormations = lire
export const injecterFormations = (d: Record<string, Formation>) => ecrire(d)
export const ecouterFormations = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useFormations = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const enregistrerFormation = (f: Formation) => ecrire({ ...lire(), [f.id]: { ...f, majLe: new Date().toISOString() } })
export const supprimerFormation = (id: string) => { const { [id]: _, ...reste } = lire(); ecrire(reste) }
export const nouvelIdFormation = (p = 'fo') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

export const accessiblePour = (f: Formation, role: 'eleve' | 'enseignante', id: string) =>
  f.publiee && !f.archivee && (role === 'enseignante' ? f.acces.enseignantes : f.acces.eleves === 'toutes' || f.acces.eleves.includes(id))

/** Prochaine séance à venir (ou en cours) d'une formation. */
export function prochainePartie(f: Formation) {
  const t = Date.now()
  return f.parties.filter((p) => p.date).map((p) => ({ p, debut: debutPartie(p, f.fuseau) })).filter((x) => x.debut + (x.p.duree ?? 90) * 60000 > t).sort((a, b) => a.debut - b.debut)[0]
}
export function debutPartie(p: Partie, fuseau: string) {
  if (!p.date) return 0
  const [a, m, j] = p.date.split('-').map(Number); const [h, mi] = (p.heure ?? '00:00').split(':').map(Number)
  const brut = Date.UTC(a, m - 1, j, h, mi)
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(brut)).map((x) => [x.type, x.value]))
    const dec = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) - brut
    return brut - dec
  } catch { return brut }
}
export const libelleDate = (p: Partie, fuseau: string) => {
  if (!p.date) return ''
  const d = new Date(debutPartie(p, fuseau))
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1) + (p.heure ? ` · ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')}` : '')
}
