// Assistant de rédaction de l'administration, gratuit : il prépare une demande pour ChatGPT (abonnement Plus de
// l'institut), l'administration la relit, l'ouvre dans ChatGPT ou la copie, puis colle la réponse ici.
// Aucun service payant n'est appelé par l'application et rien ne part sans un clic de l'administration.
// Les adresses e-mail et numéros de téléphone sont masqués dans la demande ; elle reste modifiable avant l'envoi.

import { useEffect, useRef, useState } from 'react'

export type ActionIA = 'corriger' | 'reformuler' | 'raccourcir' | 'developper' | 'chaleureux' | 'professionnel' | 'ferme' | 'simplifier' | 'rediger' | 'libre'
export const ACTIONS: [ActionIA, string][] = [
  ['corriger', 'Corriger les fautes'], ['reformuler', 'Reformuler'], ['raccourcir', 'Raccourcir'], ['developper', 'Développer'],
  ['chaleureux', 'Plus chaleureux'], ['professionnel', 'Plus professionnel'], ['ferme', 'Plus ferme, avec respect'], ['simplifier', 'Simplifier le vocabulaire'],
]
const CONSIGNES: Record<ActionIA, string> = {
  corriger: 'Corrige uniquement l’orthographe, la grammaire et la ponctuation, sans changer le sens ni le ton.',
  reformuler: 'Reformule ce texte de façon plus claire et plus fluide, en gardant le sens.',
  raccourcir: 'Raccourcis ce texte en gardant l’essentiel.',
  developper: 'Développe un peu ce texte, avec des phrases complètes et naturelles, sans inventer d’informations.',
  chaleureux: 'Rends ce texte plus chaleureux et bienveillant.',
  professionnel: 'Rends ce texte plus professionnel et soigné.',
  ferme: 'Rends ce texte plus ferme et clair, tout en restant respectueux et bienveillant.',
  simplifier: 'Simplifie le vocabulaire pour qu’il soit compris facilement.',
  rediger: 'Rédige un texte à partir des idées suivantes.',
  libre: '',
}

export const masquer = (t: string) => t
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[adresse e-mail]')
  .replace(/(?:\+|00)?\d[\d .-]{7,}\d/g, '[numéro de téléphone]')

/** Demande complète, prête à coller dans ChatGPT. */
export function preparerDemande(action: ActionIA, texte: string, consigne: string, contexte: string): string {
  const cadre = 'Tu aides l’administration de Maison Hafidat, un institut d’apprentissage du Coran pour femmes. Écris en français, avec un ton respectueux, clair et bienveillant, sans emojis.'
  const quoi = action === 'libre' ? consigne : action === 'rediger' ? CONSIGNES.rediger : CONSIGNES[action]
  const ctx = contexte ? `\nContexte : ${contexte}` : ''
  const corps = action === 'rediger' ? `\n\nIdées :\n${masquer(consigne)}` : `\n\nTexte :\n"""\n${masquer(texte)}\n"""`
  return `${cadre}${ctx}\n\n${quoi}${corps}\n\nRéponds uniquement avec le texte final, sans commentaire ni guillemets.`
}
const LIMITE_LIEN = 1800

export function BoutonIA({ valeur, onChange, contexte = '', court = false, versLeHaut = false }: { valeur: string; onChange: (v: string) => void; contexte?: string; court?: boolean; versLeHaut?: boolean }) {
  const [ouvert, setOuvert] = useState(false)
  const [consigne, setConsigne] = useState('')
  const [idees, setIdees] = useState('')
  const [demande, setDemande] = useState<string | null>(null)
  const [reponse, setReponse] = useState('')
  const [info, setInfo] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const boite = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ouvert) return
    const f = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false) }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) }
  }, [ouvert])
  const fermer = () => { setDemande(null); setReponse(''); setInfo(null); setErreur(null); setOuvert(false) }

  const preparer = (action: ActionIA, c = '') => {
    if (action !== 'rediger' && !valeur.trim()) return setErreur('Écrivez d’abord un texte, ou choisissez « Rédiger à partir d’idées ».')
    setErreur(null); setInfo(null); setReponse('')
    setDemande(preparerDemande(action, valeur, c, contexte + (court ? ' Texte court (titre ou phrase unique).' : '')))
  }
  const copier = async (d: string) => { try { await navigator.clipboard.writeText(d); return true } catch { return false } }
  const ouvrirChatGPT = async () => {
    if (!demande) return
    const copie = await copier(demande)
    const url = demande.length <= LIMITE_LIEN ? `https://chatgpt.com/?q=${encodeURIComponent(demande)}` : 'https://chatgpt.com/'
    window.open(url, '_blank', 'noopener,noreferrer')
    setInfo(demande.length <= LIMITE_LIEN
      ? `ChatGPT s’ouvre avec la demande.${copie ? ' Si elle n’apparaît pas, collez-la : elle est copiée.' : ''} Copiez ensuite sa réponse et collez-la ci-dessous.`
      : `${copie ? 'La demande est copiée : collez-la dans ChatGPT.' : 'Copiez la demande ci-dessus puis collez-la dans ChatGPT.'} Copiez ensuite sa réponse et collez-la ci-dessous.`)
  }

  return (
    <div ref={boite} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="ia-bouton" aria-expanded={ouvert} aria-label="Assistant de rédaction" title="Assistant de rédaction (ChatGPT)" onClick={() => setOuvert(!ouvert)}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z" /><path d="M18.5 15.5l.8 2 .2.2 2 .8-2 .8-.2.2-.8 2-.8-2-.2-.2-2-.8 2-.8.2-.2z" /></svg>
        Assistant
      </button>
      {ouvert && (
        <div role="dialog" aria-label="Assistant de rédaction" className="ia-panneau" style={versLeHaut ? { top: 'auto', bottom: 'calc(100% + 6px)' } : undefined}>
          {demande === null ? (
            <>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>Améliorer le texte</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {ACTIONS.map(([k, l]) => <button key={k} type="button" className="a-filtre" onClick={() => preparer(k)}>{l}</button>)}
              </div>
              <p style={{ margin: '12px 0 0', fontWeight: 700, fontSize: 13.5 }}>Rédiger à partir de quelques idées</p>
              <textarea aria-label="Idées à développer" rows={2} value={idees} onChange={(e) => setIdees(e.target.value)} placeholder="Ex. : cercle des élèves samedi 10 h, en ligne, rappeler d’apporter son mushaf" className="ia-champ" />
              <button type="button" className="a-btn-discret a-petit" disabled={!idees.trim()} onClick={() => preparer('rediger', idees)}>Préparer</button>
              <p style={{ margin: '12px 0 0', fontWeight: 700, fontSize: 13.5 }}>Demande personnalisée</p>
              <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <input aria-label="Demande personnalisée" value={consigne} onChange={(e) => setConsigne(e.target.value)} placeholder="Ex. : ajoute une invocation à la fin" className="ia-champ" style={{ marginTop: 0, flex: 1 }} onKeyDown={(e) => { if (e.key === 'Enter' && consigne.trim()) { e.preventDefault(); preparer('libre', consigne) } }} />
                <button type="button" className="a-btn-discret a-petit" disabled={!consigne.trim()} onClick={() => preparer('libre', consigne)}>Préparer</button>
              </div>
              {erreur && <p role="alert" style={{ margin: '10px 0 0', fontSize: 13, color: '#8A2A22' }}>{erreur}</p>}
              <p className="discret" style={{ margin: '10px 0 0', fontSize: 11.5 }}>Fonctionne avec votre compte ChatGPT, sans frais pour l’application. Vous relisez la demande avant de l’envoyer ; rien n’est remplacé sans votre accord.</p>
            </>
          ) : (
            <>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>1. Demande pour ChatGPT</p>
              <textarea aria-label="Demande pour ChatGPT" rows={6} value={demande} onChange={(e) => setDemande(e.target.value)} className="ia-champ" style={{ fontSize: 12.5 }} />
              <p className="discret" style={{ margin: '4px 0 0', fontSize: 11.5 }}>E-mails et téléphones sont masqués. Retirez tout nom ou détail personnel que vous ne souhaitez pas transmettre.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                <button type="button" className="a-btn a-petit" onClick={() => void ouvrirChatGPT()}>Ouvrir dans ChatGPT</button>
                <button type="button" className="a-btn-discret a-petit" onClick={async () => setInfo((await copier(demande)) ? 'Demande copiée. Collez-la dans ChatGPT, puis collez sa réponse ci-dessous.' : 'La copie automatique n’est pas possible ici : sélectionnez la demande et copiez-la.')}>Copier la demande</button>
              </div>
              {info && <p role="status" style={{ margin: '8px 0 0', fontSize: 12.5 }}>{info}</p>}
              <p style={{ margin: '12px 0 0', fontWeight: 700, fontSize: 13.5 }}>2. Réponse de ChatGPT</p>
              <textarea aria-label="Réponse de ChatGPT" rows={Math.min(12, Math.max(4, reponse.split('\n').length + 1))} value={reponse} onChange={(e) => setReponse(e.target.value)} placeholder="Collez ici le texte proposé par ChatGPT" className="ia-champ" />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                <button type="button" className="a-btn a-petit" disabled={!reponse.trim()} onClick={() => { onChange(reponse.trim()); fermer() }}>Utiliser ce texte</button>
                <button type="button" className="a-btn-discret a-petit" onClick={() => { setDemande(null); setInfo(null) }}>Autre demande</button>
                <button type="button" className="a-btn-discret a-petit" onClick={fermer}>Garder mon texte</button>
              </div>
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
