// Règlements intérieurs des élèves et des enseignantes, intégrés à l'application (pages à lire, sans PDF).
// L'administration travaille sur un brouillon (collection « reglement_brouillon », administration seulement)
// et publie (collection « reglement », lue par les élèves ou par les enseignantes selon le règlement).

import { useSyncExternalStore } from 'react'
import { cleLocale, demoOu } from '../auth/local'

export type Public = 'eleves' | 'enseignantes'
export interface Regle { id: string; texte: string }
export interface RubriqueReglement { id: string; titre: string; regles: Regle[] }
export interface Reglement { public: Public; titre: string; intro: string; rubriques: RubriqueReglement[]; version: number; publieLe?: string; majLe: string }

export const PUBLICS: Record<Public, string> = { eleves: 'Élèves', enseignantes: 'Enseignantes' }
export const nouvelIdRegle = (p = 'r') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export const vide = (p: Public): Reglement => ({ public: p, titre: p === 'eleves' ? 'Règlement intérieur des élèves' : 'Règlement intérieur des enseignantes', intro: '', rubriques: [], version: 0, majLe: new Date().toISOString() })

const r = (id: string, texte: string): Regle => ({ id, texte })
const DEMO_ELEVES: Reglement = {
  public: 'eleves', titre: 'Règlement intérieur des élèves', version: 1, publieLe: '2026-09-01T09:00:00Z', majLe: '2026-09-01T09:00:00Z',
  intro: 'Ce règlement rappelle les engagements de chacune pour que l’apprentissage du Coran se fasse dans la sérénité, le respect et la régularité.',
  rubriques: [
    { id: 'ru1', titre: 'Assiduité et ponctualité', regles: [
      r('e1', 'Chaque élève se connecte **à l’heure** au cours, depuis un endroit calme.'),
      r('e2', 'En cas d’empêchement, l’élève prévient son enseignante **au moins 24 heures à l’avance** :\n- par la messagerie de l’application ;\n- ou par le moyen convenu avec son enseignante.'),
    ] },
    { id: 'ru2', titre: 'Suivi quotidien', regles: [
      r('e3', 'Le suivi du jour est renseigné chaque jour où le programme prévoit du travail. Il ne prend qu’une minute.'),
    ] },
    { id: 'ru3', titre: 'Respect et bienveillance', regles: [
      r('e4', 'Les échanges avec l’enseignante, le binôme et l’administration se font avec douceur et respect.'),
      r('e5', 'Pour toute question, consultez le [guide d’utilisation](/eleve/profil/guide) ou écrivez à l’administration.'),
    ] },
  ],
}
const DEMO_ENSEIGNANTES: Reglement = {
  public: 'enseignantes', titre: 'Règlement intérieur des enseignantes', version: 1, publieLe: '2026-09-01T09:00:00Z', majLe: '2026-09-01T09:00:00Z',
  intro: 'Les engagements des enseignantes de Maison Hafidat envers les élèves et l’institut.',
  rubriques: [
    { id: 'rv1', titre: 'Cours et planning', regles: [
      r('n1', 'Chaque cours est indiqué dans le planning avec son **statut** (effectué, absence, report…).'),
      r('n2', 'Les rattrapages sont organisés par l’enseignante avec son élève et notés dans le planning.'),
    ] },
    { id: 'rv2', titre: 'Suivi pédagogique', regles: [
      r('n3', 'La fiche de suivi est complétée après chaque cours :\n- travail réalisé ;\n- appréciation ;\n- devoirs et points à retravailler.'),
    ] },
  ],
}

interface Donnees { publies: Partial<Record<Public, Reglement>>; brouillons: Partial<Record<Public, Reglement>> }
const CLE = 'mh-reglements'
const abonnes = new Set<() => void>()
let cache: Donnees | null = null
function lire(): Donnees {
  if (cache) return cache
  const demo = demoOu<Donnees>({ publies: { eleves: DEMO_ELEVES, enseignantes: DEMO_ENSEIGNANTES }, brouillons: { eleves: DEMO_ELEVES, enseignantes: DEMO_ENSEIGNANTES } }, { publies: {}, brouillons: {} })
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { publies: {}, brouillons: {}, ...JSON.parse(b) } : demo } catch { cache = demo }
  return cache!
}
function ecrire(d: Donnees) { cache = d; try { localStorage.setItem(cleLocale(CLE), JSON.stringify(d)) } catch { /* */ } abonnes.forEach((f) => f()) }
export const lireReglements = lire
export const injecterReglements = (m: Partial<Donnees>) => ecrire({ ...lire(), ...m })
export const ecouterReglements = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useReglements = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

export const enregistrerBrouillon = (b: Reglement) => { const d = lire(); ecrire({ ...d, brouillons: { ...d.brouillons, [b.public]: { ...b, majLe: new Date().toISOString() } } }) }
export function publier(b: Reglement) {
  const d = lire()
  const pub: Reglement = { ...b, version: (d.publies[b.public]?.version ?? 0) + 1, publieLe: new Date().toISOString(), majLe: new Date().toISOString() }
  ecrire({ publies: { ...d.publies, [b.public]: pub }, brouillons: { ...d.brouillons, [b.public]: pub } })
  return pub
}
/** Le brouillon diffère-t-il de la version publiée ? */
export const modificationsEnAttente = (d: Donnees, p: Public) => {
  const a = d.brouillons[p], b = d.publies[p]
  if (!a) return false
  if (!b) return true
  const sig = (x: Reglement) => JSON.stringify([x.titre, x.intro, x.rubriques])
  return sig(a) !== sig(b)
}
