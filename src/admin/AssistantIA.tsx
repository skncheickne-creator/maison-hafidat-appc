// Assistant de rédaction de l'administration : un petit bouton à côté d'un champ de texte.
// Il propose une version (corrigée, reformulée, plus chaleureuse…) dans un aperçu ; rien n'est remplacé, envoyé
// ni publié sans que l'administration choisisse « Utiliser ce texte ».
// Le texte part au serveur (fonction « automatisations »), qui interroge le modèle d'IA avec la clé gardée dans
// Supabase. Les adresses e-mail et numéros de téléphone sont masqués avant l'envoi.

import { useEffect, useRef, useState } from 'react'
import { MODE_REEL } from '../auth/local'
import { supabase } from '../auth/client'

export type ActionIA = 'corriger' | 'reformuler' | 'raccourcir' | 'developper' | 'chaleureux' | 'professionnel' | 'ferme' | 'simplifier' | 'rediger' | 'libre'
export const ACTIONS: [ActionIA, string][] = [
  ['corriger', 'Corriger les fautes'], ['reformuler', 'Reformuler'], ['raccourcir', 'Raccourcir'], ['developper', 'Développer'],
  ['chaleureux', 'Plus chaleureux'], ['professionnel', 'Plus professionnel'], ['ferme', 'Plus ferme, avec respect'], ['simplifier', 'Simplifier le vocabulaire'],
]

const masquer = (t: string) => t
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[adresse e-mail]')
  .replace(/(?:\+|00)?\d[\d .-]{7,}\d/g, '[numéro de téléphone]')

async function demander(action: ActionIA, texte: string, consigne: string, contexte: string): Promise<{ ok: true; texte: string } | { ok: false; message: string }> {
  if (!MODE_REEL) return { ok: false, message: 'Démonstration : l’assistant fonctionnera dans l’application réelle, une fois la clé du service d’IA enregistrée dans Supabase.' }
  const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'rediger', type: action, texte: masquer(texte), consigne: masquer(consigne), contexte } })
  if (error) {
    let code = ''
    try { code = (await (error as { context?: Response }).context?.clone().json())?.erreur ?? '' } catch { /* réponse illisible */ }
    if (code === 'cle-ia') return { ok: false, message: 'L’assistant n’est pas encore activé : la clé du service d’IA n’est pas enregistrée dans Supabase.' }
    if (code === 'reserve-admin') return { ok: false, message: 'L’assistant est réservé à l’administration.' }
    return { ok: false, message: 'L’assistant n’a pas répondu. Réessayez dans un instant.' }
  }
  const t = (data as { texte?: string })?.texte?.trim()
  return t ? { ok: true, texte: t } : { ok: false, message: 'Aucune proposition reçue. Réessayez.' }
}

export function BoutonIA({ valeur, onChange, contexte = '', court = false, versLeHaut = false }: { valeur: string; onChange: (v: string) => void; contexte?: string; court?: boolean; versLeHaut?: boolean }) {
  const [ouvert, setOuvert] = useState(false)
  const [consigne, setConsigne] = useState('')
  const [idees, setIdees] = useState('')
  const [derniere, setDerniere] = useState<{ action: ActionIA; consigne: string } | null>(null)
  const [proposition, setProposition] = useState<string | null>(null)
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const boite = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ouvert) return
    const f = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false) }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) }
  }, [ouvert])

  const lancer = async (action: ActionIA, c = '') => {
    const source = action === 'rediger' ? '' : valeur
    if (action !== 'rediger' && !valeur.trim()) return setErreur('Écrivez d’abord un texte, ou choisissez « Rédiger à partir d’idées ».')
    setErreur(null); setAttente(true); setDerniere({ action, consigne: c })
    const r = await demander(action, source, c, contexte + (court ? ' Texte court (titre ou phrase unique).' : ''))
    setAttente(false)
    if (r.ok) setProposition(r.texte); else setErreur(r.message)
  }

  return (
    <div ref={boite} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="ia-bouton" aria-expanded={ouvert} aria-label="Assistant de rédaction" title="Assistant de rédaction" onClick={() => setOuvert(!ouvert)}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z" /><path d="M18.5 15.5l.8 2 .2.2 2 .8-2 .8-.2.2-.8 2-.8-2-.2-.2-2-.8 2-.8.2-.2z" /></svg>
        Assistant
      </button>
      {ouvert && (
        <div role="dialog" aria-label="Assistant de rédaction" className="ia-panneau" style={versLeHaut ? { top: 'auto', bottom: 'calc(100% + 6px)' } : undefined}>
          {proposition === null ? (
            <>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>Améliorer le texte</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {ACTIONS.map(([k, l]) => <button key={k} type="button" className="a-filtre" disabled={attente} onClick={() => void lancer(k)}>{l}</button>)}
              </div>
              <p style={{ margin: '12px 0 0', fontWeight: 700, fontSize: 13.5 }}>Rédiger à partir de quelques idées</p>
              <textarea aria-label="Idées à développer" rows={2} value={idees} onChange={(e) => setIdees(e.target.value)} placeholder="Ex. : cercle des élèves samedi 10 h, en ligne, rappeler d’apporter son mushaf" className="ia-champ" />
              <button type="button" className="a-btn-discret a-petit" disabled={attente || !idees.trim()} onClick={() => void lancer('rediger', idees)}>Rédiger</button>
              <p style={{ margin: '12px 0 0', fontWeight: 700, fontSize: 13.5 }}>Demande personnalisée</p>
              <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <input aria-label="Demande personnalisée" value={consigne} onChange={(e) => setConsigne(e.target.value)} placeholder="Ex. : ajoute une invocation à la fin" className="ia-champ" style={{ marginTop: 0, flex: 1 }} onKeyDown={(e) => { if (e.key === 'Enter' && consigne.trim()) { e.preventDefault(); void lancer('libre', consigne) } }} />
                <button type="button" className="a-btn-discret a-petit" disabled={attente || !consigne.trim()} onClick={() => void lancer('libre', consigne)}>Envoyer</button>
              </div>
              {attente && <p role="status" className="discret" style={{ margin: '10px 0 0', fontSize: 13 }}>Rédaction en cours…</p>}
              {erreur && <p role="alert" style={{ margin: '10px 0 0', fontSize: 13, color: '#8A2A22' }}>{erreur}</p>}
              <p className="discret" style={{ margin: '10px 0 0', fontSize: 11.5 }}>Rien n’est remplacé ni envoyé sans votre accord. Évitez d’écrire des informations personnelles sensibles.</p>
            </>
          ) : (
            <>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>Proposition</p>
              <textarea aria-label="Texte proposé" rows={Math.min(12, Math.max(4, proposition.split('\n').length + 2))} value={proposition} onChange={(e) => setProposition(e.target.value)} className="ia-champ" />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                <button type="button" className="a-btn a-petit" onClick={() => { onChange(proposition); setProposition(null); setOuvert(false) }}>Utiliser ce texte</button>
                <button type="button" className="a-btn-discret a-petit" disabled={attente} onClick={() => derniere && void lancer(derniere.action, derniere.consigne)}>{attente ? 'Rédaction…' : 'Autre proposition'}</button>
                <button type="button" className="a-btn-discret a-petit" onClick={() => { setProposition(null); setOuvert(false) }}>Garder mon texte</button>
              </div>
              <p className="discret" style={{ margin: '8px 0 0', fontSize: 11.5 }}>Vous pouvez modifier la proposition avant de l’utiliser.</p>
              {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: '#8A2A22' }}>{erreur}</p>}
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Libellé de champ suivi du bouton de l'assistant, aligné à droite. */
export function LibelleIA({ libelle, valeur, onChange, contexte, court }: { libelle: string; valeur: string; onChange: (v: string) => void; contexte?: string; court?: boolean }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span>{libelle}</span>
      <BoutonIA valeur={valeur} onChange={onChange} contexte={contexte} court={court} />
    </span>
  )
}
