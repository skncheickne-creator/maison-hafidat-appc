// Ajout de pièces (documents, images, audios importés ou enregistrés) pour les devoirs, les réponses et les corrections.

import { useRef, useState } from 'react'
import type { PieceMessage } from '../donnees/messagerie'
import { AffichagePiece, LIMITE_PIECE, duree, useEnregistreur } from '../commun/PiecesMessage'
import { enregistrerFichier, supprimerFichier } from '../ressources/fichiers'

export function ListePieces({ pieces, retirer, sombre }: { pieces: PieceMessage[]; retirer?: (ref: string) => void; sombre?: boolean }) {
  if (!pieces.length) return null
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
      {pieces.map((p) => (
        <li key={p.ref} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10, background: sombre ? 'var(--bordeaux)' : '#EFE3D3', color: sombre ? 'var(--beige)' : 'var(--encre)' }}>
          <div style={{ flex: 1, minWidth: 0 }}><AffichagePiece p={p} moi={!!sombre} /></div>
          {retirer && <button type="button" aria-label={`Retirer ${p.nom}`} onClick={() => retirer(p.ref)} style={{ border: 0, background: 'none', color: 'inherit', fontSize: 20, cursor: 'pointer', padding: '0 4px' }}>×</button>}
        </li>
      ))}
    </ul>
  )
}

/** Boutons « Joindre un fichier » et « Enregistrer un audio », avec la liste des pièces ajoutées. */
export function AjoutPieces({ pieces, setPieces, dossier, audio = true }: { pieces: PieceMessage[]; setPieces: (p: PieceMessage[]) => void; dossier: string; audio?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const micro = useEnregistreur()
  const [envoi, setEnvoi] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const ajouter = async (blob: Blob, nom: string, extra: Partial<PieceMessage> = {}) => {
    if (blob.size > LIMITE_PIECE) return setErreur('Ce fichier dépasse 25 Mo.')
    setErreur(null); setEnvoi(extra.vocal ? 'Envoi de l’enregistrement…' : `Envoi de « ${nom} »…`)
    try {
      const ref = await enregistrerFichier(new File([blob], nom, { type: blob.type }), dossier)
      setPieces([...pieces, { ref, nom, type: blob.type || 'application/octet-stream', taille: blob.size, ...extra }])
    } catch (e) { setErreur((e as Error).message || 'L’envoi a échoué.') }
    setEnvoi(null)
  }
  const finir = async () => {
    const r = await micro.terminer(); if (!r || r.duree < 0.8) return
    const ext = r.blob.type.includes('mp4') ? 'm4a' : r.blob.type.includes('ogg') ? 'ogg' : 'webm'
    await ajouter(r.blob, `enregistrement.${ext}`, { vocal: true, duree: Math.round(r.duree) })
  }
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <ListePieces pieces={pieces} retirer={(ref) => { void supprimerFichier(ref); setPieces(pieces.filter((p) => p.ref !== ref)) }} />
      {micro.etat === 'enregistrement' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 10, border: '1px solid var(--sable-fonce)' }} aria-live="polite">
          <span className="mh-pulse" aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: '#B3261E' }} />
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{duree(micro.secondes)}</span>
          <span className="discret" style={{ flex: 1, fontSize: 13 }}>Enregistrement…</span>
          <button type="button" className="a-btn-discret a-petit" onClick={micro.annuler}>Annuler</button>
          <button type="button" className="a-btn a-petit" onClick={() => void finir()}>Terminer</button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="a-btn-contour a-petit" disabled={!!envoi} onClick={() => input.current?.click()}>Joindre un document</button>
          {audio && <button type="button" className="a-btn-contour a-petit" disabled={!!envoi} onClick={() => void micro.demarrer()}>Enregistrer un audio</button>}
          <input ref={input} type="file" hidden accept="application/pdf,image/*,audio/*,.doc,.docx,.ppt,.pptx,.txt"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ajouter(f, f.name) }} />
        </div>
      )}
      {(envoi || erreur || micro.erreur) && <p role={erreur || micro.erreur ? 'alert' : 'status'} style={{ margin: 0, fontSize: 12.5, color: erreur || micro.erreur ? '#8A2A22' : 'var(--encre-douce)' }}>{erreur ?? micro.erreur ?? envoi}</p>}
    </div>
  )
}

export function ListeLiens({ liens }: { liens: string[] }) {
  if (!liens.length) return null
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {liens.map((l) => (
        <a key={l} href={l} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--bordeaux)', fontWeight: 700, overflowWrap: 'anywhere' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
          {l.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}
        </a>
      ))}
    </div>
  )
}
