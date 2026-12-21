// Pages des devoirs : espace enseignante (par élève) et espace élève (« Mes devoirs »).

import ChoixCategorie, { EtiquetteCategorie } from '../pedagogie/ChoixCategorie'
import { instantane } from '../pedagogie/categories'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { moiId } from '../auth/session'
import { EnTete } from '../profil/Profil'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import type { PieceMessage } from '../donnees/messagerie'
import { supprimerFichier } from '../ressources/fichiers'
import { AjoutPieces, ListeLiens, ListePieces } from './Pieces'
import {
  STATUTS, corriger, dateCourte, devoirsDe, dossierDevoir, enregistrerDevoir, enregistrerRendu, nouvelIdDevoir, statutDe, supprimerDevoir, termine, useDevoirs,
  type Attente, type Devoir,
} from './store'

const Badge = ({ s }: { s: keyof typeof STATUTS }) => <span className="a-badge" style={{ background: STATUTS[s].fond, color: STATUTS[s].encre, whiteSpace: 'nowrap' }}>{STATUTS[s].nom}</span>
const texte = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 15, lineHeight: 1.6, margin: 0 } as const
const champ = { width: '100%', borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '10px 12px', font: '15px/1.5 var(--texte)', color: 'var(--encre)' } as const

function LigneDevoir({ d, lien, sousTitre }: { d: Devoir; lien: string; sousTitre?: string }) {
  const { rendus } = useDevoirs()
  const s = statutDe(d, rendus[d.id])
  return (
    <li style={{ borderBottom: '1px solid var(--sable)' }}>
      <Link to={lien} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', color: 'var(--encre)', textDecoration: 'none' }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          {d.categorie && <EtiquetteCategorie cle={d.categorie} garde={d} />}
          <span style={{ display: 'block', fontWeight: 700, fontSize: 15.5 }}>{d.titre}</span>
          <span className="discret" style={{ fontSize: 12.5 }}>{sousTitre ?? `Donné le ${dateCourte(d.creeLe)}`}{d.echeance ? ` · pour le ${dateCourte(d.echeance)}` : ''}{d.attente === 'reponse' ? ' · réponse attendue' : ''}</span>
        </span>
        <Badge s={s} />
      </Link>
    </li>
  )
}

/* ------------------------------ Enseignante ------------------------------ */

export function DevoirsEnseignante() {
  const { eleve = '' } = useParams()
  const d = useDevoirs()
  const e = useProfils().eleves[eleve]
  const liste = devoirsDe(eleve, d)
  const actifs = liste.filter((x) => !termine(statutDe(x, d.rendus[x.id])) || (d.rendus[x.id]?.envoyeLe && !x.correction))
  const anciens = liste.filter((x) => !actifs.includes(x))
  return (
    <div className="ecran ecran-etroit">
      <EnTete rubrique="Devoirs" titre={`Devoirs de ${e?.prenom ?? 'l’élève'}`} retour={`/enseignante/eleves/${eleve}`} />
      <Link to={`/enseignante/eleves/${eleve}/devoirs/nouveau`} className="bouton" style={{ display: 'inline-flex', marginTop: 16, borderRadius: 8, textDecoration: 'none', gap: 8, alignItems: 'center' }}>
        <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1 }}>+</span>Ajouter un devoir
      </Link>
      <h2 className="titre-rubrique" style={{ marginTop: 26 }}>En cours</h2>
      <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>{actifs.map((x) => <LigneDevoir key={x.id} d={x} lien={`/enseignante/eleves/${eleve}/devoirs/${x.id}`} />)}</ul>
      {!actifs.length && <p className="discret" style={{ fontSize: 13.5 }}>Aucun devoir en cours.</p>}
      {anciens.length > 0 && <>
        <h2 className="titre-rubrique" style={{ marginTop: 26 }}>Devoirs précédents</h2>
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>{anciens.map((x) => <LigneDevoir key={x.id} d={x} lien={`/enseignante/eleves/${eleve}/devoirs/${x.id}`} />)}</ul>
      </>}
    </div>
  )
}

export function FormulaireDevoir() {
  const { eleve = '', id } = useParams()
  const naviguer = useNavigate()
  const d = useDevoirs()
  const e = useProfils().eleves[eleve]
  const existant = id ? d.devoirs[id] : undefined
  const [v, setV] = useState<Devoir>(() => existant ?? { id: nouvelIdDevoir(), eleve, enseignante: moiId('amina'), titre: '', consignes: '', pieces: [], liens: [], attente: 'fait', creeLe: new Date().toISOString(), majLe: new Date().toISOString() })
  const [lien, setLien] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const retour = existant ? `/enseignante/eleves/${eleve}/devoirs/${existant.id}` : `/enseignante/eleves/${eleve}/devoirs`
  const ajouterLien = () => {
    const l = lien.trim(); if (!l) return
    const url = /^https?:\/\//.test(l) ? l : `https://${l}`
    try { new URL(url) } catch { return setErreur('Ce lien ne semble pas valide.') }
    setV({ ...v, liens: [...v.liens, url] }); setLien(''); setErreur(null)
  }
  const valider = () => {
    if (!v.titre.trim()) return setErreur('Donnez un titre au devoir.')
    if (!v.consignes.trim() && !v.pieces.length && !v.liens.length) return setErreur('Ajoutez des consignes, un document, un audio ou un lien.')
    const categorie = v.categorie ?? 'apprentissage'
    enregistrerDevoir({ ...v, categorie, ...instantane(categorie), titre: v.titre.trim(), consignes: v.consignes.trim() })
    naviguer(`/enseignante/eleves/${eleve}/devoirs/${v.id}`, { replace: true })
  }
  return (
    <div className="ecran ecran-etroit">
      <EnTete rubrique="Devoirs" titre={existant ? 'Modifier le devoir' : 'Nouveau devoir'} retour={retour} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Pour {e?.prenom ?? 'l’élève'}. Elle reçoit une notification dès que le devoir est enregistré.</p>
      <div style={{ display: 'grid', gap: 16, marginTop: 18 }}>
        <div className="champ"><span className="etiquette" style={{ margin: 0 }}>Catégorie</span><ChoixCategorie valeur={v.categorie ?? 'apprentissage'} enseignante={moiId('amina')} largeur="100%" onChange={(cat) => setV({ ...v, categorie: cat, ...instantane(cat) })} /></div>
        <label className="champ"><span className="etiquette" style={{ margin: 0 }}>Titre</span><input value={v.titre} onChange={(x) => setV({ ...v, titre: x.target.value })} placeholder="Ex. : Réciter Al-Qalam, versets 1 à 15" style={champ} /></label>
        <label className="champ"><span className="etiquette" style={{ margin: 0 }}>Consignes</span><textarea rows={5} value={v.consignes} onChange={(x) => setV({ ...v, consignes: x.target.value })} style={champ} /></label>
        <label className="champ"><span className="etiquette" style={{ margin: 0 }}>Date limite (facultative)</span><input type="date" value={v.echeance ?? ''} onChange={(x) => setV({ ...v, echeance: x.target.value || undefined })} style={{ ...champ, maxWidth: 220 }} /></label>
        <div style={{ display: 'grid', gap: 8 }}>
          <span className="etiquette" style={{ margin: 0 }}>Documents et audio</span>
          <AjoutPieces pieces={v.pieces} setPieces={(p) => setV({ ...v, pieces: p })} dossier={dossierDevoir(eleve)} />
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          <span className="etiquette" style={{ margin: 0 }}>Liens externes</span>
          {v.liens.map((l) => <span key={l} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5 }}><span style={{ flex: 1, overflowWrap: 'anywhere' }}>{l}</span><button type="button" className="a-btn-discret a-petit" onClick={() => setV({ ...v, liens: v.liens.filter((x) => x !== l) })}>Retirer</button></span>)}
          <div style={{ display: 'flex', gap: 8 }}>
            <input aria-label="Lien externe" value={lien} onChange={(x) => setLien(x.target.value)} placeholder="https://…" style={{ ...champ, flex: 1 }} onKeyDown={(x) => { if (x.key === 'Enter') { x.preventDefault(); ajouterLien() } }} />
            <button type="button" className="a-btn-contour a-petit" onClick={ajouterLien}>Ajouter</button>
          </div>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
          <legend className="etiquette" style={{ margin: '0 0 8px' }}>Ce qui est attendu de l’élève</legend>
          {([['fait', 'Qu’elle le marque comme effectué', 'Pas de réponse à envoyer.'], ['reponse', 'Qu’elle envoie une réponse', 'Texte, audio ou document.']] as [Attente, string, string][]).map(([k, l, aide]) => (
            <label key={k} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', borderRadius: 10, border: `1px solid ${v.attente === k ? 'var(--bordeaux)' : 'var(--sable-fonce)'}`, cursor: 'pointer' }}>
              <input type="radio" name="attente" checked={v.attente === k} onChange={() => setV({ ...v, attente: k })} style={{ marginTop: 3, accentColor: 'var(--bordeaux)' }} />
              <span><span style={{ display: 'block', fontWeight: 700, fontSize: 14.5 }}>{l}</span><span className="discret" style={{ fontSize: 12.5 }}>{aide}</span></span>
            </label>
          ))}
        </fieldset>
        {erreur && <p role="alert" style={{ margin: 0, color: '#8A2A22', fontSize: 13.5 }}>{erreur}</p>}
        <button type="button" className="bouton" style={{ borderRadius: 8 }} onClick={valider}>{existant ? 'Enregistrer les modifications' : 'Donner ce devoir'}</button>
      </div>
    </div>
  )
}

export function DetailDevoirEnseignante() {
  const { eleve = '', id = '' } = useParams()
  const naviguer = useNavigate()
  const d = useDevoirs()
  const dv = d.devoirs[id]
  const r = d.rendus[id]
  const [texteCorr, setTexteCorr] = useState(dv?.correction?.texte ?? '')
  const [piecesCorr, setPiecesCorr] = useState<PieceMessage[]>(dv?.correction?.pieces ?? [])
  const [ouvert, setOuvert] = useState(false)
  if (!dv) return <div className="ecran ecran-etroit"><EnTete rubrique="Devoirs" titre="Devoir" retour={`/enseignante/eleves/${eleve}/devoirs`} /><p className="discret">Ce devoir n’existe plus.</p></div>
  const s = statutDe(dv, r)
  return (
    <div className="ecran ecran-etroit">
      <EnTete rubrique="Devoirs" titre={dv.titre} retour={`/enseignante/eleves/${eleve}/devoirs`} />
      <p style={{ margin: '8px 0 0', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{dv.categorie && <EtiquetteCategorie cle={dv.categorie} garde={dv} />}<Badge s={s} /><span className="discret" style={{ fontSize: 12.5 }}>Donné le {dateCourte(dv.creeLe)}{dv.echeance ? ` · pour le ${dateCourte(dv.echeance)}` : ''}</span></p>
      <section style={{ marginTop: 18, display: 'grid', gap: 12 }}>
        {dv.consignes && <p style={texte}>{dv.consignes}</p>}
        <ListePieces pieces={dv.pieces} />
        <ListeLiens liens={dv.liens} />
      </section>
      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <Link to={`/enseignante/eleves/${eleve}/devoirs/${dv.id}/modifier`} className="a-btn-contour a-petit" style={{ textDecoration: 'none' }}>Modifier</Link>
        <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer ce devoir ? L’élève ne le verra plus.')) { dv.pieces.forEach((p) => void supprimerFichier(p.ref)); supprimerDevoir(dv.id); naviguer(`/enseignante/eleves/${eleve}/devoirs`, { replace: true }) } }}>Supprimer</button>
      </div>

      <section style={{ marginTop: 26, padding: 16, borderRadius: 12, background: '#EFE3D2' }}>
        <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Réponse de l’élève</h2>
        {!r?.faitLe && !r?.envoyeLe ? <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>{dv.attente === 'reponse' ? 'Pas encore de réponse.' : 'Pas encore marqué comme effectué.'}</p> : (
          <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
            <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>{r.envoyeLe ? `Envoyée le ${dateCourte(r.envoyeLe)}` : `Marqué comme effectué le ${dateCourte(r.faitLe!)}`}</p>
            {r.texte && <p style={texte}>{r.texte}</p>}
            <ListePieces pieces={r.pieces} />
          </div>
        )}
      </section>

      <section style={{ marginTop: 18 }}>
        <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Commentaire ou correction</h2>
        {dv.correction && !ouvert ? (
          <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
            <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Envoyé le {dateCourte(dv.correction.le)}</p>
            {dv.correction.texte && <p style={texte}>{dv.correction.texte}</p>}
            <ListePieces pieces={dv.correction.pieces} />
            <button type="button" className="a-btn-discret a-petit" style={{ justifySelf: 'start' }} onClick={() => setOuvert(true)}>Modifier le commentaire</button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
            <textarea aria-label="Commentaire ou correction" rows={4} value={texteCorr} onChange={(x) => setTexteCorr(x.target.value)} placeholder="Facultatif : un mot d’encouragement, une correction, une précision…" style={champ} />
            <AjoutPieces pieces={piecesCorr} setPieces={setPiecesCorr} dossier={dossierDevoir(eleve)} />
            <button type="button" className="bouton" style={{ borderRadius: 8 }} disabled={!texteCorr.trim() && !piecesCorr.length} onClick={() => { corriger(dv, texteCorr.trim(), piecesCorr); setOuvert(false) }}>Envoyer à l’élève</button>
          </div>
        )}
      </section>
    </div>
  )
}

/* ------------------------------ Élève ------------------------------ */

const useMoualima = (ens: string) => { const e = useEquipe().enseignantes[ens]; return e ? `Moualima ${e.prenom}` : 'Ton enseignante' }

/** Encart de l'accueil : devoirs à faire (n'apparaît que s'il y en a, ou s'il y a un historique). */
export function EncartDevoirs() {
  const d = useDevoirs()
  const moi = moiId('maryam')
  const liste = devoirsDe(moi, d)
  const aFaire = liste.filter((x) => !termine(statutDe(x, d.rendus[x.id])))
  const corriges = liste.filter((x) => x.correction && Date.now() - new Date(x.correction.le).getTime() < 7 * 86400_000).slice(0, 1)
  if (!liste.length) return null
  return (
    <section className="section" aria-label="Mes devoirs">
      <div className="entete-rubrique">
        <h2 className="titre-rubrique">Mes devoirs</h2>
        <Link to="/eleve/devoirs" className="lien-rubrique">Tout voir</Link>
      </div>
      {aFaire.length ? (
        <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>{aFaire.slice(0, 3).map((x) => <LigneDevoir key={x.id} d={x} lien={`/eleve/devoirs/${x.id}`} />)}</ul>
      ) : <p className="discret" style={{ margin: '8px 0 0', fontSize: 14 }}>Tous tes devoirs sont faits, ma sha Allah.</p>}
      {corriges.map((x) => <Link key={x.id} to={`/eleve/devoirs/${x.id}`} style={{ display: 'block', marginTop: 10, fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Nouveau commentaire sur « {x.titre} » ›</Link>)}
    </section>
  )
}

export function MesDevoirsPage() {
  const d = useDevoirs()
  const moi = moiId('maryam')
  const [onglet, setOnglet] = useState<'afaire' | 'historique'>('afaire')
  const liste = devoirsDe(moi, d)
  const aFaire = liste.filter((x) => !termine(statutDe(x, d.rendus[x.id])))
  const faits = liste.filter((x) => termine(statutDe(x, d.rendus[x.id])))
  const affiches = onglet === 'afaire' ? aFaire : faits
  return (
    <div className="ecran ecran-etroit">
      <EnTete rubrique="Devoirs" titre="Mes devoirs" retour="/eleve" />
      <div role="tablist" style={{ display: 'flex', gap: 18, marginTop: 14, borderBottom: '1px solid var(--sable)' }}>
        {([['afaire', `À faire · ${aFaire.length}`], ['historique', `Historique · ${faits.length}`]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} style={{ border: 0, background: 'none', padding: '10px 0', borderBottom: `2px solid ${onglet === k ? 'var(--bordeaux)' : 'transparent'}`, color: onglet === k ? 'var(--bordeaux)' : 'var(--encre-douce)', font: '700 14px var(--texte)', cursor: 'pointer' }}>{l}</button>
        ))}
      </div>
      <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>{affiches.map((x) => <LigneDevoir key={x.id} d={x} lien={`/eleve/devoirs/${x.id}`} />)}</ul>
      {!affiches.length && <p className="discret" style={{ marginTop: 20, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>{onglet === 'afaire' ? 'Aucun devoir à faire pour le moment.' : 'Pas encore de devoir terminé.'}</p>}
    </div>
  )
}

export function DevoirEleve() {
  const { id = '' } = useParams()
  const d = useDevoirs()
  const moi = moiId('maryam')
  const dv = d.devoirs[id]
  const r = d.rendus[id]
  const moualima = useMoualima(dv?.enseignante ?? '')
  const [rep, setRep] = useState(r?.texte ?? '')
  const [pieces, setPieces] = useState<PieceMessage[]>(r?.pieces ?? [])
  const [modifier, setModifier] = useState(false)
  if (!dv || dv.eleve !== moi) return <div className="ecran ecran-etroit"><EnTete rubrique="Devoirs" titre="Devoir" retour="/eleve/devoirs" /><p className="discret">Ce devoir n’est plus disponible.</p></div>
  const s = statutDe(dv, r)
  const envoyer = () => enregistrerRendu({ devoir: dv.id, eleve: moi, faitLe: r?.faitLe ?? new Date().toISOString(), texte: rep.trim() || undefined, pieces, envoyeLe: new Date().toISOString() })
  return (
    <div className="ecran ecran-etroit">
      <EnTete rubrique="Devoirs" titre={dv.titre} retour="/eleve/devoirs" />
      <p style={{ margin: '8px 0 0', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{dv.categorie && <EtiquetteCategorie cle={dv.categorie} garde={dv} />}<Badge s={s} /><span className="discret" style={{ fontSize: 12.5 }}>De {moualima} · {dateCourte(dv.creeLe)}{dv.echeance ? ` · pour le ${dateCourte(dv.echeance)}` : ''}</span></p>
      <section style={{ marginTop: 18, display: 'grid', gap: 12 }}>
        {dv.consignes && <p style={texte}>{dv.consignes}</p>}
        <ListePieces pieces={dv.pieces} />
        <ListeLiens liens={dv.liens} />
      </section>

      {dv.correction && (
        <section style={{ marginTop: 22, padding: 16, borderRadius: 12, background: '#E3E8D5' }}>
          <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Le mot de {moualima}</h2>
          <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
            {dv.correction.texte && <p style={texte}>{dv.correction.texte}</p>}
            <ListePieces pieces={dv.correction.pieces} />
          </div>
        </section>
      )}

      <section style={{ marginTop: 22 }}>
        {dv.attente === 'fait' ? (
          r?.faitLe
            ? <p style={{ margin: 0, fontSize: 14.5 }}>Effectué le {dateCourte(r.faitLe)}. <button type="button" className="pl-lien" onClick={() => enregistrerRendu({ ...r, faitLe: undefined })}>Annuler</button></p>
            : <button type="button" className="bouton" style={{ width: '100%', borderRadius: 8 }} onClick={() => enregistrerRendu({ devoir: dv.id, eleve: moi, faitLe: new Date().toISOString(), pieces: [] })}>J’ai fait ce devoir</button>
        ) : r?.envoyeLe && !modifier ? (
          <div style={{ padding: 16, borderRadius: 12, background: '#EFE3D2', display: 'grid', gap: 10 }}>
            <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Ma réponse</h2>
            <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Envoyée le {dateCourte(r.envoyeLe)}</p>
            {r.texte && <p style={texte}>{r.texte}</p>}
            <ListePieces pieces={r.pieces} />
            {!dv.correction && <button type="button" className="a-btn-discret a-petit" style={{ justifySelf: 'start' }} onClick={() => setModifier(true)}>Modifier ma réponse</button>}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Ma réponse</h2>
            <textarea aria-label="Ma réponse" rows={4} value={rep} onChange={(x) => setRep(x.target.value)} placeholder="Écris ta réponse, ou joins un audio ou un document." style={champ} />
            <AjoutPieces pieces={pieces} setPieces={setPieces} dossier={dossierDevoir(moi)} />
            <button type="button" className="bouton" style={{ borderRadius: 8 }} disabled={!rep.trim() && !pieces.length} onClick={() => { envoyer(); setModifier(false) }}>Envoyer à {moualima}</button>
          </div>
        )}
      </section>
    </div>
  )
}

/* ------------------------------ Administration ------------------------------ */

/** Consultation des devoirs d'une élève (suivi pédagogique de l'administration). */
export function DevoirsLecture({ eleve }: { eleve: string }) {
  const d = useDevoirs()
  const liste = devoirsDe(eleve, d)
  if (!liste.length) return <p className="discret" style={{ fontSize: 13.5, margin: 0 }}>Aucun devoir donné.</p>
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {liste.map((x) => {
        const r = d.rendus[x.id]
        return (
          <li key={x.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--sable)' }}>
            <details>
              <summary style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', listStyle: 'none' }}>
                <span style={{ flex: 1 }}><strong style={{ fontSize: 14.5 }}>{x.titre}</strong><span className="discret" style={{ display: 'block', fontSize: 12.5 }}>Donné le {dateCourte(x.creeLe)}{x.echeance ? ` · pour le ${dateCourte(x.echeance)}` : ''}</span></span>
                <Badge s={statutDe(x, r)} />
              </summary>
              <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                {x.consignes && <p style={{ ...texte, fontSize: 14 }}>{x.consignes}</p>}
                <ListePieces pieces={x.pieces} /><ListeLiens liens={x.liens} />
                {r?.texte && <p style={{ ...texte, fontSize: 14 }}><strong>Réponse : </strong>{r.texte}</p>}
                {r && <ListePieces pieces={r.pieces} />}
                {x.correction?.texte && <p style={{ ...texte, fontSize: 14 }}><strong>Commentaire : </strong>{x.correction.texte}</p>}
              </div>
            </details>
          </li>
        )
      })}
    </ul>
  )
}
