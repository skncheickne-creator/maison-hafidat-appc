// Administration › Élèves : liste (recherche, filtres), ajout et dossier individuel.

import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import AvatarPerso from '../commun/AvatarPerso'
import { avatars } from '../commun/AvatarFemme'
import { useMessagerie } from '../commun/messagerieStore'
import { useCoursEleve, useCoursEnseignante, CATS_TRAVAIL, enregistrerEvaluation, supprimerEvaluation, type Evaluation } from '../cours/store'
import { statistiques, arrondiPages } from '../progression/calcul'
import { progressionDe, useProgression } from '../progression/store'
import { programmeDe, useProgrammes } from '../programme/store'
import { BILANS, bilan, commentaireDe, joursManquants, suivisDe, useSuivis } from '../suivi/store'
import { documentsEleve, useEquipe, TYPES_DOCUMENT } from '../profil/equipe'
import { useProfils, type Formule } from '../profil/store'
import { conversationsAdmin } from './conversations'
import {
  ETATS_INVITATION, STATUTS_ELEVE, envoyerInvitation, etapesInscription, aujourdhui, ajouterEleve, attribuerBinome, majDossierEleve, nouvelId,
  compteActif, formulesActives, lireAdmin, maj, nomEleve, titreEnseignante, toutesFormules, useAdmin, type StatutEleve,
} from './store'
import { BlocCompte, EtapesInscription, inviterPourDe } from './Compte'
import { MODE_REEL } from '../auth/local'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Section, Selecteur, Statut, Tableau, Vide, dateFr, euros } from './ui'
import ChampTelephone from './Telephone'
import { useBrouillon } from '../commun/navigation'
import { historiqueCours, libelleCours, usePlanning } from '../planning/store'
import { DevoirsLecture } from '../devoirs/Pages'


/** Ouvre (ou crée) la conversation de l'administration avec une personne. */
export function useEcrire() {
  const naviguer = useNavigate()
  const { discussionAvec } = useMessagerie('admin', conversationsAdmin)
  return (p: { id: string; prenom: string; nom: string }, groupe: 'eleves' | 'enseignantes') =>
    naviguer(`/admin/messages/${discussionAvec({ id: p.id, prenom: p.prenom, nom: `${p.prenom} ${p.nom}`, role: groupe === 'eleves' ? 'Élève' : 'Enseignante', avatar: avatars.sable }, groupe)}`)
}

/* ---------- Liste ---------- */

export default function ListeElevesAdmin() {
  const d = useAdmin()
  const { eleves, abonnements } = useProfils()
  const { enseignantes } = useEquipe()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const statut = (params.get('statut') ?? 'toutes') as StatutEleve | 'toutes'
  const [ens, setEns] = useState('toutes')
  const [formule, setFormule] = useState('toutes')
  const dossiers = Object.values(d.eleves)
  const compte = (s: StatutEleve) => dossiers.filter((x) => x.statut === s).length
  const liste = dossiers
    .filter((x) => statut === 'toutes' || x.statut === statut)
    .filter((x) => ens === 'toutes' || (ens === 'aucune' ? !x.enseignante : x.enseignante === ens))
    .filter((x) => formule === 'toutes' || abonnements[x.id]?.formule === formule)
    .filter((x) => { const p = eleves[x.id]; const t = q.trim().toLowerCase(); return !t || `${p?.prenom} ${p?.nom} ${x.email}`.toLowerCase().includes(t) })
    .sort((a, b) => (eleves[a.id]?.prenom ?? '').localeCompare(eleves[b.id]?.prenom ?? ''))

  return (
    <CadreAdmin actif="eleves">
      <EnTeteAdmin titre="Élèves" actions={<Link to="/admin/eleves/nouvelle" className="a-btn">{IA.plus}Ajouter une élève</Link>} />
      <div className="a-outils">
        <Recherche valeur={q} onChange={setQ} placeholder="Rechercher une élève, un e-mail…" />
        <Selecteur label="Enseignante" valeur={ens} onChange={setEns} options={[['toutes', 'Toutes les enseignantes'], ['aucune', 'Sans enseignante'], ...Object.values(enseignantes).map((e) => [e.id, `${e.prenom} ${e.nom}`] as [string, string])]} />
        <Selecteur label="Formule" valeur={formule} onChange={setFormule} options={[['toutes', 'Toutes les formules'], ...toutesFormules(d).map((f) => [f, f] as [string, string])]} />
      </div>
      <Filtres label="Statut" valeur={statut} onChange={(v) => setParams(v === 'toutes' ? {} : { statut: v })} options={[
        ['toutes', 'Toutes', dossiers.length], ['inscription', 'Inscription en cours', compte('inscription')], ['active', 'Actives', compte('active')],
        ['suspendue', 'Suspendues', compte('suspendue')], ['ancienne', 'Anciennes élèves', compte('ancienne')],
      ]} />
      <Tableau
        colonnes={[{ titre: 'Élève', largeur: '1.4fr', mobile: 'titre' }, { titre: 'Statut', largeur: '1.1fr', mobile: 'droite' }, { titre: 'Enseignante', largeur: '1fr' }, { titre: 'Formule', largeur: '.7fr' }, { titre: 'Paiement', largeur: '.8fr' }, { titre: 'Compte', largeur: '1fr', mobile: 'cache' }]}
        lignes={liste.map((x) => {
          const p = eleves[x.id], a = abonnements[x.id], st = STATUTS_ELEVE[x.statut]
          return {
            cle: x.id, lien: `/admin/eleves/${x.id}`,
            cellules: [
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><AvatarPerso p={p ?? { avatar: 'sable', prenom: x.id }} taille={30} label="" />{p ? `${p.prenom} ${p.nom}` : x.id}</span>,
              <Statut fond={st.fond} encre={st.encre}>{st.nom}</Statut>,
              x.enseignante ? (enseignantes[x.enseignante]?.prenom ?? x.enseignante) : x.statut === 'ancienne' ? '—' : <span style={{ color: '#8A2A22' }}>Sans enseignante</span>,
              a?.formule ?? '—',
              a ? <span style={{ color: a.statut === 'À jour' ? undefined : a.statut === 'En retard' ? '#8A2A22' : '#6B4A1F' }}>{a.statut}</span> : '—',
              x.statut === 'inscription' ? `Étapes ${etapesInscription(x.id, d).filter((e) => e.fait).length}/6` : x.statut === 'suspendue' ? 'Accès suspendu' : ETATS_INVITATION[x.invitation.etat],
            ],
          }
        })}
        vide="Aucune élève ne correspond à ces critères."
      />
    </CadreAdmin>
  )
}

/* ---------- Ajout ---------- */

export function NouvelleEleve() {
  const naviguer = useNavigate()
  const { enseignantes } = useEquipe()
  const d = useAdmin()
  const [f, setF, effacerBrouillon] = useBrouillon('nouvelle-eleve', { prenom: '', nom: '', email: '', telephone: '', pays: 'France', enseignante: '', formule: (formulesActives(lireAdmin())[0] ?? 'Thabat') as Formule, periodicite: 'Mensuelle', debut: aujourdhui(), statut: 'inscription' as StatutEleve, invitation: 'plus-tard' as 'maintenant' | 'plus-tard' })
  const [erreur, setErreur] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const valider = async () => {
    if (!f.prenom.trim() || !f.nom.trim()) return setErreur('Indiquez le prénom et le nom.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return setErreur('Indiquez une adresse e-mail valide.')
    const id = ajouterEleve({ ...f, prenom: f.prenom.trim(), nom: f.nom.trim(), email: f.email.trim(), enseignante: f.enseignante || null })
    if (f.statut !== 'inscription') majDossierEleve(id, { statut: f.statut })
    effacerBrouillon()
    let message = 'Dossier créé. Vous pourrez envoyer l’invitation depuis ce dossier.'
    if (f.invitation === 'maintenant') {
      if (MODE_REEL) {
        const r = await inviterPourDe('eleve', id, f.email.trim(), f.prenom.trim(), f.nom.trim())
        message = r.ok ? `Dossier créé. ${r.message ?? 'Invitation envoyée.'}` : `Dossier créé, mais l’invitation n’est pas partie : ${r.message ?? 'erreur inconnue'} Renvoyez-la depuis ce dossier.`
      } else { envoyerInvitation('eleve', id); message = 'Dossier créé. L’invitation est en file d’attente : elle partira dès que le service d’e-mails sera configuré.' }
    }
    naviguer(`/admin/eleves/${id}`, { state: { message } })
  }
  return (
    <CadreAdmin actif="eleves">
      <EnTeteAdmin titre="Ajouter une élève" surtitre="Élèves" retour="/admin/eleves" />
      <form onSubmit={(e) => { e.preventDefault(); valider() }} style={{ maxWidth: 760 }}>
        <Section titre="Informations personnelles" style={{ marginTop: 6 }}>
          <div className="a-form">
            <label className="a-champ">Prénom<input value={f.prenom} onChange={set('prenom')} autoComplete="off" /></label>
            <label className="a-champ">Nom<input value={f.nom} onChange={set('nom')} autoComplete="off" /></label>
            <label className="a-champ">E-mail (identifiant de connexion)<input type="email" value={f.email} onChange={set('email')} autoComplete="off" /></label>
            <ChampTelephone valeur={f.telephone} pays={f.pays} onChange={(v) => setF((x) => ({ ...x, telephone: v }))} />
            <label className="a-champ">Pays de résidence<input value={f.pays} onChange={set('pays')} /></label>
          </div>
        </Section>
        <Section titre="Inscription">
          <div className="a-form">
            <label className="a-champ">Statut de l’inscription<select value={f.statut} onChange={set('statut')}><option value="inscription">Inscription en cours</option><option value="active">Active</option></select></label>
            <label className="a-champ">Enseignante<select value={f.enseignante} onChange={set('enseignante')}><option value="">À attribuer plus tard</option>{Object.values(enseignantes).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}</select></label>
            <label className="a-champ">Formule<select value={f.formule} onChange={set('formule')}>{formulesActives(d).map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="a-champ">Périodicité du paiement<select value={f.periodicite} onChange={set('periodicite')}>{(d.formules[f.formule]?.periodicites ?? []).map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="a-champ">Date de début<input type="date" value={f.debut} onChange={set('debut')} /></label>
          </div>
          {d.formules[f.formule] && <p className="discret" style={{ fontSize: 13, margin: '10px 0 0' }}>{f.formule} : {d.formules[f.formule].seances} séance{d.formules[f.formule].seances > 1 ? 's' : ''} par semaine · {euros(d.formules[f.formule].tarif)} par mois.</p>}
        </Section>
        <ChoixInvitation valeur={f.invitation} onChange={(v) => setF({ ...f, invitation: v })} />
        {erreur && <Note ton="alerte">{erreur}</Note>}
        <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
          <button type="submit" className="a-btn">Créer le dossier</button>
          <Link to="/admin/eleves" className="a-btn-discret">Annuler</Link>
        </div>
      </form>
    </CadreAdmin>
  )
}

export function ChoixInvitation({ valeur, onChange }: { valeur: 'maintenant' | 'plus-tard'; onChange: (v: 'maintenant' | 'plus-tard') => void }) {
  return (
    <Section titre="Invitation">
      <div style={{ display: 'grid', gap: 8 }}>
        {([['maintenant', 'Envoyer l’invitation maintenant', 'Un e-mail avec un lien sécurisé pour créer son mot de passe.'], ['plus-tard', 'Envoyer l’invitation plus tard', 'Depuis le dossier, une fois le paiement ou le contrat réglés.']] as const).map(([v, t, sous]) => (
          <label key={v} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
            <input type="radio" name="invitation" checked={valeur === v} onChange={() => onChange(v)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--bordeaux)' }} />
            <span><span style={{ display: 'block', fontSize: 14.5, fontWeight: 700 }}>{t}</span><span className="discret" style={{ fontSize: 13 }}>{sous}</span></span>
          </label>
        ))}
      </div>
      <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>L’adresse e-mail sert d’identifiant. {MODE_REEL ? 'L’invitation part par e-mail : la personne crée elle-même son mot de passe.' : 'Tant que le service d’e-mails n’est pas configuré, l’invitation reste en file d’attente.'}</p>
    </Section>
  )
}

/* ---------- Dossier ---------- */

type Onglet = 'profil' | 'pedagogie' | 'documents' | 'notes'

export function DossierEleveAdmin() {
  const { id = '' } = useParams()
  const d = useAdmin()
  const { eleves, abonnements } = useProfils()
  const { enseignantes, documents } = useEquipe()
  const location = useLocation()
  const ecrire = useEcrire()
  const [onglet, setOnglet] = useState<Onglet>('profil')
  const [message, setMessage] = useState<string | null>((location.state as { message?: string } | null)?.message ?? null)
  const dossier = d.eleves[id], p = eleves[id], a = abonnements[id]
  if (!dossier || !p) return <CadreAdmin actif="eleves"><EnTeteAdmin titre="Élève introuvable" surtitre="Élèves" retour="/admin/eleves" /></CadreAdmin>
  const st = STATUTS_ELEVE[dossier.statut]
  const nom = `${p.prenom} ${p.nom}`
  const flash = (m: string) => { setMessage(m); window.setTimeout(() => setMessage(null), 4000) }
  const autres = Object.values(eleves).filter((e) => e.id !== id && d.eleves[e.id]?.statut === 'active')

  return (
    <CadreAdmin actif="eleves">
      <Link to="/admin/eleves" className="a-retour">{IA.retour}<span>Élèves</span></Link>
      <header style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <AvatarPerso p={p} taille={60} label="" />
        <div style={{ flex: '1 1 200px', minWidth: 0 }}>
          <h1 className="titre-page a-titre" style={{ lineHeight: 1.05 }}>{nom}</h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 6, fontSize: 13 }}>
            <Statut fond={st.fond} encre={st.encre}>{st.nom}</Statut>
            <span className="discret">{dossier.enseignante ? `Élève de ${enseignantes[dossier.enseignante]?.prenom}` : 'Sans enseignante'}{a ? ` · ${a.formule}` : ''}</span>
          </div>
        </div>
      </header>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        <button type="button" className="a-btn a-petit" onClick={() => ecrire(p, 'eleves')}>{IA.messages}Écrire</button>
        <Link to={`/admin/emails/nouveau?eleve=${id}`} className="a-btn-contour a-petit">{IA.email}E-mail</Link>
        <Link to={`/admin/avertissements/nouveau?type=eleve&id=${id}`} className="a-btn-discret a-petit">{IA.avertissement}Avertissement</Link>
      </div>
      {message && <Note ton="ok">{message}</Note>}
      {dossier.statut === 'inscription' && <EtapesInscription key={id} id={id} />}

      <nav className="a-onglets" aria-label="Dossier" style={{ marginTop: 18 }}>
        {([['profil', 'Profil et inscription'], ['pedagogie', 'Pédagogie'], ['documents', 'Documents et relances'], ['notes', 'Notes privées']] as [Onglet, string][]).map(([k, l]) => (
          <button key={k} type="button" className={onglet === k ? 'actif' : ''} aria-current={onglet === k ? 'page' : undefined} onClick={() => setOnglet(k)}>{l}</button>
        ))}
      </nav>

      {onglet === 'profil' && (
        <div className="a-deux">
          <div>
            <Section titre="Coordonnées">
              <ChampsCoordonnees key={id} id={id} />
              <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>Coordonnées visibles uniquement par les comptes autorisés à gérer les élèves.</p>
            </Section>
            <BlocCompte type="eleve" id={id} />
          </div>
          <div>
            <Section titre="Inscription et abonnement" action={<Link to={`/admin/abonnements?eleve=${id}`} style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Gérer</Link>}>
              <dl className="a-dl">
                <dt>Statut de l’inscription</dt><dd>
                  <select aria-label="Statut de l’inscription" value={dossier.statut} onChange={(e) => { majDossierEleve(id, { statut: e.target.value as StatutEleve }, `Statut de ${nom} : ${STATUTS_ELEVE[e.target.value as StatutEleve].nom}`); flash('Statut mis à jour.') }} className="a-select-inline">
                    {(Object.keys(STATUTS_ELEVE) as StatutEleve[]).map((s) => <option key={s} value={s}>{STATUTS_ELEVE[s].nom}</option>)}
                  </select>
                </dd>
                <dt>Inscrite le</dt><dd>{dateFr(dossier.inscritLe)}</dd>
                <dt>Créneaux</dt><dd>{dossier.creneaux || '—'}</dd>
                <dt>Formule</dt><dd>{a ? `${a.formule} · ${a.seances} séance${a.seances > 1 ? 's' : ''} / semaine` : '—'}{a && !d.formules[a.formule] ? <span style={{ display: 'block', color: '#8A2A22', fontSize: 12.5 }}>Formule introuvable dans la liste</span> : null} <Link to={`/admin/abonnements?eleve=${id}`} style={{ color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700 }}>Modifier</Link></dd>
                <dt>Paiement</dt><dd>{a ? `${a.periodicite} · ${a.statut}` : '—'}</dd>
                <dt>Début</dt><dd>{dateFr(dossier.debutAbonnement)}</dd>
                <dt>Renouvellement</dt><dd>{a ? dateFr(a.renouvellement) : '—'}</dd>
              </dl>
            </Section>
            <Section titre="Attributions">
              <div className="a-form">
                <label className="a-champ">Enseignante
                  <select value={dossier.enseignante ?? ''} onChange={(e) => { const v = e.target.value || null; majDossierEleve(id, { enseignante: v }, `Enseignante de ${nom} : ${v ? enseignantes[v]?.prenom : 'aucune'}`); flash('Enseignante attribuée. Le profil de l’élève est à jour.') }}>
                    <option value="">Non attribuée</option>{Object.values(enseignantes).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
                  </select>
                </label>
                <label className="a-champ">Binôme
                  <select value={p.binome ?? ''} onChange={(e) => { attribuerBinome(id, e.target.value || null); flash('Binôme mis à jour dans les deux profils.') }}>
                    <option value="">Aucun binôme</option>{autres.map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}{e.binome && e.binome !== id ? ' (déjà en binôme)' : ''}</option>)}
                  </select>
                </label>
              </div>
            </Section>
          </div>
        </div>
      )}

      {onglet === 'pedagogie' && <PedagogieEleve id={id} />}

      {onglet === 'documents' && (
        <div className="a-deux">
          <Section titre="Contrats et documents" action={<Link to={`/admin/documents?pour=${id}`} style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Ajouter</Link>}>
            <Tableau colonnes={[{ titre: 'Document', largeur: '2fr', mobile: 'titre' }, { titre: 'Type', largeur: '1fr' }, { titre: 'Mis à jour', largeur: '.8fr' }]}
              lignes={documentsEleve(documents, id).map((x) => ({ cle: x.id, cellules: [x.titre, TYPES_DOCUMENT[x.type], dateFr(x.majLe)] }))} vide="Aucun document." />
          </Section>
          <div>
            <Section titre="Avertissements">
              <Tableau colonnes={[{ titre: 'Motif', largeur: '1.5fr', mobile: 'titre' }, { titre: 'Date', largeur: '.8fr' }, { titre: 'Canal', largeur: '.8fr' }]}
                lignes={d.avertissements.filter((w) => w.personne.type === 'eleve' && w.personne.id === id).map((w) => ({ cle: w.id, cellules: [w.motif, dateFr(w.date), w.canal === 'email' ? 'E-mail' : 'Messagerie'] }))} vide="Aucun avertissement." />
            </Section>
            <Section titre="Relances">
              <Tableau colonnes={[{ titre: 'Motif', largeur: '1.5fr', mobile: 'titre' }, { titre: 'Date', largeur: '.8fr' }, { titre: 'Canal', largeur: '.8fr' }]}
                lignes={d.relances.filter((r) => r.eleve === id).map((r) => ({ cle: r.id, cellules: [r.motif, dateFr(r.date), r.canal] }))} vide="Aucune relance." />
            </Section>
          </div>
        </div>
      )}

      {onglet === 'notes' && <NotesPrivees notes={dossier.notes} ajouter={(texte) => majDossierEleve(id, { notes: [{ id: nouvelId('n'), texte, le: aujourdhui(), par: compteActif(d).prenom }, ...dossier.notes] })} supprimer={(nid) => majDossierEleve(id, { notes: dossier.notes.filter((x) => x.id !== nid) })} />}
    </CadreAdmin>
  )
}

function ChampsCoordonnees({ id }: { id: string }) {
  const d = useAdmin()
  const dossier = d.eleves[id]
  const [f, setF] = useState({ email: dossier.email, telephone: dossier.telephone, pays: dossier.pays })
  const [ok, setOk] = useState(false)
  const modifie = f.email !== dossier.email || f.telephone !== dossier.telephone || f.pays !== dossier.pays
  return (
    <form onSubmit={(e) => { e.preventDefault(); majDossierEleve(id, f); setOk(true); window.setTimeout(() => setOk(false), 2000) }}>
      <div className="a-form">
        <label className="a-champ">E-mail<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <ChampTelephone valeur={f.telephone} pays={f.pays} onChange={(v) => setF((x) => ({ ...x, telephone: v }))} />
        <label className="a-champ">Pays<input value={f.pays} onChange={(e) => setF({ ...f, pays: e.target.value })} /></label>
      </div>
      {(modifie || ok) && <button type="submit" className="a-btn a-petit" style={{ marginTop: 10 }} disabled={!modifie}>{ok ? 'Enregistré' : 'Enregistrer'}</button>}
    </form>
  )
}

export function NotesPrivees({ notes, ajouter, supprimer }: { notes: { id: string; texte: string; le: string; par: string }[]; ajouter: (t: string) => void; supprimer: (id: string) => void }) {
  const [texte, setTexte] = useState('')
  return (
    <Section titre="Notes administratives privées">
      <p className="discret" style={{ fontSize: 13, margin: '0 0 10px' }}>Jamais visibles par la personne concernée ni par les enseignantes.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (texte.trim()) { ajouter(texte.trim()); setTexte('') } }} style={{ maxWidth: 640 }}>
        <label className="a-champ"><span className="sr">Nouvelle note</span><textarea rows={3} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Ajouter une note…" /></label>
        <button type="submit" className="a-btn a-petit" style={{ marginTop: 8 }} disabled={!texte.trim()}>Ajouter la note</button>
      </form>
      <ul style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, maxWidth: 640 }}>
        {notes.map((n) => (
          <li key={n.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--sable)' }}>
            <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5 }}>{n.texte}</p>
            <p className="discret" style={{ margin: '4px 0 0', fontSize: 12 }}>{n.par} · {dateFr(n.le)} · <button type="button" onClick={() => supprimer(n.id)} style={{ border: 0, background: 'none', padding: 0, color: 'var(--discret)', textDecoration: 'underline', font: 'inherit', cursor: 'pointer' }}>Supprimer</button></p>
          </li>
        ))}
      </ul>
      {!notes.length && <Vide>Aucune note.</Vide>}
    </Section>
  )
}

/* ---------- Pédagogie de l'élève (lecture des données partagées) ---------- */

function PedagogieEleve({ id }: { id: string }) {
  const d = useAdmin()
  const { fiches, points } = useCoursEnseignante(id)
  const { evaluations } = useCoursEleve(id)
  useProgression(); useProgrammes()
  const progression = progressionDe(id)
  const programme = programmeDe(id)
  const stats = useMemo(() => (Object.keys(progression.memo).length ? statistiques(progression.memo) : null), [progression.memo])
  const ds = useSuivis()
  const suivis = suivisDe(id, ds)
  const manquants = joursManquants(id, 7, ds)
  const dpl = usePlanning()
  const presences = historiqueCours((e) => e === id, dpl)
  const [evalEdit, setEval] = useState<Evaluation | null>(null)
  const devoirs = fiches[0]?.devoirs ?? []
  const auj = aujourdhui()
  return (
    <>
      <div className="a-deux">
        <Section titre="Progression coranique">
          {stats ? (
            <dl className="a-dl">
              <dt>Mémorisé</dt><dd>{arrondiPages(stats.global.maitrise + stats.global.consolider)} pages sur 604</dd>
              <dt>Maîtrisé</dt><dd>{arrondiPages(stats.global.maitrise)} pages</dd>
              <dt>À consolider</dt><dd>{arrondiPages(stats.global.consolider)} pages</dd>
              <dt>Objectif du mois</dt><dd>{progression.objectifs.mois.texte || '—'}</dd>
            </dl>
          ) : <Vide>Aucune progression enregistrée.</Vide>}
        </Section>
        <Section titre="Programme de travail">
          {programme && programme.taches.length ? (
            <dl className="a-dl">
              <dt>Période</dt><dd>{dateFr(programme.parametres.debut)} au {dateFr(programme.parametres.fin)}</dd>
              <dt>Tâches prévues</dt><dd>{programme.taches.length} ({programme.taches.filter((t) => t.date === auj).length} aujourd’hui)</dd>
              <dt>Jours de repos</dt><dd>{programme.parametres.repos.length ? programme.parametres.repos.map((j) => ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][j]).join(', ') : 'Aucun'}</dd>
              <dt>Créé</dt><dd>{{ demo: 'Programme de départ', manuel: 'Par l’élève', assistant: 'Avec l’assistant' }[programme.source]}</dd>
            </dl>
          ) : <Vide>Aucun programme enregistré.</Vide>}
        </Section>
      </div>
      <Section titre="Suivis quotidiens" action={<Link to={`/admin/pedagogie?eleve=${id}`} style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Superviser</Link>}>
        {manquants.length > 0 && <Note ton="alerte">{manquants.length} jour{manquants.length > 1 ? 's' : ''} sans suivi sur les 7 derniers (jours de repos exclus) : {manquants.map((j) => dateFr(j)).join(', ')}.</Note>}
        <Tableau colonnes={[{ titre: 'Date', largeur: '.7fr', mobile: 'titre' }, { titre: 'Bilan', largeur: '.8fr', mobile: 'droite' }, { titre: 'Commentaire de l’élève', largeur: '2fr' }, { titre: 'Retour de l’enseignante', largeur: '1.6fr' }]}
          lignes={suivis.slice(0, 14).map((x) => { const b = BILANS[bilan(x)]; const c = commentaireDe(id, x.date, ds); return { cle: x.date, cellules: [dateFr(x.date), <Statut fond={b.fond} encre={b.encre}>{b.nom}</Statut>, x.commentaire || '—', c ? c.texte : '—'] } })} vide="Aucun suivi renseigné." />
      </Section>
      <div className="a-deux">
        <Section titre="Fiches de cours">
          <Tableau colonnes={[{ titre: 'Date', largeur: '.7fr', mobile: 'titre' }, { titre: 'Travail', largeur: '2fr' }]}
            lignes={fiches.map((f) => ({ cle: f.id, cellules: [dateFr(f.date), f.travail] }))} vide="Aucune fiche de cours." />
        </Section>
        <Section titre="Devoirs en cours">
          {devoirs.length ? <ul className="liste">{devoirs.map((x, i) => <li key={i}><span className="a-badge" style={{ background: '#F3E4CC', color: CATS_TRAVAIL[x.cat].couleur, marginRight: 8 }}>{CATS_TRAVAIL[x.cat].nom}</span>{x.texte}</li>)}</ul> : <Vide>Aucun devoir.</Vide>}
        </Section>
      </div>
      <div className="a-deux">
        <Section titre="Points à retravailler">
          {points.filter((x) => !x.acquisLe).length ? <ul className="liste">{points.filter((x) => !x.acquisLe).map((x) => <li key={x.id}><span className="a-badge" style={{ background: '#F3E4CC', color: CATS_TRAVAIL[x.cat].couleur, marginRight: 8 }}>{CATS_TRAVAIL[x.cat].nom}</span>{x.texte}</li>)}</ul> : <Vide>Aucun point en cours.</Vide>}
        </Section>
        <Section titre="Devoirs"><DevoirsLecture eleve={id} /></Section>
        <Section titre="Évaluations et résultats" action={<button type="button" className="a-btn-discret a-petit" onClick={() => setEval(evalEdit ? null : { id: nouvelId('ev'), eleve: id, titre: '', type: 'Bilan de juz', date: aujourdhui(), note: 0, sur: 20, appreciation: '', corrections: [], enseignante: titreEnseignante(d.eleves[id]?.enseignante ?? '') })}>{evalEdit ? 'Fermer' : 'Publier un résultat'}</button>}>
          {evalEdit && (
            <form onSubmit={(x) => { x.preventDefault(); if (!evalEdit.titre.trim()) return; enregistrerEvaluation({ ...evalEdit, titre: evalEdit.titre.trim() }); maj(() => ({}), `Résultat publié : ${evalEdit.titre.trim()} (${nomEleve(id)})`); setEval(null) }} style={{ display: 'grid', gap: 10, marginBottom: 14, padding: 12, borderRadius: 8, background: '#EFE3D3' }}>
              <label className="a-champ">Évaluation<input required value={evalEdit.titre} onChange={(x) => setEval({ ...evalEdit, titre: x.target.value })} placeholder="Ex. : Bilan du juz ‘Amma" /></label>
              <div className="a-form">
                <label className="a-champ">Type<input value={evalEdit.type} onChange={(x) => setEval({ ...evalEdit, type: x.target.value })} /></label>
                <label className="a-champ">Date<input type="date" value={evalEdit.date} onChange={(x) => setEval({ ...evalEdit, date: x.target.value })} /></label>
                <label className="a-champ">Note<input type="number" min={0} step={0.5} value={evalEdit.note} onChange={(x) => setEval({ ...evalEdit, note: Number(x.target.value) })} /></label>
                <label className="a-champ">Sur<input type="number" min={1} value={evalEdit.sur} onChange={(x) => setEval({ ...evalEdit, sur: Number(x.target.value) || 20 })} /></label>
              </div>
              <label className="a-champ">Appréciation<textarea rows={2} value={evalEdit.appreciation} onChange={(x) => setEval({ ...evalEdit, appreciation: x.target.value })} /></label>
              <label className="a-champ">Points à corriger (un par ligne)<textarea rows={2} value={evalEdit.corrections.join('\n')} onChange={(x) => setEval({ ...evalEdit, corrections: x.target.value.split('\n') })} /></label>
              <button type="submit" className="a-btn a-petit" style={{ justifySelf: 'start' }}>Publier pour l’élève</button>
            </form>
          )}
          <Tableau colonnes={[{ titre: 'Évaluation', largeur: '1.6fr', mobile: 'titre' }, { titre: 'Date', largeur: '.8fr' }, { titre: 'Résultat', largeur: '.6fr', mobile: 'droite' }, { titre: '', largeur: '.8fr' }]}
            lignes={evaluations.map((e) => ({ cle: e.id, cellules: [e.titre, dateFr(e.date), <strong>{e.note}/{e.sur}</strong>, <span style={{ display: 'inline-flex', gap: 4 }}><button type="button" className="a-btn-discret a-petit" onClick={() => setEval({ ...e, corrections: e.corrections.filter(Boolean) })}>Modifier</button><button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Retirer ce résultat ?')) supprimerEvaluation(e.id) }}>Retirer</button></span>] }))} vide="Aucune évaluation." />
        </Section>
      </div>
      <Section titre="Cours, absences et rattrapages" action={<Link to="/admin/planning" style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Planning</Link>}>
        <Tableau colonnes={[{ titre: 'Cours', largeur: '1fr', mobile: 'titre' }, { titre: 'Statut', largeur: '1fr', mobile: 'droite' }, { titre: 'Précision', largeur: '1.6fr' }]}
          lignes={presences.slice(0, 30).map(({ s: c, statut }) => ({ cle: c.id, cellules: [libelleCours(c), <Statut fond={statut.fond} encre={statut.encre}>{statut.nom}</Statut>, c.note ?? (c.rattrapageDe ? 'Rattrapage' : '')] }))} vide="Aucun cours passé." />
      </Section>
      <Note>Fiches, devoirs, points, évaluations, progression et programme sont lus en direct dans les mêmes données que les espaces élève et enseignante. Les cours viennent du planning partagé avec l’élève et son enseignante.</Note>
    </>
  )
}

