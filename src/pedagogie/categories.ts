// Catégories pédagogiques (fiches de cours, travail à effectuer, devoirs, points à retravailler, programmes).
// Une liste de base est fournie ; l'administration peut renommer, réordonner, recolorer et archiver, et créer des
// catégories ; une enseignante peut en ajouter une quand aucune ne correspond. Collection « categorie_pedagogique » :
// seules les catégories modifiées ou ajoutées y sont enregistrées (la liste de base reste dans l'application).
// Chaque élément pédagogique garde aussi le nom et la couleur de sa catégorie au moment de l'enregistrement : il
// s'affiche correctement même pour une catégorie archivée, ou avant que la liste ne soit chargée.
// Les calculs des programmes (révision automatique, apprentissage, jadid) ne dépendent que des clés « revision »,
// « apprentissage », « jadid » et « recuperation » : les autres catégories n'y changent rien.

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'

export interface CategoriePeda {
  cle: string
  nom: string
  couleur: string
  ordre: number
  archivee?: boolean
  base?: boolean           // fait partie de la liste fournie (ne peut pas être supprimée, seulement archivée)
  par?: string             // enseignante qui l'a ajoutée (identifiant de dossier)
  creeLe?: string
}

/** Teintes harmonisées avec le beige et le bordeaux de Maison Hafidat. */
export const PALETTE_PEDA = ['#6E2633', '#8A5A3C', '#6B7A3A', '#9C4A3A', '#5E6B3A', '#B08A4A', '#4F6B5E', '#3F5A6B', '#8A3F55', '#A3803F', '#6B5A8A', '#5C6E7A', '#7A4E6B', '#7A6456']

// Les clés existantes (révision, apprentissage, tajwid, prononciation, tilawah, méthode) gardent leur couleur.
export const CATEGORIES_PEDA_BASE: CategoriePeda[] = [
  { cle: 'revision', nom: 'Révision', couleur: '#6E2633' },
  { cle: 'apprentissage', nom: 'Apprentissage', couleur: '#8A5A3C' },
  { cle: 'jadid', nom: 'Jadid récent', couleur: '#6B7A3A' },
  { cle: 'recuperation', nom: 'Récupération', couleur: '#9C4A3A' },
  { cle: 'tilawah', nom: 'Tilawa', couleur: '#5E6B3A' },
  { cle: 'lecture', nom: 'Lecture', couleur: '#B08A4A' },
  { cle: 'nourania', nom: 'Nourania', couleur: '#4F6B5E' },
  { cle: 'tajwid', nom: 'Tajwid', couleur: '#3F5A6B' },
  { cle: 'prononciation', nom: 'Prononciation', couleur: '#7A4E6B' },
  { cle: 'memorisation', nom: 'Mémorisation', couleur: '#8A3F55' },
  { cle: 'methode', nom: 'Méthodologie', couleur: '#A3803F' },
  { cle: 'organisation', nom: 'Organisation', couleur: '#6B5A8A' },
  { cle: 'exercice', nom: 'Exercice pratique', couleur: '#5C6E7A' },
  { cle: 'autre', nom: 'Autre', couleur: '#7A6456' },
].map((c, i) => ({ ...c, ordre: i * 10, base: true }))

const CLE = 'mh-categories-peda'
const abonnes = new Set<() => void>()
let cache: Record<string, CategoriePeda> | null = null
const lire = (): Record<string, CategoriePeda> => {
  if (cache) return cache
  try { cache = JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } catch { cache = {} }
  return cache!
}
function ecrire(d: Record<string, CategoriePeda>) {
  cache = d
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
/** Catégories enregistrées (modifiées ou ajoutées), pour la synchronisation. */
export const lireCategoriesPeda = lire
export const injecterCategoriesPeda = (l: CategoriePeda[]) => ecrire(Object.fromEntries(l.filter((c) => c?.cle).map((c) => [c.cle, c])))
export const ecouterCategoriesPeda = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }

let fusion: { source: Record<string, CategoriePeda>; liste: CategoriePeda[] } | null = null
/** Liste complète, dans l'ordre choisi : base (avec les modifications de l'administration) + catégories ajoutées. */
export function listeCategoriesPeda(): CategoriePeda[] {
  const s = lire()
  if (fusion?.source === s) return fusion.liste
  const liste = [...CATEGORIES_PEDA_BASE.map((b) => ({ ...b, ...s[b.cle], base: true })), ...Object.values(s).filter((c) => !CATEGORIES_PEDA_BASE.some((b) => b.cle === c.cle))]
    .sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'fr'))
  fusion = { source: s, liste }
  return liste
}
export const useCategoriesPeda = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, listeCategoriesPeda, listeCategoriesPeda)

/** Nom et couleur d'une catégorie : la liste actuelle d'abord (un renommage s'applique partout), puis le nom gardé avec l'élément. */
export function infoCategorie(cle: string | undefined, garde?: { catNom?: string; catCouleur?: string }): { nom: string; couleur: string } {
  const c = listeCategoriesPeda().find((x) => x.cle === cle)
  if (c) return { nom: c.nom, couleur: c.couleur }
  if (garde?.catNom) return { nom: garde.catNom, couleur: garde.catCouleur ?? '#7A6456' }
  return { nom: 'Autre', couleur: '#7A6456' }
}
/** Nom et couleur à garder avec un élément au moment de l'enregistrer. */
export const instantane = (cle: string) => { const i = infoCategorie(cle); return { catNom: i.nom, catCouleur: i.couleur } }

export function enregistrerCategoriePeda(c: CategoriePeda) { ecrire({ ...lire(), [c.cle]: c }) }

const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)

/**
 * Nouvelle catégorie. Par l'administration : clé « perso-… » ; par une enseignante : « ens-<son dossier>-… »
 * (elle ne peut écrire que les siennes). Si une catégorie du même nom existe déjà, elle est réutilisée.
 */
export function creerCategoriePeda(nom: string, couleur: string, o: { enseignante?: string } = {}): CategoriePeda {
  const propre = nom.trim().replace(/\s+/g, ' ').slice(0, 40)
  const existante = listeCategoriesPeda().find((c) => c.nom.toLowerCase() === propre.toLowerCase())
  if (existante) {
    if (existante.archivee && !o.enseignante) enregistrerCategoriePeda({ ...existante, archivee: false })
    return existante
  }
  const base = o.enseignante ? `ens-${o.enseignante}-${sansAccents(propre)}` : `perso-${sansAccents(propre)}`
  let cle = base, n = 2
  while (lire()[cle]) cle = `${base}-${n++}`
  const ordre = Math.max(0, ...listeCategoriesPeda().map((c) => c.ordre)) + 10
  const c: CategoriePeda = { cle, nom: propre, couleur, ordre, ...(o.enseignante ? { par: o.enseignante } : {}), creeLe: new Date().toISOString() }
  enregistrerCategoriePeda(c)
  return c
}
