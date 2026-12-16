// Administration › Messages automatiques, Calendrier, Comptes et autorisations, Journal des actions.

import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  PERMISSIONS, TYPES_EVENEMENT_ADMIN, aujourdhui, compteActif, maj, nouvelId, useAdmin,
  type Automatisation, type Canal, type CompteAdmin, type Evenement, type Permission, type TypeEvenementAdmin,
} from './store'
import { VARIABLES } from './Emails'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Section, Statut, Tableau, Vide, dateFr, dateHeureFr } from './ui'
import { Interrupteur } from '../profil/Profil'
import { MODE_REEL } from '../auth/local'
import { LibelleIA } from './AssistantIA'

const CANAUX: Record<Canal, string> = { notification: 'Notification', message: 'Message interne', email: 'E-mail' }

/* ---------- Messages automatiques ---------- */

export function AutomatisationsAdmin() {
  const d = useAdmin()
  const groupes = [...new Set(d.automatisations.map((a) => a.groupe))]
  return (
    <CadreAdmin actif="automatisations">
      <EnTeteAdmin titre="Messages automatiques" etat="serveur" />
      <Note>Les réglages sont enregistrés. L’envoi automatique (à l’heure, après un délai ou selon une condition) sera assuré par le serveur ; aucun message automatique ne part encore.</Note>
      {groupes.map((g) => (
        <Section key={g} titre={g}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
            {d.automatisations.filter((a) => a.groupe === g).map((a) => (
              <li key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--sable)' }}>
                <Link to={`/admin/automatisations/${a.id}`} style={{ flex: 1, minWidth: 0, textDecoration: 'none', color: 'inherit' }}>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: a.actif ? undefined : 'var(--discret)' }}>{a.nom}</span>
                  <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{a.declencheur} · {a.canaux.map((c) => CANAUX[c]).join(', ')} · {a.destinataires}</span>
                </Link>
                <Interrupteur actif={a.actif} libelle={`Activer : ${a.nom}`} onChange={(v) => maj((x) => ({ automatisations: x.automatisations.map((y) => (y.id === a.id ? { ...y, actif: v } : y)) }), `${a.nom} ${v ? 'activé' : 'désactivé'}`)} />
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </CadreAdmin>
  )
}

export function EditeurAutomatisation() {
  const { id } = useParams()
  const d = useAdmin()
  const naviguer = useNavigate()
  const origine = d.automatisations.find((a) => a.id === id)
  const [a, setA] = useState<Automatisation | undefined>(origine)
  if (!a) return <CadreAdmin actif="automatisations"><EnTeteAdmin titre="Introuvable" retour="/admin/automatisations" surtitre="Messages automatiques" /></CadreAdmin>
  const variables = [...VARIABLES.map(([v, l]) => [v, l]), ['{eleve}', 'Élève'], ['{heure}', 'Heure du cours'], ['{jours}', 'Nombre de jours']]
  return (
    <CadreAdmin actif="automatisations">
      <EnTeteAdmin titre={a.nom} surtitre="Messages automatiques" retour="/admin/automatisations" />
      <form onSubmit={(e) => { e.preventDefault(); maj((x) => ({ automatisations: x.automatisations.map((y) => (y.id === a.id ? a : y)) }), `Message automatique modifié : ${a.nom}`); naviguer('/admin/automatisations') }} style={{ maxWidth: 760, display: 'grid', gap: 14 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14.5 }}><Interrupteur actif={a.actif} libelle="Activer" onChange={(v) => setA({ ...a, actif: v })} />{a.actif ? 'Activé' : 'Désactivé'}</label>
        <label className="a-champ"><LibelleIA libelle="Message" valeur={a.message} onChange={(v) => setA({ ...a, message: v })} contexte="Message automatique envoyé par l’institut." /><textarea rows={4} value={a.message} onChange={(e) => setA({ ...a, message: e.target.value })} /></label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{variables.map(([v, l]) => <button key={v} type="button" className="a-filtre" style={{ height: 28, fontSize: 12 }} onClick={() => setA({ ...a, message: `${a.message}${a.message.endsWith(' ') || !a.message ? '' : ' '}${v}` })}>{l}</button>)}</div>
        <div className="a-form">
          <label className="a-champ">Destinataires<select value={a.destinataires} onChange={(e) => setA({ ...a, destinataires: e.target.value })}>{[...new Set([a.destinataires, 'Toutes les élèves actives', 'Élèves concernées', 'Enseignante de l’élève', 'Enseignante concernée', 'Élève et enseignante', 'Administration'])].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="a-champ">Déclenchement<input value={a.declencheur} onChange={(e) => setA({ ...a, declencheur: e.target.value })} placeholder="Ex. : chaque jour à 20:00, 48 heures après…" /></label>
        </div>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className="a-champ" style={{ marginBottom: 6 }}>Canaux d’envoi</legend>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(Object.keys(CANAUX) as Canal[]).map((c) => { const on = a.canaux.includes(c); return <button key={c} type="button" aria-pressed={on} className={'a-filtre' + (on ? ' actif' : '')} onClick={() => setA({ ...a, canaux: on ? a.canaux.filter((x) => x !== c) : [...a.canaux, c] })}>{CANAUX[c]}</button> })}
          </div>
        </fieldset>
        <Section titre="Historique des envois" style={{ marginTop: 6 }}>
          {a.historique.length ? <ul className="liste">{a.historique.map((h, i) => <li key={i}>{dateHeureFr(h.date)} · {h.nombre} envois</li>)}</ul> : <Vide>Aucun envoi pour le moment.</Vide>}
        </Section>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="submit" className="a-btn">Enregistrer</button>
          <Link to="/admin/automatisations" className="a-btn-discret">Annuler</Link>
        </div>
      </form>
    </CadreAdmin>
  )
}

/* ---------- Calendrier ---------- */

export function CalendrierAdmin() {
  const d = useAdmin()
  const [edition, setEdition] = useState<Evenement | null>(null)
  const [voirPasses, setVoirPasses] = useState(false)
  const auj = aujourdhui()
  const liste = [...d.calendrier].filter((e) => voirPasses || (e.fin ?? e.debut) >= auj).sort((a, b) => a.debut.localeCompare(b.debut))
  const mois = [...new Set(liste.map((e) => e.debut.slice(0, 7)))]
  const vierge = (): Evenement => ({ id: nouvelId('cal'), debut: auj, type: 'evenement', titre: '', public: 'tous' })
  return (
    <CadreAdmin actif="calendrier">
      <EnTeteAdmin titre="Calendrier de l’institut" actions={<button type="button" className="a-btn" onClick={() => setEdition(vierge())}>{IA.plus}Ajouter un événement</button>} />
      <p className="discret" style={{ fontSize: 13.5, margin: '0 0 6px' }}>Synchronisé avec le calendrier des espaces élève et enseignante, selon les personnes concernées.</p>
      {edition && <FormEvenement e={edition} fermer={() => setEdition(null)} />}
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, marginTop: 10 }}><input type="checkbox" checked={voirPasses} onChange={(e) => setVoirPasses(e.target.checked)} style={{ accentColor: 'var(--bordeaux)' }} />Afficher les événements passés</label>
      {mois.map((m) => (
        <Section key={m} titre={new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase())}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
            {liste.filter((e) => e.debut.startsWith(m)).map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => setEdition(e)} style={{ width: '100%', display: 'flex', gap: 14, alignItems: 'baseline', padding: '11px 0', border: 0, borderBottom: '1px solid var(--sable)', background: 'none', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
                  <span style={{ width: 92, flexShrink: 0, fontFamily: 'var(--titre)', fontSize: 17, fontWeight: 600 }}>{dateFr(e.debut).replace(/ \d{4}$/, '')}{e.fin ? ` – ${dateFr(e.fin).replace(/ \d{4}$/, '')}` : ''}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', fontWeight: 700, color: TYPES_EVENEMENT_ADMIN[e.type].couleur }}>{TYPES_EVENEMENT_ADMIN[e.type].nom}</span>
                    <span style={{ display: 'block', fontSize: 15 }}>{e.titre}</span>
                    {e.detail && <span className="discret" style={{ display: 'block', fontSize: 13 }}>{e.detail}</span>}
                  </span>
                  <span className="discret" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{{ tous: 'Tout l’institut', eleves: 'Élèves', enseignantes: 'Enseignantes' }[e.public]}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      {!liste.length && <Vide>Aucun événement à venir.</Vide>}
    </CadreAdmin>
  )
}

function FormEvenement({ e: depart, fermer }: { e: Evenement; fermer: () => void }) {
  const d = useAdmin()
  const [e, setE] = useState<Evenement>(depart)
  const existe = d.calendrier.some((x) => x.id === e.id)
  return (
    <form className="a-carte" style={{ marginTop: 12 }} onSubmit={(x) => { x.preventDefault(); if (!e.titre.trim()) return; const ev = { ...e, fin: e.fin && e.fin > e.debut ? e.fin : undefined }; maj((y) => ({ calendrier: [ev, ...y.calendrier.filter((z) => z.id !== e.id)] }), `${existe ? 'Événement modifié' : 'Événement ajouté'} : ${e.titre}`); fermer() }}>
      <h2 className="titre-section" style={{ fontSize: 21 }}>{existe ? 'Modifier l’événement' : 'Nouvel événement'}</h2>
      <div className="a-form" style={{ marginTop: 10 }}>
        <label className="a-champ">Type<select value={e.type} onChange={(x) => setE({ ...e, type: x.target.value as TypeEvenementAdmin })}>{(Object.keys(TYPES_EVENEMENT_ADMIN) as TypeEvenementAdmin[]).map((t) => <option key={t} value={t}>{TYPES_EVENEMENT_ADMIN[t].nom}</option>)}</select></label>
        <label className="a-champ">Titre<input value={e.titre} onChange={(x) => setE({ ...e, titre: x.target.value })} /></label>
        <label className="a-champ">Début<input type="date" value={e.debut} onChange={(x) => setE({ ...e, debut: x.target.value })} /></label>
        <label className="a-champ">Fin (facultatif)<input type="date" value={e.fin ?? ''} min={e.debut} onChange={(x) => setE({ ...e, fin: x.target.value || undefined })} /></label>
        <label className="a-champ">Personnes concernées<select value={e.public} onChange={(x) => setE({ ...e, public: x.target.value as Evenement['public'] })}><option value="tous">Tout l’institut</option><option value="eleves">Élèves</option><option value="enseignantes">Enseignantes</option></select></label>
        <label className="a-champ">Précision<input value={e.detail ?? ''} onChange={(x) => setE({ ...e, detail: x.target.value || undefined })} placeholder="Horaire, lieu…" /></label>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <button type="submit" className="a-btn a-petit" disabled={!e.titre.trim()}>Enregistrer</button>
        <button type="button" className="a-btn-discret a-petit" onClick={fermer}>Annuler</button>
        {existe && <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { maj((y) => ({ calendrier: y.calendrier.filter((z) => z.id !== e.id) }), `Événement supprimé : ${e.titre}`); fermer() }}>Supprimer</button>}
      </div>
    </form>
  )
}

/* ---------- Comptes et autorisations ---------- */

export function ComptesAdmin() {
  const d = useAdmin()
  const [nouveau, setNouveau] = useState(false)
  const [edition, setEdition] = useState<string | null>(null)
  return (
    <CadreAdmin actif="comptes">
      <EnTeteAdmin titre="Comptes et autorisations" etat="serveur" actions={!MODE_REEL && <button type="button" className="a-btn" onClick={() => setNouveau(true)}>{IA.plus}Créer un compte administratif</button>} />
      {MODE_REEL ? <Note>Pour l’instant, chaque compte administratif a tous les droits, vérifiés par le serveur. Les comptes administratifs aux autorisations limitées seront ajoutés plus tard ; d’ici là, une administratrice supplémentaire se crée dans Supabase, comme votre propre compte.</Note> : <Note>Démonstration : les autorisations masquent ici les rubriques non permises. En production, elles seront vérifiées par le serveur à chaque action, et une administratrice ne pourra ni modifier ses propres autorisations ni accéder aux réglages de la fondatrice.</Note>}
      {nouveau && <FormCompte fermer={() => setNouveau(false)} />}
      <Tableau colonnes={[{ titre: 'Compte', largeur: '1.3fr', mobile: 'titre' }, { titre: 'Rôle', largeur: '.9fr', mobile: 'droite' }, { titre: 'Autorisations', largeur: '2fr' }, { titre: '', largeur: '1.4fr' , mobile: 'bloc' }]}
        lignes={d.comptes.map((c) => ({ cle: c.id, cellules: [
          <span><span style={{ display: 'block' }}>{c.role === 'fondatrice' ? 'Fondatrice' : `${c.prenom} ${c.nom}`}</span><span className="discret" style={{ display: 'block', fontWeight: 400, fontSize: 12.5 }}>{c.email}</span></span>,
          c.role === 'fondatrice' ? <Statut fond="#F2DDE0" encre="#6E2633">Fondatrice</Statut> : <Statut fond={c.statut === 'suspendue' ? '#F2D9D3' : '#EFE0C6'} encre={c.statut === 'suspendue' ? '#8A2A22' : '#6B4A1F'}>{c.statut === 'invitee' ? 'Administratrice · invitée' : c.statut === 'suspendue' ? 'Suspendue' : 'Administratrice'}</Statut>,
          c.role === 'fondatrice' ? 'Toutes, y compris les réglages réservés' : c.permissions.map((p) => PERMISSIONS[p]).join(', ') || 'Aucune',
          c.role === 'fondatrice' ? '' : <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="a-btn-discret a-petit" onClick={() => setEdition(edition === c.id ? null : c.id)}>Autorisations</button>
            <button type="button" className="a-btn-discret a-petit" onClick={() => maj(() => ({ session: c.id }))}>Voir comme elle</button>
            <button type="button" className="a-btn-discret a-petit" onClick={() => maj((x) => ({ comptes: x.comptes.map((y) => (y.id === c.id ? { ...y, statut: y.statut === 'suspendue' ? 'active' : 'suspendue' } : y)) }), `Compte de ${c.prenom} ${c.statut === 'suspendue' ? 'réactivé' : 'suspendu'}`)}>{c.statut === 'suspendue' ? 'Réactiver' : 'Suspendre'}</button>
          </span>,
        ] }))} />
      {edition && <FormCompte compte={d.comptes.find((c) => c.id === edition)} fermer={() => setEdition(null)} />}
    </CadreAdmin>
  )
}

function FormCompte({ compte, fermer }: { compte?: CompteAdmin; fermer: () => void }) {
  const [c, setC] = useState<CompteAdmin>(compte ?? { id: nouvelId('admin'), prenom: '', nom: '', email: '', role: 'administratrice', permissions: [], statut: 'invitee', creeLe: aujourdhui() })
  const d = useAdmin()
  const soiMeme = compteActif(d).id === c.id
  return (
    <form className="a-carte" style={{ marginTop: 14 }} onSubmit={(e) => {
      e.preventDefault(); if (soiMeme || !c.prenom.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return
      maj((x) => ({ comptes: x.comptes.some((y) => y.id === c.id) ? x.comptes.map((y) => (y.id === c.id ? c : y)) : [...x.comptes, c] }), compte ? `Autorisations de ${c.prenom} modifiées : ${c.permissions.map((p) => PERMISSIONS[p]).join(', ') || 'aucune'}` : `Compte administratif créé pour ${c.prenom} ${c.nom}`)
      fermer()
    }}>
      <h2 className="titre-section" style={{ fontSize: 21 }}>{compte ? `Autorisations de ${c.prenom}` : 'Nouveau compte administratif'}</h2>
      {!compte && (
        <div className="a-form" style={{ marginTop: 10 }}>
          <label className="a-champ">Prénom<input value={c.prenom} onChange={(e) => setC({ ...c, prenom: e.target.value })} /></label>
          <label className="a-champ">Nom<input value={c.nom} onChange={(e) => setC({ ...c, nom: e.target.value })} /></label>
          <label className="a-champ">E-mail<input type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></label>
        </div>
      )}
      <fieldset style={{ border: 0, margin: '12px 0 0', padding: 0 }}>
        <legend className="a-champ" style={{ marginBottom: 6 }}>Autorisations</legend>
        <div className="a-grille" style={{ gap: 4 }}>
          {(Object.keys(PERMISSIONS) as Permission[]).map((p) => (
            <label key={p} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14.5, padding: '6px 0' }}>
              <input type="checkbox" checked={c.permissions.includes(p)} disabled={soiMeme} onChange={(e) => setC({ ...c, permissions: e.target.checked ? [...c.permissions, p] : c.permissions.filter((x) => x !== p) })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />{PERMISSIONS[p]}
            </label>
          ))}
        </div>
      </fieldset>
      {!compte && <p className="discret" style={{ fontSize: 12.5, margin: '8px 0 0' }}>L’invitation partira par e-mail une fois le service d’envoi et les comptes serveur configurés.</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="submit" className="a-btn a-petit">{compte ? 'Enregistrer' : 'Créer le compte'}</button>
        <button type="button" className="a-btn-discret a-petit" onClick={fermer}>Annuler</button>
      </div>
    </form>
  )
}

/* ---------- Journal ---------- */

export function JournalAdmin() {
  const d = useAdmin()
  const [q, setQ] = useState('')
  const [par, setPar] = useState('tous')
  const auteurs = [...new Set(d.journal.map((j) => j.par))]
  return (
    <CadreAdmin actif="journal">
      <EnTeteAdmin titre="Journal des actions" />
      <div className="a-outils"><Recherche valeur={q} onChange={setQ} placeholder="Rechercher une action…" /></div>
      <Filtres label="Auteur" valeur={par} onChange={setPar} options={[['tous', 'Tout le monde'], ...auteurs.map((a) => [a, a] as [string, string])]} />
      <Tableau colonnes={[{ titre: 'Action', largeur: '2.4fr', mobile: 'titre' }, { titre: 'Par', largeur: '1fr' }, { titre: 'Date', largeur: '1fr' }]}
        lignes={d.journal.filter((j) => (par === 'tous' || j.par === par) && (!q.trim() || j.action.toLowerCase().includes(q.trim().toLowerCase()))).map((j) => ({ cle: j.id, cellules: [j.action, j.par, dateHeureFr(j.date)] }))}
        vide="Aucune action." />
      <p className="discret" style={{ fontSize: 12, marginTop: 12 }}>En production, ce journal sera tenu par le serveur et ne pourra pas être modifié.</p>
    </CadreAdmin>
  )
}
