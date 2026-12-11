import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Retour } from './Icones'
import type { Conversation, Message } from '../donnees/messagerie'

const Pastille = ({ initiales, taille = 44 }: { initiales: string; taille?: number }) => (
  <span aria-hidden="true" style={{ width: taille, height: taille, borderRadius: taille / 2, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: initiales.length > 1 ? 15 : 16, fontWeight: 600, flexShrink: 0 }}>{initiales}</span>
)

const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--bordeaux)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
)

// Liste des conversations, avec des onglets optionnels (ex. Enseignantes / Élèves).
export function ListeMessagerie({ conversations, onglets, base }: { conversations: Conversation[]; onglets?: { cle: string; nom: string }[]; base: string }) {
  const [params, setParams] = useSearchParams()
  const actif = params.get('onglet') ?? onglets?.[0]?.cle
  const liste = onglets ? conversations.filter((c) => c.groupe === actif) : conversations

  return (
    <div className="ecran">
      <h1 className="titre-page" style={{ color: 'var(--bordeaux)' }}>Messagerie</h1>

      {onglets && (
        <div role="tablist" aria-label="Conversations" style={{ marginTop: 16, display: 'grid', gridTemplateColumns: `repeat(${onglets.length}, minmax(0, 1fr))`, background: '#EBDAC3', borderRadius: 10, padding: 4 }}>
          {onglets.map((o) => {
            const nonLus = conversations.filter((c) => c.groupe === o.cle).reduce((n, c) => n + (c.nonLus ?? 0), 0)
            const estActif = o.cle === actif
            return (
              <button key={o.cle} role="tab" aria-selected={estActif} type="button" onClick={() => setParams({ onglet: o.cle }, { replace: true })}
                style={{ height: 40, border: 0, borderRadius: 8, background: estActif ? 'var(--beige-clair)' : 'transparent', color: estActif ? 'var(--bordeaux)' : 'var(--discret)', fontWeight: estActif ? 700 : 400, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {o.nom}
                {nonLus > 0 && <span style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 10.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{nonLus}</span>}
              </button>
            )
          })}
        </div>
      )}

      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
        {liste.map((c) => (
          <li key={c.id} style={{ borderBottom: '1px solid var(--sable)' }}>
            <Link to={`${base}/${c.id}`} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 0', textDecoration: 'none', color: 'var(--encre)' }}>
              <Pastille initiales={c.initiales} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>{c.nom}</span>
                <span style={{ display: 'block', marginTop: 3, fontSize: 14, color: c.nonLus ? 'var(--encre)' : 'var(--discret)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.apercu}</span>
              </span>
              {c.nonLus ? <span aria-label={`${c.nonLus} non lu`} style={{ width: 9, height: 9, borderRadius: 5, background: 'var(--bordeaux)' }} /> : null}
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Fil d’une conversation. En démonstration, les messages envoyés restent sur l’écran ;
// en phase 3, ils seront enregistrés et notifiés (texte, vocaux, images, documents).
export function Conversation({ conversations, base }: { conversations: Conversation[]; base: string }) {
  const { id } = useParams()
  const conv = conversations.find((c) => c.id === id)
  const [messages, setMessages] = useState<Message[]>(conv?.messages ?? [])
  const [texte, setTexte] = useState('')
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }) }, [messages.length])

  if (!conv) return <div className="ecran"><Link to={base}>Retour à la messagerie</Link></div>
  const lectureSeule = conv.id === 'equipe' && base.startsWith('/eleve')

  const envoyer = () => {
    if (!texte.trim()) return
    const d = new Date()
    setMessages([...messages, { de: 'moi', texte: texte.trim(), heure: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }])
    setTexte('')
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--beige)', borderBottom: '1px solid var(--sable)', padding: 'calc(env(safe-area-inset-top) + 12px) 16px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to={`${base}${conv.groupe ? `?onglet=${conv.groupe}` : ''}`} aria-label="Retour" style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)' }}><Retour /></Link>
        <Pastille initiales={conv.initiales} taille={38} />
        <p style={{ margin: 0, fontSize: 16, fontWeight: 700, flex: 1 }}>{conv.nom}</p>
      </header>

      <div style={{ flex: 1, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {messages.map((m, k) => (
          <div key={k} style={{ alignSelf: m.de === 'moi' ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
            <div style={{ background: m.de === 'moi' ? 'var(--bordeaux)' : 'var(--beige-clair)', color: m.de === 'moi' ? 'var(--beige)' : 'var(--encre)', border: m.de === 'moi' ? 'none' : '1px solid var(--sable)', borderRadius: 16, padding: '10px 14px', fontSize: 15, lineHeight: 1.45 }}>
              {m.vocal ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 160 }}>
                  <span style={{ width: 30, height: 30, borderRadius: 15, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 }}>▶</span>
                  <span style={{ flex: 1, height: 3, background: 'var(--sable-fonce)', borderRadius: 2 }} />
                  <span style={{ fontSize: 12 }}>{m.vocal}</span>
                </span>
              ) : m.texte}
            </div>
            <p className="discret" style={{ margin: '3px 6px 0', fontSize: 11, textAlign: m.de === 'moi' ? 'right' : 'left' }}>{m.heure}</p>
          </div>
        ))}
        <div ref={fin} />
      </div>

      {lectureSeule ? (
        <p className="discret" style={{ textAlign: 'center', fontSize: 12.5, padding: '12px 20px calc(env(safe-area-inset-bottom) + 16px)' }}>Messages d’information de l’institut.</p>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); envoyer() }}
          style={{ position: 'sticky', bottom: 0, background: 'var(--beige-clair)', borderTop: '1px solid var(--sable)', padding: '10px 12px calc(env(safe-area-inset-bottom) + 10px)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" aria-label="Joindre un fichier" style={{ width: 40, height: 40, borderRadius: 20, border: 0, background: 'transparent', color: 'var(--encre-douce)', fontSize: 22 }}>+</button>
          <label style={{ flex: 1 }}>
            <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Votre message</span>
            <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Écrire un message…"
              style={{ width: '100%', height: 42, borderRadius: 21, border: '1px solid var(--sable-fonce)', background: 'var(--beige)', padding: '0 16px', font: '16px var(--texte)', color: 'var(--encre)' }} />
          </label>
          {texte.trim() ? (
            <button type="submit" aria-label="Envoyer" style={{ width: 42, height: 42, borderRadius: 21, border: 0, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          ) : (
            <button type="button" aria-label="Enregistrer un message vocal" style={{ width: 42, height: 42, borderRadius: 21, border: 0, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            </button>
          )}
        </form>
      )}
    </div>
  )
}
