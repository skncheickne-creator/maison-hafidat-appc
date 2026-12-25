// Côté enseignante : fiches de suivi d'une élève (démonstration : Maryam).
// Ce qu'elle remplit ici apparaît chez l'élève (accueil et Mon Coran › Cours), sauf la note privée.

import ChoixCategorie from '../pedagogie/ChoixCategorie'
import { infoCategorie, instantane } from '../pedagogie/categories'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import { moiId } from '../auth/session'
import { MODE_REEL } from '../auth/local'
import { aujourdhuiIso, dateCourte, dateLongue } from '../programme/moteur'
import { enregistrerFiche, enregistrerPoints, nouvelIdCours, useCoursEnseignante, type Element, type Fiche, type Point } from './store'
import { brouillonDe, brouillonNouvelle, effacerBrouillon, garderBrouillon, useBrouillons } from './brouillons'

/** Élève ouverte (paramètre de l'adresse) et nom de l'enseignante connectée. */
function useEleveOuverte() {
  const { eleve: id = '' } = useParams()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const moi = enseignantes[moiId('amina')]
  return { ID_ELEVE: id, BASE: `/enseignante/eleves/${id}/fiches`, eleve: { prenom: eleves[id]?.prenom ?? '' }, auteur: moi ? `Moualima ${moi.prenom}` : 'Moualima' }
}
const sousTitre = { margin: 0, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase' as const, fontWeight: 700, color: 'var(--discret)' }
const champ = { width: '100%', borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '10px 12px', font: '16px/1.45 var(--texte)', color: 'var(--encre)' } as const
const lienDiscret = { border: 0, background: 'none', padding: '8px 0', color: 'var(--bordeaux)', fontSize: 14, fontWeight: 700, textAlign: 'left' as const }

const EnTete = ({ retour, etiquette }: { retour: string; etiquette: string }) => (
  <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
    <Link to={retour} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
    <p style={sousTitre}>{etiquette}</p>
  </header>
)

export function ListeFichesEnseignante() {
  const { ID_ELEVE, BASE, eleve } = useEleveOuverte()
  const { fiches } = useCoursEnseignante(ID_ELEVE)
  const brouillons = useBrouillons(ID_ELEVE)
  return (
    <div className="ecran">
      <EnTete retour="/enseignante/eleves" etiquette="Mes élèves" />
      <h1 className="titre-page">Fiches de {eleve.prenom}</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Chaque fiche enregistrée apparaît aussitôt chez {eleve.prenom}, sans votre note privée.</p>
      {brouillons.length > 0 && (
        <ul aria-label="Brouillons" style={{ listStyle: 'none', margin: '18px 0 0', padding: 0 }}>
          {brouillons.map((b) => (
            <li key={b.fiche.id} className="brouillon-fiche">
              <Link to={`${BASE}/${b.nouvelle ? 'nouvelle' : b.fiche.id}`}>
                <span className="brouillon-fiche-etiquette">Brouillon · non envoyé</span>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
                  <span style={{ fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600 }}>{b.nouvelle ? 'Nouvelle fiche' : 'Modification'} du {dateLongue(b.fiche.date).toLowerCase()}</span>
                  <span style={{ fontSize: 12.5, color: 'var(--bordeaux)', fontWeight: 700, flexShrink: 0 }}>Reprendre</span>
                </span>
                {b.fiche.appreciation && <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.fiche.appreciation}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!brouillons.some((b) => b.nouvelle) && <Link to={`${BASE}/nouvelle`} className="bouton" style={{ marginTop: 18, height: 46, borderRadius: 8, width: '100%' }}>Remplir une nouvelle fiche</Link>}
      <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: 0 }}>
        {fiches.map((f) => (
          <li key={f.id} style={{ borderBottom: '1px solid var(--sable)' }}>
            <Link to={`${BASE}/${f.id}`} style={{ display: 'block', padding: '14px 0', textDecoration: 'none', color: 'var(--encre)' }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600 }}>{dateLongue(f.date)}</span>
                <span style={{ fontSize: 12.5, color: 'var(--bordeaux)' }}>Modifier</span>
              </span>
              <span className="discret" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: 13.5, marginTop: 3 }}>{f.appreciation}</span>
              {f.notePrivee && <span style={{ display: 'block', marginTop: 4, fontSize: 12, color: '#8A5A3C' }}>Note privée enregistrée</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Rappel discret de la fiche précédente, sous la rubrique correspondante. */
function Precedente({ date, children }: { date: string; children: ReactNode }) {
  return (
    <div className="fiche-precedente">
      <span className="fiche-precedente-date">Fiche du {dateCourte(date)}</span>
      <div>{children}</div>
    </div>
  )
}
const ListeCategories = ({ elements }: { elements: Element[] }) => (
  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 3 }}>
    {elements.map((e, k) => (
      <li key={k} style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
        <span style={{ fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, color: infoCategorie(e.cat, e).couleur, flexShrink: 0 }}>{infoCategorie(e.cat, e).nom}</span>
        <span>{e.texte}</span>
      </li>
    ))}
  </ul>
)

function ListeElements({ titre, elements, onChange, ajout }: { titre: string; elements: Element[]; onChange: (e: Element[]) => void; ajout: string }) {
  return (
    <section style={{ marginTop: 24 }}>
      <p style={sousTitre}>{titre}</p>
      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {elements.map((e, k) => (
          <div key={k} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <ChoixCategorie valeur={e.cat} enseignante={moiId('amina')} largeur={150} onChange={(cat) => onChange(elements.map((y, i) => (i === k ? { ...y, cat, ...instantane(cat) } : y)))} />
            <input aria-label="Texte" value={e.texte} onChange={(x) => onChange(elements.map((y, i) => (i === k ? { ...y, texte: x.target.value } : y)))} style={{ ...champ, flex: 1, minWidth: 160 }} />
            <button type="button" aria-label="Retirer" onClick={() => onChange(elements.filter((_, i) => i !== k))} style={{ border: 0, background: 'none', color: '#B3261E', width: 32, height: 44, flexShrink: 0 }}>✕</button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...elements, { cat: 'apprentissage', texte: '', ...instantane('apprentissage') }])} style={lienDiscret}>+ {ajout}</button>
    </section>
  )
}

export function FormulaireFiche() {
  const { id } = useParams()
  const { ID_ELEVE, BASE, eleve, auteur } = useEleveOuverte()
  const naviguer = useNavigate()
  const { fiches, points: pointsActuels } = useCoursEnseignante(ID_ELEVE)
  const existante = fiches.find((f) => f.id === id)
  const nouvelle = !existante
  const [params] = useSearchParams()
  const dateParam = params.get('date')
  // Brouillon laissé en quittant la fiche : la fiche se rouvre telle qu'elle a été laissée.
  const [brouillon] = useState(() => (existante ? brouillonDe(ID_ELEVE, existante.id) : brouillonNouvelle(ID_ELEVE)))
  const [f, setF] = useState<Fiche>(brouillon?.fiche ?? existante ?? {
    id: nouvelIdCours('f'), eleve: ID_ELEVE, enseignante: auteur, date: dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : aujourdhuiIso(), travail: '', appreciation: '', devoirs: [], recitation: { passage: '', niveau: 'Bien' },
  })
  const [points, setPoints] = useState<Point[]>(brouillon?.points ?? pointsActuels)
  const [nouveauxPoints, setNouveauxPoints] = useState<Element[]>(brouillon?.nouveauxPoints ?? [])
  const [repris, setRepris] = useState(!!brouillon)
  const enregistree = useRef(false)
  // Fiche précédente (la plus récente avant celle-ci) : rappelée sous chaque rubrique, pour ne pas avoir à y retourner.
  const precedente = fiches.find((x) => x.id !== f.id && x.date <= f.date) ?? fiches.find((x) => x.id !== f.id)
  // Enregistrement automatique du brouillon à chaque modification (dès qu'un champ diffère de la fiche d'origine).
  const initial = useRef(JSON.stringify({ f, points, nouveauxPoints }))
  useEffect(() => {
    if (enregistree.current) return
    const actuel = JSON.stringify({ f, points, nouveauxPoints })
    if (actuel === initial.current && !brouillon) return
    const t = window.setTimeout(() => { if (!enregistree.current) garderBrouillon({ fiche: f, points, nouveauxPoints, nouvelle }) }, 400)
    return () => window.clearTimeout(t)
  }, [f, points, nouveauxPoints]) // eslint-disable-line react-hooks/exhaustive-deps
  // En quittant la page avant le délai, la dernière saisie est gardée aussi.
  const dernier = useRef({ f, points, nouveauxPoints })
  dernier.current = { f, points, nouveauxPoints }
  useEffect(() => () => {
    if (enregistree.current) return
    const d = dernier.current
    if (JSON.stringify(d) !== initial.current) garderBrouillon({ fiche: d.f, points: d.points, nouveauxPoints: d.nouveauxPoints, nouvelle })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const effacer = () => {
    if (!window.confirm('Effacer ce brouillon ? Les modifications non enregistrées seront perdues.')) return
    enregistree.current = true
    effacerBrouillon(ID_ELEVE, f.id)
    naviguer(BASE)
  }
  const [erreur, setErreur] = useState<string | null>(null)
  const change = (m: Partial<Fiche>) => setF({ ...f, ...m })
  useEffect(() => { if (window.location.hash === '#points') setTimeout(() => document.getElementById('points')?.scrollIntoView({ behavior: 'smooth' }), 150) }, [])

  const enregistrer = () => {
    if (!f.appreciation.trim()) { setErreur('Ajoutez une appréciation pour l’élève.'); return }
    const fiche: Fiche = { ...f, devoirs: f.devoirs.filter((d) => d.texte.trim()).map((d) => ({ ...d, ...instantane(d.cat) })), recitation: f.recitation?.passage.trim() ? f.recitation : undefined, notePrivee: f.notePrivee?.trim() || undefined }
    enregistree.current = true
    enregistrerFiche(fiche, nouvelle)
    effacerBrouillon(ID_ELEVE, f.id)
    enregistrerPoints(ID_ELEVE, [...points, ...nouveauxPoints.filter((p) => p.texte.trim()).map((p) => ({ id: nouvelIdCours('p'), eleve: ID_ELEVE, cat: p.cat, ...instantane(p.cat), texte: p.texte.trim(), depuis: f.date }))])
    naviguer(BASE)
  }

  return (
    <div className="ecran">
      <EnTete retour={BASE} etiquette={`Fiche de ${eleve.prenom}`} />
      <h1 className="titre-page" style={{ fontSize: 30 }}>{nouvelle ? 'Nouvelle fiche de suivi' : 'Modifier la fiche'}</h1>
      {repris ? (
        <p role="status" className="brouillon-repris">
          <span>Brouillon repris : la fiche est telle que vous l’avez laissée.</span>
          <span style={{ display: 'flex', gap: 14 }}>
            <button type="button" onClick={() => setRepris(false)}>Continuer</button>
            <button type="button" onClick={effacer} style={{ color: '#9B2C24' }}>Effacer le brouillon</button>
          </span>
        </p>
      ) : <p className="discret" style={{ margin: '6px 0 0', fontSize: 12.5 }}>Enregistrée automatiquement en brouillon pendant la saisie : vous pouvez quitter la fiche sans rien perdre.</p>}

      <section style={{ marginTop: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <label style={{ minWidth: 0 }}><span style={sousTitre}>Date du cours</span><input type="date" value={f.date} onChange={(e) => e.target.value && change({ date: e.target.value })} style={{ ...champ, marginTop: 6 }} /></label>
        <label style={{ minWidth: 0 }}><span style={sousTitre}>Prochain cours</span><input type="datetime-local" value={f.prochainCours ?? ''} onChange={(e) => change({ prochainCours: e.target.value || undefined })} style={{ ...champ, marginTop: 6 }} /></label>
      </section>

      <p style={{ margin: '26px 0 0', fontSize: 12.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Visible par {eleve.prenom}</p>
      <section style={{ marginTop: 10 }}>
        <label><span style={sousTitre}>Appréciation pédagogique</span>
          <textarea rows={3} value={f.appreciation} onChange={(e) => change({ appreciation: e.target.value })} style={{ ...champ, marginTop: 6, resize: 'vertical' }} placeholder="Ce que l’élève lira sur son accueil" /></label>
        {precedente?.appreciation && <Precedente date={precedente.date}>{precedente.appreciation}</Precedente>}
      </section>
      <section style={{ marginTop: 18 }}>
        <label><span style={sousTitre}>Travail réalisé pendant le cours</span>
          <textarea rows={2} value={f.travail} onChange={(e) => change({ travail: e.target.value })} style={{ ...champ, marginTop: 6, resize: 'vertical' }} /></label>
        {precedente?.travail && <Precedente date={precedente.date}>{precedente.travail}</Precedente>}
      </section>
      <section style={{ marginTop: 18, display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
        <label style={{ minWidth: 0 }}><span style={sousTitre}>Récitation</span><input value={f.recitation?.passage ?? ''} placeholder="Al-Mulk, versets 1 à 30" onChange={(e) => change({ recitation: { passage: e.target.value, niveau: f.recitation?.niveau ?? 'Bien' } })} style={{ ...champ, marginTop: 6 }} /></label>
        <label style={{ minWidth: 0 }}><span style={sousTitre}>Niveau</span>
          <select value={f.recitation?.niveau ?? 'Bien'} onChange={(e) => change({ recitation: { passage: f.recitation?.passage ?? '', niveau: e.target.value } })} style={{ ...champ, marginTop: 6 }}>
            {['Excellent', 'Très bien', 'Bien', 'À consolider', 'À reprendre'].map((n) => <option key={n}>{n}</option>)}
          </select></label>
      </section>
      {precedente?.recitation?.passage && <Precedente date={precedente.date}>{precedente.recitation.passage} · {precedente.recitation.niveau}</Precedente>}
      <ListeElements titre="Devoirs pour le prochain cours" elements={f.devoirs} onChange={(d) => change({ devoirs: d })} ajout="Ajouter un devoir" />
      {precedente && precedente.devoirs.length > 0 && (
        <Precedente date={precedente.date}>
          <ListeCategories elements={precedente.devoirs} />
          <button type="button" className="fiche-precedente-action" onClick={() => change({ devoirs: [...f.devoirs, ...precedente.devoirs.filter((d) => !f.devoirs.some((x) => x.texte === d.texte)).map((d) => ({ ...d }))] })}>Reprendre ces devoirs</button>
        </Precedente>
      )}

      <section id="points" style={{ marginTop: 24, scrollMarginTop: 80 }}>
        <p style={sousTitre}>Points à retravailler</p>
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
          {points.map((p) => (
            <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid var(--sable)' }}>
              <span aria-hidden="true" style={{ width: 2, alignSelf: 'stretch', background: infoCategorie(p.cat, p).couleur }} />
              <span style={{ fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, color: infoCategorie(p.cat, p).couleur, flexShrink: 0 }}>{infoCategorie(p.cat, p).nom}</span>
              {p.acquisLe ? (
                <span style={{ flex: 1, fontSize: 14.5, color: 'var(--discret)', textDecoration: 'line-through' }}>{p.texte}</span>
              ) : (
                <input aria-label="Point à retravailler" value={p.texte} title="Toucher pour modifier"
                  onChange={(e) => setPoints(points.map((x) => (x.id === p.id ? { ...x, texte: e.target.value } : x)))}
                  onBlur={() => setPoints(points.map((x) => (x.id === p.id && !x.texte.trim() ? (pointsActuels.find((o) => o.id === x.id) ?? x) : x)))}
                  style={{ flex: 1, minWidth: 0, fontSize: 14.5, font: '14.5px var(--texte)', color: 'var(--encre)', border: 0, borderBottom: '1px dashed transparent', background: 'transparent', padding: '4px 0', outline: 'none' }}
                  onFocus={(e) => { e.currentTarget.style.borderBottomColor = 'var(--sable-fonce)' }}
                  onBlurCapture={(e) => { e.currentTarget.style.borderBottomColor = 'transparent' }} />
              )}
              <button type="button" aria-pressed={!!p.acquisLe} onClick={() => setPoints(points.map((x) => (x.id === p.id ? { ...x, acquisLe: x.acquisLe ? undefined : f.date } : x)))}
                style={{ height: 32, padding: '0 10px', borderRadius: 6, border: '1px solid var(--sable-fonce)', background: p.acquisLe ? '#E9EDDF' : 'transparent', color: p.acquisLe ? '#3F4A26' : 'var(--encre-douce)', fontSize: 12.5 }}>
                {p.acquisLe ? `Acquis ${dateCourte(p.acquisLe)}` : 'Marquer acquis'}
              </button>
            </li>
          ))}
        </ul>
        <ListeElements titre="" elements={nouveauxPoints} onChange={setNouveauxPoints} ajout="Ajouter un point à retravailler" />
      </section>

      <section style={{ marginTop: 28, padding: '16px 16px', borderRadius: 10, background: '#EFE3D3', border: '1px dashed #C9B49E' }}>
        <label><span style={{ ...sousTitre, color: '#6B5A4C' }}>Note privée · visible uniquement par l’équipe</span>
          <textarea rows={2} value={f.notePrivee ?? ''} onChange={(e) => change({ notePrivee: e.target.value })} style={{ ...champ, marginTop: 8, background: '#F7EEE3', resize: 'vertical' }} placeholder={`Jamais affichée à ${eleve.prenom}`} /></label>
        {precedente?.notePrivee && <Precedente date={precedente.date}>{precedente.notePrivee}</Precedente>}
      </section>

      {erreur && <p role="alert" style={{ margin: '14px 0 0', fontSize: 13.5, color: '#B3261E' }}>{erreur}</p>}
      <button type="button" className="bouton large" style={{ marginTop: 22, borderRadius: 8 }} onClick={enregistrer}>{nouvelle ? 'Enregistrer et envoyer à l’élève' : 'Enregistrer les modifications'}</button>
    </div>
  )
}
