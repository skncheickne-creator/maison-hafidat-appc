// Supports pédagogiques des tâches hors Coran (Nourania, exercice pratique, catégories personnelles).
// - Fichier (PDF ou image) : rangé dans le dossier privé de l'élève (« devoir/<élève>/ » : lisible par elle, son
//   enseignante et l'administration, comme les pièces des devoirs). Aucun nouveau stockage n'est créé.
// - Lien externe : simple adresse.
// - Ressource de l'institut : renvoi vers la ressource existante, jamais recopiée.
// Le document s'ouvre à part (l'application reste en plein écran sur iPhone).

import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { moiId } from '../auth/session'
import { ouvrirAPart } from '../commun/modeAutonome'
import { dossierDevoir } from '../devoirs/store'
import { enregistrerFichier, supprimerFichier, urlDe } from '../ressources/fichiers'
import { lireBibliotheque, triees, useBibliotheque, visiblePour } from '../ressources/store'
import type { Support } from './moteur'

/** Taille maximale d'un support joint au programme (le stockage gratuit est partagé par tout l'institut). */
export const LIMITE_SUPPORT = 10 * 1024 * 1024

const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
export const IconeSupport = ({ type, taille = 18 }: { type: Support['type']; taille?: number }) => type === 'lien'
  ? <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
  : type === 'ressource'
    ? <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait}><path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5z" /><path d="M5 17a2.5 2.5 0 0 1 2.5-2.5H17M9 8.5h4.5" /></svg>
    : <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait}><path d="M14 3.5H7.5A2 2 0 0 0 5.5 5.5v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z" /><path d="M14 3.5V8h4.5M9 13h6M9 16.5h4" /></svg>

const LIBELLE_OUVRIR: Record<Support['type'], string> = { fichier: 'Ouvrir le document', lien: 'Ouvrir le lien', ressource: 'Voir la ressource' }

/** Ouvre un support : ressource dans la bibliothèque (élève), sinon dans une fenêtre à part. */
export async function ouvrirSupport(s: Support, naviguer: (to: string) => void, espaceEleve: boolean): Promise<boolean> {
  if (s.type === 'ressource') {
    if (espaceEleve) { naviguer(`/eleve/ressources/${s.ref}`); return true }
    const r = lireBibliotheque().ressources.find((x) => x.id === s.ref)
    const f = r?.contenu.fichiers[0]
    if (!f) return false
    const fen = window.open('', '_blank')
    const url = await urlDe(f.ref).catch(() => null)
    if (!url) { fen?.close(); return false }
    ouvrirAPart(url, fen); return true
  }
  if (s.type === 'lien') { ouvrirAPart(s.ref); return true }
  const fen = window.open('', '_blank')
  const url = await urlDe(s.ref).catch(() => null)
  if (!url) { fen?.close(); return false }
  ouvrirAPart(url, fen); return true
}

/** Bouton discret « Ouvrir le document », sous une tâche du jour. */
export function BoutonSupport({ s }: { s: Support }) {
  const naviguer = useNavigate()
  const eleve = useLocation().pathname.startsWith('/eleve')
  const [etat, setEtat] = useState<'' | 'ouverture' | 'erreur'>('')
  return (
    <span style={{ display: 'grid', gap: 4, justifyItems: 'start' }}>
      <button type="button" className="support-tache" disabled={etat === 'ouverture'} aria-label={`${LIBELLE_OUVRIR[s.type]} : ${s.nom}`}
        onClick={async (e) => { e.stopPropagation(); setEtat('ouverture'); const ok = await ouvrirSupport(s, naviguer, eleve); setEtat(ok ? '' : 'erreur') }}>
        <IconeSupport type={s.type} taille={16} />
        <span className="support-tache-nom">{etat === 'ouverture' ? 'Ouverture…' : s.nom}</span>
      </button>
      {etat === 'erreur' && <span role="alert" style={{ fontSize: 12.5, color: '#8A2A22' }}>Le document n’a pas pu être ouvert. Réessaie dans un instant.</span>}
    </span>
  )
}

const lienDiscret = { border: 0, background: 'none', padding: '8px 0', color: 'var(--bordeaux)', fontSize: 14, fontWeight: 700, textAlign: 'left' as const }
const champ = { width: '100%', height: 44, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 12px', font: '16px var(--texte)', color: 'var(--encre)', minWidth: 0 } as const

/** Choix d'un support (facultatif), dévoilé seulement quand l'élève le demande. */
export function ChoixSupport({ valeur, onChange }: { valeur?: Support; onChange: (s?: Support) => void }) {
  const [mode, setMode] = useState<null | 'menu' | 'lien' | 'ressource'>(null)
  const [adresse, setAdresse] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const fichier = useRef<HTMLInputElement>(null)
  const envoyeIci = useRef<string | null>(null) // fichier envoyé pendant cette modification : retiré du stockage s'il est remplacé
  const moi = moiId('maryam')
  const ressources = triees(useBibliotheque().ressources.filter((r) => visiblePour(r, moi)))

  const retirer = () => { if (valeur?.type === 'fichier' && envoyeIci.current === valeur.ref) supprimerFichier(valeur.ref).catch(() => {}); envoyeIci.current = null; onChange(undefined) }
  const choisirFichier = async (f: File) => {
    setErreur(null)
    if (!/^(application\/pdf|image\/)/.test(f.type)) { setErreur('Choisis un PDF ou une image.'); return }
    if (f.size > LIMITE_SUPPORT) { setErreur('Fichier trop lourd : 10 Mo au maximum. Tu peux plutôt joindre un lien.'); return }
    setEnvoi(true)
    try {
      const ref = await enregistrerFichier(f, dossierDevoir(moi))
      if (valeur?.type === 'fichier' && envoyeIci.current === valeur.ref) supprimerFichier(valeur.ref).catch(() => {})
      envoyeIci.current = ref
      onChange({ type: 'fichier', ref, nom: f.name, mime: f.type }); setMode(null)
    } catch (e) { setErreur((e as Error).message || 'L’envoi a échoué. Réessaie.') }
    setEnvoi(false)
  }

  if (valeur) return (
    <div className="support-choisi">
      <span aria-hidden="true" className="support-choisi-ic"><IconeSupport type={valeur.type} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{valeur.nom}</span>
        <span className="discret" style={{ fontSize: 12 }}>{valeur.type === 'fichier' ? (valeur.mime?.startsWith('image/') ? 'Image' : 'Document PDF') : valeur.type === 'lien' ? 'Lien externe' : 'Ressource de Maison Hafidat'}</span>
      </span>
      <button type="button" onClick={retirer} style={{ ...lienDiscret, padding: 0, fontSize: 12.5, color: '#B3261E', fontWeight: 400 }}>Retirer</button>
    </div>
  )

  return (
    <div>
      <input ref={fichier} type="file" accept="application/pdf,image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) choisirFichier(f) }} />
      {mode === null && <button type="button" onClick={() => setMode('menu')} style={lienDiscret}>+ Joindre un support</button>}
      {mode === 'menu' && (
        <div className="support-options" role="group" aria-label="Type de support">
          <button type="button" onClick={() => fichier.current?.click()} disabled={envoi}><IconeSupport type="fichier" /><span>{envoi ? 'Envoi…' : 'PDF ou photo'}</span></button>
          <button type="button" onClick={() => setMode('lien')}><IconeSupport type="lien" /><span>Lien</span></button>
          {ressources.length > 0 && <button type="button" onClick={() => setMode('ressource')}><IconeSupport type="ressource" /><span>Ressource</span></button>}
        </div>
      )}
      {mode === 'lien' && (
        <form onSubmit={(e) => {
          e.preventDefault()
          const u = adresse.trim(); const url = /^https?:\/\//i.test(u) ? u : 'https://' + u
          try { const h = new URL(url); onChange({ type: 'lien', ref: url, nom: h.hostname.replace(/^www\./, '') }); setMode(null); setAdresse('') } catch { setErreur('Adresse invalide.') }
        }} style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="https://…" aria-label="Adresse du lien" style={champ} />
          <button type="submit" className="bouton" disabled={!adresse.trim()} style={{ height: 44, borderRadius: 10, padding: '0 16px', fontSize: 14, flexShrink: 0 }}>Joindre</button>
        </form>
      )}
      {mode === 'ressource' && (
        <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0, maxHeight: 240, overflowY: 'auto' }}>
          {ressources.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => { onChange({ type: 'ressource', ref: r.id, nom: r.titre }); setMode(null) }}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, border: 0, borderBottom: '1px solid var(--sable)', background: 'none', padding: '11px 0', textAlign: 'left', color: 'var(--encre)' }}>
                <span style={{ color: 'var(--encre-douce)' }}><IconeSupport type="ressource" /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 18, fontWeight: 600, lineHeight: 1.2 }}>{r.titre}</span>
                  <span className="discret" style={{ fontSize: 12 }}>{r.categorie}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {mode && <button type="button" onClick={() => { setMode(mode === 'menu' ? null : 'menu'); setErreur(null) }} style={{ ...lienDiscret, fontWeight: 400, fontSize: 13, color: 'var(--encre-douce)' }}>{mode === 'menu' ? 'Annuler' : 'Retour'}</button>}
      {erreur && <p role="alert" style={{ margin: '4px 0 0', fontSize: 12.5, color: '#B3261E' }}>{erreur}</p>}
    </div>
  )
}
