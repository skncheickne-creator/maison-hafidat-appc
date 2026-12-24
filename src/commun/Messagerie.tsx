import AvatarCompte from './AvatarCompte'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Retour } from './Icones'
import AvatarFemme from './AvatarFemme'
import { useAnnuaireReel, useMessagerie } from './messagerieStore'
import { useBureau } from './navigation'
import { MODE_REEL } from '../auth/local'
import type { Conversation as Conv, PieceMessage } from '../donnees/messagerie'
import { AffichagePiece, LIMITE_PIECE, duree, useEnregistreur } from './PiecesMessage'
import { enregistrerFichier } from '../ressources/fichiers'
import { BoutonIA } from '../admin/AssistantIA'
import type { Contact } from '../donnees/annuaire'

const Pastille = ({ initiales, taille = 44 }: { initiales: string; taille?: number }) => (
  <span aria-hidden="true" style={{ width: taille, height: taille, borderRadius: taille / 2, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: initiales.length > 1 ? 15 : 16, fontWeight: 600, flexShrink: 0 }}>{initiales}</span>
)
const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const IconeLoupe = () => <svg width="21" height="21" viewBox="0 0 24 24" {...trait}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
const IconeNouveau = () => <svg width="21" height="21" viewBox="0 0 24 24" {...trait}><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" /><path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z" /></svg>
/** Heure du dernier message : l'heure aujourd'hui, « Hier », le jour de la semaine, sinon la date. */
export function quandMessage(le: string | undefined, heure: string | undefined) {
  if (!le) return heure ?? ''
  const d = new Date(le), auj = new Date(); auj.setHours(0, 0, 0, 0)
  const jours = Math.round((auj.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000)
  if (jours <= 0) return heure ?? d.toTimeString().slice(0, 5)
  if (jours === 1) return 'Hier'
  if (jours < 7) return d.toLocaleDateString('fr-FR', { weekday: 'long' }).replace(/^./, (c) => c.toUpperCase())
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** Hauteur réellement visible (clavier ouvert compris) : l'en-tête et la zone d'écriture restent toujours à l'écran. */
function useZoneVisible() {
  const [z, setZ] = useState<{ h: number; haut: number } | null>(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const maj = () => setZ({ h: vv.height, haut: vv.offsetTop })
    maj(); vv.addEventListener('resize', maj); vv.addEventListener('scroll', maj)
    return () => { vv.removeEventListener('resize', maj); vv.removeEventListener('scroll', maj) }
  }, [])
  return z
}

const boutonIcone = { width: 40, height: 40, border: 0, background: 'none', color: 'var(--bordeaux)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 20 } as const

type Props = {
  espace: string
  conversations: Conv[]
  base: string
  onglets?: { cle: string; nom: string }[]
  annuaire?: Contact[]
  contactsDeDepart?: string[]
  lienContacts?: string
}

// Liste des conversations. Avec un annuaire (équipe), affiche « Mes contacts » pour démarrer une discussion,
// y compris sur un compte neuf sans aucun message.
export function ListeMessagerie({ espace, conversations: base, onglets, base: chemin, annuaire: annuaireDemo, contactsDeDepart, lienContacts }: Props) {
  const reel = useAnnuaireReel(espace)
  const annuaire = MODE_REEL ? (annuaireDemo ? reel : undefined) : annuaireDemo
  const [params, setParams] = useSearchParams()
  const naviguer = useNavigate()
  const { id: idActif } = useParams()
  const { conversations, contacts, discussionAvec } = useMessagerie(espace, base, contactsDeDepart)
  const [recherche, setRecherche] = useState<string | null>(null)
  const actif = params.get('onglet') ?? onglets?.[0]?.cle
  const compteNeuf = params.get('compte') === 'neuf' // démonstration : messagerie d’équipe d’un compte qui vient d’être créé
  const q = (recherche ?? '').trim().toLowerCase()
  const liste = conversations
    .filter((c) => !onglets || c.groupe === actif)
    .filter((c) => !compteNeuf || c.groupe !== 'enseignantes')
    .filter((c) => !q || c.nom.toLowerCase().includes(q) || c.apercu.toLowerCase().includes(q))
  const mesContacts = compteNeuf ? [] : (annuaire ?? []).filter((c) => contacts.includes(c.id))
  const eleve = espace === 'eleve'

  return (
    <div className="ecran">
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <h1 className="titre-page" style={{ color: 'var(--bordeaux)', flex: 1 }}>Messagerie</h1>
        <button type="button" aria-label="Rechercher" aria-pressed={recherche !== null} style={boutonIcone} onClick={() => setRecherche(recherche === null ? '' : null)}><IconeLoupe /></button>
        {lienContacts && <Link to={lienContacts} aria-label="Nouvelle discussion" style={boutonIcone}><IconeNouveau /></Link>}
      </div>

      {recherche !== null && (
        <label style={{ display: 'block', marginTop: 10 }}>
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Rechercher une conversation</span>
          <input autoFocus value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un nom, un message…"
            style={{ width: '100%', height: 44, borderRadius: 22, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 16px', font: '16px var(--texte)', color: 'var(--encre)' }} />
        </label>
      )}

      {annuaire && (
        <section aria-label="Mes contacts" style={{ marginTop: 16, paddingBottom: 18, borderBottom: '1px solid var(--sable)' }}>
          <p className="etiquette" style={{ fontWeight: 400, letterSpacing: '0.08em' }}>Mes contacts</p>
          <ul style={{ listStyle: 'none', margin: '10px -24px 0', padding: '0 24px', display: 'flex', gap: 18, overflowX: 'auto', scrollbarWidth: 'none' }}>
            {mesContacts.map((c) => (
              <li key={c.id} style={{ flexShrink: 0 }}>
                <button type="button" onClick={() => naviguer(`${chemin}/${discussionAvec(c)}`)} aria-label={`Écrire à ${c.prenom}`}
                  style={{ background: 'none', border: 0, padding: 0, width: 72, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: 'var(--encre)' }}>
                  <AvatarCompte id={c.id} repli={c.avatar} taille={60} />
                  <span style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{c.prenom}</span>
                </button>
              </li>
            ))}
            <li style={{ flexShrink: 0 }}>
              <Link to={lienContacts ?? '#'} style={{ width: mesContacts.length ? 88 : 'auto', display: 'flex', flexDirection: mesContacts.length ? 'column' : 'row', alignItems: 'center', gap: mesContacts.length ? 8 : 14, textDecoration: 'none', color: 'var(--encre)' }}>
                <span style={{ width: 60, height: 60, borderRadius: 30, border: '1px solid var(--bordeaux)', color: 'var(--bordeaux)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 300, flexShrink: 0 }}>+</span>
                <span style={{ fontSize: 12.5, whiteSpace: 'nowrap', textAlign: 'center' }}>
                  {mesContacts.length ? 'Tous les contacts' : <><strong style={{ display: 'block', fontSize: 14, textAlign: 'left' }}>Ajouter un contact</strong><span className="discret" style={{ display: 'block', textAlign: 'left', marginTop: 2 }}>{eleve ? 'Ton enseignante et la directrice' : 'La directrice et les enseignantes'}</span></>}
                </span>
              </Link>
            </li>
          </ul>
        </section>
      )}

      {onglets && (
        <div role="tablist" aria-label="Conversations" style={{ marginTop: 14, display: 'grid', gridTemplateColumns: `repeat(${onglets.length}, minmax(0, 1fr))` }}>
          {onglets.map((o, k) => {
            const nonLus = conversations.filter((c) => c.groupe === o.cle && !(compteNeuf && c.groupe === 'enseignantes')).reduce((n, c) => n + (c.nonLus ?? 0), 0)
            const estActif = o.cle === actif
            return (
              <button key={o.cle} role="tab" aria-selected={estActif} type="button" onClick={() => setParams(compteNeuf ? { onglet: o.cle, compte: 'neuf' } : { onglet: o.cle }, { replace: true })}
                style={{ height: 48, border: 0, background: 'none', borderBottom: `2px solid ${estActif ? 'var(--bordeaux)' : 'var(--sable)'}`, color: estActif ? 'var(--bordeaux)' : 'var(--discret)', fontWeight: estActif ? 700 : 400, fontSize: 15, textAlign: k === 0 ? 'left' : 'right' }}>
                {o.nom}{nonLus > 0 ? ` · ${nonLus}` : ''}
              </button>
            )
          })}
        </div>
      )}

      {liste.length === 0 ? (
        <div style={{ marginTop: 28, textAlign: 'center' }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 20, color: 'var(--encre-douce)' }}>
            {q ? 'Aucun résultat.' : 'Aucune discussion pour le moment.'}
          </p>
          {!q && annuaire && (!onglets || actif === 'enseignantes') && (
            <>
              <p className="discret" style={{ margin: '8px auto 0', fontSize: 14, maxWidth: 280 }}>{eleve ? 'Ajoute ton enseignante ou la directrice à tes contacts pour commencer à échanger.' : 'Ajoutez la directrice ou une enseignante à vos contacts pour commencer à échanger.'}</p>
              <Link to={lienContacts ?? '#'} className="bouton" style={{ marginTop: 16, height: 46, fontSize: 14 }}>Nouvelle discussion</Link>
            </>
          )}
        </div>
      ) : (
        <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }}>
          {liste.map((c) => (
            <li key={c.id} style={{ borderBottom: '1px solid var(--sable)' }}>
              <Link to={`${chemin}/${c.id}`} className={'msg-ligne' + (idActif === c.id ? ' actif' : '')} aria-current={idActif === c.id ? 'page' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 0', textDecoration: 'none', color: 'var(--encre)' }}>
                <Pastille initiales={c.initiales} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>{c.nom}</span>
                  <span style={{ display: 'block', marginTop: 3, fontSize: 14, color: c.nonLus ? 'var(--encre)' : 'var(--discret)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.apercu}</span>
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, flexShrink: 0 }}>
                  <span className="discret" style={{ fontSize: 12.5 }}>{quandMessage(c.dernierLe ?? c.messages.at(-1)?.le, c.messages.at(-1)?.heure)}</span>
                  {c.nonLus ? <span aria-label={`${c.nonLus} non lu`} style={{ width: 7, height: 7, borderRadius: 4, background: 'var(--bordeaux)' }} /> : <span style={{ height: 7 }} />}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Annuaire de l’équipe : ajouter un contact ou écrire directement.
export function Contacts({ espace, conversations: base, annuaire: annuaireDemo, contactsDeDepart, base: chemin }: { espace: string; conversations: Conv[]; annuaire: Contact[]; contactsDeDepart?: string[]; base: string }) {
  const reel = useAnnuaireReel(espace)
  const annuaire = MODE_REEL ? reel : annuaireDemo
  const naviguer = useNavigate()
  const { contacts, ajouterContact, retirerContact, discussionAvec } = useMessagerie(espace, base, contactsDeDepart)
  const [q, setQ] = useState('')
  const liste = annuaire.filter((c) => !q.trim() || `${c.prenom} ${c.nom} ${c.role}`.toLowerCase().includes(q.trim().toLowerCase()))
  const eleve = espace === 'eleve'
  const groupes = [
    { nom: 'Direction', items: liste.filter((c) => c.id === 'direction') },
    { nom: eleve ? 'Mon enseignante' : MODE_REEL ? 'Mes élèves' : 'Enseignantes', items: liste.filter((c) => c.id !== 'direction') }
  ]

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to={`${chemin}?onglet=enseignantes`} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <h1 className="titre-page" style={{ fontSize: 30, color: 'var(--bordeaux)' }}>Contacts</h1>
      </header>
      <p className="discret" style={{ margin: '4px 0 0', fontSize: 14 }}>{eleve ? 'Tu peux écrire à ton enseignante et à la directrice de Maison Hafidat.' : 'L’équipe de Maison Hafidat. Ajoutez une personne à vos contacts ou écrivez-lui directement.'}</p>
      {!eleve && <label style={{ display: 'block', marginTop: 14 }}>
        <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Rechercher dans l’équipe</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une enseignante…"
          style={{ width: '100%', height: 44, borderRadius: 22, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 16px', font: '16px var(--texte)', color: 'var(--encre)' }} />
      </label>}

      {groupes.map((g) => g.items.length > 0 && (
        <section key={g.nom} className="section">
          <h2 className="etiquette" style={{ fontWeight: 400, letterSpacing: '0.08em' }}>{g.nom}</h2>
          <ul className="liste">
            {g.items.map((c) => {
              const ajoute = contacts.includes(c.id)
              return (
                <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <AvatarCompte id={c.id} repli={c.avatar} taille={48} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700 }}>{c.nom}</span>
                    <span className="discret" style={{ display: 'block', fontSize: 13 }}>{c.role}</span>
                  </span>
                  <button type="button" onClick={() => (ajoute ? retirerContact(c.id) : ajouterContact(c.id))} aria-pressed={ajoute}
                    style={{ height: 36, padding: '0 12px', borderRadius: 18, border: '1px solid var(--sable-fonce)', background: ajoute ? 'var(--beige-clair)' : 'transparent', color: 'var(--encre-douce)', fontSize: 12.5 }}>
                    {ajoute ? 'Ajoutée ✓' : 'Ajouter'}
                  </button>
                  <button type="button" onClick={() => naviguer(`${chemin}/${discussionAvec(c)}`)} className="bouton" style={{ height: 36, padding: '0 14px', fontSize: 12.5 }}>Écrire</button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

// Fil d’une conversation. En démonstration, les messages envoyés restent sur l’appareil ;
// en phase 3, ils seront enregistrés et notifiés (texte, vocaux, images, documents).
export function Conversation({ espace, conversations: base, base: chemin, contactsDeDepart }: { espace: string; conversations: Conv[]; base: string; contactsDeDepart?: string[] }) {
  const { id } = useParams()
  const { conversations, envoyer, convVide, marquerLu, dossierFichiers } = useMessagerie(espace, base, contactsDeDepart)
  const conv = conversations.find((c) => c.id === id) ?? (id ? convVide(id) : undefined)
  const nbMessages = conv?.messages.length ?? 0
  useEffect(() => { if (id) marquerLu(id) }, [id, nbMessages]) // eslint-disable-line react-hooks/exhaustive-deps
  const [texte, setTexte] = useState('')
  const [envoi, setEnvoi] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const fichier = useRef<HTMLInputElement>(null)
  const micro = useEnregistreur()
  const fin = useRef<HTMLDivElement>(null)
  const fil = useRef<HTMLDivElement>(null)
  const zone = useRef<HTMLTextAreaElement>(null)
  const bureau = useBureau()
  const visible = useZoneVisible()
  // Le fil défile seul : il se place sur le dernier message à l'ouverture, à chaque nouveau message et quand le clavier s'ouvre.
  useEffect(() => { const f = fil.current; if (f) f.scrollTop = f.scrollHeight }, [conv?.messages.length, visible?.h])
  // La zone d'écriture grandit avec le texte (jusqu'à 7 lignes environ), puis défile.
  useEffect(() => { const z = zone.current; if (!z) return; z.style.height = 'auto'; z.style.height = `${Math.min(z.scrollHeight, 168)}px` }, [texte])

  if (!conv) return <div className="ecran"><Link to={chemin}>Retour à la messagerie</Link></div>
  const lectureSeule = conv.id === 'equipe' && chemin.startsWith('/eleve')
  const heure = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

  // Le texte est envoyé tel qu'il a été écrit (retours à la ligne, lignes vides, espaces) ; seuls les blancs du début et de la fin sont retirés.
  const propre = (t: string) => t.replace(/^\s*\n/, '').replace(/\s+$/, '')
  const valider = () => {
    if (!texte.trim()) return
    envoyer(conv.id, { de: 'moi', texte: propre(texte), heure: heure(), le: new Date().toISOString() })
    setTexte('')
    zone.current?.focus()
  }
  const joindre = async (blob: Blob, nom: string, extra: Partial<PieceMessage> = {}) => {
    if (blob.size > LIMITE_PIECE) { setErreur('Ce fichier dépasse 25 Mo.'); return }
    setErreur(null); setEnvoi(extra.vocal ? 'Envoi du message vocal…' : `Envoi de « ${nom} »…`)
    try {
      const f = new File([blob], nom, { type: blob.type })
      const ref = await enregistrerFichier(f, dossierFichiers(conv.id))
      envoyer(conv.id, { de: 'moi', texte: propre(texte), heure: heure(), le: new Date().toISOString(), pieces: [{ ref, nom, type: blob.type || 'application/octet-stream', taille: blob.size, ...extra }] })
      setTexte('')
    } catch (e) { setErreur((e as Error).message || 'L’envoi a échoué. Réessayez.') }
    setEnvoi(null)
  }
  const finirVocal = async () => {
    const r = await micro.terminer()
    if (!r || r.duree < 0.8) return
    const ext = r.blob.type.includes('mp4') ? 'm4a' : r.blob.type.includes('ogg') ? 'ogg' : 'webm'
    await joindre(r.blob, `message-vocal.${ext}`, { vocal: true, duree: Math.round(r.duree) })
  }

  return (
    <div className="msg-fil" style={bureau ? { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }
      : { position: 'fixed', left: 0, right: 0, top: visible?.haut ?? 0, height: visible ? visible.h : '100dvh', zIndex: 30, background: 'var(--beige)', display: 'flex', flexDirection: 'column' }}>
      <header style={{ flexShrink: 0, zIndex: 5, background: 'var(--beige)', borderBottom: '1px solid var(--sable)', padding: 'calc(env(safe-area-inset-top) + 12px) 16px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to={`${chemin}?onglet=${conv.groupe}`} aria-label="Retour aux conversations" style={{ width: 44, height: 44, marginLeft: -8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)', flexShrink: 0 }}><Retour /></Link>
        <Pastille initiales={conv.initiales} taille={38} />
        <p style={{ margin: 0, fontSize: 16, fontWeight: 700, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{conv.nom}</p>
      </header>

      <div ref={fil} style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}>
      <div style={{ maxWidth: 820, width: '100%', margin: '0 auto', minHeight: '100%', boxSizing: 'border-box', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {conv.messages.length === 0 && (
          <p className="discret" style={{ margin: 'auto', textAlign: 'center', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Commencez la discussion avec un premier message.</p>
        )}
        {conv.messages.map((m, k) => {
          const moi = m.de === 'moi'
          const seulementImage = !m.texte && m.pieces?.length === 1 && m.pieces[0].type.startsWith('image/')
          return (
            <div key={k} style={{ alignSelf: moi ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
              {m.auteur && <p className="discret" style={{ margin: '0 6px 3px', fontSize: 11.5, fontWeight: 700 }}>{m.auteur}</p>}
              <div style={{ background: seulementImage ? 'transparent' : moi ? 'var(--bordeaux)' : 'var(--beige-clair)', color: moi ? 'var(--beige)' : 'var(--encre)', border: moi || seulementImage ? 'none' : '1px solid var(--sable)', borderRadius: 16, padding: seulementImage ? 0 : '10px 14px', fontSize: 15, lineHeight: 1.45, display: 'grid', gap: 8 }}>
                {m.vocal ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 160 }}>
                    <span style={{ width: 30, height: 30, borderRadius: 15, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 }}>▶</span>
                    <span style={{ flex: 1, height: 3, background: 'var(--sable-fonce)', borderRadius: 2 }} />
                    <span style={{ fontSize: 12 }}>{m.vocal}</span>
                  </span>
                ) : null}
                {m.pieces?.map((p) => <AffichagePiece key={p.ref} p={p} moi={moi} />)}
                {m.texte && !m.vocal && <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.texte}</span>}
              </div>
              <p className="discret" style={{ margin: '3px 6px 0', fontSize: 11, textAlign: moi ? 'right' : 'left' }}>{m.heure}</p>
            </div>
          )
        })}
        <div ref={fin} />
      </div>
      </div>

      {lectureSeule ? (
        <p className="discret" style={{ flexShrink: 0, textAlign: 'center', fontSize: 12.5, padding: '12px 20px calc(env(safe-area-inset-bottom) + 16px)' }}>Messages d’information de l’institut.</p>
      ) : (
        <div style={{ flexShrink: 0, background: 'var(--beige-clair)', borderTop: '1px solid var(--sable)', padding: `8px 12px ${visible && visible.h < window.innerHeight - 120 ? '8px' : 'calc(env(safe-area-inset-bottom) + 10px)'}` }}>
          {(envoi || erreur || micro.erreur) && (
            <p role={erreur || micro.erreur ? 'alert' : 'status'} style={{ margin: '0 4px 8px', fontSize: 12.5, color: erreur || micro.erreur ? '#8A2A22' : 'var(--encre-douce)', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>{erreur ?? micro.erreur ?? envoi}</span>
              {(erreur || micro.erreur) && <button type="button" onClick={() => { setErreur(null); micro.effacerErreur() }} style={{ border: 0, background: 'none', color: 'inherit', fontWeight: 700 }}>OK</button>}
            </p>
          )}
          {micro.etat === 'enregistrement' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }} aria-live="polite">
              <button type="button" onClick={micro.annuler} aria-label="Annuler l’enregistrement" style={{ width: 40, height: 40, borderRadius: 20, border: '1px solid var(--sable-fonce)', background: 'transparent', color: 'var(--encre-douce)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              </button>
              <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, height: 42, padding: '0 16px', borderRadius: 21, background: 'var(--beige)', border: '1px solid var(--sable-fonce)' }}>
                <span className="mh-pulse" aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: '#B3261E' }} />
                <span style={{ fontSize: 15, fontVariantNumeric: 'tabular-nums' }}>{duree(micro.secondes)}</span>
                <span className="discret" style={{ fontSize: 13 }}>Enregistrement…</span>
              </span>
              <button type="button" onClick={() => void finirVocal()} aria-label="Envoyer le message vocal" style={{ width: 42, height: 42, borderRadius: 21, border: 0, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </button>
            </div>
          ) : (
            <>
            {espace === 'admin' && <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}><BoutonIA valeur={texte} onChange={setTexte} contexte="Message individuel de l’administration à une élève ou une enseignante." versLeHaut /></div>}
            <form onSubmit={(e) => { e.preventDefault(); valider() }} style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              <button type="button" aria-label="Joindre une photo, un audio ou un document" disabled={!!envoi} onClick={() => fichier.current?.click()} style={{ width: 40, height: 40, borderRadius: 20, border: 0, background: 'transparent', color: 'var(--encre-douce)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.5 12.3 19.7a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" /></svg>
              </button>
              <input ref={fichier} type="file" hidden accept="image/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void joindre(f, f.name) }} />
              <label style={{ flex: 1, minWidth: 0, display: 'flex' }}>
                <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Votre message</span>
                {/* Zone d'écriture libre : retours à la ligne, lignes vides et espaces sont conservés. Sur ordinateur, Entrée envoie et Maj+Entrée va à la ligne ; sur téléphone, la touche Entrée va à la ligne. */}
                <textarea ref={zone} rows={1} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Écrire un message…" enterKeyHint="enter" autoCapitalize="sentences"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && bureau && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); valider() } }}
                  className="msg-saisie" />
              </label>
              {texte.trim() ? (
                <button type="submit" aria-label="Envoyer" style={{ width: 42, height: 42, borderRadius: 21, border: 0, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
              ) : (
                <button type="button" aria-label="Enregistrer un message vocal" disabled={!!envoi} onClick={() => void micro.demarrer()} style={{ width: 42, height: 42, borderRadius: 21, border: 0, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                </button>
              )}
            </form>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Messagerie de l'élève et de l'enseignante : une page à la fois sur téléphone et tablette en portrait,
    deux volets (liste et conversation) sur ordinateur. */
export function MessagerieEspace(p: Props) {
  const { id } = useParams()
  const bureau = useBureau()
  if (!bureau) return id ? <Conversation key={id} espace={p.espace} conversations={p.conversations} base={p.base} contactsDeDepart={p.contactsDeDepart} /> : <ListeMessagerie {...p} />
  return (
    <div className="msg-double">
      <div className="msg-liste"><ListeMessagerie {...p} /></div>
      <div className="msg-conv">
        {id ? <Conversation key={id} espace={p.espace} conversations={p.conversations} base={p.base} contactsDeDepart={p.contactsDeDepart} />
          : <div className="msg-vide"><p style={{ margin: 0, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 22, color: 'var(--discret)' }}>Choisissez une conversation</p><p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>ou démarrez-en une depuis vos contacts.</p></div>}
      </div>
    </div>
  )
}
