// Pièces jointes de la messagerie : photos, audios, messages vocaux, PDF et documents.
// Les fichiers sont rangés dans le dossier privé de la conversation : seules ses membres peuvent les ouvrir
// (liens signés valables une heure).

import { useEffect, useRef, useState } from 'react'
import type { PieceMessage } from '../donnees/messagerie'
import { useUrl } from '../ressources/fichiers'

export const LIMITE_PIECE = 25 * 1024 * 1024
const taille = (o: number) => (o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`)
export const duree = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Lecteur audio sobre : lecture / pause, barre de progression qu'on peut toucher, durée. */
export function LecteurAudio({ src, dureeConnue, sombre }: { src: string | null; dureeConnue?: number; sombre?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [enLecture, setEnLecture] = useState(false)
  const [pos, setPos] = useState(0)
  const [total, setTotal] = useState(dureeConnue ?? 0)
  const encre = sombre ? 'var(--beige)' : 'var(--bordeaux)'
  const fond = sombre ? 'rgba(255,240,220,0.3)' : 'var(--sable-fonce)'
  useEffect(() => {
    const a = audio.current; if (!a) return
    const maj = () => { setPos(a.currentTime); if (isFinite(a.duration) && a.duration > 0) setTotal(a.duration) }
    const fin = () => { setEnLecture(false); setPos(0) }
    a.addEventListener('timeupdate', maj); a.addEventListener('loadedmetadata', maj); a.addEventListener('ended', fin)
    return () => { a.removeEventListener('timeupdate', maj); a.removeEventListener('loadedmetadata', maj); a.removeEventListener('ended', fin) }
  }, [src])
  const basculer = () => {
    const a = audio.current; if (!a || !src) return
    if (enLecture) { a.pause(); setEnLecture(false) } else {
      // Un seul audio à la fois dans la conversation.
      document.querySelectorAll('audio').forEach((x) => { if (x !== a) x.pause() })
      void a.play().then(() => setEnLecture(true)).catch(() => setEnLecture(false))
    }
  }
  const chercher = (e: React.PointerEvent<HTMLDivElement>) => {
    const a = audio.current; if (!a || !total) return
    const r = e.currentTarget.getBoundingClientRect()
    a.currentTime = Math.min(total, Math.max(0, ((e.clientX - r.left) / r.width) * total)); setPos(a.currentTime)
  }
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 190 }}>
      <audio ref={audio} src={src ?? undefined} preload="metadata" onPause={() => setEnLecture(false)} />
      <button type="button" onClick={basculer} disabled={!src} aria-label={enLecture ? 'Pause' : 'Écouter'}
        style={{ width: 34, height: 34, flexShrink: 0, borderRadius: 17, border: 0, background: sombre ? 'var(--beige)' : 'var(--bordeaux)', color: sombre ? 'var(--bordeaux)' : 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', opacity: src ? 1 : 0.5 }}>
        {enLecture
          ? <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          : <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>}
      </button>
      <div role="slider" aria-label="Position de lecture" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(pos)} tabIndex={0}
        onPointerDown={chercher} style={{ flex: 1, height: 22, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
        <div style={{ position: 'relative', width: '100%', height: 3, borderRadius: 2, background: fond }}>
          <div style={{ position: 'absolute', inset: 0, width: `${total ? (pos / total) * 100 : 0}%`, borderRadius: 2, background: encre }} />
          <div style={{ position: 'absolute', top: -4.5, left: `calc(${total ? (pos / total) * 100 : 0}% - 6px)`, width: 12, height: 12, borderRadius: 6, background: encre }} />
        </div>
      </div>
      <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', minWidth: 32, textAlign: 'right' }}>{duree(enLecture || pos ? pos : total)}</span>
    </span>
  )
}

/** Une pièce jointe affichée dans une bulle de message. */
export function AffichagePiece({ p, moi }: { p: PieceMessage; moi: boolean }) {
  const url = useUrl(p.ref)
  const [grand, setGrand] = useState(false)
  if (p.type.startsWith('audio/') || p.vocal) {
    return (
      <span style={{ display: 'block' }}>
        <LecteurAudio src={url} dureeConnue={p.duree} sombre={moi} />
        {!p.vocal && <span style={{ display: 'block', marginTop: 4, fontSize: 11.5, opacity: 0.8 }}>{p.nom}</span>}
      </span>
    )
  }
  if (p.type.startsWith('image/')) {
    return (
      <>
        <button type="button" onClick={() => setGrand(true)} aria-label={`Agrandir la photo ${p.nom}`} style={{ display: 'block', padding: 0, border: 0, background: 'none', cursor: 'zoom-in' }}>
          {url ? <img src={url} alt="" style={{ display: 'block', maxWidth: '100%', maxHeight: 260, borderRadius: 10, objectFit: 'cover' }} /> : <span style={{ display: 'block', width: 180, height: 120, borderRadius: 10, background: 'rgba(0,0,0,0.06)' }} />}
        </button>
        {grand && url && (
          <div role="dialog" aria-label="Photo" onClick={() => setGrand(false)} style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(20,12,10,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <img src={url} alt={p.nom} style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 8 }} />
            <button type="button" aria-label="Fermer" style={{ position: 'absolute', top: 'calc(env(safe-area-inset-top) + 14px)', right: 14, width: 40, height: 40, borderRadius: 20, border: 0, background: 'rgba(255,240,220,0.15)', color: '#fff', fontSize: 22 }}>×</button>
          </div>
        )}
      </>
    )
  }
  const pdf = p.type === 'application/pdf'
  return (
    <a href={url ?? undefined} target="_blank" rel="noreferrer" download={pdf ? undefined : p.nom}
      style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 190, color: 'inherit', textDecoration: 'none', opacity: url ? 1 : 0.6 }}>
      <span aria-hidden="true" style={{ width: 36, height: 44, flexShrink: 0, borderRadius: 5, background: moi ? 'rgba(255,240,220,0.18)' : '#EFE3D3', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 6, fontSize: 9.5, fontWeight: 700, letterSpacing: '.06em' }}>
        {pdf ? 'PDF' : (p.nom.split('.').pop() ?? 'DOC').slice(0, 4).toUpperCase()}
      </span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{p.nom}</span>
        <span style={{ fontSize: 12, opacity: 0.8 }}>{taille(p.taille)} · {pdf ? 'Ouvrir' : 'Télécharger'}</span>
      </span>
    </a>
  )
}

/** Enregistrement d'un message vocal avec le micro de l'appareil. */
export function useEnregistreur() {
  const [etat, setEtat] = useState<'inactif' | 'enregistrement' | 'erreur'>('inactif')
  const [secondes, setSecondes] = useState(0)
  const [erreur, setErreur] = useState<string | null>(null)
  const rec = useRef<MediaRecorder | null>(null)
  const morceaux = useRef<Blob[]>([])
  const debut = useRef(0)
  const minuterie = useRef<number | undefined>(undefined)
  const fini = useRef<((b: { blob: Blob; duree: number } | null) => void) | null>(null)

  const arreterFlux = () => { rec.current?.stream.getTracks().forEach((t) => t.stop()); window.clearInterval(minuterie.current) }
  useEffect(() => () => arreterFlux(), [])

  const demarrer = async () => {
    setErreur(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setEtat('erreur'); setErreur('L’enregistrement vocal n’est pas disponible sur ce navigateur.'); return }
    try {
      const flux = await navigator.mediaDevices.getUserMedia({ audio: true })
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported?.(t))
      const r = new MediaRecorder(flux, type ? { mimeType: type } : undefined)
      morceaux.current = []
      r.ondataavailable = (e) => { if (e.data.size) morceaux.current.push(e.data) }
      r.onstop = () => {
        const d = (Date.now() - debut.current) / 1000
        const blob = new Blob(morceaux.current, { type: (r.mimeType || 'audio/webm').split(';')[0] })
        fini.current?.(blob.size ? { blob, duree: d } : null); fini.current = null
      }
      rec.current = r; debut.current = Date.now(); setSecondes(0)
      r.start(250); setEtat('enregistrement')
      minuterie.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - debut.current) / 1000); setSecondes(s)
        if (s >= 300) void terminer() // 5 minutes au maximum
      }, 250)
    } catch {
      setEtat('erreur'); setErreur('Le micro n’est pas autorisé. Autorisez-le dans les réglages du navigateur pour enregistrer un message vocal.')
    }
  }
  const terminer = () => new Promise<{ blob: Blob; duree: number } | null>((ok) => {
    if (!rec.current || rec.current.state === 'inactive') { ok(null); return }
    fini.current = ok; rec.current.stop(); arreterFlux(); setEtat('inactif')
  })
  const annuler = () => { fini.current = null; if (rec.current && rec.current.state !== 'inactive') { rec.current.onstop = null; rec.current.stop() } arreterFlux(); setEtat('inactif') }
  return { etat, secondes, erreur, demarrer, terminer, annuler, effacerErreur: () => { setErreur(null); setEtat('inactif') } }
}
