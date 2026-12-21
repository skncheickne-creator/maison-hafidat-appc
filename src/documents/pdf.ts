// Génération de vrais fichiers PDF (A4) sur l'appareil, sans service extérieur : contrats, fiches de travail,
// fiches de rémunération. Polices de l'identité (Cormorant Garamond, Lato) et logo intégrés au document.
// Les bibliothèques et les polices ne sont chargées qu'au moment de créer un PDF.

import { ouvrirAPart } from '../commun/modeAutonome'
export type Bloc =
  | { type: 'titre'; texte: string; sousTitre?: string }
  | { type: 'meta'; lignes: [string, string][] }
  | { type: 'section'; titre: string }
  | { type: 'paragraphe'; texte: string; discret?: boolean }
  | { type: 'liste'; items: string[] }
  | { type: 'tableau'; colonnes: { titre: string; largeur: number; droite?: boolean }[]; lignes: string[][]; total?: [string, string] }
  | { type: 'montant'; libelle: string; valeur: string; detail?: string }
  | { type: 'signatures'; parties: { titre: string; nom: string; mention?: string }[] }
  | { type: 'espace'; hauteur: number }

export interface DocumentPdf { type: string; reference?: string; date?: string; blocs: Bloc[]; pied?: string }

const A4 = { l: 595.28, h: 841.89 }
const MARGE = 56
const COUL = { bordeaux: [0.431, 0.149, 0.2] as const, encre: [0.17, 0.11, 0.08] as const, gris: [0.45, 0.4, 0.36] as const, sable: [0.87, 0.8, 0.7] as const, creme: [0.99, 0.95, 0.92] as const }

/** Caractères que les polices n'ont pas (espaces fines des nombres en français, etc.). */
const propre = (t: string) => t.replace(/[   ]/g, ' ').replace(/‑/g, '-').replace(/\t/g, '  ')

let ressources: Promise<{ lib: typeof import('pdf-lib'); fontkit: unknown; polices: Record<string, ArrayBuffer>; logo: ArrayBuffer | null }> | null = null
function charger() {
  if (!ressources) ressources = (async () => {
    const [lib, fk] = await Promise.all([import('pdf-lib'), import('@pdf-lib/fontkit')])
    const noms = ['CormorantGaramond-SemiBold', 'Lato-Regular', 'Lato-Bold']
    const polices: Record<string, ArrayBuffer> = {}
    await Promise.all(noms.map(async (n) => { const r = await fetch(`/polices/${n}.ttf`); if (!r.ok) throw new Error('police'); polices[n] = await r.arrayBuffer() }))
    const logo = await fetch('/polices/logo-mh.png').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
    return { lib, fontkit: (fk as { default?: unknown }).default ?? fk, polices, logo }
  })().catch((e) => { ressources = null; throw e })
  return ressources
}

export async function genererPdf(d: DocumentPdf): Promise<Blob> {
  const { lib, fontkit, polices, logo } = await charger()
  const { PDFDocument, rgb } = lib
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit as never)
  // Cormorant : intégrée entière (le découpage de cette police fait perdre des lettres).
  const titre = await pdf.embedFont(polices['CormorantGaramond-SemiBold'], { subset: false, features: { liga: false, clig: false, dlig: false, rlig: false } })
  const f = {
    titre, italique: titre,
    texte: await pdf.embedFont(polices['Lato-Regular'], { subset: true }),
    gras: await pdf.embedFont(polices['Lato-Bold'], { subset: true }),
  }
  const img = logo ? await pdf.embedPng(logo) : null
  pdf.setTitle(propre(`${d.type}${d.reference ? ` · ${d.reference}` : ''}`)); pdf.setAuthor('Maison Hafidat'); pdf.setCreator('Maison Hafidat')
  const c = (x: readonly [number, number, number]) => rgb(x[0], x[1], x[2])
  const largeurUtile = A4.l - 2 * MARGE

  let page = pdf.addPage([A4.l, A4.h])
  let y = A4.h - MARGE
  const pages = [page]
  const nouvellePage = () => { page = pdf.addPage([A4.l, A4.h]); pages.push(page); y = A4.h - MARGE - 10 }
  const place = (h: number) => { if (y - h < MARGE + 36) nouvellePage() }
  const couper = (texte: string, police: typeof f.texte, taille: number, largeur: number) => {
    const lignes: string[] = []
    for (const para of propre(texte).split('\n')) {
      let l = ''
      for (const mot of para.split(/ +/)) {
        const essai = l ? `${l} ${mot}` : mot
        if (police.widthOfTextAtSize(essai, taille) > largeur && l) { lignes.push(l); l = mot } else l = essai
      }
      lignes.push(l)
    }
    return lignes
  }
  const ecrire = (t: string, x: number, yy: number, police: typeof f.texte, taille: number, couleur: readonly [number, number, number] = COUL.encre, droite = false) => {
    const s = propre(t)
    page.drawText(s, { x: droite ? x - police.widthOfTextAtSize(s, taille) : x, y: yy, size: taille, font: police, color: c(couleur) })
  }

  // En-tête : logo à gauche, type de document, référence et date à droite, filet bordeaux.
  if (img) { const w = 108; const h = (img.height / img.width) * w; page.drawImage(img, { x: MARGE, y: y - h + 6, width: w, height: h }); }
  ecrire(d.type.toUpperCase(), A4.l - MARGE, y - 6, f.gras, 9, COUL.bordeaux, true)
  if (d.reference) ecrire(`Réf. ${d.reference}`, A4.l - MARGE, y - 22, f.texte, 9, COUL.gris, true)
  if (d.date) ecrire(d.date, A4.l - MARGE, y - 36, f.texte, 9, COUL.gris, true)
  y -= 86
  page.drawLine({ start: { x: MARGE, y }, end: { x: A4.l - MARGE, y }, thickness: 0.8, color: c(COUL.bordeaux) })
  y -= 26

  for (const b of d.blocs) {
    if (b.type === 'espace') { y -= b.hauteur; continue }
    if (b.type === 'titre') {
      const ls = couper(b.texte, f.titre, 24, largeurUtile); place(ls.length * 28 + 20)
      ls.forEach((l) => { ecrire(l, MARGE, y - 20, f.titre, 24); y -= 28 })
      if (b.sousTitre) { ecrire(b.sousTitre, MARGE, y - 10, f.italique, 13, COUL.gris); y -= 20 }
      y -= 10
    } else if (b.type === 'section') {
      place(40); y -= 12
      ecrire(b.titre.toUpperCase(), MARGE, y - 9, f.gras, 9, COUL.bordeaux)
      y -= 16; page.drawLine({ start: { x: MARGE, y }, end: { x: A4.l - MARGE, y }, thickness: 0.5, color: c(COUL.sable) }); y -= 12
    } else if (b.type === 'meta') {
      for (const [k, v] of b.lignes) {
        const ls = couper(v || '—', f.texte, 10, largeurUtile - 150); place(ls.length * 14 + 4)
        ecrire(k, MARGE, y - 10, f.gras, 9.5, COUL.gris)
        ls.forEach((l, i) => ecrire(l, MARGE + 150, y - 10 - i * 14, f.texte, 10))
        y -= ls.length * 14 + 4
      }
      y -= 6
    } else if (b.type === 'paragraphe') {
      const taille = b.discret ? 8.5 : 10.5; const ls = couper(b.texte, f.texte, taille, largeurUtile)
      for (const l of ls) { place(taille * 1.5); ecrire(l, MARGE, y - taille, f.texte, taille, b.discret ? COUL.gris : COUL.encre); y -= taille * 1.5 }
      y -= 6
    } else if (b.type === 'liste') {
      for (const it of b.items) {
        const ls = couper(it, f.texte, 10.5, largeurUtile - 14)
        place(ls.length * 15.5)
        page.drawCircle({ x: MARGE + 3, y: y - 7, size: 1.6, color: c(COUL.bordeaux) })
        ls.forEach((l, i) => ecrire(l, MARGE + 14, y - 10.5 - i * 15.5, f.texte, 10.5))
        y -= ls.length * 15.5 + 2
      }
      y -= 6
    } else if (b.type === 'tableau') {
      const somme = b.colonnes.reduce((t, x) => t + x.largeur, 0)
      const ws = b.colonnes.map((x) => (x.largeur / somme) * largeurUtile)
      const xs = ws.map((_, i) => MARGE + ws.slice(0, i).reduce((t, w) => t + w, 0))
      const entete = () => {
        place(26)
        page.drawRectangle({ x: MARGE, y: y - 20, width: largeurUtile, height: 20, color: c(COUL.creme) })
        b.colonnes.forEach((col, i) => ecrire(col.titre, col.droite ? xs[i] + ws[i] - 6 : xs[i] + 6, y - 13.5, f.gras, 8.5, COUL.gris, col.droite))
        y -= 24
      }
      entete()
      for (const ligne of b.lignes) {
        const cellules = ligne.map((v, i) => couper(v, f.texte, 9.5, ws[i] - 12))
        const h = Math.max(...cellules.map((x) => x.length)) * 13 + 8
        if (y - h < MARGE + 36) { nouvellePage(); entete() }
        cellules.forEach((ls, i) => ls.forEach((l, k) => ecrire(l, b.colonnes[i].droite ? xs[i] + ws[i] - 6 : xs[i] + 6, y - 11 - k * 13, f.texte, 9.5, COUL.encre, b.colonnes[i].droite)))
        y -= h; page.drawLine({ start: { x: MARGE, y: y + 3 }, end: { x: A4.l - MARGE, y: y + 3 }, thickness: 0.4, color: c(COUL.sable) })
      }
      if (b.total) { place(22); ecrire(b.total[0], MARGE + 6, y - 12, f.gras, 10); ecrire(b.total[1], A4.l - MARGE - 6, y - 12, f.gras, 10, COUL.encre, true); y -= 22 }
      y -= 8
    } else if (b.type === 'montant') {
      place(64); y -= 4
      page.drawRectangle({ x: MARGE, y: y - 52, width: largeurUtile, height: 52, color: c(COUL.creme), borderColor: c(COUL.sable), borderWidth: 0.6 })
      ecrire(b.libelle, MARGE + 14, y - 22, f.gras, 10, COUL.gris)
      if (b.detail) ecrire(b.detail, MARGE + 14, y - 38, f.texte, 9, COUL.gris)
      ecrire(b.valeur, A4.l - MARGE - 14, y - 34, f.titre, 26, COUL.bordeaux, true)
      y -= 64
    } else if (b.type === 'signatures') {
      place(120); y -= 10
      const w = (largeurUtile - 24) / b.parties.length
      b.parties.forEach((p, i) => {
        const x = MARGE + i * (w + 24)
        ecrire(p.titre, x, y - 10, f.gras, 9.5, COUL.gris)
        ecrire(p.nom, x, y - 25, f.texte, 10)
        ecrire(p.mention ?? 'Date et signature', x, y - 40, f.italique, 10.5, COUL.gris)
        page.drawRectangle({ x, y: y - 112, width: w, height: 62, borderColor: c(COUL.sable), borderWidth: 0.6 })
      })
      y -= 122
    }
  }

  // Pied de page sur chaque page.
  pages.forEach((p, i) => {
    page = p
    p.drawLine({ start: { x: MARGE, y: MARGE + 14 }, end: { x: A4.l - MARGE, y: MARGE + 14 }, thickness: 0.4, color: c(COUL.sable) })
    ecrire(d.pied ?? 'Maison Hafidat · Science de la mémorisation', MARGE, MARGE, f.texte, 8, COUL.gris)
    ecrire(`${d.reference ? `${d.reference} · ` : ''}page ${i + 1} sur ${pages.length}`, A4.l - MARGE, MARGE, f.texte, 8, COUL.gris, true)
  })
  const octets = await pdf.save()
  return new Blob([octets as BlobPart], { type: 'application/pdf' })
}

export const nomFichier = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 80) + '.pdf'

/** Télécharge le PDF (ordinateur) ou propose de l'enregistrer / le partager (téléphone). */
export async function telechargerPdf(d: DocumentPdf, nom: string) {
  const blob = await genererPdf(d)
  const fichier = nomFichier(nom)
  const mobile = /iphone|ipad|android/i.test(navigator.userAgent)
  const f = new File([blob], fichier, { type: 'application/pdf' })
  if (mobile && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f], title: fichier }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = fichier; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/** Ouvre le PDF dans un nouvel onglet pour l'imprimer (le menu d'impression du lecteur PDF garde le format A4). */
export async function imprimerPdf(d: DocumentPdf) {
  const fenetre = window.open('', '_blank')
  const blob = await genererPdf(d)
  const url = URL.createObjectURL(blob)
  ouvrirAPart(url, fenetre) // jamais dans la fenêtre de l'application (mode autonome conservé)
  setTimeout(() => URL.revokeObjectURL(url), 120000)
}
