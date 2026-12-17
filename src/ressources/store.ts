// Bibliothèque pédagogique : ressources publiées depuis l'administration.
// Démonstration : gardées sur l'appareil ; en phase 1, table Supabase avec droits par élève (RLS).

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'
import { supprimerFichier } from './fichiers'
import { moiId } from '../auth/session'
import { MODE_REEL } from '../auth/local'
import { envoyerNotif } from '../notifs/store'
import { lireProfils } from '../profil/store'

export type TypeContenu = 'pdf' | 'carrousel' | 'video' | 'audio'
export interface Fichier { ref: string; nom: string; type: string; taille?: number; ratio?: number }
export interface Ressource {
  id: string
  titre: string
  description: string
  categorie: string
  couverture: Fichier
  /** Image importée à l'origine, gardée quand la couverture a été harmonisée (retour possible). */
  couvertureOriginale?: Fichier
  contenu: { type: TypeContenu; fichiers: Fichier[] }
  destinataires: 'toutes' | string[]
  publieLe: string
  majLe?: string
}
interface Bibliotheque { ressources: Ressource[]; categories: string[] }

export const ELEVES = [
  { id: 'maryam', prenom: 'Maryam' }, { id: 'safiya', prenom: 'Safiya' }, { id: 'nour', prenom: 'Nour' }, { id: 'khadija', prenom: 'Khadija' },
  { id: 'imane', prenom: 'Imane' }, { id: 'hawa', prenom: 'Hawa' }, { id: 'lina', prenom: 'Lina' },
]
export const eleveConnectee = () => moiId('maryam')
export const LIBELLES_TYPE: Record<TypeContenu, string> = { pdf: 'PDF', carrousel: 'Carrousel', video: 'Vidéo', audio: 'Audio' }

const D = '/ressources/demo/'
const img = (nom: string, ratio: number): Fichier => ({ ref: D + nom, nom, type: 'image/jpeg', ratio })
const DEMO: Bibliotheque = {
  categories: ['Tajwid', 'Méthodologie', 'Organisation', 'Spiritualité'],
  ressources: [
    { id: 'makharij', titre: 'Les zones d’articulation', description: 'Cinq fiches pour situer chaque lettre : la cavité, la gorge, la langue, les lèvres et la cavité nasale.', categorie: 'Tajwid',
      couverture: img('couv-makharij.jpg', 0.8), contenu: { type: 'carrousel', fichiers: [1, 2, 3, 4, 5].map((i) => img(`makharij-${i}.jpg`, 0.8)) }, destinataires: 'toutes', publieLe: '2026-12-10T09:00:00' },
    { id: 'perfectionnisme', titre: 'Perfectionnisme et Coran', description: 'Reconnaître le perfectionnisme qui freine la révision, et trois repères pour avancer avec régularité.', categorie: 'Méthodologie',
      couverture: img('couv-perfectionnisme.jpg', 1), contenu: { type: 'pdf', fichiers: [{ ref: D + 'perfectionnisme-et-coran.pdf', nom: 'perfectionnisme-et-coran.pdf', type: 'application/pdf', taille: 29825 }] }, destinataires: 'toutes', publieLe: '2026-12-07T18:30:00' },
    { id: 'programme-durable', titre: 'Construire un programme durable', description: 'Partir de ton temps réel, équilibrer les catégories de travail et prévoir le repos.', categorie: 'Organisation',
      couverture: img('couv-programme.jpg', 2 / 3), contenu: { type: 'pdf', fichiers: [{ ref: D + 'construire-un-programme-durable.pdf', nom: 'construire-un-programme-durable.pdf', type: 'application/pdf', taille: 28048 }] }, destinataires: 'toutes', publieLe: '2026-12-03T10:00:00' },
    { id: 'intention', titre: 'Garder une intention pure', description: 'Revenir à l’essentiel avant chaque séance et garder le lien quotidien avec le Coran.', categorie: 'Spiritualité',
      couverture: img('couv-intention.jpg', 0.75), contenu: { type: 'pdf', fichiers: [{ ref: D + 'garder-une-intention-pure.pdf', nom: 'garder-une-intention-pure.pdf', type: 'application/pdf', taille: 28038 }] }, destinataires: 'toutes', publieLe: '2026-11-28T08:00:00' },
  ],
}

const CLE = 'mh-bibliotheque'
const abonnes = new Set<() => void>()
let cache: Bibliotheque | null = null
function lire(): Bibliotheque {
  if (cache) return cache
  const initial = demoOu(DEMO, { ressources: [], categories: DEMO.categories } as typeof DEMO)
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? JSON.parse(b) : initial } catch { cache = initial }
  return cache!
}
function ecrire(b: Bibliotheque) {
  cache = b
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(b)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const lireBibliotheque = lire
export const injecterBibliotheque = (m: Partial<Bibliotheque>) => ecrire({ ...lire(), ...m })
export const ecouterBibliotheque = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useBibliotheque = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const visiblePour = (r: Ressource, eleve: string) => r.destinataires === 'toutes' || r.destinataires.includes(eleve)
export const triees = (l: Ressource[]) => [...l].sort((a, b) => b.publieLe.localeCompare(a.publieLe))

export function enregistrerRessource(r: Ressource, notifier: boolean, nouvelle: boolean) {
  const b = lire()
  const avant = b.ressources.find((x) => x.id === r.id)
  // fichiers importés qui ne servent plus : on libère la place sur l'appareil
  if (avant) {
    const gardes = new Set([r.couverture.ref, ...(r.couvertureOriginale ? [r.couvertureOriginale.ref] : []), ...r.contenu.fichiers.map((f) => f.ref)])
    ;[avant.couverture, ...(avant.couvertureOriginale ? [avant.couvertureOriginale] : []), ...avant.contenu.fichiers].forEach((f) => { if (!gardes.has(f.ref)) supprimerFichier(f.ref) })
  }
  const categories = b.categories.includes(r.categorie) ? b.categories : [...b.categories, r.categorie]
  ecrire({ categories, ressources: avant ? b.ressources.map((x) => (x.id === r.id ? r : x)) : [r, ...b.ressources] })
  if (notifier && MODE_REEL) {
    // Une vraie notification pour chaque élève concernée.
    const ids = r.destinataires === 'toutes' ? Object.keys(lireProfils().eleves) : r.destinataires
    ids.forEach((id) => envoyerNotif({ pour: { type: 'eleve', id }, categorie: 'institut', titre: `${nouvelle ? 'Nouvelle ressource' : 'Ressource mise à jour'} : ${r.titre}`, lien: `/eleve/ressources/${r.id}`, action: 'Découvrir' }))
  } else if (notifier) ajouterNotifPubliee({
    id: `pub-${r.id}-${Date.now().toString(36)}`, titre: `${nouvelle ? 'Nouvelle ressource' : 'Ressource mise à jour'} : ${r.titre}`,
    lien: `/eleve/ressources/${r.id}`, destinataires: r.destinataires, creeLe: Date.now(),
  })
}

export function supprimerRessource(id: string) {
  const b = lire()
  const r = b.ressources.find((x) => x.id === id)
  if (r) [r.couverture, ...(r.couvertureOriginale ? [r.couvertureOriginale] : []), ...r.contenu.fichiers].forEach((f) => supprimerFichier(f.ref))
  ecrire({ ...b, ressources: b.ressources.filter((x) => x.id !== id) })
}

/* ---------- Notifications de publication ---------- */

export interface NotifPubliee { id: string; titre: string; lien: string; destinataires: 'toutes' | string[]; creeLe: number }
const CLE_NOTIFS = 'mh-notifs-publiees'
export function lireNotifsPubliees(): NotifPubliee[] {
  try { return JSON.parse(localStorage.getItem(CLE_NOTIFS) ?? '[]') } catch { return [] }
}
export function ajouterNotifPubliee(n: NotifPubliee) {
  try { localStorage.setItem(CLE_NOTIFS, JSON.stringify([n, ...lireNotifsPubliees()].slice(0, 30))) } catch { /* stockage indisponible */ }
}
