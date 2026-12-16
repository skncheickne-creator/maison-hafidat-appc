// Administration › Documents : contrats d'élèves et d'enseignantes, règlements, documents d'engagement,
// documents individuels et documents communs. Chaque document apparaît dans le profil des personnes concernées ;
// un document individuel n'est visible que par la personne concernée et l'administration.

import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { enregistrerFichier, supprimerFichier, tailleLisible, useUrl } from '../ressources/fichiers'
import { TYPES_DOCUMENT, enregistrerDocument, supprimerDocument, useEquipe, type DocumentPro, type TypeDocument, type VersionDocument } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { aujourdhui, maj, nouvelId, useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Statut, Tableau, dateFr } from './ui'
import { lireProfils } from '../profil/store'
import { MODE_REEL } from '../auth/local'

/** Dossier de stockage d'un document, selon son destinataire (il décide qui peut l'ouvrir). */
const dossierDocument = (dest: string) => dest === 'toutes' ? 'equipe' : dest === 'eleves' || dest === 'institut' ? 'institut'
  : lireProfils().eleves[dest] ? `eleve/${dest}` : `enseignante/${dest}`

/** Destinataires possibles pour chaque type de document. */
const POUR: Record<TypeDocument, ('eleve' | 'enseignante' | 'toutes' | 'eleves' | 'institut')[]> = {
  'contrat-eleve': ['eleve'], contrat: ['enseignante'], individuel: ['eleve', 'enseignante'], document: ['enseignante', 'toutes'],
  reglement: ['toutes', 'eleves', 'institut'], engagement: ['eleves', 'eleve'], commun: ['institut', 'eleves', 'toutes'],
}
const GROUPES: Record<string, TypeDocument[]> = {
  eleves: ['contrat-eleve', 'engagement'], enseignantes: ['contrat', 'document'], individuels: ['individuel', 'contrat-eleve', 'contrat'], communs: ['reglement', 'commun'],
}

export default function DocumentsAdmin() {
  const { documents, enseignantes } = useEquipe()
  const { eleves } = useProfils()
  const [params] = useSearchParams()
  const [q, setQ] = useState('')
  const [groupe, setGroupe] = useState('tous')
  const [ajout, setAjout] = useState(params.has('ajout') || params.has('pour'))
  const [message, setMessage] = useState<string | null>(null)
  const [aSupprimer, setASupprimer] = useState<string | null>(null)
  const remplacer = useRef<HTMLInputElement>(null)
  const [cible, setCible] = useState<DocumentPro | null>(null)
  const [edition, setEdition] = useState<string | null>(null)
  const nomDe = (dest: string) => dest === 'toutes' ? 'Toutes les enseignantes' : dest === 'eleves' ? 'Toutes les élèves' : dest === 'institut' ? 'Tout l’institut'
    : eleves[dest] ? `${eleves[dest].prenom} ${eleves[dest].nom}` : enseignantes[dest] ? `${enseignantes[dest].prenom} ${enseignantes[dest].nom}` : dest
  const individuel = (d: DocumentPro) => !['toutes', 'eleves', 'institut'].includes(d.destinataire)
  const liste = documents
    .filter((d) => groupe === 'tous' || (groupe === 'individuels' ? individuel(d) : GROUPES[groupe].includes(d.type) && (groupe !== 'communs' || !individuel(d))))
    .filter((d) => { const t = q.trim().toLowerCase(); return !t || `${d.titre} ${nomDe(d.destinataire)} ${d.nom}`.toLowerCase().includes(t) })
    .sort((a, b) => b.majLe.localeCompare(a.majLe))
  const actualiser = async (d: DocumentPro, f: File) => {
    if (f.type !== 'application/pdf') return setMessage('Importez un fichier PDF.')
    let ref: string
    try { ref = await enregistrerFichier(f, dossierDocument(d.destinataire)) } catch (e) { return setMessage((e as Error).message) }
    // L'ancien fichier est gardé comme version précédente (un contrat signé n'est jamais perdu).
    const ancienne = { ref: d.ref, nom: d.nom, taille: d.taille, le: d.majLe, signee: !!d.signe }
    enregistrerDocument({ ...d, ref, nom: f.name, taille: f.size, majLe: aujourdhui(), signe: false, versions: [ancienne, ...(d.versions ?? [])] })
    maj(() => ({}), `Document remplacé : ${d.titre} (${nomDe(d.destinataire)}), version précédente conservée`)
    setMessage(`« ${d.titre} » a été remplacé. La version précédente${ancienne.signee ? ', signée,' : ''} est conservée dans ses versions.`)
  }

  return (
    <CadreAdmin actif="documents">
      <EnTeteAdmin titre="Documents" actions={!ajout && <button type="button" className="a-btn" onClick={() => setAjout(true)}>{IA.plus}Ajouter un document</button>} />
      {ajout && <FormDocument pour={params.get('pour') ?? undefined} fermer={(m) => { setAjout(false); if (m) setMessage(m) }} />}
      {message && <Note ton="ok">{message}</Note>}
      <div className="a-outils" style={{ marginTop: 14 }}><Recherche valeur={q} onChange={setQ} placeholder="Rechercher un document, une personne…" /></div>
      <Filtres label="Catégorie" valeur={groupe} onChange={setGroupe} options={[['tous', 'Tous', documents.length], ['eleves', 'Élèves'], ['enseignantes', 'Enseignantes'], ['individuels', 'Individuels'], ['communs', 'Communs']]} />
      <Tableau colonnes={[{ titre: 'Document', largeur: '1.8fr', mobile: 'titre' }, { titre: 'Type', largeur: '1.2fr' }, { titre: 'Visible par', largeur: '1.3fr' }, { titre: 'Mis à jour', largeur: '.8fr' }, { titre: '', largeur: '1.5fr' , mobile: 'bloc' }]}
        lignes={liste.map((d) => ({ cle: d.id, cellules: [
          <span><span style={{ display: 'block' }}>{d.titre}{d.signe && <> <Statut fond="#E3E8D5" encre="#3F4A26">signé</Statut></>}</span><span className="discret" style={{ display: 'block', fontWeight: 400, fontSize: 12.5 }}>{d.nom}{d.taille ? ` · ${tailleLisible(d.taille)}` : ''}</span>{edition === d.id && <EditionDocument d={d} fermer={(m) => { setEdition(null); if (m) setMessage(m) }} />}</span>,
          TYPES_DOCUMENT[d.type],
          <span>{nomDe(d.destinataire)}{individuel(d) && <> <Statut fond="#F3E4CC" encre="#8A5A3C">confidentiel</Statut></>}</span>,
          dateFr(d.majLe),
          aSupprimer === d.id
            ? <span style={{ display: 'inline-flex', gap: 6 }}><button type="button" className="a-btn a-petit" style={{ background: '#8A2A22' }} title="Supprime aussi les versions précédentes" onClick={() => { [d.ref, ...(d.versions ?? []).map((v) => v.ref)].forEach((r) => { if (r.startsWith('idb:') || r.startsWith('sb:')) supprimerFichier(r) }); supprimerDocument(d.id); maj(() => ({}), `Document supprimé : ${d.titre}`); setASupprimer(null); setMessage('Document supprimé.') }}>Confirmer</button><button type="button" className="a-btn-discret a-petit" onClick={() => setASupprimer(null)}>Annuler</button></span>
            : <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}><button type="button" className="a-btn-discret a-petit" onClick={() => setEdition(edition === d.id ? null : d.id)}>Modifier{d.versions?.length ? ` · ${d.versions.length} version${d.versions.length > 1 ? 's' : ''}` : ''}</button><button type="button" className="a-btn-discret a-petit" onClick={() => { setCible(d); remplacer.current?.click() }}>Remplacer</button><button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => setASupprimer(d.id)}>Supprimer</button></span>,
        ] }))} vide="Aucun document." />
      <input ref={remplacer} type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && cible) actualiser(cible, f) }} />
      <Note>{MODE_REEL ? 'Les fichiers sont stockés de façon privée : seules les personnes concernées peuvent les ouvrir, avec des liens valables une heure. 50 Mo au maximum par fichier.' : "Démonstration : les fichiers importés restent sur cet appareil. En production, ils seront stockés de façon privée et seules les personnes concernées pourront les ouvrir."}</Note>
    </CadreAdmin>
  )
}

function FormDocument({ pour, fermer }: { pour?: string; fermer: (message?: string) => void }) {
  const d = useAdmin()
  const { enseignantes } = useEquipe()
  const { eleves } = useProfils()
  const estEleve = pour ? !!d.eleves[pour] : false
  const [titre, setTitre] = useState('')
  const [type, setType] = useState<TypeDocument>(pour ? (estEleve ? 'contrat-eleve' : 'contrat') : 'contrat-eleve')
  const [dest, setDest] = useState<string>(pour ?? '')
  const [erreur, setErreur] = useState<string | null>(null)
  const fichier = useRef<HTMLInputElement>(null)
  const options = POUR[type]
  const listeEleves = Object.values(d.eleves).filter((x) => eleves[x.id] && x.statut !== 'ancienne').map((x) => [x.id, `${eleves[x.id].prenom} ${eleves[x.id].nom}`] as [string, string])
  const listeEns = Object.values(enseignantes).map((e) => [e.id, `${e.prenom} ${e.nom}`] as [string, string])
  const choixDest: [string, string][] = [
    ...(options.includes('institut') ? [['institut', 'Tout l’institut'] as [string, string]] : []),
    ...(options.includes('eleves') ? [['eleves', 'Toutes les élèves'] as [string, string]] : []),
    ...(options.includes('toutes') ? [['toutes', 'Toutes les enseignantes'] as [string, string]] : []),
    ...(options.includes('eleve') ? listeEleves.map(([i, n]) => [i, `Élève · ${n}`] as [string, string]) : []),
    ...(options.includes('enseignante') ? listeEns.map(([i, n]) => [i, `Enseignante · ${n}`] as [string, string]) : []),
  ]
  const publier = async (f: File) => {
    if (f.type !== 'application/pdf') return setErreur('Importez un fichier PDF.')
    if (!titre.trim()) return setErreur('Indiquez un titre.')
    if (!choixDest.some(([v]) => v === dest)) return setErreur('Choisissez à qui ce document est destiné.')
    let ref: string
    try { ref = await enregistrerFichier(f, dossierDocument(dest)) } catch (e) { return setErreur((e as Error).message) }
    enregistrerDocument({ id: nouvelId('doc'), titre: titre.trim(), type, destinataire: dest, ref, nom: f.name, taille: f.size, majLe: aujourdhui() })
    maj(() => ({}), `Document ajouté : ${titre.trim()} (${choixDest.find(([v]) => v === dest)?.[1]})`)
    fermer('Document ajouté. Il apparaît dans le profil des personnes concernées.')
  }
  return (
    <div className="a-carte" style={{ marginTop: 4 }}>
      <h2 className="titre-section" style={{ fontSize: 21 }}>Ajouter un document</h2>
      <div className="a-form" style={{ marginTop: 10 }}>
        <label className="a-champ">Titre<input value={titre} onChange={(e) => setTitre(e.target.value)} /></label>
        <label className="a-champ">Type<select value={type} onChange={(e) => { const t = e.target.value as TypeDocument; setType(t); if (!pour) setDest('') }}>{(Object.keys(TYPES_DOCUMENT) as TypeDocument[]).map((t) => <option key={t} value={t}>{TYPES_DOCUMENT[t]}</option>)}</select></label>
        <label className="a-champ">Visible par<select value={dest} onChange={(e) => setDest(e.target.value)}><option value="">Choisir…</option>{choixDest.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      </div>
      {erreur && <Note ton="alerte">{erreur}</Note>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="button" className="a-btn a-petit" onClick={() => { setErreur(null); fichier.current?.click() }}>Importer le PDF</button>
        <button type="button" className="a-btn-discret a-petit" onClick={() => fermer()}>Annuler</button>
      </div>
      <input ref={fichier} type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) publier(f) }} />
    </div>
  )
}

/** Modifier un document sans le recréer : titre, type, mention « signé », versions précédentes. */
function EditionDocument({ d, fermer }: { d: DocumentPro; fermer: (message?: string) => void }) {
  const [titre, setTitre] = useState(d.titre)
  const [type, setType] = useState<TypeDocument>(d.type)
  const [signe, setSigne] = useState(!!d.signe)
  return (
    <span onClick={(e) => e.stopPropagation()} style={{ display: 'grid', gap: 8, marginTop: 10, padding: 12, borderRadius: 8, background: '#EFE3D3', fontWeight: 400 }}>
      <label className="a-champ">Titre<input value={titre} onChange={(e) => setTitre(e.target.value)} /></label>
      <label className="a-champ">Type<select value={type} onChange={(e) => setType(e.target.value as TypeDocument)}>{(Object.keys(TYPES_DOCUMENT) as TypeDocument[]).map((k) => <option key={k} value={k}>{TYPES_DOCUMENT[k]}</option>)}</select></label>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={signe} onChange={(e) => setSigne(e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--bordeaux)' }} />Cette version est signée</label>
      {(d.versions ?? []).length > 0 && (
        <span style={{ display: 'grid', gap: 4 }}>
          <span className="a-champ">Versions précédentes</span>
          {(d.versions ?? []).map((v) => <LienVersion key={v.ref} v={v} />)}
        </span>
      )}
      <span style={{ display: 'flex', gap: 6 }}>
        <button type="button" className="a-btn a-petit" disabled={!titre.trim()} onClick={() => { enregistrerDocument({ ...d, titre: titre.trim(), type, signe }); maj(() => ({}), `Document modifié : ${titre.trim()}`); fermer('Document modifié.') }}>Enregistrer</button>
        <button type="button" className="a-btn-discret a-petit" onClick={() => fermer()}>Annuler</button>
      </span>
    </span>
  )
}
function LienVersion({ v }: { v: VersionDocument }) {
  const url = useUrl(v.ref)
  return <a href={url ?? undefined} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: 'var(--bordeaux)' }}>{v.nom} · jusqu’au {dateFr(v.le)}{v.signee ? ' · signée' : ''}</a>
}
