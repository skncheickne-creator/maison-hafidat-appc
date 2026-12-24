// Administration › Contacts (annuaire interne) et Messages (messagerie interne, messages collectifs, groupes).

import { quandMessage } from '../commun/Messagerie'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AvatarPerso from '../commun/AvatarPerso'
import { useMessagerie } from '../commun/messagerieStore'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import ChoixCible from './Cible'
import { conversationsAdmin } from './conversations'
import { useEcrire } from './Eleves'
import { STATUTS_ELEVE, destinatairesDe, maj, nouvelId, peut, useAdmin, libelleCible, type Cible } from './store'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Section, Tableau } from './ui'
import { MODE_REEL } from '../auth/local'
import { BoutonIA } from './AssistantIA'

/* ---------- Contacts ---------- */

export function ContactsAdmin() {
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const ecrire = useEcrire()
  const [q, setQ] = useState('')
  const [type, setType] = useState<'tous' | 'eleves' | 'enseignantes'>('tous')
  const voitEleves = peut('eleves', d), voitEns = peut('enseignantes', d)
  const contacts = [
    ...Object.values(d.eleves).filter((x) => eleves[x.id]).map((x) => ({ id: x.id, type: 'eleves' as const, p: eleves[x.id], nom: `${eleves[x.id].prenom} ${eleves[x.id].nom}`, role: STATUTS_ELEVE[x.statut].nom, email: x.email, tel: x.telephone, statut: x.statut })),
    ...Object.values(enseignantes).map((e) => ({ id: e.id, type: 'enseignantes' as const, p: e, nom: `${e.prenom} ${e.nom}`, role: e.fonction, email: d.enseignantes[e.id]?.email ?? '', tel: e.telephone, statut: undefined })),
  ].filter((c) => type === 'tous' || c.type === type)
    .filter((c) => { const t = q.trim().toLowerCase(); return !t || `${c.nom} ${c.email}`.toLowerCase().includes(t) })
    .sort((a, b) => a.nom.localeCompare(b.nom))
  const masque = <span className="discret" style={{ fontStyle: 'italic' }}>Réservé</span>
  return (
    <CadreAdmin actif="contacts">
      <EnTeteAdmin titre="Contacts" />
      <div className="a-outils"><Recherche valeur={q} onChange={setQ} placeholder="Rechercher un nom, un e-mail…" /></div>
      <Filtres label="Type" valeur={type} onChange={setType} options={[['tous', 'Tous'], ['eleves', 'Élèves'], ['enseignantes', 'Enseignantes']]} />
      <Tableau colonnes={[{ titre: 'Nom', largeur: '1.3fr', mobile: 'titre' }, { titre: 'Rôle', largeur: '1fr' }, { titre: 'E-mail', largeur: '1.5fr' }, { titre: 'Téléphone', largeur: '1fr' }, { titre: '', largeur: '1.3fr' , mobile: 'bloc' }]}
        lignes={contacts.map((c) => {
          const autorise = c.type === 'eleves' ? voitEleves : voitEns
          return { cle: c.type + c.id, cellules: [
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><AvatarPerso p={c.p} taille={28} label="" />{c.nom}</span>,
            c.role, autorise ? c.email : masque, autorise ? (c.tel || '—') : masque,
            <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
              {autorise && <Link to={`/admin/${c.type}/${c.id}`} className="a-btn-discret a-petit">Dossier</Link>}
              <button type="button" className="a-btn-discret a-petit" onClick={() => ecrire({ id: c.id, prenom: c.p.prenom, nom: c.p.nom }, c.type)}>Écrire</button>
              {peut('emails', d) && <Link to={`/admin/emails/nouveau?${c.type === 'eleves' ? 'eleve' : 'enseignante'}=${c.id}`} className="a-btn-discret a-petit">E-mail</Link>}
            </span>,
          ] }
        })} />
      <p className="discret" style={{ fontSize: 12, marginTop: 12 }}>Les coordonnées ne s’affichent que pour les comptes autorisés à gérer les élèves ou les enseignantes.</p>
    </CadreAdmin>
  )
}

/* ---------- Messages ---------- */

export function MessagesAdmin() {
  const { conversations } = useMessagerie('admin', conversationsAdmin)
  const [params, setParams] = useSearchParams()
  const onglet = params.get('onglet') ?? 'eleves'
  const [q, setQ] = useState('')
  const [nonLus, setNonLus] = useState(false)
  const liste = conversations.filter((c) => c.groupe === onglet).filter((c) => !nonLus || c.nonLus)
    .filter((c) => { const t = q.trim().toLowerCase(); return !t || c.nom.toLowerCase().includes(t) || c.messages.some((m) => m.texte.toLowerCase().includes(t)) })
  const compte = (g: string) => conversations.filter((c) => c.groupe === g).reduce((t, c) => t + (c.nonLus ?? 0), 0)
  return (
    <CadreAdmin actif="messages">
      <EnTeteAdmin titre="Messages" etat="partiel" actions={<>
        <Link to="/admin/messages/nouveau?type=collectif" className="a-btn-contour a-petit">Message collectif</Link>
        <Link to="/admin/messages/nouveau?type=groupe" className="a-btn-discret a-petit">Nouveau groupe</Link>
        <Link to="/admin/messages/nouveau" className="a-btn a-petit">{IA.plus}Nouvelle conversation</Link>
      </>} />
      <nav className="a-onglets" aria-label="Conversations">
        {[['eleves', 'Élèves'], ['enseignantes', 'Enseignantes'], ['groupes', 'Groupes']].map(([k, l]) => (
          <button key={k} type="button" className={onglet === k ? 'actif' : ''} onClick={() => setParams({ onglet: k })}>{l}{compte(k) ? ` (${compte(k)})` : ''}</button>
        ))}
      </nav>
      <div className="a-outils" style={{ marginTop: 12 }}>
        <Recherche valeur={q} onChange={setQ} placeholder="Rechercher une conversation, un message…" />
        <button type="button" aria-pressed={nonLus} className={'a-filtre' + (nonLus ? ' actif' : '')} onClick={() => setNonLus(!nonLus)} style={{ height: 42 }}>Non lus</button>
      </div>
      <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
        {liste.map((c) => (
          <li key={c.id}>
            <Link to={`/admin/messages/${c.id}`} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--sable)', textDecoration: 'none', color: 'inherit' }}>
              <span aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 21, background: c.groupe === 'groupes' ? 'var(--encre)' : 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, flexShrink: 0 }}>{c.initiales}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 15, fontWeight: c.nonLus ? 700 : 600 }}>{c.nom}</span>
                <span className="discret" style={{ display: 'block', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.apercu}</span>
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, fontSize: 12 }} className="discret">
                {quandMessage(c.dernierLe ?? c.messages.at(-1)?.le, c.messages.at(-1)?.heure)}
                {c.nonLus ? <span style={{ minWidth: 20, height: 20, borderRadius: 10, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 11.5, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.nonLus}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!liste.length && <p className="discret" style={{ fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Aucune conversation.</p>}
      {MODE_REEL ? <Note>Conversations individuelles, groupes et messages collectifs, remis réellement aux destinataires, avec une notification. Les échanges entre une élève et son enseignante restent entre elles : l’administration ne les voit pas, et inversement.</Note> : <Note>Opérationnel : conversations individuelles, groupes, messages collectifs et messages vocaux, sur cet appareil. À venir avec le serveur : remise réelle aux destinataires, envoi de documents, d’images et de liens. Les échanges entre une élève et l’administration ne sont jamais visibles par son enseignante.</Note>}
    </CadreAdmin>
  )
}

export function NouveauMessage() {
  const [params] = useSearchParams()
  const type = (params.get('type') ?? 'individuel') as 'individuel' | 'collectif' | 'groupe'
  const naviguer = useNavigate()
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const ecrire = useEcrire()
  const { creer, creerPlusieurs, creerGroupe } = useMessagerie('admin', conversationsAdmin)
  const [cible, setCible] = useState<Cible>(type === 'groupe' ? { type: 'enseignantes', ids: [] } : { type: 'eleves', ids: [] })
  const [texte, setTexte] = useState('')
  const [nomGroupe, setNomGroupe] = useState('')
  const [q, setQ] = useState('')
  const heure = new Date().toTimeString().slice(0, 5)
  const personnes = [
    ...Object.values(d.eleves).filter((x) => x.statut !== 'ancienne' && eleves[x.id]).map((x) => ({ id: x.id, prenom: eleves[x.id].prenom, nom: eleves[x.id].nom, type: 'eleves' as const })),
    ...Object.values(enseignantes).map((e) => ({ id: e.id, prenom: e.prenom, nom: e.nom, type: 'enseignantes' as const })),
  ].filter((p) => !q.trim() || `${p.prenom} ${p.nom}`.toLowerCase().includes(q.trim().toLowerCase()))
  const dest = destinatairesDe(cible, d)
  const nb = dest.eleves.length + dest.enseignantes.length

  if (type === 'individuel') return (
    <CadreAdmin actif="messages">
      <EnTeteAdmin titre="Nouvelle conversation" surtitre="Messages" retour="/admin/messages" />
      <div className="a-outils"><Recherche valeur={q} onChange={setQ} placeholder="Rechercher une élève ou une enseignante…" /></div>
      <Tableau colonnes={[{ titre: 'Nom', largeur: '2fr', mobile: 'titre' }, { titre: 'Rôle', largeur: '1fr', mobile: 'droite' }]}
        lignes={personnes.map((p) => ({ cle: p.type + p.id, cellules: [<button type="button" onClick={() => ecrire(p, p.type)} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', fontWeight: 700, color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>{p.prenom} {p.nom}</button>, <span className="discret">{p.type === 'eleves' ? 'Élève' : 'Enseignante'}</span>] }))} />
    </CadreAdmin>
  )

  const envoyer = () => {
    if (!texte.trim() || !nb) return
    if (type === 'collectif') {
      creerPlusieurs([
        ...dest.eleves.map((id) => ({ c: { id, groupe: 'eleves', nom: `${eleves[id]?.prenom} ${eleves[id]?.nom}`, initiales: (eleves[id]?.prenom ?? '?').slice(0, 1), apercu: '', messages: conversationsAdmin.find((x) => x.id === id)?.messages ?? [] }, m: { de: 'moi' as const, texte: texte.trim().replaceAll('{prenom}', eleves[id]?.prenom ?? ''), heure } })),
        ...dest.enseignantes.map((id) => ({ c: { id, groupe: 'enseignantes', nom: `Moualima ${enseignantes[id]?.prenom}`, initiales: (enseignantes[id]?.prenom ?? '?').slice(0, 1), apercu: '', messages: conversationsAdmin.find((x) => x.id === id)?.messages ?? [] }, m: { de: 'moi' as const, texte: texte.trim().replaceAll('{prenom}', enseignantes[id]?.prenom ?? ''), heure } })),
      ])
      maj(() => ({}), `Message collectif envoyé : ${libelleCible(cible)} (${nb})`)
      naviguer('/admin/messages', { replace: true })
    } else {
      const nom = nomGroupe.trim() || 'Groupe'
      if (MODE_REEL) {
        const cle = creerGroupe(nom, [...dest.eleves.map((x) => `eleve:${x}`), ...dest.enseignantes.map((x) => `enseignante:${x}`)], texte.trim())
        maj(() => ({}), `Groupe créé : ${nom} (${nb} membres)`)
        return naviguer(`/admin/messages/${cle}`, { replace: true })
      }
      const id = nouvelId('groupe')
      creer({ id, groupe: 'groupes', nom: `${nom} · ${nb} membres`, initiales: nom.slice(0, 2).toUpperCase(), apercu: '', messages: [] }, { de: 'moi', texte: texte.trim(), heure })
      maj(() => ({}), `Groupe créé : ${nom} (${nb} membres)`)
      naviguer(`/admin/messages/${id}`, { replace: true })
    }
  }
  return (
    <CadreAdmin actif="messages">
      <EnTeteAdmin titre={type === 'collectif' ? 'Message collectif' : 'Nouveau groupe'} surtitre="Messages" retour="/admin/messages" />
      <form onSubmit={(e) => { e.preventDefault(); envoyer() }} style={{ maxWidth: 720 }}>
        {type === 'groupe' && <label className="a-champ" style={{ marginBottom: 14 }}>Nom du groupe<input value={nomGroupe} onChange={(e) => setNomGroupe(e.target.value)} placeholder="Ex. : Élèves du Juz ‘Amma" /></label>}
        <ChoixCible valeur={cible} onChange={setCible} types={type === 'groupe' ? ['enseignantes', 'eleves', 'toutes-enseignantes', 'eleves-enseignante', 'formule'] : undefined} />
        <Section titre="Message" style={{ marginTop: 18 }}>
          <span style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}><BoutonIA valeur={texte} onChange={setTexte} contexte={type === 'collectif' ? 'Message collectif de l’administration, envoyé à chaque personne séparément.' : 'Premier message d’un groupe de discussion.'} /></span>
          <label className="a-champ"><span className="sr">Message</span><textarea rows={5} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={type === 'collectif' ? 'Assalamou ‘aleykoum {prenom}, …' : 'Premier message du groupe…'} /></label>
          {type === 'collectif' && <p className="discret" style={{ fontSize: 12.5, margin: '6px 0 0' }}>Chaque destinataire reçoit le message dans sa propre conversation : personne ne voit les autres destinataires. {'{prenom}'} est remplacé par le prénom de chacune.</p>}
        </Section>
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button type="submit" className="a-btn" disabled={!texte.trim() || !nb}>{type === 'collectif' ? `Envoyer à ${nb} destinataire${nb > 1 ? 's' : ''}` : 'Créer le groupe'}</button>
          <Link to="/admin/messages" className="a-btn-discret">Annuler</Link>
        </div>
      </form>
    </CadreAdmin>
  )
}

