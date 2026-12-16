// Administration › E-mails : rédaction, destinataires, mise en forme, pièces jointes, modèles, brouillons,
// programmation, vérification avant envoi et historique. L'envoi réel attend un service d'envoi configuré et testé.

import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { enregistrerFichier, tailleLisible } from '../ressources/fichiers'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import ChoixCible from './Cible'
import { destinatairesDe, libelleCible, maj, maintenant, nouvelId, useAdmin, type Cible, type Email, type PieceJointe } from './store'
import CadreAdmin, { BadgeEtat, EnTeteAdmin, IA, Note, Section, Tableau, dateHeureFr } from './ui'
import { MODE_REEL } from '../auth/local'
import { envoyerEmails } from './envoiEmail'
import { BoutonIA } from './AssistantIA'

/** Le service d'envoi n'est pas encore configuré : aucun e-mail ne part. */
/** Service réel : l'envoi passe par la fonction serveur (clé Brevo dans Supabase). */
export const SERVICE_EMAIL_CONFIGURE = MODE_REEL
export const VARIABLES = [['{prenom}', 'Prénom'], ['{nom}', 'Nom'], ['{enseignante}', 'Enseignante'], ['{formule}', 'Formule'], ['{date}', 'Date du jour']] as const

type Onglet = 'brouillon' | 'programme' | 'envoye' | 'modeles'

export default function EmailsAdmin() {
  const d = useAdmin()
  const [params, setParams] = useSearchParams()
  const onglet = (params.get('onglet') ?? 'brouillon') as Onglet
  return (
    <CadreAdmin actif="emails">
      <EnTeteAdmin titre="E-mails" etat="service" actions={<Link to="/admin/emails/nouveau" className="a-btn">{IA.plus}Nouvel e-mail</Link>} />
      <ServiceEmail />
      <nav className="a-onglets" aria-label="E-mails" style={{ marginTop: 16 }}>
        {([['brouillon', 'Brouillons'], ['programme', 'Programmés'], ['envoye', 'Historique des envois'], ['modeles', 'Modèles']] as [Onglet, string][]).map(([k, l]) => {
          const nb = k === 'modeles' ? d.modeles.length : d.emails.filter((e) => e.etat === k).length
          return <button key={k} type="button" className={onglet === k ? 'actif' : ''} onClick={() => setParams({ onglet: k })}>{l}{nb ? ` (${nb})` : ''}</button>
        })}
      </nav>
      {onglet === 'modeles' ? (
        <Tableau colonnes={[{ titre: 'Modèle', largeur: '1fr', mobile: 'titre' }, { titre: 'Objet', largeur: '2fr' }]}
          lignes={d.modeles.map((m) => ({ cle: m.id, lien: `/admin/emails/nouveau?modele=${m.id}`, cellules: [m.nom, m.objet] }))} vide="Aucun modèle enregistré." />
      ) : (
        <Tableau colonnes={[{ titre: 'Objet', largeur: '2fr', mobile: 'titre' }, { titre: 'Destinataires', largeur: '1.2fr' }, { titre: onglet === 'programme' ? 'Envoi prévu' : 'Modifié', largeur: '1fr' }]}
          lignes={d.emails.filter((e) => e.etat === onglet).sort((a, b) => b.majLe.localeCompare(a.majLe)).map((e) => ({ cle: e.id, lien: `/admin/emails/${e.id}`, cellules: [e.objet || '(sans objet)', libelleCible(e.cible), dateHeureFr(onglet === 'programme' && e.programmeLe ? e.programmeLe : e.majLe)] }))}
          vide={onglet === 'envoye' ? 'Aucun e-mail envoyé : le service d’envoi n’est pas encore configuré.' : onglet === 'programme' ? 'Aucun e-mail programmé.' : 'Aucun brouillon.'} />
      )}
    </CadreAdmin>
  )
}

export function ServiceEmail() {
  return (
    <div className="a-carte" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', background: '#E9ECEF' }}>
      <span style={{ color: '#3F5A6B', display: 'flex', marginTop: 2 }}>{IA.email}</span>
      <div style={{ fontSize: 13.5, lineHeight: 1.5, color: '#2F3F4A' }}>
        <strong>Service d’envoi non configuré.</strong> Vous pouvez rédiger, enregistrer des brouillons et des modèles, programmer et vérifier vos e-mails. Aucun e-mail ne partira tant qu’un service d’envoi (adresse d’expédition, domaine vérifié) n’aura pas été choisi, configuré et testé avec votre accord.
      </div>
    </div>
  )
}

/* ---------- Éditeur ---------- */

export function EditeurEmail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const d = useAdmin()
  const { eleves, abonnements } = useProfils()
  const { enseignantes } = useEquipe()
  const existant = id ? d.emails.find((e) => e.id === id) : undefined
  const modele = d.modeles.find((m) => m.id === params.get('modele'))
  const cibleDepart: Cible = params.get('eleve') ? { type: 'eleves', ids: [params.get('eleve')!] } : params.get('enseignante') ? { type: 'enseignantes', ids: [params.get('enseignante')!] } : { type: 'eleves', ids: [] }
  const [e, setE] = useState<Email>(existant ?? { id: nouvelId('mail'), cible: cibleDepart, objet: modele?.objet ?? '', corps: modele?.corps ?? '', pieces: [], etat: 'brouillon', majLe: maintenant() })
  const [verif, setVerif] = useState(false)
  const [programmer, setProgrammer] = useState(!!existant?.programmeLe)
  const [message, setMessage] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState<{ cours: boolean; erreur?: string; attente?: boolean }>({ cours: false })
  const editeur = useRef<HTMLDivElement>(null)
  const fichier = useRef<HTMLInputElement>(null)
  useEffect(() => { if (editeur.current) editeur.current.innerHTML = e.corps }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const corps = () => editeur.current?.innerHTML ?? e.corps
  const enregistrer = (etat: Email['etat'], texte: string) => {
    const mail = { ...e, corps: corps(), etat, majLe: maintenant(), programmeLe: etat === 'programme' ? e.programmeLe : undefined }
    maj((x) => ({ emails: [mail, ...x.emails.filter((y) => y.id !== mail.id)] }), etat === 'programme' ? `E-mail programmé : ${mail.objet}` : undefined)
    setE(mail); setMessage(texte)
  }
  const cmd = (c: string, v?: string) => { editeur.current?.focus(); document.execCommand(c, false, v) }
  const dest = destinatairesDe(e.cible, d)
  const nb = dest.eleves.length + dest.enseignantes.length
  const exemple = dest.eleves[0] ? { prenom: eleves[dest.eleves[0]]?.prenom ?? '', nom: eleves[dest.eleves[0]]?.nom ?? '', enseignante: eleves[dest.eleves[0]]?.enseignante ?? '', formule: abonnements[dest.eleves[0]]?.formule ?? '' }
    : dest.enseignantes[0] ? { prenom: enseignantes[dest.enseignantes[0]]?.prenom ?? '', nom: enseignantes[dest.enseignantes[0]]?.nom ?? '', enseignante: '', formule: '' } : { prenom: 'Prénom', nom: 'Nom', enseignante: 'Enseignante', formule: 'Formule' }
  const personnaliser = (s: string) => s.replaceAll('{prenom}', exemple.prenom).replaceAll('{nom}', exemple.nom).replaceAll('{enseignante}', exemple.enseignante).replaceAll('{formule}', exemple.formule).replaceAll('{date}', new Date().toLocaleDateString('fr-FR'))
  const ajouterPieces = async (fs: FileList) => {
    const ajout: PieceJointe[] = []
    for (const f of Array.from(fs)) { if (f.size > 10 * 1024 * 1024) { setMessage(`« ${f.name} » dépasse 10 Mo.`); continue } ajout.push({ nom: f.name, taille: f.size, ref: await enregistrerFichier(f, 'admin') }) }
    setE((x) => ({ ...x, pieces: [...x.pieces, ...ajout] }))
  }
  const envoyer = async () => {
    setEnvoi({ cours: true })
    const variables = (prenom = '', nom = '', enseignante = '', formule = '') => ({ prenom, nom, enseignante, formule })
    const liste = [
      ...dest.eleves.map((i) => ({ email: d.eleves[i]?.email ?? '', nom: `${eleves[i]?.prenom ?? ''} ${eleves[i]?.nom ?? ''}`.trim(), variables: variables(eleves[i]?.prenom, eleves[i]?.nom, eleves[i]?.enseignante, abonnements[i]?.formule) })),
      ...dest.enseignantes.map((i) => ({ email: d.enseignantes[i]?.email ?? '', nom: `${enseignantes[i]?.prenom ?? ''} ${enseignantes[i]?.nom ?? ''}`.trim(), variables: variables(enseignantes[i]?.prenom, enseignantes[i]?.nom) })),
    ]
    const r = await envoyerEmails(liste, e.objet, e.corps, e.pieces.filter((p) => p.ref).map((p) => ({ nom: p.nom, ref: p.ref! })))
    if (r.ok) { enregistrer('envoye', r.message); setEnvoi({ cours: false }); setVerif(false) }
    else setEnvoi({ cours: false, erreur: r.message, attente: r.enAttente })
  }
  const btnOutil = { width: 36, height: 34, border: 0, background: 'none', borderRadius: 4, cursor: 'pointer', color: 'var(--encre)', font: '15px var(--texte)' } as const

  return (
    <CadreAdmin actif="emails">
      <EnTeteAdmin titre={existant ? 'Modifier l’e-mail' : 'Nouvel e-mail'} surtitre="E-mails" retour="/admin/emails" />
      <div style={{ maxWidth: 820 }}>
        <ChoixCible valeur={e.cible} onChange={(c) => setE({ ...e, cible: c })} />
        <div style={{ display: 'grid', gap: 14, marginTop: 16 }}>
          <div className="a-form">
            <label className="a-champ large">Objet<input value={e.objet} onChange={(x) => setE({ ...e, objet: x.target.value })} /></label>
            {d.modeles.length > 0 && <label className="a-champ">Partir d’un modèle<select value="" onChange={(x) => { const m = d.modeles.find((y) => y.id === x.target.value); if (m) { setE({ ...e, objet: m.objet, corps: m.corps }); if (editeur.current) editeur.current.innerHTML = m.corps } }}><option value="">Choisir…</option>{d.modeles.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>}
          </div>
          <div>
            <span className="a-champ" style={{ marginBottom: 5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>Message<BoutonIA valeur={editeur.current?.innerText ?? ''} onChange={(v) => { const h = texteVersHtml(v); if (editeur.current) editeur.current.innerHTML = h; setE({ ...e, corps: h }) }} contexte="E-mail de l’institut. Variables possibles : {prenom}, {nom}, {enseignante}, {formule}, {date}." /></span>
            <div style={{ border: '1px solid var(--sable-fonce)', borderRadius: 6, background: 'var(--beige-clair)' }}>
              <div role="toolbar" aria-label="Mise en forme" style={{ display: 'flex', flexWrap: 'wrap', gap: 2, padding: 4, borderBottom: '1px solid var(--sable)' }}>
                <button type="button" aria-label="Gras" style={{ ...btnOutil, fontWeight: 700 }} onMouseDown={(x) => { x.preventDefault(); cmd('bold') }}>G</button>
                <button type="button" aria-label="Italique" style={{ ...btnOutil, fontStyle: 'italic', fontFamily: 'Georgia' }} onMouseDown={(x) => { x.preventDefault(); cmd('italic') }}>I</button>
                <button type="button" aria-label="Souligné" style={{ ...btnOutil, textDecoration: 'underline' }} onMouseDown={(x) => { x.preventDefault(); cmd('underline') }}>S</button>
                <button type="button" aria-label="Liste à puces" style={btnOutil} onMouseDown={(x) => { x.preventDefault(); cmd('insertUnorderedList') }}>•</button>
                <button type="button" aria-label="Insérer un lien" style={btnOutil} onMouseDown={(x) => { x.preventDefault(); const u = window.prompt('Adresse du lien (https://…)'); if (u && /^https?:\/\//.test(u)) cmd('createLink', u) }}>🔗</button>
                <span style={{ width: 1, background: 'var(--sable)', margin: '4px 6px' }} />
                {VARIABLES.map(([v, l]) => <button key={v} type="button" title={`Insérer ${l.toLowerCase()}`} onMouseDown={(x) => { x.preventDefault(); cmd('insertText', v) }} className="a-filtre" style={{ height: 28, fontSize: 12 }}>{l}</button>)}
              </div>
              <div ref={editeur} contentEditable role="textbox" aria-multiline="true" aria-label="Corps du message" suppressContentEditableWarning className="a-editeur" />
            </div>
          </div>
          <div>
            <span className="a-champ" style={{ marginBottom: 5 }}>Pièces jointes</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {e.pieces.map((p, i) => <span key={i} className="a-filtre" style={{ cursor: 'default' }}>{p.nom} · {tailleLisible(p.taille)}<button type="button" aria-label={`Retirer ${p.nom}`} onClick={() => setE({ ...e, pieces: e.pieces.filter((_, j) => j !== i) })} style={{ border: 0, background: 'none', padding: '0 0 0 4px', cursor: 'pointer', color: 'inherit' }}>×</button></span>)}
              <button type="button" className="a-btn-discret a-petit" onClick={() => fichier.current?.click()}>Joindre un fichier</button>
              <input ref={fichier} type="file" multiple hidden onChange={(x) => { if (x.target.files) ajouterPieces(x.target.files); x.target.value = '' }} />
            </div>
          </div>
          <div>
            {!MODE_REEL && <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={programmer} onChange={(x) => setProgrammer(x.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Programmer l’envoi</label>}
            {programmer && <label className="a-champ" style={{ marginTop: 8, maxWidth: 280 }}>Date et heure d’envoi<input type="datetime-local" value={e.programmeLe ?? ''} onChange={(x) => setE({ ...e, programmeLe: x.target.value })} /></label>}
          </div>
        </div>

        {message && <Note ton="ok">{message}</Note>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
          <button type="button" className="a-btn" onClick={() => { setE({ ...e, corps: corps() }); setVerif(true) }} disabled={!nb || !e.objet.trim()}>Vérifier avant envoi</button>
          <button type="button" className="a-btn-contour" onClick={() => enregistrer('brouillon', 'Brouillon enregistré.')}>Enregistrer le brouillon</button>
          {programmer && <button type="button" className="a-btn-discret" disabled={!e.programmeLe} onClick={() => enregistrer('programme', 'E-mail programmé. Il ne partira qu’une fois le service d’envoi configuré.')}>Programmer</button>}
          <button type="button" className="a-btn-discret" onClick={() => { const nom = window.prompt('Nom du modèle', e.objet); if (nom) { maj((x) => ({ modeles: [...x.modeles, { id: nouvelId('m'), nom, objet: e.objet, corps: corps() }] })); setMessage('Modèle enregistré.') } }}>Enregistrer comme modèle</button>
          {existant && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => { maj((x) => ({ emails: x.emails.filter((y) => y.id !== e.id) })); naviguer('/admin/emails') }}>Supprimer</button>}
        </div>

        {verif && (
          <Section titre="Vérification avant envoi">
            <div className="a-carte" style={{ background: 'var(--beige-clair)', border: '1px solid var(--sable-fonce)' }}>
              <dl className="a-dl">
                <dt>Destinataires</dt><dd>{libelleCible(e.cible)} · {nb} personne{nb > 1 ? 's' : ''}</dd>
                <dt>Confidentialité</dt><dd>Envoi individuel : chaque personne ne voit que sa propre adresse.</dd>
                <dt>Objet</dt><dd>{personnaliser(e.objet)}</dd>
                <dt>Pièces jointes</dt><dd>{e.pieces.length ? e.pieces.map((p) => p.nom).join(', ') : 'Aucune'}</dd>
                {programmer && e.programmeLe && <><dt>Envoi prévu</dt><dd>{dateHeureFr(e.programmeLe)}</dd></>}
              </dl>
              <p className="etiquette" style={{ marginTop: 14 }}>Aperçu pour {exemple.prenom}</p>
              <div className="a-editeur" style={{ background: '#fff', borderRadius: 6, border: '1px solid var(--sable)' }} dangerouslySetInnerHTML={{ __html: personnaliser(e.corps) }} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 14 }}>
                <button type="button" className="a-btn" disabled={!SERVICE_EMAIL_CONFIGURE || envoi.cours} onClick={() => void envoyer()}>{envoi.cours ? 'Envoi…' : `Envoyer à ${nb} destinataire${nb > 1 ? 's' : ''}`}</button>
                {!MODE_REEL && <BadgeEtat etat="service" />}
              </div>
              {envoi.erreur && <Note ton={envoi.attente ? 'info' : 'alerte'}>{envoi.erreur}</Note>}
              <p className="discret" style={{ fontSize: 12.5, margin: '8px 0 0' }}>{MODE_REEL ? 'Envoyé depuis contact@maisonhafidat.com, un e-mail par personne. Les pièces jointes sont limitées à 10 Mo au total.' : 'L’envoi sera possible dès que le service d’e-mails aura été configuré et testé.'}</p>
            </div>
          </Section>
        )}
      </div>
    </CadreAdmin>
  )
}

/** Texte de l'assistant (avec **gras** et listes « - ») converti en HTML simple pour l'éditeur d'e-mail. */
function texteVersHtml(t: string) {
  const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  return t.trim().split(/\n{2,}/).map((bloc) => {
    const l = bloc.split('\n')
    return l.every((x) => /^\s*[-•]\s+/.test(x)) ? `<ul>${l.map((x) => `<li>${esc(x.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>` : `<p>${l.map(esc).join('<br>')}</p>`
  }).join('')
}
