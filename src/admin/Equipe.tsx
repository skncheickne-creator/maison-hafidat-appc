// Administration › Notifications, Mon compte, Signalements des enseignantes, Guide administratif.

import { Fragment, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AvatarFemme, { avatars, avatarsEnseignante } from '../commun/AvatarFemme'
import AvatarPerso, { preparerPhoto } from '../commun/AvatarPerso'
import { enregistrerFichier } from '../ressources/fichiers'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { CATEGORIES_GUIDE } from './procedures'
import { compteActif, maj, maintenant, nouvelId, peut, useAdmin, type Procedure, type Signalement } from './store'
import { useEcrire } from './Eleves'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Section, Statut, Vide, dateFr, dateHeureFr } from './ui'
import { MODE_REEL } from '../auth/local'

/* ---------- Notifications ---------- */

export function NotificationsAdmin() {
  const d = useAdmin()
  const naviguer = useNavigate()
  const ouvrir = (id: string, lien: string) => { maj((x) => ({ notifications: x.notifications.map((n) => (n.id === id ? { ...n, lu: true } : n)) })); naviguer(lien) }
  return (
    <CadreAdmin actif="accueil">
      <EnTeteAdmin titre="Notifications" surtitre="Accueil" retour="/admin" actions={<>{d.notifications.some((n) => !n.lu) && <button type="button" className="a-btn-discret a-petit" onClick={() => maj((x) => ({ notifications: x.notifications.map((n) => ({ ...n, lu: true })) }))}>Tout marquer comme lu</button>}<Link to="/admin/notifications/test" className="a-btn-contour a-petit">Envoyer une notification de test</Link></>} />
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
        {d.notifications.map((n) => (
          <li key={n.id}>
            <button type="button" onClick={() => ouvrir(n.id, n.lien)} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', border: 0, borderBottom: '1px solid var(--sable)', background: 'none', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, flexShrink: 0, background: n.lu ? 'transparent' : 'var(--bordeaux)' }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 15, fontWeight: n.lu ? 400 : 700 }}>{n.titre}</span>
                {n.detail && <span className="discret" style={{ display: 'block', fontSize: 13 }}>{n.detail}</span>}
              </span>
              <span className="discret" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{dateHeureFr(n.date)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!d.notifications.length && <Vide>Aucune notification.</Vide>}
    </CadreAdmin>
  )
}

/* ---------- Mon compte ---------- */

export function MonCompteAdmin() {
  const d = useAdmin()
  const naviguer = useNavigate()
  const compte = compteActif(d)
  const [prenom, setPrenom] = useState(compte.prenom)
  const [avatar, setAvatar] = useState(compte.avatar ?? 'ivoire')
  const [photo, setPhoto] = useState<string | undefined>(compte.photo)
  const fichier = useRef<HTMLInputElement>(null)
  const choix = { ...avatarsEnseignante, ...avatars } as Record<string, typeof avatars.sable>
  return (
    <CadreAdmin actif="moncompte">
      <EnTeteAdmin titre="Mon profil" />
      <form onSubmit={(e) => { e.preventDefault(); maj((x) => ({ comptes: x.comptes.map((c) => (c.id === compte.id ? { ...c, prenom: prenom.trim(), avatar, photo } : c)) })); naviguer('/admin') }} style={{ maxWidth: 560 }}>
        <label className="a-champ">Prénom affiché<input value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Votre prénom" /></label>
        <Section titre="Mon avatar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <AvatarPerso p={{ avatar, photo, prenom }} taille={64} label="" />
            <button type="button" className="a-btn-contour a-petit" onClick={() => fichier.current?.click()}>{photo ? 'Changer la photo' : 'Importer une photo'}</button>
            {photo && <button type="button" className="a-btn-discret a-petit" onClick={() => setPhoto(undefined)}>Supprimer la photo</button>}
            <input ref={fichier} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPhoto(await enregistrerFichier(await preparerPhoto(f), 'admin')) }} />
          </div>
          <div role="radiogroup" aria-label="Avatar" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
            {Object.keys(choix).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={!photo && avatar === k} aria-label={`Avatar ${k}`} onClick={() => { setAvatar(k); setPhoto(undefined) }} style={{ border: 0, background: 'none', padding: 3, borderRadius: '50%', boxShadow: !photo && avatar === k ? '0 0 0 2px var(--bordeaux)' : 'none' }}>
                <AvatarFemme style={choix[k]} taille={52} label="" />
              </button>
            ))}
          </div>
        </Section>
        <button type="submit" className="a-btn" style={{ marginTop: 22 }}>Enregistrer</button>
      </form>
    </CadreAdmin>
  )
}

/* ---------- Paramètres ---------- */

export function ParametresAdmin() {
  const d = useAdmin()
  const lignes: [string, string, string, ReactNode, boolean][] = [
    ['Formules et tarifs', 'Séances, tarifs par périodicité, frais d’inscription et modalités', '/admin/abonnements?onglet=formules', IA.abonnements, peut('paiements', d)],
    ['Import depuis Notion', 'Reprendre les fiches de suivi, les révisions et les programmes', '/admin/import', IA.documents, peut('fondatrice', d)],
    ['Comptes et autorisations', 'Comptes administratifs et droits d’accès', '/admin/comptes', IA.comptes, peut('fondatrice', d)],
  ]
  return (
    <CadreAdmin actif="parametres">
      <EnTeteAdmin titre="Paramètres" />
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable)', maxWidth: 760 }}>
        {lignes.filter((l) => l[4]).map(([nom, detail, lien, ic]) => (
          <li key={nom}>
            <Link to={lien} className="a-menu-lien">
              <span className="a-menu-ic">{ic}</span>
              <span style={{ flex: 1, minWidth: 0 }}>{nom}<span className="discret" style={{ display: 'block', fontSize: 12.5, fontWeight: 400, marginTop: 1 }}>{detail}</span></span>
              <span style={{ color: 'var(--sable-fonce)', display: 'flex' }}>{IA.fleche}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Section titre="Services">
        <dl className="a-dl" style={{ maxWidth: 760 }}>
          <dt>Comptes et connexion</dt><dd><Statut fond="#EEE3EA" encre="#6B3F5C">Serveur à configurer</Statut></dd>
          <dt>Envoi d’e-mails</dt><dd><Statut fond="#E3E6EA" encre="#3F5A6B">Service à connecter</Statut></dd>
          <dt>Stockage des documents</dt><dd>{MODE_REEL ? <Statut fond="#E1E7D3" encre="#3F4A26">Stockage privé (Supabase)</Statut> : <Statut fond="#EEE3EA" encre="#6B3F5C">Sur cet appareil (démonstration)</Statut>}</dd>
        </dl>
        <p className="discret" style={{ fontSize: 12.5, margin: '8px 0 0', maxWidth: 760 }}>Aucun service payant n’est souscrit. La mise en service se fera avec l’accord de la fondatrice.</p>
      </Section>
    </CadreAdmin>
  )
}

/* ---------- Signalements des enseignantes ---------- */

const URGENCES: Record<Signalement['urgence'], { nom: string; fond: string; encre: string }> = {
  normale: { nom: 'Normale', fond: '#E8E1D8', encre: '#5C4A3F' }, importante: { nom: 'Importante', fond: '#EFE0C6', encre: '#6B4A1F' }, urgente: { nom: 'Urgente', fond: '#F2D9D3', encre: '#8A2A22' },
}
export const STATUTS_SIGNALEMENT: Record<Signalement['statut'], { nom: string; fond: string; encre: string }> = {
  nouveau: { nom: 'Nouveau', fond: '#F2DDE0', encre: '#6E2633' }, 'en-cours': { nom: 'En cours', fond: '#EFE0C6', encre: '#6B4A1F' }, resolu: { nom: 'Résolu', fond: '#E1E7D3', encre: '#3F4A26' },
}

export function SignalementsAdmin() {
  const d = useAdmin()
  const { enseignantes } = useEquipe()
  const { eleves } = useProfils()
  const ecrire = useEcrire()
  const [vue, setVue] = useState<'ouverts' | 'resolus'>('ouverts')
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [reponse, setReponse] = useState('')
  const liste = d.signalements.filter((s) => (vue === 'resolus' ? s.statut === 'resolu' : s.statut !== 'resolu'))
    .sort((a, b) => ['urgente', 'importante', 'normale'].indexOf(a.urgence) - ['urgente', 'importante', 'normale'].indexOf(b.urgence) || b.date.localeCompare(a.date))
  const majS = (id: string, m: Partial<Signalement>, action: string) => maj((x) => ({ signalements: x.signalements.map((s) => (s.id === id ? { ...s, ...m } : s)) }), action)
  return (
    <CadreAdmin actif="signalements">
      <EnTeteAdmin titre="Signalements des enseignantes" />
      <Filtres label="Signalements" valeur={vue} onChange={setVue} options={[['ouverts', 'À traiter', d.signalements.filter((s) => s.statut !== 'resolu').length], ['resolus', 'Résolus']]} />
      <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
        {liste.map((s) => {
          const ens = enseignantes[s.enseignante], el = s.eleve ? eleves[s.eleve] : null
          return (
            <li key={s.id} style={{ borderBottom: '1px solid var(--sable)' }}>
              <button type="button" aria-expanded={ouvert === s.id} onClick={() => { setOuvert(ouvert === s.id ? null : s.id); setReponse(s.reponse ?? '') }} style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: '4px 10px', alignItems: 'center', padding: '12px 0', border: 0, background: 'none', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
                <span style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{s.categorie}{el ? ` · ${el.prenom} ${el.nom}` : ''}</span>
                  <span className="discret" style={{ display: 'block', fontSize: 13 }}>Moualima {ens?.prenom ?? s.enseignante} · {dateFr(s.date)}</span>
                </span>
                <Statut {...URGENCES[s.urgence]}>{URGENCES[s.urgence].nom}</Statut>
                <Statut {...STATUTS_SIGNALEMENT[s.statut]}>{STATUTS_SIGNALEMENT[s.statut].nom}</Statut>
              </button>
              {ouvert === s.id && (
                <div style={{ paddingBottom: 14 }}>
                  <p style={{ margin: '0 0 12px', fontSize: 14.5, lineHeight: 1.55 }}>{s.description}</p>
                  <label className="a-champ">Réponse à l’enseignante<textarea rows={3} value={reponse} onChange={(e) => setReponse(e.target.value)} placeholder="Elle verra cette réponse dans son espace." /></label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    {s.statut === 'nouveau' && <button type="button" className="a-btn-contour a-petit" onClick={() => majS(s.id, { statut: 'en-cours', traitePar: compteActif(d).prenom || 'Fondatrice' }, `Signalement pris en charge (${s.categorie})`)}>Prendre en charge</button>}
                    <button type="button" className="a-btn a-petit" onClick={() => majS(s.id, { statut: 'resolu', reponse: reponse.trim() || undefined, traitePar: compteActif(d).prenom || 'Fondatrice' }, `Signalement résolu (${s.categorie})`)}>Marquer comme résolu</button>
                    {reponse.trim() && s.statut !== 'resolu' && <button type="button" className="a-btn-discret a-petit" onClick={() => majS(s.id, { reponse: reponse.trim() }, `Réponse envoyée à ${ens?.prenom}`)}>Enregistrer la réponse</button>}
                    {ens && <button type="button" className="a-btn-discret a-petit" onClick={() => ecrire(ens, 'enseignantes')}>Écrire à l’enseignante</button>}
                    {el && <Link to={`/admin/eleves/${s.eleve}`} className="a-btn-discret a-petit">Dossier de l’élève</Link>}
                  </div>
                  {s.reponse && <p className="discret" style={{ fontSize: 13, margin: '10px 0 0' }}>Réponse transmise : « {s.reponse} »</p>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!liste.length && <Vide>{vue === 'resolus' ? 'Aucun signalement résolu.' : 'Aucun signalement à traiter.'}</Vide>}
    </CadreAdmin>
  )
}

/* ---------- Guide administratif ---------- */

/** Mise en forme légère : « ## » titre, « - » puces, « 1. » liste numérotée, **gras**. */
export function TexteFormate({ texte }: { texte: string }) {
  const gras = (l: string) => l.split(/(\*\*[^*]+\*\*)/).map((m, i) => (m.startsWith('**') && m.endsWith('**') ? <strong key={i}>{m.slice(2, -2)}</strong> : <Fragment key={i}>{m}</Fragment>))
  const blocs: ReactNode[] = []
  const lignes = texte.split('\n')
  for (let i = 0; i < lignes.length;) {
    const l = lignes[i].trim()
    if (!l) { i++; continue }
    if (l.startsWith('## ')) { blocs.push(<h3 key={i} style={{ fontFamily: 'var(--titre)', fontSize: 21, fontWeight: 600, margin: '18px 0 6px' }}>{gras(l.slice(3))}</h3>); i++; continue }
    if (/^(- |\d+\. )/.test(l)) {
      const num = /^\d+\. /.test(l); const items: string[] = []
      while (i < lignes.length && (num ? /^\d+\. /.test(lignes[i].trim()) : lignes[i].trim().startsWith('- '))) { items.push(lignes[i].trim().replace(/^(- |\d+\. )/, '')); i++ }
      const Tag = num ? 'ol' : 'ul'
      blocs.push(<Tag key={i} style={{ margin: '6px 0 10px', paddingLeft: 22, lineHeight: 1.6 }}>{items.map((t, k) => <li key={k} style={{ marginBottom: 4 }}>{gras(t)}</li>)}</Tag>)
      continue
    }
    const para: string[] = []
    while (i < lignes.length && lignes[i].trim() && !/^(## |- |\d+\. )/.test(lignes[i].trim())) { para.push(lignes[i].trim()); i++ }
    blocs.push(<p key={i} style={{ margin: '0 0 10px', lineHeight: 1.65 }}>{gras(para.join(' '))}</p>)
  }
  return <div style={{ fontSize: 15 }}>{blocs}</div>
}

export function GuideAdmin() {
  const d = useAdmin()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('toutes')
  const editable = peut('fondatrice', d)
  const categories = [...new Set([...CATEGORIES_GUIDE, ...d.procedures.map((p) => p.categorie)])].filter((c) => d.procedures.some((p) => p.categorie === c))
  const t = q.trim().toLowerCase()
  const liste = d.procedures.filter((p) => (cat === 'toutes' || p.categorie === cat) && (!t || `${p.titre} ${p.contenu}`.toLowerCase().includes(t)))
  return (
    <CadreAdmin actif="guide">
      <EnTeteAdmin titre="Guide administratif" actions={editable && <Link to="/admin/guide/nouvelle" className="a-btn">{IA.plus}Nouvelle procédure</Link>} />
      <p className="discret" style={{ fontSize: 13.5, margin: '0 0 8px' }}>Les procédures internes de Maison Hafidat, pour gérer le quotidien en toute autonomie.</p>
      <div className="a-outils"><Recherche valeur={q} onChange={setQ} placeholder="Rechercher une procédure…" /></div>
      <Filtres label="Catégorie" valeur={cat} onChange={setCat} options={[['toutes', 'Toutes'], ...categories.map((c) => [c, c] as [string, string])]} />
      {categories.filter((c) => cat === 'toutes' || c === cat).map((c) => {
        const items = liste.filter((p) => p.categorie === c).sort((a, b) => a.ordre - b.ordre)
        if (!items.length) return null
        return (
          <Section key={c} titre={c}>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
              {items.map((p) => (
                <li key={p.id}>
                  <Link to={`/admin/guide/${p.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--sable)', textDecoration: 'none', color: 'inherit' }}>
                    <span style={{ color: 'var(--bordeaux)', display: 'flex' }}>{IA.journal}</span>
                    <span style={{ flex: 1, fontSize: 15, fontWeight: 700 }}>{p.titre}</span>
                    <span style={{ color: 'var(--sable-fonce)', display: 'flex' }}>{IA.fleche}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )
      })}
      {!liste.length && <Vide>Aucune procédure.</Vide>}
      {!editable && <p className="discret" style={{ fontSize: 12, marginTop: 14 }}>Seule la fondatrice peut créer ou modifier les procédures.</p>}
    </CadreAdmin>
  )
}

export function ProcedureAdmin() {
  const { id } = useParams()
  const d = useAdmin()
  const naviguer = useNavigate()
  const editable = peut('fondatrice', d)
  const existante = d.procedures.find((p) => p.id === id)
  const nouvelle = id === 'nouvelle'
  const [edition, setEdition] = useState(nouvelle)
  const [p, setP] = useState<Procedure>(existante ?? { id: nouvelId('pr'), titre: '', categorie: CATEGORIES_GUIDE[0], contenu: '', ordre: 99, majLe: maintenant().slice(0, 10), par: 'Fondatrice' })
  const [confirmer, setConfirmer] = useState(false)
  if (!existante && !nouvelle) return <CadreAdmin actif="guide"><EnTeteAdmin titre="Procédure introuvable" surtitre="Guide administratif" retour="/admin/guide" /></CadreAdmin>
  const memes = d.procedures.filter((x) => x.categorie === p.categorie).sort((a, b) => a.ordre - b.ordre)
  const deplacer = (sens: -1 | 1) => {
    const i = memes.findIndex((x) => x.id === p.id), j = i + sens
    if (j < 0 || j >= memes.length) return
    const a = memes[i], b = memes[j]
    maj((x) => ({ procedures: x.procedures.map((y) => (y.id === a.id ? { ...y, ordre: b.ordre } : y.id === b.id ? { ...y, ordre: a.ordre } : y)) }))
  }
  if (!edition && existante) return (
    <CadreAdmin actif="guide">
      <EnTeteAdmin titre={existante.titre} surtitre="Guide administratif" retour="/admin/guide" actions={editable && <button type="button" className="a-btn-contour a-petit" onClick={() => { setP(existante); setEdition(true) }}>Modifier</button>}>
        <span className="discret">{existante.categorie} · mise à jour le {dateFr(existante.majLe)}</span>
      </EnTeteAdmin>
      <article style={{ maxWidth: 720 }}><TexteFormate texte={existante.contenu} /></article>
      {editable && memes.length > 1 && (
        <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
          <button type="button" className="a-btn-discret a-petit" onClick={() => deplacer(-1)} disabled={memes[0]?.id === existante.id}>Monter dans la catégorie</button>
          <button type="button" className="a-btn-discret a-petit" onClick={() => deplacer(1)} disabled={memes.at(-1)?.id === existante.id}>Descendre</button>
        </div>
      )}
    </CadreAdmin>
  )
  return (
    <CadreAdmin actif="guide">
      <EnTeteAdmin titre={nouvelle ? 'Nouvelle procédure' : 'Modifier la procédure'} surtitre="Guide administratif" retour="/admin/guide" />
      {!editable ? <Note ton="alerte">Seule la fondatrice peut modifier les procédures.</Note> : (
        <form onSubmit={(e) => {
          e.preventDefault(); if (!p.titre.trim()) return
          const fin = { ...p, titre: p.titre.trim(), categorie: p.categorie.trim() || 'Autres', majLe: maintenant().slice(0, 10), ordre: nouvelle ? Math.max(0, ...d.procedures.filter((x) => x.categorie === p.categorie).map((x) => x.ordre)) + 1 : p.ordre }
          maj((x) => ({ procedures: [...x.procedures.filter((y) => y.id !== fin.id), fin] }), `${nouvelle ? 'Procédure créée' : 'Procédure modifiée'} : ${fin.titre}`)
          naviguer(`/admin/guide/${fin.id}`, { replace: true }); setEdition(false)
        }} style={{ maxWidth: 760, display: 'grid', gap: 14 }}>
          <div className="a-form">
            <label className="a-champ">Titre<input value={p.titre} onChange={(e) => setP({ ...p, titre: e.target.value })} /></label>
            <label className="a-champ">Catégorie<input list="categories-guide" value={p.categorie} onChange={(e) => setP({ ...p, categorie: e.target.value })} /></label>
            <datalist id="categories-guide">{[...new Set([...CATEGORIES_GUIDE, ...d.procedures.map((x) => x.categorie)])].map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <label className="a-champ">Contenu<textarea rows={14} value={p.contenu} onChange={(e) => setP({ ...p, contenu: e.target.value })} /></label>
          <p className="discret" style={{ fontSize: 12.5, margin: 0 }}>Mise en forme : « ## » pour un intertitre, « - » pour une liste, « 1. » pour des étapes numérotées, **texte** pour du gras.</p>
          {p.contenu.trim() && <Section titre="Aperçu" style={{ marginTop: 4 }}><div className="a-carte" style={{ background: 'var(--beige-clair)' }}><TexteFormate texte={p.contenu} /></div></Section>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="submit" className="a-btn" disabled={!p.titre.trim()}>Enregistrer</button>
            <button type="button" className="a-btn-discret" onClick={() => (nouvelle ? naviguer('/admin/guide') : setEdition(false))}>Annuler</button>
            {!nouvelle && (confirmer
              ? <button type="button" className="a-btn" style={{ background: '#8A2A22' }} onClick={() => { maj((x) => ({ procedures: x.procedures.filter((y) => y.id !== p.id) }), `Procédure supprimée : ${p.titre}`); naviguer('/admin/guide') }}>Confirmer la suppression</button>
              : <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => setConfirmer(true)}>Supprimer</button>)}
          </div>
        </form>
      )}
    </CadreAdmin>
  )
}
