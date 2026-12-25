// Brouillons des fiches de suivi : enregistrés automatiquement sur l'appareil, à chaque modification.
// En quittant la fiche (flèche, autre page, fermeture de l'application), rien n'est perdu : la fiche se rouvre
// telle qu'elle a été laissée, et la liste des fiches signale le brouillon. Un brouillon n'est jamais envoyé à
// l'élève : il disparaît dès que la fiche est enregistrée, ou si l'enseignante l'efface.

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'
import type { Element, Fiche, Point } from './store'

export interface BrouillonFiche { fiche: Fiche; points: Point[]; nouveauxPoints: Element[]; nouvelle: boolean; le: string }
type Tous = Record<string, BrouillonFiche> // clé : « <élève>:<id de fiche> »

const CLE = 'mh-brouillons-fiches'
const abonnes = new Set<() => void>()
let cache: { cle: string; v: Tous } | null = null
const lire = (): Tous => {
  const cle = cleLocale(CLE)
  if (cache?.cle === cle) return cache.v
  let v: Tous = {}
  try { v = JSON.parse(localStorage.getItem(cle) ?? '{}') } catch { /* */ }
  cache = { cle, v }; return v
}
const ecrire = (v: Tous) => {
  const cle = cleLocale(CLE)
  cache = { cle, v }
  try { localStorage.setItem(cle, JSON.stringify(v)) } catch { /* stockage plein ou indisponible */ }
  abonnes.forEach((f) => f())
}
export const cleBrouillon = (eleve: string, id: string) => `${eleve}:${id}`
export const brouillonDe = (eleve: string, id: string) => lire()[cleBrouillon(eleve, id)]
/** Brouillon d'une nouvelle fiche (une seule à la fois par élève). */
export const brouillonNouvelle = (eleve: string) => Object.values(lire()).find((b) => b.nouvelle && b.fiche.eleve === eleve)
export function garderBrouillon(b: Omit<BrouillonFiche, 'le'>) { ecrire({ ...lire(), [cleBrouillon(b.fiche.eleve, b.fiche.id)]: { ...b, le: new Date().toISOString() } }) }
export function effacerBrouillon(eleve: string, id: string) { const v = { ...lire() }; delete v[cleBrouillon(eleve, id)]; ecrire(v) }
export const useBrouillons = (eleve: string) => {
  const tous = useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
  return Object.values(tous).filter((b) => b.fiche.eleve === eleve).sort((a, b) => b.le.localeCompare(a.le))
}
