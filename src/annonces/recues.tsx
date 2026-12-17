// Annonces reçues par l'élève ou l'enseignante connectée (collection « annonce_recue » : une copie par destinataire,
// publiée par l'administration, lue par la seule personne visée). Affichées en tête de l'accueil pendant leur période.

import { useState, useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'

export interface AnnonceRecue { id: string; titre: string; texte: string; debut: string; fin: string; par: string; notifier: boolean }

const abonnes = new Set<() => void>()
let cache: Record<string, AnnonceRecue> | null = null
const CLE = 'mh-annonces-recues'
function lire(): Record<string, AnnonceRecue> {
  if (cache) return cache
  try { cache = JSON.parse(localStorage.getItem(cleLocale(CLE)) ?? '{}') } catch { cache = {} }
  return cache!
}
export const lireAnnoncesRecues = lire
export function injecterAnnoncesRecues(l: Record<string, AnnonceRecue>) {
  cache = l
  try { localStorage.setItem(cleLocale(CLE), JSON.stringify(l)) } catch { /* stockage indisponible */ }
  abonnes.forEach((f) => f())
}
export const ecouterAnnoncesRecues = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
const useRecues = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)

const CLE_MASQUEES = 'mh-annonces-masquees'
const masquees = (): string[] => { try { return JSON.parse(localStorage.getItem(cleLocale(CLE_MASQUEES)) ?? '[]') } catch { return [] } }
const jour = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const dateLongue = (j: string) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

/** Annonces en cours, en tête de l'accueil. « Masquer » ne la cache que sur cet appareil. */
export function AnnoncesAccueil() {
  const l = useRecues()
  const [caches, setCaches] = useState(masquees)
  const auj = jour()
  const actives = Object.values(l).filter((a) => a.debut <= auj && a.fin >= auj && !caches.includes(a.id)).sort((a, b) => b.debut.localeCompare(a.debut))
  if (!actives.length) return null
  const masquer = (id: string) => {
    const n = [...caches, id]
    setCaches(n)
    try { localStorage.setItem(cleLocale(CLE_MASQUEES), JSON.stringify(n)) } catch { /* */ }
  }
  return (
    <section className="section annonces-accueil" aria-label="Annonces de Maison Hafidat">
      {actives.map((a) => (
        <article key={a.id} className="annonce-carte">
          <div className="annonce-entete">
            <span className="annonce-etiquette">Annonce de Maison Hafidat</span>
            <button type="button" className="annonce-masquer" onClick={() => masquer(a.id)} aria-label={`Masquer l’annonce ${a.titre}`}>Masquer</button>
          </div>
          <h2 className="annonce-titre">{a.titre}</h2>
          {a.texte && <p className="annonce-texte">{a.texte}</p>}
          <p className="annonce-date">Publiée le {dateLongue(a.debut)}{a.par ? ` · ${a.par}` : ''}</p>
        </article>
      ))}
    </section>
  )
}

/** Annonces en cours (non masquées), pour le carrousel de l'accueil élève. */
export function useAnnoncesActives(): AnnonceRecue[] {
  const l = useRecues()
  const auj = jour()
  return Object.values(l).filter((a) => a.debut <= auj && a.fin >= auj).sort((a, b) => b.debut.localeCompare(a.debut))
}
