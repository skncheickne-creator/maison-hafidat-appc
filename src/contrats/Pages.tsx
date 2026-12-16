// Contrats et fiches de travail : liste dans le dossier de l'enseignante (administration), éditeur avec aperçu A4,
// duplication, versions, PDF, envoi ; côté enseignante, documents reçus avec téléchargement.

import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAdmin, maj } from '../admin/store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, dateFr } from '../admin/ui'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { envoyerNotif } from '../notifs/store'
import { moiId } from '../auth/session'
import BoutonsPdf from '../documents/Boutons'
import type { DocumentPdf } from '../documents/pdf'
import { MODES, modalitesDe, useRemuneration } from '../remuneration/store'
import {
  ENGAGEMENTS_ENSEIGNANTE, ENGAGEMENTS_INSTITUT, MISSIONS_TYPES, STATUTS_DOC, TYPES_DOC, contenuDe, docsDe, enregistrerCopieDoc, enregistrerDoc, nouvelIdDoc,
  supprimerDoc, useDocsPro, type Contenu, type DocPro, type TypeDocPro,
} from './store'

const dateLongue = (d?: string) => (d ? new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '')
const journal = (t: string) => maj(() => ({}), t)

/** Mise en page A4 (PDF) d'un contrat ou d'une fiche de travail. */
export function documentContrat(c: Contenu): DocumentPdf {
  const contrat = c.type === 'contrat'
  return {
    type: TYPES_DOC[c.type], reference: `${c.reference} · v${c.version}`, date: `Établi le ${dateLongue(new Date().toISOString())}`,
    blocs: [
      { type: 'titre', texte: c.titre || TYPES_DOC[c.type], sousTitre: contrat ? 'Entre Maison Hafidat et l’enseignante désignée ci-dessous' : 'Organisation du travail de l’enseignante' },
      { type: 'meta', lignes: [
        ['Nom et prénom', c.nomComplet], ['Fonction', c.fonction], ['Début de collaboration', dateLongue(c.debut)],
        ...(c.dateEffet ? [['Date d’effet de ce document', dateLongue(c.dateEffet)] as [string, string]] : []),
        ['Nombre d’élèves accompagnées', String(c.eleves.length)],
      ] },
      ...(c.missions.length ? [{ type: 'section', titre: 'Missions et responsabilités' } as const, { type: 'liste', items: c.missions } as const] : []),
      ...(c.eleves.length ? [{ type: 'section', titre: 'Élèves accompagnées' } as const, { type: 'liste', items: c.eleves } as const] : []),
      ...(c.remuneration.trim() ? [{ type: 'section', titre: 'Modalités de rémunération' } as const, { type: 'paragraphe', texte: c.remuneration } as const] : []),
      ...(c.engagementsEnseignante.length ? [{ type: 'section', titre: 'Engagements de l’enseignante' } as const, { type: 'liste', items: c.engagementsEnseignante } as const] : []),
      ...(c.engagementsInstitut.length ? [{ type: 'section', titre: 'Engagements de Maison Hafidat' } as const, { type: 'liste', items: c.engagementsInstitut } as const] : []),
      ...(c.champs.length ? [{ type: 'section', titre: 'Informations complémentaires' } as const, { type: 'meta', lignes: c.champs.map((x) => [x.libelle, x.valeur] as [string, string]) } as const] : []),
      ...(c.clauses.trim() ? [{ type: 'section', titre: 'Clauses particulières' } as const, { type: 'paragraphe', texte: c.clauses } as const] : []),
      { type: 'section', titre: 'Signatures' },
      { type: 'signatures', parties: [{ titre: 'Pour Maison Hafidat', nom: 'La direction', mention: 'Date et signature' }, { titre: 'L’enseignante', nom: c.nomComplet, mention: 'Date et signature, précédées de « Lu et approuvé »' }] },
    ] as DocumentPdf['blocs'],
  }
}

/** Aperçu à l'écran, dans l'esprit de la page A4. */
function Apercu({ c }: { c: Contenu }) {
  const liste = (t: string, l: string[]) => (l.length ? <section><h3>{t}</h3><ul>{l.map((x, i) => <li key={i}>{x}</li>)}</ul></section> : null)
  return (
    <article className="doc-a4" aria-label="Aperçu du document">
      <header><img src="/polices/logo-mh.png" alt="Maison Hafidat" /><div><p className="doc-type">{TYPES_DOC[c.type]}</p><p>Réf. {c.reference} · v{c.version}</p></div></header>
      <h2>{c.titre || TYPES_DOC[c.type]}</h2>
      <dl>
        <dt>Nom et prénom</dt><dd>{c.nomComplet || '—'}</dd><dt>Fonction</dt><dd>{c.fonction || '—'}</dd><dt>Début de collaboration</dt><dd>{dateLongue(c.debut) || '—'}</dd>
        {c.dateEffet && <><dt>Date d’effet</dt><dd>{dateLongue(c.dateEffet)}</dd></>}<dt>Élèves accompagnées</dt><dd>{c.eleves.length}</dd>
      </dl>
      {liste('Missions et responsabilités', c.missions)}
      {liste('Élèves accompagnées', c.eleves)}
      {c.remuneration.trim() && <section><h3>Modalités de rémunération</h3><p>{c.remuneration}</p></section>}
      {liste('Engagements de l’enseignante', c.engagementsEnseignante)}
      {liste('Engagements de Maison Hafidat', c.engagementsInstitut)}
      {c.champs.length > 0 && <section><h3>Informations complémentaires</h3><dl>{c.champs.map((x) => <span key={x.id} style={{ display: 'contents' }}><dt>{x.libelle}</dt><dd>{x.valeur}</dd></span>)}</dl></section>}
      {c.clauses.trim() && <section><h3>Clauses particulières</h3><p>{c.clauses}</p></section>}
      <section><h3>Signatures</h3><div className="doc-signatures"><div><strong>Pour Maison Hafidat</strong><span>La direction</span></div><div><strong>L’enseignante</strong><span>{c.nomComplet}</span></div></div></section>
    </article>
  )
}

function useContexteDoc(ens: string) {
  const a = useAdmin(); const { eleves } = useProfils()
  const actuels = useMemo(() => Object.values(a.eleves).filter((x) => x.enseignante === ens && x.statut !== 'ancienne').map((x) => x.id), [a.eleves, ens])
  const nomEleve = (id: string) => (eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}`.trim() : id)
  return { actuels, nomEleve }
}

/** Section du dossier de l'enseignante (administration). */
export function DocsProEnseignante({ ens }: { ens: string }) {
  const d = useDocsPro(); const r = useRemuneration()
  const { enseignantes } = useEquipe()
  const naviguer = useNavigate()
  const { actuels } = useContexteDoc(ens)
  const e = enseignantes[ens]
  const creer = (type: TypeDocPro) => {
    const m = modalitesDe(ens, r)
    const n = docsDe(ens, d).filter((x) => x.type === type).length + 1
    const doc: DocPro = {
      id: nouvelIdDoc(), type, enseignante: ens, titre: TYPES_DOC[type], reference: `MH-${type === 'contrat' ? 'CTR' : 'FT'}-${ens.slice(0, 6).toUpperCase()}-${n}`,
      nomComplet: e ? `${e.prenom} ${e.nom}` : '', fonction: m.statutPro || e?.fonction || 'Enseignante', debut: new Date().toISOString().slice(0, 10),
      missions: [...MISSIONS_TYPES], elevesAuto: type === 'fiche-travail', eleves: [...actuels],
      remuneration: m.mode === 'pourcentage' ? 'Rémunération calculée chaque mois sur les accompagnements des élèves suivies, selon le pourcentage convenu avec la direction. Versement selon l’échéancier communiqué dans l’espace « Mes rémunérations ».' : `${MODES[m.mode]}, selon les conditions convenues avec la direction. Versement selon l’échéancier communiqué dans l’espace « Mes rémunérations ».`,
      engagementsEnseignante: [...ENGAGEMENTS_ENSEIGNANTE], engagementsInstitut: [...ENGAGEMENTS_INSTITUT], champs: [], clauses: '', statut: 'brouillon', versions: [],
      creeLe: new Date().toISOString(), majLe: new Date().toISOString(),
    }
    enregistrerDoc(doc); naviguer(`/admin/enseignantes/${ens}/documents/${doc.id}`)
  }
  const docs = docsDe(ens, d)
  return (
    <Section titre="Contrats et fiches de travail" action={<span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button type="button" className="a-btn a-petit" onClick={() => creer('contrat')}>{IA.plus}Nouveau contrat</button><button type="button" className="a-btn-contour a-petit" onClick={() => creer('fiche-travail')}>{IA.plus}Nouvelle fiche de travail</button></span>}>
      <ul className="rem-liste" style={{ marginTop: 0 }}>
        {docs.map((x) => (
          <li key={x.id}><Link to={`/admin/enseignantes/${ens}/documents/${x.id}`}>
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontWeight: 700 }}>{x.titre}</span><span className="discret" style={{ fontSize: 12.5 }}>{TYPES_DOC[x.type]} · réf. {x.reference} · {x.versions.length ? `version ${x.versions.length}` : 'aucune version envoyée'} · modifié le {dateFr(x.majLe)}</span></span>
            <Statut {...STATUTS_DOC[x.statut]}>{STATUTS_DOC[x.statut].nom}</Statut>
          </Link></li>
        ))}
      </ul>
      {!docs.length && <p className="discret" style={{ fontSize: 13.5, margin: 0 }}>Aucun document. Les contrats et fiches de travail peuvent être préparés à l’avance, puis envoyés quand vous le souhaitez.</p>}
    </Section>
  )
}

const ListeEditable = ({ libelle, items, onChange, propositions }: { libelle: string; items: string[]; onChange: (l: string[]) => void; propositions?: string[] }) => (
  <div className="a-champ" role="group" aria-label={libelle}>
    <span>{libelle}</span>
    <div style={{ display: 'grid', gap: 6 }}>
      {items.map((x, i) => (
        <div key={i} style={{ display: 'flex', gap: 6 }}>
          <textarea aria-label={`${libelle} ${i + 1}`} rows={Math.max(1, Math.ceil(x.length / 70))} value={x} onChange={(e) => onChange(items.map((y, k) => (k === i ? e.target.value : y)))} />
          <button type="button" className="a-btn-discret a-petit" aria-label={`Retirer la ligne ${i + 1}`} onClick={() => onChange(items.filter((_, k) => k !== i))}>×</button>
        </div>
      ))}
    </div>
    <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <button type="button" className="a-btn-discret a-petit" onClick={() => onChange([...items, ''])}>{IA.plus}Ajouter une ligne</button>
      {propositions && propositions.some((p) => !items.includes(p)) && <button type="button" className="a-btn-discret a-petit" onClick={() => onChange([...items, ...propositions.filter((p) => !items.includes(p))])}>Ajouter les formulations types</button>}
    </span>
  </div>
)

export function EditeurDocPro() {
  const { id = '', doc: docId = '' } = useParams()
  const d = useDocsPro()
  const { enseignantes } = useEquipe()
  const naviguer = useNavigate()
  const { actuels, nomEleve } = useContexteDoc(id)
  const existant = d.documents[docId]
  const [doc, setDoc] = useState<DocPro | undefined>(existant)
  const [ok, setOk] = useState<string | null>(null)
  if (!doc || !existant) return <CadreAdmin actif="enseignantes"><EnTeteAdmin titre="Document introuvable" retour={`/admin/enseignantes/${id}`} /></CadreAdmin>
  const set = (p: Partial<DocPro>) => setDoc({ ...doc, ...p })
  const contenu = contenuDe(doc, actuels, nomEleve)
  const nom = enseignantes[id] ? `${enseignantes[id].prenom} ${enseignantes[id].nom}` : id
  const flash = (m: string) => { setOk(m); window.setTimeout(() => setOk(null), 3000) }
  const sauver = (extra: Partial<DocPro> = {}) => { const x = { ...doc, ...extra }; enregistrerDoc(x); setDoc(x); return x }
  const nouvelleVersion = (resume: string, extra: Partial<DocPro> = {}) => {
    const v = { n: doc.versions.length + 1, le: new Date().toISOString(), par: 'Administration', resume, contenu: JSON.stringify(contenu) }
    return sauver({ versions: [...doc.versions, v], ...extra })
  }
  const envoyer = () => {
    if (!window.confirm(`Envoyer « ${doc.titre} » à ${nom} ? Elle pourra le consulter et le télécharger dans son espace.`)) return
    const x = nouvelleVersion('Envoyé à l’enseignante', { statut: 'envoye', envoyeLe: new Date().toISOString() })
    enregistrerCopieDoc({ id: `${x.id}:v${x.versions.length}`, enseignante: id, type: x.type, titre: x.titre, reference: x.reference, version: x.versions.length, envoyeLe: x.envoyeLe!, contenu: { ...contenu, version: x.versions.length } })
    envoyerNotif({ pour: { type: 'enseignante', id }, categorie: 'institut', titre: `Nouveau document : ${x.titre}.`, detail: 'Vous pouvez le consulter et le télécharger en PDF.', lien: '/enseignante/profil/contrat', action: 'Voir le document' })
    journal(`${TYPES_DOC[x.type]} envoyé : ${nom} (${x.reference}, v${x.versions.length})`)
    flash('Document envoyé à l’enseignante.')
  }
  const dupliquer = () => {
    const n = docsDe(id, d).filter((x) => x.type === doc.type).length + 1
    const copie: DocPro = { ...doc, id: nouvelIdDoc(), titre: `${doc.titre} (copie)`, reference: `MH-${doc.type === 'contrat' ? 'CTR' : 'FT'}-${id.slice(0, 6).toUpperCase()}-${n}`, statut: 'brouillon', versions: [], envoyeLe: undefined, signeLe: undefined, creeLe: new Date().toISOString(), majLe: new Date().toISOString() }
    enregistrerDoc(copie); naviguer(`/admin/enseignantes/${id}/documents/${copie.id}`); setDoc(copie)
  }
  const elevesChoix = Array.from(new Set([...actuels, ...doc.eleves]))

  return (
    <CadreAdmin actif="enseignantes">
      <EnTeteAdmin titre={doc.titre || TYPES_DOC[doc.type]} surtitre={`${nom} · ${TYPES_DOC[doc.type]}`} retour={`/admin/enseignantes/${id}?onglet=documents`} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <Statut {...STATUTS_DOC[doc.statut]}>{STATUTS_DOC[doc.statut].nom}</Statut><span className="discret" style={{ fontSize: 13 }}>Réf. {doc.reference}</span>
      </div>
      {ok && <Note ton="ok">{ok}</Note>}
      <div className="doc-editeur">
        <div style={{ display: 'grid', gap: 14, minWidth: 0 }}>
          <Section titre="Informations">
            <div className="a-form">
              <label className="a-champ">Titre du document<input value={doc.titre} onChange={(e) => set({ titre: e.target.value })} /></label>
              <label className="a-champ">Référence<input value={doc.reference} onChange={(e) => set({ reference: e.target.value })} /></label>
              <label className="a-champ">Nom et prénom<input value={doc.nomComplet} onChange={(e) => set({ nomComplet: e.target.value })} /></label>
              <label className="a-champ">Fonction au sein de Maison Hafidat<input value={doc.fonction} onChange={(e) => set({ fonction: e.target.value })} /></label>
              <label className="a-champ">Début de collaboration<input type="date" value={doc.debut} onChange={(e) => set({ debut: e.target.value })} /></label>
              <label className="a-champ">Date d’effet (facultative)<input type="date" value={doc.dateEffet ?? ''} onChange={(e) => set({ dateEffet: e.target.value || undefined })} /></label>
            </div>
          </Section>
          <Section titre="Missions et responsabilités"><ListeEditable libelle="Missions" items={doc.missions} onChange={(l) => set({ missions: l })} propositions={MISSIONS_TYPES} /></Section>
          <Section titre={`Élèves accompagnées (${contenu.eleves.length})`}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={doc.elevesAuto} onChange={(e) => set({ elevesAuto: e.target.checked, eleves: e.target.checked ? doc.eleves : [...actuels] })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Suivre automatiquement les élèves attribuées à l’enseignante</label>
            {doc.elevesAuto ? <p className="discret" style={{ margin: '8px 0 0', fontSize: 13 }}>{contenu.eleves.join(', ') || 'Aucune élève attribuée.'} La liste se met à jour à chaque attribution, sans refaire le document.</p> : (
              <div className="rem-eleves" style={{ marginTop: 8 }}>
                {elevesChoix.map((e) => <label key={e}><input type="checkbox" checked={doc.eleves.includes(e)} onChange={(x) => set({ eleves: x.target.checked ? [...doc.eleves, e] : doc.eleves.filter((y) => y !== e) })} />{nomEleve(e)}{!actuels.includes(e) ? ' (plus attribuée)' : ''}</label>)}
              </div>
            )}
          </Section>
          <Section titre="Modalités de rémunération"><label className="a-champ"><span className="sr">Modalités</span><textarea rows={3} value={doc.remuneration} onChange={(e) => set({ remuneration: e.target.value })} /></label><p className="discret" style={{ margin: '6px 0 0', fontSize: 12.5 }}>Texte libre : indiquez seulement ce que vous souhaitez faire figurer sur le document.</p></Section>
          <Section titre="Engagements respectifs">
            <div style={{ display: 'grid', gap: 12 }}>
              <ListeEditable libelle="Engagements de l’enseignante" items={doc.engagementsEnseignante} onChange={(l) => set({ engagementsEnseignante: l })} propositions={ENGAGEMENTS_ENSEIGNANTE} />
              <ListeEditable libelle="Engagements de Maison Hafidat" items={doc.engagementsInstitut} onChange={(l) => set({ engagementsInstitut: l })} propositions={ENGAGEMENTS_INSTITUT} />
            </div>
          </Section>
          <Section titre="Champs personnalisés">
            <div style={{ display: 'grid', gap: 8 }}>
              {doc.champs.map((c) => (
                <div key={c.id} className="doc-champ">
                  <input aria-label="Intitulé" value={c.libelle} placeholder="Intitulé (ex. : Volume horaire)" onChange={(e) => set({ champs: doc.champs.map((x) => (x.id === c.id ? { ...x, libelle: e.target.value } : x)) })} />
                  <input aria-label="Valeur" value={c.valeur} placeholder="Valeur (ex. : 6 heures par semaine)" onChange={(e) => set({ champs: doc.champs.map((x) => (x.id === c.id ? { ...x, valeur: e.target.value } : x)) })} />
                  <button type="button" className="a-btn-discret a-petit" aria-label="Retirer ce champ" onClick={() => set({ champs: doc.champs.filter((x) => x.id !== c.id) })}>×</button>
                </div>
              ))}
              <button type="button" className="a-btn-discret a-petit" style={{ justifySelf: 'start' }} onClick={() => set({ champs: [...doc.champs, { id: nouvelIdDoc(), libelle: '', valeur: '' }] })}>{IA.plus}Ajouter un champ</button>
            </div>
          </Section>
          <Section titre="Clauses particulières"><label className="a-champ"><span className="sr">Clauses</span><textarea rows={4} value={doc.clauses} onChange={(e) => set({ clauses: e.target.value })} placeholder="Durée, période d’essai, préavis, confidentialité…" /></label></Section>

          <div className="doc-actions">
            <button type="button" className="a-btn" onClick={() => { sauver(); flash('Enregistré.') }}>Enregistrer</button>
            {doc.statut === 'brouillon' && <button type="button" className="a-btn-contour" onClick={() => { sauver({ statut: 'pret' }); flash('Document prêt à être envoyé.') }}>Marquer comme prêt</button>}
            <button type="button" className="a-btn-contour" onClick={envoyer}>Envoyer à l’enseignante</button>
            {doc.statut === 'envoye' && <button type="button" className="a-btn-discret" onClick={() => { sauver({ statut: 'signe', signeLe: new Date().toISOString() }); flash('Noté comme signé.') }}>Noter comme signé</button>}
            <button type="button" className="a-btn-discret" onClick={() => { nouvelleVersion('Version enregistrée'); flash('Version enregistrée dans l’historique.') }}>Enregistrer une version</button>
            <button type="button" className="a-btn-discret" onClick={dupliquer}>Dupliquer</button>
            {doc.statut !== 'archive' ? <button type="button" className="a-btn-discret" onClick={() => sauver({ statut: 'archive' })}>Archiver</button> : <button type="button" className="a-btn-discret" onClick={() => sauver({ statut: 'brouillon' })}>Désarchiver</button>}
            {!doc.versions.length && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer ce brouillon ?')) { supprimerDoc(doc.id); naviguer(`/admin/enseignantes/${id}`) } }}>Supprimer</button>}
          </div>
        </div>
        <div className="doc-colonne-apercu">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}><BoutonsPdf nom={`${doc.titre}-${doc.reference}`} document={() => documentContrat(contenu)} /></div>
          <Apercu c={contenu} />
          {doc.versions.length > 0 && (
            <Section titre="Historique des versions" style={{ marginTop: 14 }}>
              <ul className="rem-chrono">{[...doc.versions].reverse().map((v) => (
                <li key={v.n}><span>v{v.n} · {dateFr(v.le)}</span><span className="discret">{v.resume}</span><BoutonsPdf nom={`${doc.titre}-${doc.reference}-v${v.n}`} document={() => documentContrat(JSON.parse(v.contenu) as Contenu)} imprimer={false} classe="a-btn-discret a-petit" /></li>
              ))}</ul>
            </Section>
          )}
        </div>
      </div>
    </CadreAdmin>
  )
}

/** Espace enseignante : documents reçus. */
export function MesDocumentsPro() {
  const d = useDocsPro()
  const moi = moiId('amina')
  const copies = Object.values(d.copies).filter((c) => c.enseignante === moi).sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe))
  const [ouvert, setOuvert] = useState<string | null>(null)
  if (!copies.length) return null
  return (
    <section style={{ marginTop: 22 }} aria-label="Mes contrats et fiches de travail">
      <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Mes contrats et fiches de travail</h2>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
        {copies.map((c) => (
          <li key={c.id} style={{ borderBottom: '1px solid var(--sable)', padding: '12px 0' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontWeight: 700, fontSize: 15 }}>{c.titre}</span><span className="discret" style={{ fontSize: 12.5 }}>{TYPES_DOC[c.type]} · version {c.version} · reçu le {dateLongue(c.envoyeLe)}</span></span>
              <button type="button" className="lien-texte" onClick={() => setOuvert(ouvert === c.id ? null : c.id)}>{ouvert === c.id ? 'Masquer' : 'Consulter'}</button>
            </div>
            <div style={{ marginTop: 8 }}><BoutonsPdf nom={`${c.titre}-${c.reference}-v${c.version}`} document={() => documentContrat(c.contenu)} classe="bouton-contour" classeSecondaire="lien-texte" /></div>
            {ouvert === c.id && <div style={{ marginTop: 12 }}><Apercu c={c.contenu} /></div>}
          </li>
        ))}
      </ul>
    </section>
  )
}
