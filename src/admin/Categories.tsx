// Administration › Catégories pédagogiques : renommer, réordonner, recolorer, archiver, créer.
// Utilisées dans les fiches de cours, le travail à effectuer, les devoirs, les points à retravailler et les programmes.
// Archiver retire la catégorie des choix proposés, sans rien changer aux éléments déjà enregistrés.

import { useState } from 'react'
import CadreAdmin, { EnTeteAdmin, Note, Section } from './ui'
import { useEquipe } from '../profil/equipe'
import { PALETTE_PEDA, creerCategoriePeda, enregistrerCategoriePeda, useCategoriesPeda, type CategoriePeda } from '../pedagogie/categories'
import { Pastilles } from '../pedagogie/ChoixCategorie'

const champ = { height: 38, padding: '0 10px', border: '1px solid var(--sable-fonce)', borderRadius: 8, background: '#fff8', font: '15px var(--texte)', color: 'var(--encre)', minWidth: 0 } as const
const petit = { height: 32, minWidth: 32, padding: '0 8px', border: '1px solid var(--sable-fonce)', borderRadius: 7, background: 'transparent', color: 'var(--encre)', fontSize: 13, cursor: 'pointer' } as const

function Ligne({ c, liste, i }: { c: CategoriePeda; liste: CategoriePeda[]; i: number }) {
  const [nom, setNom] = useState(c.nom)
  const [couleurs, setCouleurs] = useState(false)
  const equipe = useEquipe()
  const auteur = c.par ? equipe.enseignantes[c.par] : undefined
  // Réordonner : on échange l'ordre avec la voisine (les ordres sont renumérotés de 10 en 10 pour rester stables).
  const deplacer = (sens: -1 | 1) => {
    const autre = liste[i + sens]
    if (!autre) return
    const l = [...liste]; [l[i], l[i + sens]] = [l[i + sens], l[i]]
    l.forEach((x, k) => { if (x.ordre !== k * 10) enregistrerCategoriePeda({ ...x, ordre: k * 10 }) })
  }
  const renommer = () => { const n = nom.trim().replace(/\s+/g, ' ').slice(0, 40); if (n && n !== c.nom) enregistrerCategoriePeda({ ...c, nom: n }); else setNom(c.nom) }
  return (
    <li style={{ padding: '10px 0', borderTop: '1px solid var(--sable)', display: 'grid', gap: 8, opacity: c.archivee ? 0.6 : 1 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" aria-label={`Couleur de ${c.nom}`} aria-expanded={couleurs} onClick={() => setCouleurs(!couleurs)} style={{ width: 30, height: 30, borderRadius: 15, background: c.couleur, border: '2px solid #fff', boxShadow: '0 0 0 1px var(--sable-fonce)', cursor: 'pointer', flexShrink: 0 }} />
        <input aria-label={`Nom de la catégorie ${c.nom}`} value={nom} maxLength={40} onChange={(e) => setNom(e.target.value)} onBlur={renommer} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} style={{ ...champ, flex: '1 1 160px' }} />
        <span style={{ display: 'flex', gap: 6 }}>
          <button type="button" aria-label={`Monter ${c.nom}`} disabled={i === 0} onClick={() => deplacer(-1)} style={petit}>↑</button>
          <button type="button" aria-label={`Descendre ${c.nom}`} disabled={i === liste.length - 1} onClick={() => deplacer(1)} style={petit}>↓</button>
          <button type="button" aria-label={`${c.archivee ? 'Rétablir' : 'Archiver'} ${c.nom}`} onClick={() => enregistrerCategoriePeda({ ...c, archivee: !c.archivee })} style={{ ...petit, color: c.archivee ? 'var(--bordeaux)' : 'var(--encre-douce)' }}>{c.archivee ? 'Rétablir' : 'Archiver'}</button>
        </span>
      </div>
      {couleurs && <Pastilles valeur={c.couleur} onChange={(x) => { enregistrerCategoriePeda({ ...c, couleur: x }); setCouleurs(false) }} />}
      <span className="discret" style={{ fontSize: 12 }}>
        {c.base ? 'Catégorie de base' : auteur ? `Ajoutée par Moualima ${auteur.prenom}` : c.par ? 'Ajoutée par une enseignante' : 'Ajoutée par l’administration'}
        {c.archivee ? ' · archivée : plus proposée, les éléments existants restent affichés' : ''}
        {['revision', 'apprentissage', 'jadid', 'recuperation'].includes(c.cle) ? ' · utilisée par les calculs des programmes (le nom et la couleur peuvent changer sans effet sur les calculs)' : ''}
      </span>
    </li>
  )
}

export default function CategoriesAdmin() {
  const liste = useCategoriesPeda()
  const [nom, setNom] = useState('')
  const [couleur, setCouleur] = useState(PALETTE_PEDA[6])
  const ajouter = () => { if (!nom.trim()) return; creerCategoriePeda(nom, couleur); setNom('') }
  return (
    <CadreAdmin actif="categories">
      <EnTeteAdmin titre="Catégories pédagogiques" />
      <Note>Proposées dans les fiches de cours, le travail à effectuer, les devoirs, les points à retravailler et les programmes des élèves. Les enseignantes peuvent en ajouter une quand aucune ne correspond ; elle apparaît ici.</Note>
      <Section titre={`Catégories (${liste.filter((c) => !c.archivee).length} actives)`}>
        <ul key={liste.map((c) => c.cle + c.ordre + c.nom).join()} style={{ listStyle: 'none', margin: 0, padding: 0, maxWidth: 760 }}>
          {liste.map((c, i) => <Ligne key={c.cle} c={c} liste={liste} i={i} />)}
        </ul>
      </Section>
      <Section titre="Nouvelle catégorie">
        <div style={{ display: 'grid', gap: 10, maxWidth: 560 }}>
          <input aria-label="Nom de la nouvelle catégorie" value={nom} maxLength={40} onChange={(e) => setNom(e.target.value)} placeholder="Ex. : Makharij" style={{ ...champ, width: '100%' }} onKeyDown={(e) => { if (e.key === 'Enter') ajouter() }} />
          <Pastilles valeur={couleur} onChange={setCouleur} />
          <button type="button" className="a-btn" disabled={!nom.trim()} onClick={ajouter} style={{ justifySelf: 'start' }}>Ajouter la catégorie</button>
        </div>
      </Section>
    </CadreAdmin>
  )
}
