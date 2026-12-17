// Administration › Évaluations : création d'une évaluation (tajwid via Google Forms, bilans…), attribution à une ou
// plusieurs élèves, sessions de rattrapage, saisie des résultats par tentative, résultat retenu, import CSV / Excel
// avec vérification des correspondances, publication individuelle ou collective.

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useProfils } from '../profil/store'
import { envoyerNotif } from '../notifs/store'
import { AjoutPieces, ListePieces } from '../devoirs/Pieces'
import {
  CATEGORIES_EVAL, STATUTS_EVAL, dateFrEval, enregistrerEpreuve, libelleSession, majTentative, nouvelIdEpreuve, publier, reconnaitre,
  resultatDe, retirerPublication, statutAuto, supprimerEpreuve, tentativeRetenue, useEvaluations, enregistrerResultat,
  type Candidate, type Epreuve, type StatutTentative, type Tentative,
} from '../evaluations/store'
import { maj, useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, Tableau } from './ui'

const journaliser = (action: string) => maj(() => ({}), action)
const aujourdhui = () => new Date().toISOString().slice(0, 10)
const lignes = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)
const BadgeStatut = ({ s }: { s: StatutTentative }) => <Statut fond={STATUTS_EVAL[s].fond} encre={STATUTS_EVAL[s].encre}>{STATUTS_EVAL[s].nom}</Statut>
const noteTexte = (t?: Tentative) => (t && t.note !== undefined ? `${String(t.note).replace('.', ',')} / ${t.bareme}` : '—')

function useNoms() {
  const { eleves } = useProfils()
  const a = useAdmin()
  const ids = Object.keys(a.eleves).filter((id) => a.eleves[id].statut !== 'ancienne')
  const nom = (id: string) => (eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}`.trim() : id)
  const candidates: Candidate[] = ids.map((id) => ({ id, prenom: eleves[id]?.prenom ?? '', nom: eleves[id]?.nom ?? '', email: a.eleves[id]?.email }))
  return { ids, nom, candidates }
}

function notifier(eleve: string, ep: Epreuve, titre: string, detail: string) {
  envoyerNotif({ pour: { type: 'eleve', id: eleve }, categorie: 'cours', titre, detail, lien: `/eleve/evaluations/${ep.id}`, action: 'Voir l’évaluation' })
}

/* ---------- Liste ---------- */

export default function EvaluationsAdmin() {
  const d = useEvaluations()
  const { nom } = useNoms()
  const liste = Object.values(d.epreuves).sort((a, b) => (b.sessions[b.sessions.length - 1]?.date ?? '').localeCompare(a.sessions[a.sessions.length - 1]?.date ?? ''))
  return (
    <CadreAdmin actif="evaluations">
      <EnTeteAdmin titre="Évaluations" actions={<Link to="/admin/evaluations/nouvelle" className="a-btn">{IA.plus}Nouvelle évaluation</Link>} />
      <Tableau
        colonnes={[{ titre: 'Évaluation', largeur: '2fr', mobile: 'titre' }, { titre: 'Élèves', largeur: '1.4fr', mobile: 'detail' }, { titre: 'Prochaine date', largeur: '.9fr', mobile: 'droite' }, { titre: 'Résultats', largeur: '1fr' }]}
        lignes={liste.map((e) => {
          const res = e.eleves.map((x) => d.resultats[`${e.id}:${x}`]).filter(Boolean)
          const valides = res.filter((r) => tentativeRetenue(r)?.statut === 'validee').length
          const aPublier = res.reduce((n, r) => n + r.tentatives.filter((t) => !t.publieLe && (t.note !== undefined || t.statut === 'absente')).length, 0)
          const prochaine = e.sessions.filter((s) => s.date >= aujourdhui()).sort((a, b) => a.date.localeCompare(b.date))[0]
          return {
            cle: e.id, lien: `/admin/evaluations/${e.id}`,
            cellules: [
              <span><strong style={{ fontWeight: 700 }}>{e.titre}</strong><span className="discret" style={{ display: 'block', fontSize: 12.5 }}>{e.categorie} · sur {e.bareme} · validation à {e.seuil}</span></span>,
              e.eleves.length > 3 ? `${e.eleves.length} élèves` : e.eleves.map(nom).join(', ') || '—',
              prochaine ? `${dateFrEval(prochaine.date)}${prochaine.n ? ' (rattrapage)' : ''}` : '—',
              <span>{valides} validée{valides > 1 ? 's' : ''}{aPublier ? <span style={{ display: 'block', color: '#8A5A1C', fontSize: 12.5 }}>{aPublier} à publier</span> : null}</span>,
            ],
          }
        })}
        vide="Aucune évaluation pour l’instant." />
      <Note>Les résultats restent visibles de l’administration seule tant qu’ils ne sont pas publiés. Une élève ne voit jamais les résultats des autres.</Note>
    </CadreAdmin>
  )
}

/* ---------- Création, modification, résultats ---------- */

const vide = (): Epreuve => ({
  id: nouvelIdEpreuve(), titre: '', categorie: 'Tajwid', description: '', bareme: 20, seuil: 10, pieces: [], sessions: [{ n: 0, date: aujourdhui() }],
  eleves: [], creeLe: new Date().toISOString(), majLe: new Date().toISOString(),
})

export function EvaluationAdmin() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const d = useEvaluations()
  const existant = id && id !== 'nouvelle' ? d.epreuves[id] : undefined
  const [onglet, setOnglet] = useState<'resultats' | 'modifier' | 'import'>(existant ? 'resultats' : 'modifier')
  // Après la création, la même page s'affiche pour la nouvelle évaluation : on montre ses résultats.
  useEffect(() => { setOnglet(id && id !== 'nouvelle' ? 'resultats' : 'modifier') }, [id])
  if (id && id !== 'nouvelle' && !existant) return <CadreAdmin actif="evaluations"><EnTeteAdmin titre="Évaluation introuvable" surtitre="Évaluations" retour="/admin/evaluations" /></CadreAdmin>
  return (
    <CadreAdmin actif="evaluations">
      <EnTeteAdmin titre={existant ? existant.titre : 'Nouvelle évaluation'} surtitre="Évaluations" retour="/admin/evaluations" />
      {existant && (
        <div role="tablist" aria-label="Évaluation" style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
          {([['resultats', 'Résultats'], ['import', 'Importer des résultats'], ['modifier', 'Modifier']] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={onglet === k} className="a-filtre" onClick={() => setOnglet(k)} style={onglet === k ? { background: 'var(--bordeaux)', color: 'var(--beige)', borderColor: 'var(--bordeaux)' } : undefined}>{l}</button>
          ))}
        </div>
      )}
      {existant && onglet === 'resultats' && <Resultats e={existant} />}
      {existant && onglet === 'import' && <Import e={existant} fini={() => setOnglet('resultats')} />}
      {(!existant || onglet === 'modifier') && <Formulaire initial={existant ?? vide()} nouveau={!existant} fini={(e) => (existant ? setOnglet('resultats') : naviguer(`/admin/evaluations/${e.id}`, { replace: true }))}
        supprimer={existant ? () => { if (window.confirm('Supprimer cette évaluation et tous ses résultats ? Cette action est définitive.')) { supprimerEpreuve(existant.id); journaliser(`Évaluation supprimée : ${existant.titre}`); naviguer('/admin/evaluations') } } : undefined} />}
    </CadreAdmin>
  )
}

function Formulaire({ initial, nouveau, fini, supprimer }: { initial: Epreuve; nouveau: boolean; fini: (e: Epreuve) => void; supprimer?: () => void }) {
  const [e, setE] = useState<Epreuve>(initial)
  const [erreur, setErreur] = useState<string | null>(null)
  const { ids, nom } = useNoms()
  const [filtre, setFiltre] = useState('')
  const set = (p: Partial<Epreuve>) => setE({ ...e, ...p })
  const s0 = e.sessions[0]
  const setS0 = (p: Partial<Epreuve['sessions'][number]>) => set({ sessions: [{ ...s0, ...p }, ...e.sessions.slice(1)] })
  const enregistrer = () => {
    if (!e.titre.trim()) return setErreur('Donnez un titre à l’évaluation.')
    if (!e.eleves.length) return setErreur('Choisissez au moins une élève.')
    if (!(e.bareme > 0) || e.seuil < 0 || e.seuil > e.bareme) return setErreur('Le seuil de validation doit être compris entre 0 et le barème.')
    if (s0.lien && !/^https:\/\//.test(s0.lien)) return setErreur('Le lien doit commencer par https://')
    const nouvelles = e.eleves.filter((x) => !initial.eleves.includes(x))
    enregistrerEpreuve(e)
    nouvelles.forEach((x) => notifier(x, e, 'Une évaluation vous a été attribuée.', `${e.titre} · ${dateFrEval(s0.date)}`))
    journaliser(`${nouveau ? 'Évaluation créée' : 'Évaluation modifiée'} : ${e.titre}`)
    fini(e)
  }
  const visibles = ids.filter((x) => !filtre || nom(x).toLowerCase().includes(filtre.toLowerCase()))
  return (
    <div style={{ maxWidth: 780, display: 'grid', gap: 16 }}>
      <div className="a-form">
        <label className="a-champ">Titre<input value={e.titre} onChange={(x) => set({ titre: x.target.value })} placeholder="Évaluation de tajwid · niveau 1" /></label>
        <label className="a-champ">Catégorie<select value={e.categorie} onChange={(x) => set({ categorie: x.target.value })}>{CATEGORIES_EVAL.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <label className="a-champ">Description et consignes<textarea rows={4} value={e.description} onChange={(x) => set({ description: x.target.value })} placeholder="Ce qui est évalué, le déroulement, le temps à prévoir…" /></label>
      <div className="a-form">
        <label className="a-champ">Date de l’évaluation<input type="date" value={s0.date} onChange={(x) => setS0({ date: x.target.value })} /></label>
        <label className="a-champ">Date limite (facultative)<input type="date" value={s0.dateLimite ?? ''} min={s0.date} onChange={(x) => setS0({ dateLimite: x.target.value || undefined })} /></label>
        <label className="a-champ">Durée en minutes (facultative)<input type="number" min={1} value={e.duree ?? ''} onChange={(x) => set({ duree: x.target.value ? Number(x.target.value) : undefined })} /></label>
        <label className="a-champ">Barème (note sur)<input type="number" min={1} step="any" value={e.bareme} onChange={(x) => set({ bareme: Number(x.target.value) })} /></label>
        <label className="a-champ">Seuil de validation<input type="number" min={0} step="any" value={e.seuil} onChange={(x) => set({ seuil: Number(x.target.value) })} /></label>
      </div>
      <label className="a-champ">Lien de l’évaluation (Google Forms ou autre)<input type="url" value={s0.lien ?? ''} onChange={(x) => setS0({ lien: x.target.value.trim() || undefined })} placeholder="https://forms.gle/…" /></label>
      <div className="a-champ"><span>Documents pour les élèves</span><AjoutPieces pieces={e.pieces} setPieces={(p) => set({ pieces: p })} dossier={`evaluation/${e.id}`} audio={false} /></div>

      <fieldset style={{ border: '1px solid var(--sable)', borderRadius: 8, padding: '12px 14px', display: 'grid', gap: 10 }}>
        <legend style={{ fontWeight: 700, fontSize: 14, padding: '0 6px' }}>Corrigé (facultatif)</legend>
        <AjoutPieces pieces={e.corrige?.pieces ?? []} setPieces={(p) => set({ corrige: { publie: false, ...e.corrige, pieces: p } })} dossier={`evaluation-corrige/${e.id}`} audio={false} />
        <label className="a-champ">Lien du corrigé (facultatif)<input type="url" value={e.corrige?.lien ?? ''} onChange={(x) => set({ corrige: { pieces: [], publie: false, ...e.corrige, lien: x.target.value.trim() || undefined } })} /></label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={!!e.corrige?.publie} disabled={!e.corrige || (!e.corrige.pieces.length && !e.corrige.lien)} onChange={(x) => set({ corrige: { pieces: [], ...e.corrige, publie: x.target.checked } })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Montrer le corrigé aux élèves concernées</label>
      </fieldset>

      <div className="a-champ" role="group" aria-label="Élèves concernées">
        <span>Élèves concernées ({e.eleves.length})</span>
        <input aria-label="Chercher une élève" value={filtre} onChange={(x) => setFiltre(x.target.value)} placeholder="Chercher une élève…" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 6, maxHeight: 260, overflowY: 'auto', padding: 2 }}>
          {visibles.map((x) => (
            <label key={x} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, minWidth: 0 }}>
              <input type="checkbox" checked={e.eleves.includes(x)} onChange={(c) => set({ eleves: c.target.checked ? [...e.eleves, x] : e.eleves.filter((y) => y !== x) })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)', flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nom(x)}</span>
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="a-btn-discret a-petit" onClick={() => set({ eleves: [...new Set([...e.eleves, ...visibles])] })}>Tout cocher</button>
          <button type="button" className="a-btn-discret a-petit" onClick={() => set({ eleves: e.eleves.filter((x) => !visibles.includes(x)) })}>Tout décocher</button>
        </div>
      </div>
      {erreur && <Note ton="alerte">{erreur}</Note>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="a-btn" onClick={enregistrer}>{nouveau ? 'Créer l’évaluation' : 'Enregistrer les modifications'}</button>
        {supprimer && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={supprimer}>Supprimer</button>}
      </div>
      {nouveau && <Note>Les élèves choisies sont prévenues et voient l’évaluation dans leur espace. Les résultats ne sont jamais publiés sans votre validation.</Note>}
    </div>
  )
}

/* ---------- Résultats ---------- */

function Resultats({ e }: { e: Epreuve }) {
  const d = useEvaluations()
  const { nom } = useNoms()
  const [edition, setEdition] = useState<{ eleve: string; session: number } | null>(null)
  const [rattrapage, setRattrapage] = useState<{ date: string; lien: string; eleves: string[] } | null>(null)
  const res = (x: string) => resultatDe(e.id, x, d)
  const tentative = (x: string, n: number) => res(x).tentatives.find((t) => t.session === n)
  const aPublier = (n: number) => e.eleves.filter((x) => { const t = tentative(x, n); return t && !t.publieLe && (t.note !== undefined || t.statut === 'absente' || t.statut === 'validee' || t.statut === 'non-validee') })
  const publierSession = (n: number) => {
    const l = aPublier(n)
    if (!l.length || !window.confirm(`Publier ${l.length} résultat${l.length > 1 ? 's' : ''} (${libelleSession(n).toLowerCase()}) ? Chaque élève ne verra que le sien.`)) return
    l.forEach((x) => { publier(e.id, x, n); notifier(x, e, 'Le résultat de votre évaluation est disponible.', e.titre) })
    journaliser(`Résultats publiés : ${e.titre} (${libelleSession(n)}, ${l.length})`)
  }
  const sessionSuivante = e.sessions.length
  const ouvrirRattrapage = () => setRattrapage({ date: aujourdhui(), lien: e.sessions[0].lien ?? '', eleves: e.eleves.filter((x) => { const t = tentativeRetenue(res(x)); return t && (t.statut === 'non-validee' || t.statut === 'absente') }) })
  const programmer = () => {
    if (!rattrapage) return
    if (!rattrapage.eleves.length) return window.alert('Choisissez au moins une élève.')
    if (rattrapage.lien && !/^https:\/\//.test(rattrapage.lien)) return window.alert('Le lien doit commencer par https://')
    const ep = { ...e, sessions: [...e.sessions, { n: sessionSuivante, date: rattrapage.date, lien: rattrapage.lien || undefined }] }
    enregistrerEpreuve(ep)
    rattrapage.eleves.forEach((x) => { majTentative(e.id, x, { session: sessionSuivante, statut: 'rattrapage-prevu', bareme: e.bareme, appreciation: '', corrections: [], aRetravailler: [] }); notifier(x, ep, 'Une session de rattrapage est prévue.', `${e.titre} · ${dateFrEval(rattrapage.date)}`) })
    journaliser(`${libelleSession(sessionSuivante)} programmé : ${e.titre}`)
    setRattrapage(null)
  }
  const majSession = (n: number, p: Partial<Epreuve['sessions'][number]>) => enregistrerEpreuve({ ...e, sessions: e.sessions.map((s) => (s.n === n ? { ...s, ...p } : s)) })

  return (
    <>
      <Section titre="Sessions">
        <div style={{ display: 'grid', gap: 10 }}>
          {e.sessions.map((s) => (
            <div key={s.n} className="a-carte" style={{ display: 'grid', gap: 8, padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
                <strong style={{ fontWeight: 700 }}>{libelleSession(s.n)}</strong>
                {aPublier(s.n).length > 0 && <button type="button" className="a-btn a-petit" onClick={() => publierSession(s.n)}>Publier les {aPublier(s.n).length} résultat{aPublier(s.n).length > 1 ? 's' : ''} saisi{aPublier(s.n).length > 1 ? 's' : ''}</button>}
              </div>
              <div className="a-form">
                <label className="a-champ">Date<input type="date" value={s.date} onChange={(x) => majSession(s.n, { date: x.target.value })} /></label>
                <label className="a-champ">Lien de cette session<input type="url" defaultValue={s.lien ?? ''} onBlur={(x) => { const v = x.target.value.trim(); if (!v || /^https:\/\//.test(v)) majSession(s.n, { lien: v || undefined }) }} placeholder="https://forms.gle/…" /></label>
              </div>
            </div>
          ))}
        </div>
        {rattrapage ? (
          <div className="a-carte" style={{ marginTop: 12, display: 'grid', gap: 10, padding: '12px 14px' }}>
            <strong style={{ fontWeight: 700 }}>{libelleSession(sessionSuivante)}</strong>
            <div className="a-form">
              <label className="a-champ">Date<input type="date" value={rattrapage.date} onChange={(x) => setRattrapage({ ...rattrapage, date: x.target.value })} /></label>
              <label className="a-champ">Lien (peut être différent)<input type="url" value={rattrapage.lien} onChange={(x) => setRattrapage({ ...rattrapage, lien: x.target.value.trim() })} /></label>
            </div>
            <div role="group" aria-label="Élèves du rattrapage" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 6 }}>
              {e.eleves.map((x) => (
                <label key={x} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                  <input type="checkbox" checked={rattrapage.eleves.includes(x)} onChange={(c) => setRattrapage({ ...rattrapage, eleves: c.target.checked ? [...rattrapage.eleves, x] : rattrapage.eleves.filter((y) => y !== x) })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />
                  {nom(x)} <span className="discret" style={{ fontSize: 12 }}>{tentativeRetenue(res(x)) ? STATUTS_EVAL[tentativeRetenue(res(x))!.statut].nom.toLowerCase() : ''}</span>
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="a-btn" onClick={programmer}>Programmer le rattrapage</button>
              <button type="button" className="a-btn-discret" onClick={() => setRattrapage(null)}>Annuler</button>
            </div>
          </div>
        ) : <button type="button" className="a-btn-contour a-petit" style={{ marginTop: 12 }} onClick={ouvrirRattrapage}>{IA.plus}Programmer un rattrapage</button>}
      </Section>

      <Section titre="Résultats par élève">
        <div style={{ display: 'grid', gap: 10 }}>
          {e.eleves.map((x) => {
            const r = res(x); const ret = tentativeRetenue(r)
            const sessions = e.sessions.filter((s) => s.n === 0 || r.tentatives.some((t) => t.session === s.n))
            const notees = r.tentatives.filter((t) => t.note !== undefined)
            return (
              <div key={x} className="a-carte" style={{ padding: '12px 14px', display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
                  <strong style={{ fontWeight: 700 }}>{nom(x)}</strong>
                  <span style={{ fontSize: 13.5 }}>Résultat retenu : <strong>{noteTexte(ret)}</strong> {ret && <BadgeStatut s={ret.statut} />}</span>
                </div>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                  {sessions.map((s) => {
                    const t = tentative(x, s.n)
                    return (
                      <li key={s.n} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', fontSize: 13.5, borderTop: '1px solid var(--sable)', paddingTop: 6 }}>
                        <span style={{ minWidth: 150 }}>{libelleSession(s.n)}</span>
                        <BadgeStatut s={t?.statut ?? 'a-passer'} />
                        <span>{noteTexte(t)}</span>
                        <span className="discret" style={{ fontSize: 12.5 }}>{t?.publieLe ? `publié le ${dateFrEval(t.publieLe)}` : t && t.statut !== 'a-passer' && t.statut !== 'rattrapage-prevu' ? 'non publié' : ''}{t?.copie && (t.copie.lien || t.copie.pieces.length) ? ' · copie corrigée jointe' : ''}</span>
                        <span style={{ flex: 1 }} />
                        <button type="button" className="a-btn-discret a-petit" onClick={() => setEdition({ eleve: x, session: s.n })}>{t && t.statut !== 'a-passer' && t.statut !== 'rattrapage-prevu' ? 'Modifier' : 'Saisir le résultat'}</button>
                        {t && !t.publieLe && t.statut !== 'a-passer' && t.statut !== 'rattrapage-prevu' && <button type="button" className="a-btn-contour a-petit" onClick={() => { publier(e.id, x, s.n); notifier(x, e, 'Le résultat de votre évaluation est disponible.', e.titre); journaliser(`Résultat publié : ${e.titre} · ${nom(x)}`) }}>Publier</button>}
                        {t?.publieLe && <button type="button" className="a-btn-discret a-petit" onClick={() => { if (window.confirm('Retirer ce résultat de l’espace de l’élève ?')) retirerPublication(e.id, x, s.n) }}>Retirer la publication</button>}
                      </li>
                    )
                  })}
                </ul>
                {notees.length > 1 && (
                  <label className="a-champ" style={{ maxWidth: 360 }}>Résultat retenu
                    <select value={r.retenue ?? ''} onChange={(c) => enregistrerResultat({ ...r, retenue: c.target.value === '' ? undefined : Number(c.target.value) })}>
                      <option value="">Automatique (meilleure note)</option>
                      {notees.map((t) => <option key={t.session} value={t.session}>{libelleSession(t.session)} · {noteTexte(t)}</option>)}
                    </select>
                  </label>
                )}
                {edition?.eleve === x && <EditeurTentative e={e} eleve={x} session={edition.session} fermer={() => setEdition(null)} nom={nom(x)} />}
              </div>
            )
          })}
        </div>
      </Section>
      {(e.pieces.length > 0 || e.corrige) && (
        <Section titre="Documents">
          {e.pieces.length > 0 && <ListePieces pieces={e.pieces} />}
          {e.corrige && <p className="discret" style={{ fontSize: 13 }}>Corrigé : {e.corrige.publie ? 'visible des élèves' : 'non visible des élèves'}.</p>}
        </Section>
      )}
    </>
  )
}

function EditeurTentative({ e, eleve, session, fermer, nom }: { e: Epreuve; eleve: string; session: number; fermer: () => void; nom: string }) {
  const existante = resultatDe(e.id, eleve).tentatives.find((t) => t.session === session)
  const s = e.sessions.find((x) => x.n === session)
  const [t, setT] = useState<Tentative>(existante ?? { session, statut: 'en-correction', bareme: e.bareme, appreciation: '', corrections: [], aRetravailler: [], date: s?.date })
  const [corr, setCorr] = useState(t.corrections.join('\n'))
  const [ret, setRet] = useState(t.aRetravailler.join('\n'))
  const [statutManuel, setStatutManuel] = useState(!!existante)
  const [lienCopie, setLienCopie] = useState(t.copie?.lien ?? '')
  const [piecesCopie, setPiecesCopie] = useState(t.copie?.pieces ?? [])
  const changerNote = (v: string) => {
    const note = v === '' ? undefined : Number(v.replace(',', '.'))
    setT({ ...t, note, statut: statutManuel && t.statut !== 'en-correction' && t.statut !== 'a-passer' ? t.statut : statutAuto(note, e.bareme, e.seuil) })
  }
  const enregistrer = (publication: boolean) => {
    if (t.note !== undefined && (Number.isNaN(t.note) || t.note < 0 || t.note > t.bareme)) return window.alert(`La note doit être comprise entre 0 et ${t.bareme}.`)
    if (lienCopie.trim() && !/^https:\/\//.test(lienCopie.trim())) return window.alert('Le lien de la copie corrigée doit commencer par https://')
    const copie = lienCopie.trim() || piecesCopie.length ? { lien: lienCopie.trim() || undefined, pieces: piecesCopie } : undefined
    // Déjà publié : on garde la date de publication d'origine (aucune nouvelle notification).
    const finale: Tentative = { ...t, copie, corrections: lignes(corr), aRetravailler: lignes(ret), publieLe: t.publieLe ?? (publication ? new Date().toISOString() : undefined) }
    if (!finale.copie) delete finale.copie
    majTentative(e.id, eleve, finale)
    if (publication && !t.publieLe) notifier(eleve, e, 'Le résultat de votre évaluation est disponible.', e.titre)
    journaliser(`Résultat ${publication ? 'publié' : 'enregistré'} : ${e.titre} · ${nom}`)
    fermer()
  }
  return (
    <div style={{ borderTop: '1px solid var(--sable)', paddingTop: 10, display: 'grid', gap: 10 }} role="group" aria-label={`Résultat de ${nom}`}>
      <strong style={{ fontSize: 14 }}>{libelleSession(session)} · {nom}</strong>
      <div className="a-form">
        <label className="a-champ">Note<input inputMode="decimal" value={t.note === undefined ? '' : String(t.note).replace('.', ',')} onChange={(x) => changerNote(x.target.value)} placeholder={`sur ${t.bareme}`} /></label>
        <label className="a-champ">Statut<select value={t.statut} onChange={(x) => { setStatutManuel(true); setT({ ...t, statut: x.target.value as StatutTentative }) }}>{Object.entries(STATUTS_EVAL).map(([k, v]) => <option key={k} value={k}>{v.nom}</option>)}</select></label>
        <label className="a-champ">Date de passage<input type="date" value={t.date ?? ''} onChange={(x) => setT({ ...t, date: x.target.value || undefined })} /></label>
      </div>
      <label className="a-champ">Appréciation<textarea rows={3} value={t.appreciation} onChange={(x) => setT({ ...t, appreciation: x.target.value })} /></label>
      <div className="a-form">
        <label className="a-champ">Points à corriger (un par ligne)<textarea rows={3} value={corr} onChange={(x) => setCorr(x.target.value)} /></label>
        <label className="a-champ">Points à retravailler (un par ligne)<textarea rows={3} value={ret} onChange={(x) => setRet(x.target.value)} /></label>
      </div>
      <fieldset style={{ border: '1px solid var(--sable-fonce)', borderRadius: 8, padding: '10px 12px', margin: 0, display: 'grid', gap: 10 }}>
        <legend style={{ padding: '0 6px', fontWeight: 700, fontSize: 13.5 }}>Copie corrigée de {nom} (confidentielle)</legend>
        <label className="a-champ">Lien individuel vers la copie corrigée (Google Forms)<input type="url" value={lienCopie} onChange={(x) => setLienCopie(x.target.value)} placeholder="https://docs.google.com/forms/…" /></label>
        {lienCopie.trim() && !/^https:\/\//.test(lienCopie.trim()) && <span role="alert" style={{ fontSize: 13, color: '#8A2A22' }}>Le lien doit commencer par https://</span>}
        <div className="a-champ"><span>Ou copie corrigée en PDF</span><AjoutPieces pieces={piecesCopie} setPieces={setPiecesCopie} dossier={`copie-evaluation/${e.id}/${eleve}`} audio={false} /></div>
        <span className="discret" style={{ fontSize: 12.5 }}>Visible uniquement par {nom}, une fois ce résultat publié, avec le bouton « Consulter ma copie corrigée ». Son enseignante et les autres élèves n’y ont pas accès.</span>
      </fieldset>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="a-btn-contour" onClick={() => enregistrer(false)}>Enregistrer sans publier</button>
        <button type="button" className="a-btn" onClick={() => enregistrer(true)}>{t.publieLe ? 'Enregistrer (déjà publié)' : 'Enregistrer et publier'}</button>
        <button type="button" className="a-btn-discret" onClick={fermer}>Annuler</button>
      </div>
    </div>
  )
}

/* ---------- Import CSV / Excel (Google Forms) ---------- */

type Ligne = { i: number; nom: string; email: string; brut: string; note?: number; eleve?: string; certitude: 'certaine' | 'a-verifier' | 'introuvable'; raison: string; inclure: boolean }
const lireNote = (brut: string, bareme: number): number | undefined => {
  const m = String(brut).replace(',', '.').match(/(-?\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?/)
  if (!m) return undefined
  const n = Number(m[1]); const sur = m[2] ? Number(m[2]) : bareme
  return sur > 0 ? Math.round((n * bareme / sur) * 100) / 100 : undefined
}
/** Lecture d'un CSV (virgule ou point-virgule, guillemets, retours à la ligne dans les cellules). */
function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^\uFEFF/, '')
  const premiere = t.split(/\r?\n/)[0] ?? ''
  const sep = (premiere.match(/;/g)?.length ?? 0) > (premiere.match(/,/g)?.length ?? 0) ? ';' : ','
  const lignes: string[][] = []; let ligne: string[] = []; let cel = ''; let guil = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (guil) { if (c === '"' && t[i + 1] === '"') { cel += '"'; i++ } else if (c === '"') guil = false; else cel += c; continue }
    if (c === '"') guil = true
    else if (c === sep) { ligne.push(cel); cel = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; ligne.push(cel); lignes.push(ligne); ligne = []; cel = '' }
    else cel += c
  }
  if (cel || ligne.length) { ligne.push(cel); lignes.push(ligne) }
  return lignes
}
const devine = (entetes: string[], motifs: RegExp[]) => { for (const r of motifs) { const i = entetes.findIndex((h) => r.test(h)); if (i >= 0) return i } return -1 }

function Import({ e, fini }: { e: Epreuve; fini: () => void }) {
  const { candidates, nom } = useNoms()
  const d = useEvaluations()
  const [tableau, setTableau] = useState<string[][] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [cols, setCols] = useState({ nom: -1, prenom: -1, email: -1, note: -1 })
  const [session, setSession] = useState(e.sessions[e.sessions.length - 1].n)
  const [corrections, setCorrections] = useState<Record<number, { eleve?: string; inclure?: boolean }>>({})
  const [publication, setPublication] = useState(false)

  const lire = async (f: File) => {
    setErreur(null); setCorrections({})
    try {
      let brut: string[][]
      if (/\.(csv|txt)$/i.test(f.name) || f.type === 'text/csv') brut = lireCsv(await f.text())
      else {
        const XLSX = await import('xlsx')
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: false })
        brut = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }) as string[][]
      }
      const t = brut.map((l) => l.map((c) => String(c ?? '').trim())).filter((l) => l.some(Boolean))
      if (t.length < 2) return setErreur('Le fichier ne contient aucune ligne de résultat.')
      const h = t[0].map((x) => x.toLowerCase())
      setCols({
        email: devine(h, [/e-?mail|courriel/]),
        prenom: devine(h, [/pr[ée]nom/]),
        nom: devine(h, [/^nom( de famille)?$/, /nom complet|nom et pr[ée]nom|pr[ée]nom et nom|identit/, /\bnom\b/]),
        note: devine(h, [/^score$|^note$|total|points|r[ée]sultat|score/]),
      })
      setTableau(t)
    } catch { setErreur('Ce fichier n’a pas pu être lu. Exportez les réponses de Google Forms au format CSV ou Excel (.xlsx).') }
  }

  const lignesImport: Ligne[] = useMemo(() => {
    if (!tableau) return []
    return tableau.slice(1).map((l, k) => {
      const i = k + 1
      const nm = [cols.prenom >= 0 ? l[cols.prenom] : '', cols.nom >= 0 && cols.nom !== cols.prenom ? l[cols.nom] : ''].filter(Boolean).join(' ')
      const email = cols.email >= 0 ? l[cols.email] : ''
      const brut = cols.note >= 0 ? l[cols.note] : ''
      const r = reconnaitre(nm, email, candidates)
      const c = corrections[i]
      const eleve = c && 'eleve' in c ? c.eleve : r.id
      const certitude = c?.eleve ? 'certaine' : r.certitude
      return { i, nom: nm, email, brut, note: lireNote(brut, e.bareme), eleve, certitude, raison: c?.eleve ? 'Choisie par vous' : r.raison, inclure: c?.inclure ?? (certitude === 'certaine') }
    })
  }, [tableau, cols, corrections, candidates, e])

  const doublons = useMemo(() => {
    const vus = new Map<string, number>(); lignesImport.forEach((l) => { if (l.eleve && l.inclure) vus.set(l.eleve, (vus.get(l.eleve) ?? 0) + 1) })
    return new Set([...vus].filter(([, n]) => n > 1).map(([x]) => x))
  }, [lignesImport])
  const dejaSaisi = (x: string) => !!resultatDe(e.id, x, d).tentatives.find((t) => t.session === session && t.note !== undefined)
  const retenues = lignesImport.filter((l) => l.inclure && l.eleve && l.note !== undefined)
  const bloquant = retenues.some((l) => doublons.has(l.eleve!))
  const horsListe = retenues.filter((l) => !e.eleves.includes(l.eleve!))

  const valider = () => {
    if (bloquant) return
    if (!retenues.length) return setErreur('Aucune ligne retenue.')
    if (!window.confirm(`Enregistrer ${retenues.length} résultat${retenues.length > 1 ? 's' : ''} (${libelleSession(session).toLowerCase()})${publication ? ' et les publier' : ' sans les publier'} ?`)) return
    if (horsListe.length) enregistrerEpreuve({ ...e, eleves: [...e.eleves, ...horsListe.map((l) => l.eleve!)] })
    const s = e.sessions.find((x) => x.n === session)
    retenues.forEach((l) => {
      const avant = resultatDe(e.id, l.eleve!).tentatives.find((t) => t.session === session)
      majTentative(e.id, l.eleve!, { ...(avant ?? { appreciation: '', corrections: [], aRetravailler: [] }), session, bareme: e.bareme, note: l.note, statut: statutAuto(l.note, e.bareme, e.seuil), date: avant?.date ?? s?.date, publieLe: publication ? new Date().toISOString() : avant?.publieLe })
      if (publication) notifier(l.eleve!, e, 'Le résultat de votre évaluation est disponible.', e.titre)
    })
    journaliser(`Import de résultats : ${e.titre} (${retenues.length})`)
    fini()
  }

  const entetes = tableau?.[0] ?? []
  const choixCol = (k: keyof typeof cols, l: string) => (
    <label className="a-champ">{l}<select value={cols[k]} onChange={(x) => setCols({ ...cols, [k]: Number(x.target.value) })}><option value={-1}>—</option>{entetes.map((h, i) => <option key={i} value={i}>{h || `Colonne ${i + 1}`}</option>)}</select></label>
  )
  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 980 }}>
      <Note>Dans Google Forms : onglet « Réponses », menu ⋮, « Télécharger les réponses (.csv) », ou bien ouvrez la feuille Google Sheets associée puis « Fichier › Télécharger › Microsoft Excel ». Le fichier est lu sur votre appareil : rien n’est envoyé à un service extérieur.</Note>
      <div className="a-form">
        <label className="a-champ">Fichier CSV ou Excel<input type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(x) => { const f = x.target.files?.[0]; if (f) void lire(f) }} /></label>
        <label className="a-champ">Session concernée<select value={session} onChange={(x) => setSession(Number(x.target.value))}>{e.sessions.map((s) => <option key={s.n} value={s.n}>{libelleSession(s.n)} · {dateFrEval(s.date)}</option>)}</select></label>
      </div>
      {erreur && <Note ton="alerte">{erreur}</Note>}
      {tableau && (
        <>
          <div className="a-form">{choixCol('prenom', 'Colonne du prénom')}{choixCol('nom', 'Colonne du nom')}{choixCol('email', 'Colonne de l’e-mail')}{choixCol('note', 'Colonne de la note')}</div>
          <p className="discret" style={{ margin: 0, fontSize: 13 }}>Les notes sont ramenées sur {e.bareme} (« 15 / 20 » ou « 15 »). Les lignes dont l’identité n’est pas certaine sont décochées : vérifiez-les et choisissez l’élève.</p>
          <div style={{ overflowX: 'auto' }}>
            <table className="a-tableau-import" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead><tr style={{ textAlign: 'left' }}>{['Retenir', 'Participante', 'Note', 'Élève reconnue', 'Vérification'].map((h) => <th key={h} style={{ padding: '6px 8px', borderBottom: '1px solid var(--sable-fonce)', whiteSpace: 'nowrap' }}>{h}</th>)}</tr></thead>
              <tbody>
                {lignesImport.map((l) => {
                  const pb = l.eleve && doublons.has(l.eleve) && l.inclure ? 'Doublon : cette élève apparaît plusieurs fois' : l.note === undefined ? 'Note illisible' : l.eleve && dejaSaisi(l.eleve) ? 'Remplacera la note déjà saisie' : l.eleve && !e.eleves.includes(l.eleve) ? 'Sera ajoutée à l’évaluation' : ''
                  return (
                    <tr key={l.i} style={{ borderBottom: '1px solid var(--sable)', background: l.certitude === 'certaine' ? undefined : 'rgba(245,225,200,.45)' }}>
                      <td style={{ padding: '6px 8px' }}><input type="checkbox" aria-label={`Retenir la ligne ${l.i}`} checked={l.inclure} disabled={!l.eleve || l.note === undefined} onChange={(x) => setCorrections({ ...corrections, [l.i]: { ...corrections[l.i], inclure: x.target.checked } })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} /></td>
                      <td style={{ padding: '6px 8px', minWidth: 160 }}>{l.nom || '—'}<span className="discret" style={{ display: 'block', fontSize: 12, wordBreak: 'break-all' }}>{l.email}</span></td>
                      <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{l.note === undefined ? <span style={{ color: '#8A2A22' }}>{l.brut || '—'}</span> : `${String(l.note).replace('.', ',')} / ${e.bareme}`}</td>
                      <td style={{ padding: '6px 8px', minWidth: 190 }}>
                        <select aria-label={`Élève de la ligne ${l.i}`} value={l.eleve ?? ''} onChange={(x) => setCorrections({ ...corrections, [l.i]: { eleve: x.target.value || undefined, inclure: !!x.target.value } })} style={{ maxWidth: '100%' }}>
                          <option value="">Aucune</option>
                          {candidates.map((c) => <option key={c.id} value={c.id}>{nom(c.id)}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '6px 8px', fontSize: 12.5 }}>
                        <span style={{ color: l.certitude === 'certaine' ? '#3F4A26' : '#8A5A1C', fontWeight: 700 }}>{l.certitude === 'certaine' ? 'Certaine' : l.certitude === 'a-verifier' ? 'À vérifier' : 'Introuvable'}</span> · {l.raison}
                        {pb && <span style={{ display: 'block', color: pb.startsWith('Doublon') ? '#8A2A22' : '#5C4A3A' }}>{pb}</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {bloquant && <Note ton="alerte">Une même élève est retenue sur plusieurs lignes. Décochez la ligne en trop avant de valider.</Note>}
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={publication} onChange={(x) => setPublication(x.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Publier directement les résultats retenus (sinon, vous pourrez les relire et les publier ensuite)</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="a-btn" disabled={bloquant || !retenues.length} onClick={valider}>Valider l’import ({retenues.length})</button>
            <button type="button" className="a-btn-discret" onClick={() => { setTableau(null); setCorrections({}) }}>Annuler</button>
          </div>
        </>
      )}
    </div>
  )
}
