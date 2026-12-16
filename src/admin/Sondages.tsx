// Administration › Sondages : créer une question et ses propositions, choisir les élèves, programmer la publication
// et la clôture, consulter les résultats (pourcentages et participantes), décider si les élèves voient les résultats.

import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useProfils } from '../profil/store'
import ChoixCible from './Cible'
import { destinatairesDe, maj, useAdmin, type Cible } from './store'

const journaliser = (action: string) => maj(() => ({}), action)
import { ETATS, enregistrerSondage, etatDe, resultatsLocaux, supprimerSondage, useSondages, type Sondage } from '../sondages/store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, Tableau, dateHeureFr } from './ui'
import { LibelleIA } from './AssistantIA'

const TYPES_ELEVES: Cible['type'][] = ['toutes-eleves', 'eleves', 'eleves-enseignante', 'formule']
const nouvelId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const maintenantLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }

export default function SondagesAdmin() {
  const d = useSondages()
  const liste = Object.values(d.sondages).sort((a, b) => b.creeLe.localeCompare(a.creeLe))
  return (
    <CadreAdmin actif="sondages">
      <EnTeteAdmin titre="Sondages" actions={<Link to="/admin/sondages/nouveau" className="a-btn">{IA.plus}Nouveau sondage</Link>} />
      <Tableau
        colonnes={[{ titre: 'Question', largeur: '2.2fr', mobile: 'titre' }, { titre: 'État', largeur: '.8fr', mobile: 'droite' }, { titre: 'Réponses', largeur: '.8fr' }, { titre: 'Publication', largeur: '1fr' }]}
        lignes={liste.map((s) => {
          const e = ETATS[etatDe(s)]; const r = resultatsLocaux(s, d)
          return { cle: s.id, lien: `/admin/sondages/${s.id}`, cellules: [s.question, <Statut fond={e.fond} encre={e.encre}>{e.nom}</Statut>, `${r.total} / ${s.destinataires.length}`, s.brouillon ? '—' : dateHeureFr(s.publieLe)] }
        })}
        vide="Aucun sondage pour l’instant." />
      <Note>Un sondage en cours apparaît sur l’accueil des élèves concernées, puis disparaît à sa clôture.</Note>
    </CadreAdmin>
  )
}

export function SondageAdmin() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const d = useSondages()
  const a = useAdmin()
  const { eleves } = useProfils()
  const existant = id && id !== 'nouveau' ? d.sondages[id] : undefined
  const [s, setS] = useState<Sondage>(existant ?? {
    id: nouvelId('sondage'), question: '', options: [{ id: 'o1', texte: '' }, { id: 'o2', texte: '' }], multiple: false,
    cible: { type: 'toutes-eleves' }, destinataires: [], publieLe: maintenantLocal(), resultatsVisibles: false, brouillon: false, creeLe: new Date().toISOString(),
  })
  const [erreur, setErreur] = useState<string | null>(null)
  const [onglet, setOnglet] = useState<'reglages' | 'resultats'>(existant && etatDe(existant) !== 'brouillon' ? 'resultats' : 'reglages')
  if (id && id !== 'nouveau' && !existant) return <CadreAdmin actif="sondages"><EnTeteAdmin titre="Sondage introuvable" surtitre="Sondages" retour="/admin/sondages" /></CadreAdmin>

  const enregistrer = (brouillon: boolean) => {
    const options = s.options.filter((o) => o.texte.trim())
    if (!s.question.trim()) return setErreur('Écrivez la question.')
    if (options.length < 2) return setErreur('Proposez au moins deux réponses.')
    if (s.clotureLe && s.clotureLe <= s.publieLe) return setErreur('La clôture doit venir après la publication.')
    const destinataires = destinatairesDe(s.cible, a).eleves
    if (!brouillon && !destinataires.length) return setErreur('Aucune élève ne correspond à ces destinataires.')
    enregistrerSondage({ ...s, options, destinataires, brouillon })
    journaliser(`${existant ? 'Sondage modifié' : 'Sondage créé'} : ${s.question}`)
    naviguer('/admin/sondages')
  }
  const setOption = (i: string, texte: string) => setS({ ...s, options: s.options.map((o) => (o.id === i ? { ...o, texte } : o)) })
  const r = resultatsLocaux(s, d)
  const reponses = Object.values(d.reponses).filter((x) => x.sondage === s.id)
  const nom = (e: string) => (eleves[e] ? `${eleves[e].prenom} ${eleves[e].nom}` : e)

  return (
    <CadreAdmin actif="sondages">
      <EnTeteAdmin titre={existant ? 'Sondage' : 'Nouveau sondage'} surtitre="Sondages" retour="/admin/sondages" />
      {existant && (
        <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          {([['resultats', 'Résultats'], ['reglages', 'Modifier']] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={onglet === k} className="a-filtre" onClick={() => setOnglet(k)} style={onglet === k ? { background: 'var(--bordeaux)', color: 'var(--beige)', borderColor: 'var(--bordeaux)' } : undefined}>{l}</button>
          ))}
        </div>
      )}

      {onglet === 'resultats' && existant ? (
        <>
          <Section titre={existant.question}>
            <p className="discret" style={{ margin: '0 0 12px', fontSize: 13 }}>
              {r.total} réponse{r.total > 1 ? 's' : ''} sur {existant.destinataires.length} élève{existant.destinataires.length > 1 ? 's' : ''}
              {existant.destinataires.length ? ` · participation ${Math.round((r.total / existant.destinataires.length) * 100)} %` : ''}
              {existant.multiple ? ' · plusieurs réponses possibles' : ''}
            </p>
            <div style={{ display: 'grid', gap: 12, maxWidth: 620 }}>
              {existant.options.map((o) => {
                const n = r.parOption[o.id] ?? 0; const pct = r.total ? Math.round((n / r.total) * 100) : 0
                return (
                  <div key={o.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14.5 }}><span>{o.texte}</span><strong>{pct} %</strong></div>
                    <div style={{ marginTop: 5, height: 8, borderRadius: 4, background: 'var(--sable)' }}><div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: 'var(--bordeaux)' }} /></div>
                    <p className="discret" style={{ margin: '3px 0 0', fontSize: 12 }}>{n} réponse{n > 1 ? 's' : ''}</p>
                  </div>
                )
              })}
            </div>
          </Section>
          <Section titre="Participantes">
            <Tableau colonnes={[{ titre: 'Élève', largeur: '1fr', mobile: 'titre' }, { titre: 'Réponse', largeur: '1.6fr' }, { titre: 'Le', largeur: '.8fr', mobile: 'droite' }]}
              lignes={reponses.sort((x, y) => y.le.localeCompare(x.le)).map((x) => ({ cle: x.eleve, cellules: [nom(x.eleve), x.choix.map((c) => existant.options.find((o) => o.id === c)?.texte ?? '').filter(Boolean).join(', '), dateHeureFr(x.le.slice(0, 16))] }))}
              vide="Aucune réponse pour l’instant." />
            {existant.destinataires.length > r.total && <p className="discret" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Pas encore répondu : {existant.destinataires.filter((e) => !reponses.some((x) => x.eleve === e)).map(nom).join(', ')}.</p>}
          </Section>
        </>
      ) : (
        <div style={{ maxWidth: 760, display: 'grid', gap: 16 }}>
          <label className="a-champ"><LibelleIA libelle="Question" court valeur={s.question} onChange={(v) => setS({ ...s, question: v })} contexte="Question d’un sondage posé aux élèves." /><input value={s.question} onChange={(e) => setS({ ...s, question: e.target.value })} placeholder="Quel créneau préférez-vous pour le prochain séminaire ?" /></label>
          <div className="a-champ" role="group" aria-label="Propositions">
            <span>Propositions de réponse</span>
            <div style={{ display: 'grid', gap: 8 }}>
              {s.options.map((o, i) => (
                <div key={o.id} style={{ display: 'flex', gap: 6 }}>
                  <input aria-label={`Proposition ${i + 1}`} value={o.texte} onChange={(e) => setOption(o.id, e.target.value)} placeholder={`Proposition ${i + 1}`} />
                  {s.options.length > 2 && <button type="button" className="a-btn-discret a-petit" aria-label={`Retirer la proposition ${i + 1}`} onClick={() => setS({ ...s, options: s.options.filter((x) => x.id !== o.id) })}>×</button>}
                </div>
              ))}
            </div>
            <button type="button" className="a-btn-discret a-petit" style={{ justifySelf: 'start', marginTop: 4 }} onClick={() => setS({ ...s, options: [...s.options, { id: nouvelId('o'), texte: '' }] })}>{IA.plus}Ajouter une proposition</button>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={s.multiple} onChange={(e) => setS({ ...s, multiple: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Autoriser plusieurs réponses</label>
          <ChoixCible valeur={s.cible} onChange={(c) => setS({ ...s, cible: c })} types={TYPES_ELEVES} />
          <div className="a-form">
            <label className="a-champ">Publication<input type="datetime-local" value={s.publieLe} onChange={(e) => setS({ ...s, publieLe: e.target.value })} /></label>
            <label className="a-champ">Clôture (facultative)<input type="datetime-local" value={s.clotureLe ?? ''} min={s.publieLe} onChange={(e) => setS({ ...s, clotureLe: e.target.value || undefined })} /></label>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={s.resultatsVisibles} onChange={(e) => setS({ ...s, resultatsVisibles: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Montrer les résultats aux élèves (pourcentages seulement, jamais les noms)</label>
          {erreur && <Note ton="alerte">{erreur}</Note>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="a-btn" onClick={() => enregistrer(false)}>{s.publieLe > maintenantLocal() ? 'Programmer' : existant && !existant.brouillon ? 'Enregistrer' : 'Publier'}</button>
            <button type="button" className="a-btn-contour" onClick={() => enregistrer(true)}>Enregistrer en brouillon</button>
            {existant && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer ce sondage et ses réponses ?')) { supprimerSondage(existant.id); journaliser(`Sondage supprimé : ${existant.question}`); naviguer('/admin/sondages') } }}>Supprimer</button>}
          </div>
        </div>
      )}
    </CadreAdmin>
  )
}
