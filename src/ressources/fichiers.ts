// Fichiers importés (couvertures, PDF, images, vidéos, audios).
// Démonstration : gardés sur l'appareil dans IndexedDB, sous une référence « idb:… ».
// En phase 1 : stockage Supabase privé, lus avec des liens signés et temporaires.

import { useEffect, useState } from 'react'

const BASE = 'mh-fichiers', MAGASIN = 'fichiers'

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => ko(r.error)
  })
}

export async function enregistrerFichier(blob: Blob): Promise<string> {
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
  if (!ref.startsWith('idb:')) return
  const db = await ouvrir()
  db.transaction(MAGASIN, 'readwrite').objectStore(MAGASIN).delete(ref)
  const u = urls.get(ref); if (u) { URL.revokeObjectURL(u); urls.delete(ref) }
}

const urls = new Map<string, string>()
export async function urlDe(ref: string): Promise<string | null> {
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
  const [u, setU] = useState<string | null>(ref && !ref.startsWith('idb:') ? ref : null)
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
