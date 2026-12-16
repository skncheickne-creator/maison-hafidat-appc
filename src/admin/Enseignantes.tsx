// Administration › Enseignantes : liste, ajout et dossier administratif et pédagogique.

import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { DocsProEnseignante } from '../contrats/Pages'
import AvatarPerso from '../commun/AvatarPerso'
import { ajouterEnseignante, documentsPour, majEnseignante, useEquipe, TYPES_DOCUMENT } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { envoyerInvitation, aujourdhui, compteActif, majDossierEleve, majDossierEnseignante, maj, nouvelId, useAdmin } from './store'
import { ChoixInvitation, NotesPrivees, useEcrire } from './Eleves'
import { BlocCompte, inviterPourDe } from './Compte'
import { MODE_REEL } from '../auth/local'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Section, Statut, Tableau, dateFr } from './ui'
import { joursManquants, suivisDe, useSuivis } from '../suivi/store'
import { SEUIL_ALERTE } from '../suivi/notifs'
import { useProgrammes } from '../programme/store'
import ChampTelephone from './Telephone'
import { FUSEAUX_REFERENCE, remplacerLien } from '../planning/store'
import { useBrouillon } from '../commun/navigation'
import { historiqueCours, libelleCours, usePlanning } from '../planning/store'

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
  const ds = useSuivis(); useProgrammes()
  const enAttente = (id: string) => Object.values(d.eleves).filter((x) => x.enseignante === id && (x.statut === 'active' || x.statut === 'inscription') && joursManquants(x.id, 7, ds).length >= SEUIL_ALERTE).length
  return (
    <CadreAdmin actif="enseignantes">
      <EnTeteAdmin titre="Enseignantes" actions={<Link to="/admin/enseignantes/nouvelle" className="a-btn">{IA.plus}Ajouter une enseignante</Link>} />
      <div className="a-outils"><Recherche valeur={q} onChange={setQ} placeholder="Rechercher une enseignante…" /></div>
      <Filtres label="Statut" valeur={statut} onChange={setStatut} options={[['toutes', 'Toutes'], ['active', 'Actives'], ['suspendue', 'Suspendues']]} />
      <Tableau
        colonnes={[{ titre: 'Enseignante', largeur: '1.5fr', mobile: 'titre' }, { titre: 'Statut', largeur: '.8fr', mobile: 'droite' }, { titre: 'Élèves', largeur: '.6fr' }, { titre: 'Élèves sans suivi', largeur: '.9fr' }, { titre: 'Fonction', largeur: '1.4fr', mobile: 'cache' }]}
        lignes={liste.map((e) => {
          const dos = d.enseignantes[e.id], s = dos?.statut === 'suspendue' ? SUSPENDUE : ACTIVE, att = enAttente(e.id)
          return {
            cle: e.id, lien: `/admin/enseignantes/${e.id}`,
            cellules: [
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><AvatarPerso p={e} taille={30} label="" />{e.prenom} {e.nom}</span>,
              <Statut fond={s.fond} encre={s.encre}>{dos?.statut === 'suspendue' ? 'Suspendue' : 'Active'}</Statut>,
              `${nbEleves(e.id)} élève${nbEleves(e.id) > 1 ? 's' : ''}`,
              <span style={{ color: att ? '#8A2A22' : undefined }}>{att ? `${att} élève${att > 1 ? 's' : ''} à relancer` : 'Aucune'}</span>,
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
  const [f, setF, effacerBrouillon] = useBrouillon('nouvelle-enseignante', { prenom: '', nom: '', fonction: 'Enseignante de Coran', email: '', telephone: '', ville: '', jours: '' })
  const [invitation, setInvitation] = useState<'maintenant' | 'plus-tard'>('maintenant')
  const [erreur, setErreur] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const valider = () => {
    if (!f.prenom.trim() || !f.nom.trim()) return setErreur('Indiquez le prénom et le nom.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return setErreur('Indiquez une adresse e-mail valide.')
    const id = ajouterEnseignante({ prenom: f.prenom.trim(), nom: f.nom.trim(), fonction: f.fonction, telephone: f.telephone, ville: f.ville })
    maj((d) => ({ enseignantes: { ...d.enseignantes, [id]: { id, email: f.email.trim(), statut: 'active', arriveeLe: aujourdhui(), invitation: { etat: 'a-envoyer' }, notes: [], jours: f.jours } } }), `Enseignante ajoutée : ${f.prenom} ${f.nom}`)
    effacerBrouillon()
    const envoyerPuisOuvrir = async () => {
      let message = 'Dossier créé. Vous pourrez envoyer l’invitation depuis ce dossier.'
      if (invitation === 'maintenant') {
        if (MODE_REEL) {
          const r = await inviterPourDe('enseignante', id, f.email.trim(), f.prenom.trim(), f.nom.trim())
          message = r.ok ? `Dossier créé. ${r.message ?? 'Invitation envoyée.'}` : `Dossier créé, mais l’invitation n’est pas partie : ${r.message ?? 'erreur inconnue'} Renvoyez-la depuis ce dossier.`
        } else { envoyerInvitation('enseignante', id); message = 'Dossier créé. L’invitation est en file d’attente : elle partira dès que le service d’e-mails sera configuré.' }
      }
      naviguer(`/admin/enseignantes/${id}`, { state: { message } })
    }
    void envoyerPuisOuvrir()
  }
  return (
    <CadreAdmin actif="enseignantes">
      <EnTeteAdmin titre="Ajouter une enseignante" surtitre="Enseignantes" retour="/admin/enseignantes" />
      <form onSubmit={(e) => { e.preventDefault(); valider() }} style={{ maxWidth: 760 }}>
        <div className="a-form">
          <label className="a-champ">Prénom<input value={f.prenom} onChange={set('prenom')} /></label>
          <label className="a-champ">Nom<input value={f.nom} onChange={set('nom')} /></label>
          <label className="a-champ">Fonction<input value={f.fonction} onChange={set('fonction')} /></label>
          <label className="a-champ">E-mail (identifiant de connexion)<input type="email" value={f.email} onChange={set('email')} /></label>
          <ChampTelephone valeur={f.telephone} onChange={(v) => setF((x) => ({ ...x, telephone: v }))} />
          <label className="a-champ">Ville<input value={f.ville} onChange={set('ville')} /></label>
          <label className="a-champ large">Jours d’enseignement<input value={f.jours} onChange={set('jours')} placeholder="Par exemple : lundi, mercredi, samedi" /></label>
        </div>
        <ChoixInvitation valeur={invitation} onChange={setInvitation} />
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
  const [onglet, setOnglet] = useState<Onglet>(() => (new URLSearchParams(location.search).get('onglet') === 'documents' ? 'documents' : 'profil'))
  const [message, setMessage] = useState<string | null>((location.state as { message?: string } | null)?.message ?? null)
  const [ajout, setAjout] = useState('')
  const dsE = useSuivis(); useProgrammes()
  const e = enseignantes[id], dos = d.enseignantes[id]
  if (!e || !dos) return <CadreAdmin actif="enseignantes"><EnTeteAdmin titre="Enseignante introuvable" surtitre="Enseignantes" retour="/admin/enseignantes" /></CadreAdmin>
  const nom = `${e.prenom} ${e.nom}`
  const flash = (m: string) => { setMessage(m); window.setTimeout(() => setMessage(null), 4000) }
  const sesEleves = Object.values(d.eleves).filter((x) => x.enseignante === id && x.statut !== 'ancienne')
  const sansEnseignante = Object.values(d.eleves).filter((x) => x.enseignante !== id && (x.statut === 'active' || x.statut === 'inscription'))
  const sesElevesSuivi = sesEleves.filter((x) => x.statut === 'active' || x.statut === 'inscription')
  const dpl = usePlanning()
  const cours = historiqueCours((x) => d.eleves[x]?.enseignante === id, dpl)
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
            <VisioEnseignante id={id} />
          </Section>
          <div>
            <BlocCompte type="enseignante" id={id} />
            <Section titre="Organisation">
              <dl className="a-dl"><dt>Arrivée</dt><dd>{dateFr(dos.arriveeLe)}</dd><dt>Jours</dt><dd>{dos.jours || '—'}</dd></dl>
            </Section>
          </div>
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
            <Note>Les cours de ses élèves se gèrent dans le <Link to="/admin/planning" style={{ color: 'var(--bordeaux)' }}>planning des cours</Link>.</Note>
          </Section>
          <Section titre="Supervision des suivis" action={<Link to={`/admin/pedagogie?enseignante=${id}`} style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Tout voir</Link>}>
            <Tableau colonnes={[{ titre: 'Élève', largeur: '1fr', mobile: 'titre' }, { titre: 'Dernier suivi', largeur: '.8fr' }, { titre: 'Sur 7 jours', largeur: '1fr', mobile: 'droite' }]}
              lignes={sesElevesSuivi.map((x) => { const m = joursManquants(x.id, 7, dsE).length; const der = suivisDe(x.id, dsE)[0]; return { cle: x.id, lien: `/admin/eleves/${x.id}`, cellules: [eleves[x.id]?.prenom ?? x.id, der ? dateFr(der.date) : '—', m ? <Statut fond={m >= SEUIL_ALERTE ? '#F2D9D3' : '#EFE0C6'} encre={m >= SEUIL_ALERTE ? '#8A2A22' : '#6B4A1F'}>{m} jour{m > 1 ? 's' : ''} sans suivi</Statut> : <Statut fond="#E1E7D3" encre="#3F4A26">À jour</Statut>] } })} vide="Aucune élève attribuée." />
            <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>Les jours de repos du programme ne sont pas comptés.</p>
          </Section>
          <Section titre="Cours passés">
            <Tableau colonnes={[{ titre: 'Cours', largeur: '1fr', mobile: 'titre' }, { titre: 'Élève', largeur: '1fr' }, { titre: 'Statut', largeur: '1fr', mobile: 'droite' }]}
              lignes={cours.slice(0, 30).map(({ s: c, statut }) => ({ cle: c.id, cellules: [libelleCours(c), eleves[c.eleve]?.prenom ?? c.eleve, <Statut fond={statut.fond} encre={statut.encre}>{statut.nom}</Statut>] }))} vide="Aucun cours passé." />
          </Section>
        </>
      )}

      {onglet === 'documents' && <DocsProEnseignante ens={id} />}
      {onglet === 'documents' && (
        <Section titre="Documents déposés (PDF)" action={<Link to={`/admin/documents?pour=${id}`} style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Ajouter</Link>}>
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
        <ChampTelephone valeur={f.telephone} onChange={(v) => setF((x) => ({ ...x, telephone: v }))} />
        <label className="a-champ">Ville<input value={f.ville} onChange={set('ville')} /></label>
        <label className="a-champ">Jours<input value={f.jours} onChange={set('jours')} /></label>
      </div>
      <button type="submit" className="a-btn a-petit" style={{ marginTop: 12 }}>{ok ? 'Enregistré' : 'Enregistrer'}</button>
      <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>Le prénom, le nom et la fonction s’affichent dans le profil de l’enseignante.</p>
    </form>
  )
}

/** Lien Google Meet par défaut et fuseau de référence des cours de l'enseignante. */
function VisioEnseignante({ id }: { id: string }) {
  const { enseignantes } = useEquipe()
  const a = useAdmin()
  const e = enseignantes[id]
  const [lien, setLien] = useState(e.lienVisio ?? '')
  const [fuseau, setFuseau] = useState(e.fuseau ?? 'Europe/Paris')
  const [message, setMessage] = useState<string | null>(null)
  const eleves = Object.values(a.eleves).filter((x) => x.enseignante === id).map((x) => x.id)
  const enregistrer = () => {
    const l = lien.trim()
    if (l && !/^https:\/\//.test(l)) return setMessage('Le lien doit commencer par https://')
    const ancien = e.lienVisio
    majEnseignante(id, { lienVisio: l || undefined, fuseau })
    let n = 0
    if (ancien !== (l || undefined) && eleves.length && window.confirm(`Utiliser ce lien pour les cours à venir de ${e.prenom} ?\n\nLes créneaux et cours qui utilisaient ${ancien ? 'l’ancien lien' : 'aucun lien'} recevront le nouveau. Un lien choisi exceptionnellement pour un cours n’est pas modifié.`)) {
      n = remplacerLien(eleves, ancien, l)
    }
    setMessage(`Enregistré.${n ? ` Lien mis à jour dans ${n} créneau${n > 1 ? 'x' : ''}.` : ''}`)
  }
  return (
    <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--sable)' }}>
      <p style={{ margin: 0, fontWeight: 700, fontSize: 14.5 }}>Cours en visioconférence</p>
      <div className="a-form" style={{ marginTop: 10 }}>
        <label className="a-champ large">Lien Google Meet par défaut<input type="url" value={lien} placeholder="https://meet.google.com/abc-defg-hij" onChange={(x) => setLien(x.target.value)} /></label>
        <label className="a-champ">Heure de référence de ses cours<select value={fuseau} onChange={(x) => setFuseau(x.target.value)}>{FUSEAUX_REFERENCE.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      </div>
      <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>Le lien est utilisé pour ses cours, reports et rattrapages, sauf si un autre lien est choisi pour un cours précis. Les créneaux sont saisis à l’heure de son pays ; chacune les voit ensuite à son heure locale, changements d’heure compris.</p>
      <button type="button" className="a-btn a-petit" style={{ marginTop: 10 }} onClick={enregistrer}>Enregistrer</button>
      {message && <p role="status" style={{ margin: '8px 0 0', fontSize: 13 }}>{message}</p>}
    </div>
  )
}
