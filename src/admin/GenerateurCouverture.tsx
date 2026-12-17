// Générateur de couvertures gratuit : dessiné sur l'appareil (aucun service ni image payante), aux couleurs et
// polices de Maison Hafidat. Modèle, texte, alignement et taille modifiables ; aperçu avant validation ; PNG 900 × 1200.

import { useEffect, useRef, useState } from 'react'

export type Modele = 'classique' | 'bordeaux' | 'arche' | 'epure'
export const MODELES: [Modele, string][] = [['classique', 'Classique'], ['bordeaux', 'Bordeaux'], ['arche', 'Arche'], ['epure', 'Épuré']]
const C = { creme: '#FDF2EA', beige: '#FFF0DC', sable: '#E8D3B6', bordeaux: '#6E2633', bordeauxFonce: '#4E1A24', encre: '#2B1A14', or: '#B48A5A' }
const L = 900, H = 1200

function lignes(ctx: CanvasRenderingContext2D, texte: string, largeur: number): string[] {
  const r: string[] = []
  for (const para of texte.split('\n')) {
    let l = ''
    for (const mot of para.split(/\s+/).filter(Boolean)) {
      const essai = l ? `${l} ${mot}` : mot
      if (ctx.measureText(essai).width > largeur && l) { r.push(l); l = mot } else l = essai
    }
    r.push(l)
  }
  return r
}
function etoile(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, couleur: string) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = couleur; ctx.lineWidth = 2
  for (const a of [0, Math.PI / 4]) { ctx.save(); ctx.rotate(a); ctx.strokeRect(-r / 2, -r / 2, r, r); ctx.restore() }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
}
function arche(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number) {
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + l / 2); ctx.arc(x + l / 2, y + l / 2, l / 2, Math.PI, 0); ctx.lineTo(x + l, y + h); ctx.closePath()
}


/** Polices de Maison Hafidat chargées depuis l'application (mêmes fichiers que les PDF) : la couverture est dessinée
 *  avec Cormorant Garamond et Lato même si Google Fonts n'est pas joignable. */
let polices: Promise<void> | null = null
export function chargerPolices(): Promise<void> {
  polices ??= (async () => {
    if (typeof FontFace === 'undefined' || !document.fonts) return
    const faces: [string, string, FontFaceDescriptors][] = [
      ['Cormorant Garamond', '/polices/CormorantGaramond-SemiBold.ttf', { weight: '600' }],
      ['Cormorant Garamond', '/polices/CormorantGaramond-SemiBold.ttf', { weight: '500', style: 'italic' }],
      ['Lato', '/polices/Lato-Bold.ttf', { weight: '700' }],
    ]
    await Promise.all(faces.map(async ([nom, url, d]) => {
      try { const f = new FontFace(nom, `url(${url})`, d); await f.load(); document.fonts.add(f) } catch { /* police du site utilisée */ }
    }))
    await Promise.all(['600 96px "Cormorant Garamond"', 'italic 500 30px "Cormorant Garamond"', '700 26px Lato'].map((f) => document.fonts.load(f).catch(() => null)))
  })()
  return polices
}

export function dessiner(ctx: CanvasRenderingContext2D, o: { modele: Modele; titre: string; sousTitre: string; aligne: 'centre' | 'gauche'; taille: number }) {
  const fond = o.modele === 'bordeaux' ? C.bordeaux : o.modele === 'epure' ? C.beige : C.creme
  const encre = o.modele === 'bordeaux' ? C.creme : C.encre
  const accent = o.modele === 'bordeaux' ? C.sable : C.bordeaux
  ctx.fillStyle = fond; ctx.fillRect(0, 0, L, H)
  let zone = { x: 110, y: 300, l: 680, bas: 900 }
  if (o.modele === 'classique' || o.modele === 'bordeaux') {
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.strokeRect(48, 48, L - 96, H - 96); ctx.lineWidth = 1; ctx.strokeRect(62, 62, L - 124, H - 124)
    etoile(ctx, L / 2, 190, 64, accent); etoile(ctx, L / 2, H - 200, 40, accent)
  } else if (o.modele === 'arche') {
    ctx.fillStyle = C.bordeaux; arche(ctx, 130, 150, L - 260, H - 330); ctx.fill()
    ctx.strokeStyle = C.or; ctx.lineWidth = 2; arche(ctx, 150, 170, L - 300, H - 370); ctx.stroke()
    zone = { x: 200, y: 420, l: 500, bas: 900 }
  } else {
    ctx.fillStyle = C.bordeaux; ctx.fillRect(0, 0, 36, H)
    ctx.strokeStyle = C.bordeaux; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(110, 250); ctx.lineTo(260, 250); ctx.stroke()
    zone = { x: 110, y: 300, l: 690, bas: 950 }
  }
  const texteClair = o.modele === 'arche'
  const gauche = o.aligne === 'gauche' || o.modele === 'epure'
  ctx.textAlign = gauche ? 'left' : 'center'
  const x = gauche ? zone.x : zone.x + zone.l / 2
  // Catégorie
  ctx.fillStyle = texteClair ? C.sable : accent
  ctx.font = `700 26px Lato, sans-serif`
  const sous = o.sousTitre.toUpperCase().split('').join(String.fromCharCode(8202))
  ctx.fillText(sous, x, zone.y)
  // Titre
  let px = Math.round(o.taille)
  ctx.font = `600 ${px}px "Cormorant Garamond", Georgia, serif`
  let ls = lignes(ctx, o.titre || 'Titre de la ressource', zone.l)
  while ((ls.length * px * 1.12 > zone.bas - zone.y - 80 || ls.some((l) => ctx.measureText(l).width > zone.l)) && px > 40) {
    px -= 4; ctx.font = `600 ${px}px "Cormorant Garamond", Georgia, serif`; ls = lignes(ctx, o.titre || 'Titre de la ressource', zone.l)
  }
  ctx.fillStyle = texteClair ? C.creme : encre
  const debut = zone.y + 70 + px * 0.8
  ls.forEach((l, i) => ctx.fillText(l, x, debut + i * px * 1.12))
  // Signature (sous l'arche pour le modèle « Arche »)
  ctx.fillStyle = accent
  ctx.font = `italic 500 30px "Cormorant Garamond", Georgia, serif`
  ctx.textAlign = gauche && o.modele === 'epure' ? 'left' : 'center'
  ctx.fillText('Maison Hafidat', gauche && o.modele === 'epure' ? zone.x : L / 2, o.modele === 'arche' ? H - 110 : H - 110)
}

export default function GenerateurCouverture({ titre, categorie, utiliser, fermer }: { titre: string; categorie: string; utiliser: (f: File) => Promise<void>; fermer: () => void }) {
  const [modele, setModele] = useState<Modele>('classique')
  const [t, setT] = useState(titre)
  const [s, setS] = useState(categorie)
  const [aligne, setAligne] = useState<'centre' | 'gauche'>('centre')
  const [taille, setTaille] = useState(96)
  const [pret, setPret] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const toile = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let fini = false
    chargerPolices().finally(() => { if (!fini) setPret(true) })
    return () => { fini = true }
  }, [])
  useEffect(() => {
    const ctx = toile.current?.getContext('2d'); if (!ctx) return
    dessiner(ctx, { modele, titre: t, sousTitre: s, aligne, taille })
  }, [modele, t, s, aligne, taille, pret])
  const valider = () => {
    const c = toile.current; if (!c) return
    setOccupe(true)
    c.toBlob(async (b) => {
      if (b) await utiliser(new File([b], `couverture-${(t || 'ressource').normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 40)}.png`, { type: 'image/png' }))
      setOccupe(false)
    }, 'image/png')
  }
  const choix = (actif: boolean) => ({ height: 32, padding: '0 12px', borderRadius: 6, border: `1px solid ${actif ? 'var(--bordeaux)' : 'var(--sable-fonce)'}`, background: actif ? 'var(--bordeaux)' : 'transparent', color: actif ? 'var(--beige)' : 'var(--encre)', font: '600 12.5px var(--texte)', cursor: 'pointer' }) as const
  return (
    <div role="group" aria-label="Créer une couverture" style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start', padding: 14, border: '1px solid var(--sable)', borderRadius: 10, background: 'var(--beige-clair, #FDF2EA)' }}>
      <canvas ref={toile} width={L} height={H} aria-label="Aperçu de la couverture" style={{ width: 210, height: 280, borderRadius: 6, boxShadow: '0 4px 14px rgba(43,26,20,.15)', flexShrink: 0 }} />
      <div style={{ flex: '1 1 240px', minWidth: 0, display: 'grid', gap: 10 }}>
        <div role="radiogroup" aria-label="Modèle" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {MODELES.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={modele === k} style={choix(modele === k)} onClick={() => setModele(k)}>{l}</button>)}
        </div>
        <label className="champ">Texte de la couverture<textarea rows={2} value={t} maxLength={90} onChange={(e) => setT(e.target.value)} /></label>
        <label className="champ">Surtitre<input value={s} maxLength={40} onChange={(e) => setS(e.target.value)} /></label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="discret" style={{ fontSize: 12.5 }}>Alignement</span>
          <button type="button" style={choix(aligne === 'centre')} onClick={() => setAligne('centre')} disabled={modele === 'epure'}>Centré</button>
          <button type="button" style={choix(aligne === 'gauche' || modele === 'epure')} onClick={() => setAligne('gauche')}>À gauche</button>
        </div>
        <label className="champ">Taille du titre<input type="range" min={56} max={130} step={2} value={taille} onChange={(e) => setTaille(Number(e.target.value))} /></label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="a-btn" disabled={occupe} onClick={valider}>{occupe ? 'Enregistrement…' : 'Utiliser cette couverture'}</button>
          <button type="button" className="a-btn-discret" onClick={fermer}>Annuler</button>
        </div>
        <p className="discret" style={{ margin: 0, fontSize: 11.5 }}>Créée sur votre appareil, gratuitement. Vous pouvez aussi importer une couverture faite ailleurs (ChatGPT, Canva…).</p>
      </div>
    </div>
  )
}

/** Modèle attribué à une catégorie : toujours le même pour une même catégorie (bibliothèque harmonieuse et variée). */
export function modeleDeCategorie(categorie: string): Modele {
  const ordre: Modele[] = ['bordeaux', 'arche', 'classique', 'epure']
  let h = 0
  for (const c of categorie.normalize('NFD').toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return ordre[h % ordre.length]
}

/** Couverture créée sans écran (harmonisation, ou ressource publiée sans couverture) : PNG 900 × 1200. */
export async function couvertureAuto(titre: string, categorie: string, modele: Modele = modeleDeCategorie(categorie)): Promise<File> {
  await chargerPolices()
  const c = document.createElement('canvas'); c.width = L; c.height = H
  const ctx = c.getContext('2d')!
  dessiner(ctx, { modele, titre, sousTitre: categorie, aligne: modele === 'epure' ? 'gauche' : 'centre', taille: 96 })
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'))
  if (!b) throw new Error('La couverture n’a pas pu être créée.')
  return new File([b], `couverture-${(titre || 'ressource').normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 40)}.png`, { type: 'image/png' })
}
