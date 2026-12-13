// Fichiers importés (couvertures, PDF, images, vidéos, audios, contrats, photos).
// Démonstration : gardés sur l'appareil dans IndexedDB, sous une référence « idb:… ».
// Service réel : stockage Supabase PRIVÉ (seau « fichiers »), référence « sb:<dossier>/<nom> », lus avec des liens
// signés valables une heure. Le dossier décide qui peut ouvrir le fichier (règles du serveur) :
//   institut/            toutes les personnes connectées (ressources, documents pour tout l'institut)
//   equipe/              administration et enseignantes
//   eleve/<id>/          administration et cette élève (contrats, documents personnels)
//   enseignante/<id>/    administration et cette enseignante
//   photo-eleve/<id>/    administration, l'élève et son enseignante
//   photo-enseignante/<id>/  toutes les personnes connectées
//   admin/               administration seulement (pièces jointes des e-mails…)

import { useEffect, useState } from 'react'
import { MODE_REEL } from '../auth/local'
import { supabase } from '../auth/client'

const SEAU = 'fichiers'
/** Taille maximale d'un fichier sur l'offre gratuite de Supabase. */
export const LIMITE_SERVEUR = 50 * 1024 * 1024

const BASE = 'mh-fichiers', MAGASIN = 'fichiers'

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => ko(r.error)
  })
}

export async function enregistrerFichier(blob: Blob, dossier = 'institut'): Promise<string> {
  if (MODE_REEL) {
    if (blob.size > LIMITE_SERVEUR) throw new Error('Fichier trop lourd (50 Mo au maximum).')
    const nom = (blob as File).name ? (blob as File).name.normalize('NFD').replace(/[^\w.-]+/g, '-').slice(-60) : 'fichier'
    const chemin = `${dossier}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}-${nom}`
    const { error } = await supabase().storage.from(SEAU).upload(chemin, blob, { contentType: blob.type || undefined, upsert: false })
    if (error) throw new Error('L’envoi du fichier a échoué. Vérifiez votre connexion puis réessayez.')
    return 'sb:' + chemin
  }
  const id = 'idb:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  const db = await ouvrir()
  await new Promise<void>((ok, ko) => {
    const t = db.transaction(MAGASIN, 'readwrite')
    t.objectStore(MAGASIN).put(blob, id)
    t.oncomplete = () => ok()
    t.onerror = () => ko(t.error)
  })
  return id
}

export async function supprimerFichier(ref: string) {
  if (ref.startsWith('sb:')) { await supabase().storage.from(SEAU).remove([ref.slice(3)]).catch(() => {}); signes.delete(ref); return }
  if (!ref.startsWith('idb:')) return
  const db = await ouvrir()
  db.transaction(MAGASIN, 'readwrite').objectStore(MAGASIN).delete(ref)
  const u = urls.get(ref); if (u) { URL.revokeObjectURL(u); urls.delete(ref) }
}

const urls = new Map<string, string>()
const signes = new Map<string, { url: string; expire: number }>()
export async function urlDe(ref: string): Promise<string | null> {
  if (ref.startsWith('sb:')) {
    const deja = signes.get(ref)
    if (deja && deja.expire > Date.now()) return deja.url
    const { data, error } = await supabase().storage.from(SEAU).createSignedUrl(ref.slice(3), 3600)
    if (error || !data) return null
    signes.set(ref, { url: data.signedUrl, expire: Date.now() + 50 * 60_000 })
    return data.signedUrl
  }
  if (!ref.startsWith('idb:')) return ref
  const deja = urls.get(ref); if (deja) return deja
  const db = await ouvrir()
  const blob = await new Promise<Blob | undefined>((ok, ko) => {
    const r = db.transaction(MAGASIN).objectStore(MAGASIN).get(ref)
    r.onsuccess = () => ok(r.result as Blob | undefined)
    r.onerror = () => ko(r.error)
  })
  if (!blob) return null
  const u = URL.createObjectURL(blob)
  urls.set(ref, u)
  return u
}

/** Adresse affichable d'un fichier (statique ou importé). */
export function useUrl(ref: string | undefined): string | null {
  const [u, setU] = useState<string | null>(ref && !ref.startsWith('idb:') && !ref.startsWith('sb:') ? ref : null)
  useEffect(() => {
    let actif = true
    if (!ref) { setU(null); return }
    urlDe(ref).then((x) => { if (actif) setU(x) }).catch(() => actif && setU(null))
    return () => { actif = false }
  }, [ref])
  return u
}

/** Proportions d'une image (largeur / hauteur). */
export const proportionsImage = (fichier: Blob) => new Promise<number>((ok) => {
  const u = URL.createObjectURL(fichier)
  const img = new Image()
  img.onload = () => { ok(img.naturalWidth / img.naturalHeight || 0.75); URL.revokeObjectURL(u) }
  img.onerror = () => { ok(0.75); URL.revokeObjectURL(u) }
  img.src = u
})

export const tailleLisible = (o?: number) => !o ? '' : o < 1024 * 1024 ? `${Math.round(o / 1024)} Ko` : `${(o / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
