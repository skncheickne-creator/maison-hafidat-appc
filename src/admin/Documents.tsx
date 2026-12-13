// Administration › Documents de l'équipe : contrats individuels (confidentiels), règlement intérieur, autres documents.

import { useRef, useState } from 'react'
import { dateCourte } from '../programme/moteur'
import { enregistrerFichier, supprimerFichier, tailleLisible } from '../ressources/fichiers'
import { TYPES_DOCUMENT, enregistrerDocument, supprimerDocument, useEquipe, type DocumentPro, type TypeDocument } from '../profil/equipe'
import CadreAdmin from './Cadre'

const champ = { height: 40, borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '14px var(--texte)', color: 'var(--encre)' } as const
const petit = { height: 34, padding: '0 12px', borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'transparent', color: 'var(--encre)', fontSize: 12.5, fontWeight: 700 } as const

export default function DocumentsEquipe() {
  const { enseignantes, documents } = useEquipe()
  const [titre, setTitre] = useState('')
  const [type, setType] = useState<TypeDocument>('contrat')
  const [dest, setDest] = useState<string>('amina')
  const [erreur, setErreur] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const nouveau = useRef<HTMLInputElement>(null)
  const remplacer = useRef<HTMLInputElement>(null)
  const [cible, setCible] = useState<DocumentPro | null>(null)
  const nomDe = (id: string) => (id === 'toutes' ? 'Toute l’équipe' : enseignantes[id] ? `${enseignantes[id].prenom} ${enseignantes[id].nom}` : id)
  const aujourdhui = new Date().toISOString().slice(0, 10)

  const publier = async (f: File) => {
    if (f.type !== 'application/pdf') return setErreur('Importez un fichier PDF.')
    if (!titre.trim()) return setErreur('Indiquez un titre.')
    const destinataire = type === 'contrat' ? dest : dest
    if (type === 'contrat' && destinataire === 'toutes') return setErreur('Un contrat est individuel : choisissez une enseignante.')
    const ref = await enregistrerFichier(f)
    enregistrerDocument({ id: 'doc-' + Date.now().toString(36), titre: titre.trim(), type, destinataire, ref, nom: f.name, taille: f.size, majLe: aujourdhui })
    setTitre(''); setErreur(null); setMessage('Document publié.')
  }
  const actualiser = async (d: DocumentPro, f: File) => {
    if (f.type !== 'application/pdf') return setMessage('Importez un fichier PDF.')
    const ref = await enregistrerFichier(f)
    supprimerFichier(d.ref)
    enregistrerDocument({ ...d, ref, nom: f.name, taille: f.size, majLe: aujourdhui })
    setMessage(`« ${d.titre} » mis à jour.`)
  }

  return (
    <CadreAdmin actif="Documents">
      <p className="discret" style={{ margin: 0, fontSize: 13 }}>Documents</p>
      <h1 className="titre-page" style={{ fontSize: 38 }}>Documents de l’équipe</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Un contrat n’est visible que par l’enseignante concernée. Le règlement intérieur est visible par toute l’équipe.</p>

      <section style={{ marginTop: 22, padding: '18px 0', borderTop: '1px solid var(--sable-fonce)', borderBottom: '1px solid var(--sable)' }}>
        <h2 className="titre-section" style={{ fontSize: 21 }}>Ajouter un document</h2>
        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <input aria-label="Titre" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Titre du document" style={{ ...champ, flex: '1 1 240px' }} />
          <select aria-label="Type" value={type} onChange={(e) => { const v = e.target.value as TypeDocument; setType(v); if (v === 'reglement') setDest('toutes'); else if (dest === 'toutes' && v === 'contrat') setDest('amina') }} style={champ}>
            {(Object.keys(TYPES_DOCUMENT) as TypeDocument[]).map((k) => <option key={k} value={k}>{TYPES_DOCUMENT[k]}</option>)}
          </select>
          <select aria-label="Destinataire" value={dest} onChange={(e) => setDest(e.target.value)} style={champ}>
            {type !== 'contrat' && <option value="toutes">Toute l’équipe</option>}
            {Object.values(enseignantes).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
          </select>
          <button type="button" className="bouton" style={{ height: 40, borderRadius: 8, fontSize: 13.5 }} onClick={() => nouveau.current?.click()}>Importer le PDF</button>
          <input ref={nouveau} type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) publier(f) }} />
        </div>
        {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: '#B3261E' }}>{erreur}</p>}
      </section>
      {message && <p role="status" style={{ margin: '14px 0 0', padding: '10px 14px', borderRadius: 8, background: '#E9EDDF', color: '#3F4A26', fontSize: 14 }}>{message}</p>}

      <div style={{ overflowX: 'auto', marginTop: 16 }}>
        <table className="tableau">
          <thead><tr><th scope="col">Document</th><th scope="col">Type</th><th scope="col">Visible par</th><th scope="col">Mis à jour</th><th scope="col"><span className="visuellement-cache" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Actions</span></th></tr></thead>
          <tbody>
            {documents.map((d) => (
              <tr key={d.id}>
                <th scope="row">{d.titre}<span className="discret" style={{ display: 'block', fontWeight: 400, fontSize: 12 }}>{d.nom}{d.taille ? ` · ${tailleLisible(d.taille)}` : ''}</span></th>
                <td>{TYPES_DOCUMENT[d.type]}</td>
                <td>{nomDe(d.destinataire)}{d.destinataire !== 'toutes' && <span style={{ marginLeft: 6, fontSize: 11.5, color: '#8A5A3C' }}>confidentiel</span>}</td>
                <td>{dateCourte(d.majLe)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button type="button" style={petit} onClick={() => { setCible(d); remplacer.current?.click() }}>Remplacer le PDF</button>{' '}
                  <button type="button" style={{ ...petit, color: '#B3261E' }} onClick={() => { supprimerFichier(d.ref); supprimerDocument(d.id); setMessage('Document supprimé.') }}>Supprimer</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <input ref={remplacer} type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && cible) actualiser(cible, f) }} />
      <p className="discret" style={{ marginTop: 14, fontSize: 12 }}>Démonstration : les fichiers importés restent sur cet appareil. En production, ils seront stockés de façon privée.</p>
    </CadreAdmin>
  )
}
