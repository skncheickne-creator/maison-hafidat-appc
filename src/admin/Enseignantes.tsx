// Administration › Enseignantes : liste, ajout et dossier administratif et pédagogique.

import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import AvatarPerso from '../commun/AvatarPerso'
import { ajouterEnseignante, documentsPour, majEnseignante, useEquipe, TYPES_DOCUMENT } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { ETATS_INVITATION, STATUTS_PRESENCE, STATUTS_SUIVI, aujourdhui, compteActif, majDossierEleve, majDossierEnseignante, maj, nouvelId, useAdmin } from './store'
import { NotesPrivees, useEcrire } from './Eleves'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Section, Statut, Tableau, dateFr } from './ui'

const ACTIVE = { fond: '#E1E7D3', encre: '#3F4A26' }, SUSPENDUE = { fond: '#F2D9D3', encre: '#8A2A22' }

export default function ListeEnseignantesAdmin() {
  const d = useAdmin()
  const { enseignantes } = useEquipe()
  const [q, setQ] = useState('')
  const [statut, setStatut] = useState<'toutes' | 'active' | 'suspendue'>('toutes')
  const liste = Object.values(enseignantes)
    .filter((e) => statut === 'toutes' || (d.enseignantes[e.id]?.statut ?? 'active') === statut)
    .filter((e) => { const t = q.trim().toLowerCase(); return !t || `${e.prenom} ${e.nom} ${d.enseignantes[e.id]?.email ?? ''}`.toLowerCase().includes(t) })
  const nbEleves = (id: string) => Object.values(d.eleves).filter((x) => x.enseignante === id && (x.statut === 'active' || x.statut === 'inscription')).length
  const enAttente = (id: string) => d.suivis.filter((s) => s.enseignante === id && s.statut === 'attente').length
  return (
    <CadreAdmin actif="enseignantes">
      <EnTeteAdmin titre="Enseignantes" actions={<Link to="/admin/enseignantes/nouvelle" className="a-btn">{IA.plus}Ajouter une enseignante</Link>} />
      <div className="a-outils"><Recherche valeur={q} onChange={setQ} placeholder="Rechercher une enseignante…" /></div>
      <Filtres label="Statut" valeur={statut} onChange={setStatut} options={[['toutes', 'Toutes'], ['active', 'Actives'], ['suspendue', 'Suspendues']]} />
      <Tableau
        colonnes={[{ titre: 'Enseignante', largeur: '1.5fr', mobile: 'titre' }, { titre: 'Statut', largeur: '.8fr', mobile: 'droite' }, { titre: 'Élèves', largeur: '.6fr' }, { titre: 'Suivis en attente', largeur: '.9fr' }, { titre: 'Fonction', largeur: '1.4fr', mobile: 'cache' }]}
        lignes={liste.map((e) => {
          const dos = d.enseignantes[e.id], s = dos?.statut === 'suspendue' ? SUSPENDUE : ACTIVE, att = enAttente(e.id)
          return {
            cle: e.id, lien: `/admin/enseignantes/${e.id}`,
            cellules: [
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><AvatarPerso p={e} taille={30} label="" />{e.prenom} {e.nom}</span>,
              <Statut fond={s.fond} encre={s.encre}>{dos?.statut === 'suspendue' ? 'Suspendue' : 'Active'}</Statut>,
              `${nbEleves(e.id)} élève${nbEleves(e.id) > 1 ? 's' : ''}`,
              <span style={{ color: att ? '#6B4A1F' : undefined }}>{att} suivi{att > 1 ? 's' : ''} en attente</span>,
              e.fonction,
            ],
          }
        })}
      />
    </CadreAdmin>
  )
}

export function NouvelleEnseignante() {
  const naviguer = useNavigate()
  const [f, setF] = useState({ prenom: '', nom: '', fonction: 'Enseignante de Coran', email: '', telephone: '', ville: '', jours: '' })
  const [erreur, setErreur] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const valider = () => {
    if (!f.prenom.trim() || !f.nom.trim()) return setErreur('Indiquez le prénom et le nom.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return setErreur('Indiquez une adresse e-mail valide.')
    const id = ajouterEnseignante({ prenom: f.prenom.trim(), nom: f.nom.trim(), fonction: f.fonction, telephone: f.telephone, ville: f.ville })
    maj((d) => ({ enseignantes: { ...d.enseignantes, [id]: { id, email: f.email.trim(), statut: 'active', arriveeLe: aujourdhui(), invitation: { etat: 'a-envoyer' }, notes: [], jours: f.jours } } }), `Enseignante ajoutée : ${f.prenom} ${f.nom}`)
    naviguer(`/admin/enseignantes/${id}`, { state: { message: 'Enseignante ajoutée. Son invitation est prête à être envoyée.' } })
  }
  return (
    <CadreAdmin actif="enseignantes">
      <EnTeteAdmin titre="Ajouter une enseignante" surtitre="Enseignantes" retour="/admin/enseignantes" />
      <form onSubmit={(e) => { e.preventDefault(); valider() }} style={{ maxWidth: 760 }}>
        <div className="a-form">
          <label className="a-champ">Prénom<input value={f.prenom} onChange={set('prenom')} /></label>
          <label className="a-champ">Nom<input value={f.nom} onChange={set('nom')} /></label>
          <label className="a-champ">Fonction<input value={f.fonction} onChange={set('fonction')} /></label>
          <label className="a-champ">E-mail<input type="email" value={f.email} onChange={set('email')} /></label>
          <label className="a-champ">Téléphone<input type="tel" value={f.telephone} onChange={set('telephone')} /></label>
          <label className="a-champ">Ville<input value={f.ville} onChange={set('ville')} /></label>
          <label className="a-champ large">Jours d’enseignement<input value={f.jours} onChange={set('jours')} placeholder="Par exemple : lundi, mercredi, samedi" /></label>
        </div>
        {erreur && <Note ton="alerte">{erreur}</Note>}
        <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
          <button type="submit" className="a-btn">Créer le dossier</button>
          <Link to="/admin/enseignantes" className="a-btn-discret">Annuler</Link>
        </div>
      </form>
    </CadreAdmin>
  )
}

type Onglet = 'profil' | 'eleves' | 'pedagogie' | 'documents' | 'notes'

export function DossierEnseignanteAdmin() {
  const { id = '' } = useParams()
  const d = useAdmin()
  const { enseignantes, documents } = useEquipe()
  const { eleves, abonnements } = useProfils()
  const location = useLocation()
  const ecrire = useEcrire()
  const [onglet, setOnglet] = useState<Onglet>('profil')
  const [message, setMessage] = useState<string | null>((location.state as { message?: string } | null)?.message ?? null)
  const [ajout, setAjout] = useState('')
  const e = enseignantes[id], dos = d.enseignantes[id]
  if (!e || !dos) return <CadreAdmin actif="enseignantes"><EnTeteAdmin titre="Enseignante introuvable" surtitre="Enseignantes" retour="/admin/enseignantes" /></CadreAdmin>
  const nom = `${e.prenom} ${e.nom}`
  const flash = (m: string) => { setMessage(m); window.setTimeout(() => setMessage(null), 4000) }
  const sesEleves = Object.values(d.eleves).filter((x) => x.enseignante === id && x.statut !== 'ancienne')
  const sansEnseignante = Object.values(d.eleves).filter((x) => x.enseignante !== id && (x.statut === 'active' || x.statut === 'inscription'))
  const suivis = d.suivis.filter((s) => s.enseignante === id)
  const cours = d.presences.filter((c) => c.enseignante === id).sort((a, b) => b.date.localeCompare(a.date))
  const s = dos.statut === 'suspendue' ? SUSPENDUE : ACTIVE

  return (
    <CadreAdmin actif="enseignantes">
      <Link to="/admin/enseignantes" className="a-retour">{IA.retour}<span>Enseignantes</span></Link>
      <header style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <AvatarPerso p={e} taille={60} label="" />
        <div style={{ flex: '1 1 200px', minWidth: 0 }}>
          <h1 className="titre-page a-titre" style={{ lineHeight: 1.05 }}>{nom}</h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 6, fontSize: 13 }}>
            <Statut fond={s.fond} encre={s.encre}>{dos.statut === 'suspendue' ? 'Suspendue' : 'Active'}</Statut>
            <span className="discret">{e.fonction} · {sesEleves.length} élève{sesEleves.length > 1 ? 's' : ''}</span>
          </div>
        </div>
      </header>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        <button type="button" className="a-btn a-petit" onClick={() => ecrire(e, 'enseignantes')}>{IA.messages}Écrire</button>
        <Link to={`/admin/emails/nouveau?enseignante=${id}`} className="a-btn-contour a-petit">{IA.email}E-mail</Link>
        <Link to={`/admin/avertissements/nouveau?type=enseignante&id=${id}`} className="a-btn-discret a-petit">{IA.avertissement}Avertissement</Link>
      </div>
      {message && <Note ton="ok">{message}</Note>}

      <nav className="a-onglets" aria-label="Dossier" style={{ marginTop: 18 }}>
        {([['profil', 'Profil'], ['eleves', 'Élèves'], ['pedagogie', 'Cours et suivis'], ['documents', 'Documents'], ['notes', 'Notes privées']] as [Onglet, string][]).map(([k, l]) => (
          <button key={k} type="button" className={onglet === k ? 'actif' : ''} onClick={() => setOnglet(k)}>{l}</button>
        ))}
      </nav>

      {onglet === 'profil' && (
        <div className="a-deux">
          <Section titre="Informations">
            <FormEnseignante id={id} />
          </Section>
          <Section titre="Accès au compte">
            <dl className="a-dl">
              <dt>Compte</dt><dd>{ETATS_INVITATION[dos.invitation.etat]}{dos.invitation.le ? ` · ${dateFr(dos.invitation.le)}` : ''}</dd>
              <dt>Arrivée</dt><dd>{dateFr(dos.arriveeLe)}</dd>
              <dt>Jours</dt><dd>{dos.jours || '—'}</dd>
            </dl>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {dos.invitation.etat !== 'acceptee' && <button type="button" className="a-btn-contour a-petit" onClick={() => flash('L’invitation est prête. Son envoi se fera dès que le service d’e-mails et les comptes serveur seront configurés.')}>{dos.invitation.etat === 'a-envoyer' ? 'Envoyer l’invitation' : 'Renvoyer l’invitation'}</button>}
              {dos.statut === 'suspendue'
                ? <button type="button" className="a-btn a-petit" onClick={() => { majDossierEnseignante(id, { statut: 'active' }, `Accès de ${nom} réactivé`); flash('Accès réactivé.') }}>Réactiver l’accès</button>
                : <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { majDossierEnseignante(id, { statut: 'suspendue' }, `Accès de ${nom} suspendu`); flash('Accès suspendu.') }}>Suspendre l’accès</button>}
            </div>
          </Section>
        </div>
      )}

      {onglet === 'eleves' && (
        <Section titre="Élèves attribuées">
          <form onSubmit={(ev) => { ev.preventDefault(); if (!ajout) return; majDossierEleve(ajout, { enseignante: id }, `${eleves[ajout]?.prenom} attribuée à ${e.prenom}`); setAjout(''); flash('Élève attribuée.') }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select aria-label="Élève à attribuer" value={ajout} onChange={(x) => setAjout(x.target.value)} className="a-select-inline" style={{ height: 42, minWidth: 220 }}>
              <option value="">Choisir une élève…</option>
              {sansEnseignante.map((x) => <option key={x.id} value={x.id}>{eleves[x.id]?.prenom} {eleves[x.id]?.nom}{x.enseignante ? ` (avec ${enseignantes[x.enseignante]?.prenom})` : ' (sans enseignante)'}</option>)}
            </select>
            <button type="submit" className="a-btn a-petit" disabled={!ajout}>Attribuer</button>
          </form>
          <Tableau colonnes={[{ titre: 'Élève', largeur: '1.4fr', mobile: 'titre' }, { titre: 'Formule', largeur: '.8fr' }, { titre: '', largeur: '.8fr', mobile: 'droite' }]}
            lignes={sesEleves.map((x) => ({ cle: x.id, cellules: [
              <Link to={`/admin/eleves/${x.id}`} style={{ color: 'inherit' }}>{eleves[x.id]?.prenom} {eleves[x.id]?.nom}</Link>,
              abonnements[x.id]?.formule ?? '—',
              <button type="button" className="a-btn-discret a-petit" onClick={() => { majDossierEleve(x.id, { enseignante: null }, `${eleves[x.id]?.prenom} retirée à ${e.prenom}`); flash('Élève retirée.') }}>Retirer</button>,
            ] }))} vide="Aucune élève attribuée." />
        </Section>
      )}

      {onglet === 'pedagogie' && (
        <>
          <Section titre="Planning">
            <p style={{ margin: 0, fontSize: 14.5 }}>{dos.jours || 'Jours non renseignés.'}</p>
            <Note>Le planning détaillé des cours sera relié à l’agenda des enseignantes avec le serveur.</Note>
          </Section>
          <Section titre="Supervision des suivis" action={<Link to={`/admin/pedagogie?enseignante=${id}`} style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Tout voir</Link>}>
            <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', fontSize: 14, marginBottom: 6 }}>
              {(['attente', 'non-renseigne', 'traite'] as const).map((k) => <span key={k}><strong style={{ fontFamily: 'var(--titre)', fontSize: 26, marginRight: 6 }}>{suivis.filter((x) => x.statut === k).length}</strong>{STATUTS_SUIVI[k].nom.toLowerCase()}</span>)}
            </div>
            <Tableau colonnes={[{ titre: 'Élève', largeur: '1fr', mobile: 'titre' }, { titre: 'Date', largeur: '.7fr' }, { titre: 'Statut', largeur: '1fr', mobile: 'droite' }]}
              lignes={suivis.filter((x) => x.statut !== 'traite').map((x) => ({ cle: x.id, lien: `/admin/pedagogie?enseignante=${id}`, cellules: [eleves[x.eleve]?.prenom ?? x.eleve, dateFr(x.date), <Statut fond={STATUTS_SUIVI[x.statut].fond} encre={STATUTS_SUIVI[x.statut].encre}>{STATUTS_SUIVI[x.statut].nom}</Statut>] }))} vide="Aucun suivi en attente." />
          </Section>
          <Section titre="Cours réalisés">
            <Tableau colonnes={[{ titre: 'Cours', largeur: '1fr', mobile: 'titre' }, { titre: 'Élève', largeur: '1fr' }, { titre: 'Statut', largeur: '1fr', mobile: 'droite' }]}
              lignes={cours.map((c) => ({ cle: c.id, cellules: [`${dateFr(c.date)} · ${c.heure}`, eleves[c.eleve]?.prenom ?? c.eleve, <Statut fond={STATUTS_PRESENCE[c.statut].fond} encre={STATUTS_PRESENCE[c.statut].encre}>{STATUTS_PRESENCE[c.statut].nom}</Statut>] }))} vide="Aucun cours enregistré." />
          </Section>
        </>
      )}

      {onglet === 'documents' && (
        <Section titre="Contrat et documents professionnels" action={<Link to={`/admin/documents?pour=${id}`} style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Ajouter</Link>}>
          <Tableau colonnes={[{ titre: 'Document', largeur: '2fr', mobile: 'titre' }, { titre: 'Type', largeur: '1fr' }, { titre: 'Mis à jour', largeur: '.8fr' }]}
            lignes={documentsPour(documents, id).map((x) => ({ cle: x.id, cellules: [x.titre, TYPES_DOCUMENT[x.type], dateFr(x.majLe)] }))} vide="Aucun document." />
        </Section>
      )}

      {onglet === 'notes' && <NotesPrivees notes={dos.notes} ajouter={(texte) => majDossierEnseignante(id, { notes: [{ id: nouvelId('n'), texte, le: aujourdhui(), par: compteActif(d).prenom }, ...dos.notes] })} supprimer={(nid) => majDossierEnseignante(id, { notes: dos.notes.filter((x) => x.id !== nid) })} />}
    </CadreAdmin>
  )
}

function FormEnseignante({ id }: { id: string }) {
  const { enseignantes } = useEquipe()
  const d = useAdmin()
  const e = enseignantes[id], dos = d.enseignantes[id]
  const [f, setF] = useState({ prenom: e.prenom, nom: e.nom, fonction: e.fonction, telephone: e.telephone, ville: e.ville, email: dos.email, jours: dos.jours })
  const [ok, setOk] = useState(false)
  const set = (k: keyof typeof f) => (x: { target: { value: string } }) => setF({ ...f, [k]: x.target.value })
  return (
    <form onSubmit={(x) => { x.preventDefault(); majEnseignante(id, { prenom: f.prenom, nom: f.nom, fonction: f.fonction, telephone: f.telephone, ville: f.ville }); majDossierEnseignante(id, { email: f.email, jours: f.jours }, `Informations de ${f.prenom} ${f.nom} modifiées`); setOk(true); window.setTimeout(() => setOk(false), 2000) }}>
      <div className="a-form">
        <label className="a-champ">Prénom<input value={f.prenom} onChange={set('prenom')} /></label>
        <label className="a-champ">Nom<input value={f.nom} onChange={set('nom')} /></label>
        <label className="a-champ large">Fonction<input value={f.fonction} onChange={set('fonction')} /></label>
        <label className="a-champ">E-mail<input type="email" value={f.email} onChange={set('email')} /></label>
        <label className="a-champ">Téléphone<input type="tel" value={f.telephone} onChange={set('telephone')} /></label>
        <label className="a-champ">Ville<input value={f.ville} onChange={set('ville')} /></label>
        <label className="a-champ">Jours<input value={f.jours} onChange={set('jours')} /></label>
      </div>
      <button type="submit" className="a-btn a-petit" style={{ marginTop: 12 }}>{ok ? 'Enregistré' : 'Enregistrer'}</button>
      <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>Le prénom, le nom et la fonction s’affichent dans le profil de l’enseignante.</p>
    </form>
  )
}
