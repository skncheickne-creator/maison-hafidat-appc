// Lecture d'un PDF directement dans l'application (pdf.js), page par page, nette sur tous les écrans.
// Chargé seulement quand une élève ouvre un PDF.

import { useEffect, useRef, useState } from 'react'
import * as pdfjs from 'pdfjs-dist'
import urlTravailleur from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useUrl } from './fichiers'
import type { Fichier } from './store'

pdfjs.GlobalWorkerOptions.workerSrc = urlTravailleur

export default function LecteurPdf({ fichier }: { fichier: Fichier }) {
  const url = useUrl(fichier.ref)
  const zone = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState(0)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    if (!url || !zone.current) return
    let annule = false
    const conteneur = zone.current
    conteneur.innerHTML = ''
    const tache = pdfjs.getDocument(url)
    tache.promise.then(async (doc) => {
      if (annule) return
      setPages(doc.numPages)
      const largeur = conteneur.clientWidth
      const dpr = Math.min(3, window.devicePixelRatio || 1)
      for (let n = 1; n <= doc.numPages && !annule; n++) {
        const page = await doc.getPage(n)
        const base = page.getViewport({ scale: 1 })
        const vue = page.getViewport({ scale: (largeur / base.width) * dpr })
        const canvas = document.createElement('canvas')
        canvas.width = vue.width; canvas.height = vue.height
        canvas.setAttribute('aria-label', `Page ${n}`)
        Object.assign(canvas.style, { width: '100%', height: 'auto', display: 'block', background: '#fff', borderRadius: '6px', boxShadow: '0 0 0 1px rgba(43,29,24,0.08)', marginBottom: '12px' })
        conteneur.appendChild(canvas)
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vue }).promise
      }
    }).catch(() => !annule && setErreur(true))
    return () => { annule = true; tache.destroy() }
  }, [url])

  if (erreur) return <p style={{ fontSize: 13.5, color: '#8A4B20' }}>Le document ne peut pas être affiché ici. Tu peux le télécharger.</p>
  return (
    <div>
      {pages > 0 && <p className="discret" style={{ margin: '0 0 8px', fontSize: 12 }}>{pages} page{pages > 1 ? 's' : ''}</p>}
      <div ref={zone} />
    </div>
  )
}
