// Calendrier des cours (jour, semaine, mois), partagé par l'administration, les enseignantes et les élèves (lecture seule).
// Toucher un cours ouvre sa fiche : rejoindre, statut, fiche de cours, devoir, report, rattrapage, lien, historique.

import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  STATUTS_SEANCE, ajouterJoursA, aujourdhui, changerStatut, finDe, heureChamp, heureLocale, jourLocal, modifierLien, planifierRattrapage,
  rejoignable, reporter, seancesEntre, supprimerSeance, usePlanning, type Seance, type StatutSeance,
} from './store'

type Vue = 'jour' | 'semaine' | 'mois'
const jourSemaine = (d: string) => { const j = new Date(d + 'T12:00:00Z').getUTCDay(); return j === 0 ? 7 : j }
const lundiDe = (d: string) => ajouterJoursA(d, 1 - jourSemaine(d))
const titreJour = (d: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => { const s = new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', opts); return s.charAt(0).toUpperCase() + s.slice(1) }
const passee = (s: Seance) => new Date(finDe(s)).getTime() < Date.now()

export interface PropsCalendrier {
  /** Élèves dont on montre les cours. */
  garder: (eleve: string) => boolean
  nomEleve: (eleve: string) => string
  detailEleve?: (eleve: string) => string
  par: string
  /** L'administration peut aussi supprimer une séance ponctuelle. */
  admin?: boolean
  /** Espace élève : consultation seulement (aucune action sur le cours). */
  lecture?: boolean
  /** Espace enseignante : raccourcis vers la fiche de l'élève, la fiche de cours, les devoirs, le programme. */
  liens?: (eleve: string, jour: string) => { eleve: string; ficheCours: string; ficheExistante?: string; devoir: string; points: string; programme: string }
}

const Camera = ({ taille = 18 }: { taille?: number }) => <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="12.5" height="12" rx="2.5" /><path d="M15.5 10.5 21 7.5v9l-5.5-3" /></svg>
const dureeTexte = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`)
/** Catégorie visuelle discrète d'un cours. */
const genre = (s: Seance): 'effectue' | 'avenir' | 'reporte' | 'annule' | 'rattrapage' | 'absence' | 'arenseigner' =>
  s.statut === 'effectue' || s.statut === 'rattrape' ? 'effectue' : s.statut === 'reporte' ? 'reporte' : s.statut === 'annule' ? 'annule'
    : s.statut === 'absence-eleve' || s.statut === 'absence-enseignante' || s.statut === 'a-rattraper' ? 'absence'
      : s.rattrapageDe ? 'rattrapage' : passee(s) ? 'arenseigner' : 'avenir'

function Pastille({ s }: { s: Seance }) {
  const aRenseigner = s.statut === 'prevu' && passee(s)
  const st = aRenseigner ? { nom: 'À renseigner', fond: '#F5E1C8', encre: '#8A5A1C' } : STATUTS_SEANCE[s.statut]
  return <span className="a-badge" style={{ background: st.fond, color: st.encre, whiteSpace: 'nowrap' }}>{st.nom}</span>
}

function BoutonCamera({ s }: { s: Seance }) {
  if (!s.lien || !rejoignable(s)) return null
  return <a href={s.lien} target="_blank" rel="noreferrer" className="pl-camera" aria-label="Rejoindre le cours" title="Rejoindre le cours" onClick={(e: MouseEvent) => e.stopPropagation()}><Camera taille={15} /></a>
}

function LigneSeance({ s, p, ouvrir, compacte, prochain }: { s: Seance; p: PropsCalendrier; ouvrir: (s: Seance) => void; compacte?: boolean; prochain?: boolean }) {
  const g = genre(s)
  return (
    <div className={`pl-seance pl-${g}${prochain ? ' pl-prochain' : ''}`} role="button" tabIndex={0} onClick={() => ouvrir(s)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(s) } }}
      aria-label={`${heureLocale(s.debut)} à ${heureLocale(finDe(s))}, ${p.nomEleve(s.eleve)}`}>
      <span className="pl-heures">{heureLocale(s.debut)}<span className="pl-tiret">–</span>{heureLocale(finDe(s))}</span>
      <span className="pl-nom">{p.nomEleve(s.eleve)}{!compacte && <span className="discret" style={{ fontSize: 12.5 }}> · {dureeTexte(s.duree)}</span>}</span>
      <span className="pl-pied">
        {prochain && <span className="pl-etiquette">Prochain</span>}
        {g === 'rattrapage' && <span className="pl-etiquette">Rattrapage</span>}
        {(compacte ? g !== 'avenir' && g !== 'rattrapage' : true) && g !== 'avenir' && g !== 'rattrapage' && <Pastille s={s} />}
        <BoutonCamera s={s} />
      </span>
    </div>
  )
}

export default function Calendrier(p: PropsCalendrier) {
  const d = usePlanning()
  const [vue, setVue] = useState<Vue>(() => (typeof window !== 'undefined' && window.innerWidth < 700 ? 'jour' : 'semaine'))
  const [ref, setRef] = useState(aujourdhui())
  const [ouverte, setOuverte] = useState<string | null>(null)

  const [du, au] = vue === 'jour' ? [ref, ref] : vue === 'semaine' ? [lundiDe(ref), ajouterJoursA(lundiDe(ref), 6)]
    : [lundiDe(ref.slice(0, 8) + '01'), ajouterJoursA(lundiDe(ref.slice(0, 8) + '01'), 41)]
  const seances = useMemo(() => seancesEntre(du, au, d, p.garder), [du, au, d, p.garder])
  const parJour = (j: string) => seances.filter((s) => jourLocal(s.debut) === j)
  const avancer = (n: number) => setRef(vue === 'jour' ? ajouterJoursA(ref, n) : vue === 'semaine' ? ajouterJoursA(ref, 7 * n) : (() => { const x = new Date(ref + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + n, 1); return x.toISOString().slice(0, 10) })())
  const titre = vue === 'jour' ? titreJour(ref) : vue === 'semaine' ? `Semaine du ${titreJour(du, { day: 'numeric', month: 'long' }).toLowerCase()}` : titreJour(ref, { month: 'long', year: 'numeric' })
  const seanceOuverte = ouverte ? d.seances[ouverte] ?? seances.find((s) => s.id === ouverte) : undefined
  const actives = (l: Seance[]) => l.filter((s) => !['annule', 'reporte', 'absence-enseignante'].includes(s.statut))
  const resume = (() => { const a = actives(seances.filter((s) => jourLocal(s.debut) >= du && jourLocal(s.debut) <= au)); const m = a.reduce((n, s) => n + s.duree, 0); return a.length ? `${a.length} cours · ${dureeTexte(m)}` : 'Aucun cours' })()
  const prochainDuJour = actives(parJour(aujourdhui())).find((s) => new Date(finDe(s)).getTime() > Date.now())?.id

  return (
    <div>
      <div className="pl-barre">
        <div role="tablist" aria-label="Affichage" style={{ display: 'flex', gap: 6 }}>
          {([['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois']] as [Vue, string][]).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={vue === k} className={'a-filtre' + (vue === k ? ' actif' : '')} onClick={() => setVue(k)}>{l}</button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button type="button" className="pl-nav" aria-label="Période précédente" onClick={() => avancer(-1)}>‹</button>
          <button type="button" className="a-filtre" onClick={() => setRef(aujourdhui())}>Aujourd’hui</button>
          <button type="button" className="pl-nav" aria-label="Période suivante" onClick={() => avancer(1)}>›</button>
        </div>
      </div>
      <h2 className="pl-titre">{titre}</h2>
      {vue !== 'mois' && <p className="pl-resume">{resume}{vue === 'semaine' ? ' cette semaine' : ''}</p>}

      {vue === 'jour' && (
        <div style={{ display: 'grid', gap: 8 }}>
          {parJour(ref).map((s) => <LigneSeance key={s.id} s={s} p={p} ouvrir={(x) => setOuverte(x.id)} prochain={s.id === prochainDuJour} />)}
          {!parJour(ref).length && <p className="discret pl-vide">Aucun cours ce jour-là.</p>}
        </div>
      )}

      {vue === 'semaine' && (() => {
        const jours = Array.from({ length: 7 }, (_, i) => ajouterJoursA(du, i))
        return (
          <div className="pl-semaine" style={{ ['--pl-colonnes' as string]: jours.map((j) => (parJour(j).length || j === aujourdhui() ? 'minmax(0, 1fr)' : 'minmax(0, .5fr)')).join(' ') }}>
            {jours.map((j) => {
              const l = parJour(j); const n = actives(l).length
              return (
                <section key={j} className={'pl-jour' + (j === aujourdhui() ? ' pl-auj' : '') + (l.length ? '' : ' pl-jour-vide')} aria-label={titreJour(j)}>
                  <h3>
                    <span>{titreJour(j, { weekday: 'short', day: 'numeric' })}</span>
                    {j === aujourdhui() && <span className="pl-auj-etiquette">Aujourd’hui</span>}
                    {n > 0 && <span className="pl-nb">{n} cours</span>}
                  </h3>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {l.map((s) => <LigneSeance key={s.id} s={s} p={p} ouvrir={(x) => setOuverte(x.id)} compacte prochain={s.id === prochainDuJour} />)}
                  </div>
                </section>
              )
            })}
          </div>
        )
      })()}

      {vue === 'mois' && (
        <div className="pl-mois" role="grid" aria-label={titre}>
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((j) => <span key={j} className="pl-entete" role="columnheader">{j}</span>)}
          {Array.from({ length: 42 }, (_, i) => ajouterJoursA(du, i)).map((j) => {
            const l = parJour(j); const dehors = j.slice(0, 7) !== ref.slice(0, 7)
            return (
              <button key={j} type="button" role="gridcell" className={'pl-case' + (j === aujourdhui() ? ' pl-auj' : '')} style={{ opacity: dehors ? 0.45 : 1 }}
                aria-label={`${titreJour(j)} : ${l.length} cours`} onClick={() => { setRef(j); setVue('jour') }}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>{Number(j.slice(8))}</span>
                {l.length > 0 && <span className="pl-compte">{l.length} cours</span>}
                <span className="pl-points">{l.slice(0, 4).map((s) => <i key={s.id} style={{ background: s.statut === 'prevu' ? 'var(--bordeaux)' : STATUTS_SEANCE[s.statut].encre }} />)}</span>
              </button>
            )
          })}
        </div>
      )}

      {seanceOuverte && <FicheSeance s={seanceOuverte} p={p} fermer={() => setOuverte(null)} ouvrir={setOuverte} />}
    </div>
  )
}

function FicheSeance({ s, p, fermer, ouvrir }: { s: Seance; p: PropsCalendrier; fermer: () => void; ouvrir: (id: string) => void }) {
  const [mode, setMode] = useState<null | 'reporter' | 'rattraper' | 'lien'>(null)
  const [date, setDate] = useState(ajouterJoursA(jourLocal(s.debut) > aujourdhui() ? jourLocal(s.debut) : aujourdhui(), 1))
  const [heure, setHeure] = useState(heureChamp(s.debut))
  const [lien, setLien] = useState(s.lien ?? '')
  const [note, setNote] = useState('')
  const [apres, setApres] = useState(false)
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer() }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [fermer])
  const STATUTS: StatutSeance[] = ['prevu', 'effectue', 'absence-eleve', 'absence-enseignante', 'annule', 'a-rattraper']
  const fini = ['reporte', 'rattrape'].includes(s.statut)
  const jour = jourLocal(s.debut)
  const l = p.liens?.(s.eleve, jour)
  const changer = (st: StatutSeance) => { changerStatut(s, st, p.par, note.trim() || undefined); setNote(''); if (st === 'effectue' && l) setApres(true) }

  return (
    <div className="pl-voile" onClick={fermer}>
      <div role="dialog" aria-modal="true" aria-label="Cours" className="pl-fiche" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 27, fontWeight: 600, lineHeight: 1.15 }}>{p.nomEleve(s.eleve)}</h2>
            {p.detailEleve && <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>{p.detailEleve(s.eleve)}</p>}
          </div>
          <button type="button" aria-label="Fermer" onClick={fermer} className="pl-nav">×</button>
        </div>
        <div className="pl-fiche-infos">
          <span>{titreJour(jour)}</span>
          <span className="pl-fiche-heures">{heureLocale(s.debut)} – {heureLocale(finDe(s))}</span>
          <span>{dureeTexte(s.duree)}</span>
          <Pastille s={s} />
        </div>
        {(s.rattrapageDe || s.remplace || s.reporteeVers || s.rattrapeePar) && (
          <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {s.rattrapageDe && <button type="button" className="pl-lien" onClick={() => ouvrir(s.rattrapageDe!)}>Rattrapage d’un cours manqué</button>}
            {s.remplace && <button type="button" className="pl-lien" onClick={() => ouvrir(s.remplace!)}>Remplace un cours reporté</button>}
            {s.reporteeVers && <button type="button" className="pl-lien" onClick={() => ouvrir(s.reporteeVers!)}>Voir le nouveau cours</button>}
            {s.rattrapeePar && <button type="button" className="pl-lien" onClick={() => ouvrir(s.rattrapeePar!)}>Voir le rattrapage</button>}
          </div>
        )}
        {s.note && <p style={{ margin: '10px 0 0', fontSize: 14 }}>{s.note}</p>}

        {rejoignable(s) ? <a href={s.lien} target="_blank" rel="noreferrer" className="bouton-rejoindre"><Camera />Rejoindre le cours</a>
          : !['annule', 'reporte', 'absence-enseignante'].includes(s.statut) && <p className="discret" style={{ margin: '12px 0 0', fontSize: 13 }}>{p.lecture ? 'Le lien de connexion sera ajouté par l’administration.' : 'Aucun lien de connexion pour ce cours.'}</p>}

        {apres && l && (
          <div className="pl-apres" role="status">
            <p style={{ margin: 0, fontWeight: 700, fontSize: 14.5 }}>Cours effectué. Et maintenant ?</p>
            <p className="discret" style={{ margin: '2px 0 8px', fontSize: 12.5 }}>Facultatif : l’élève et la date sont déjà remplies.</p>
            <div className="pl-actions">
              <Link to={l.ficheExistante ?? l.ficheCours} className="a-btn a-petit">{l.ficheExistante ? 'Modifier la fiche de cours' : 'Remplir la fiche de cours'}</Link>
              <Link to={l.devoir} className="a-btn-contour a-petit">Ajouter un devoir</Link>
              <Link to={l.points} className="a-btn-contour a-petit">Points à retravailler</Link>
              <Link to={l.programme} className="a-btn-discret a-petit">Programme de l’élève</Link>
            </div>
          </div>
        )}

        {l && !apres && (
          <div className="pl-actions" style={{ marginTop: 14 }}>
            <Link to={l.ficheExistante ?? l.ficheCours} className="a-btn-contour a-petit">{l.ficheExistante ? 'Voir la fiche de cours' : 'Remplir la fiche de cours'}</Link>
            <Link to={l.devoir} className="a-btn-contour a-petit">Ajouter un devoir</Link>
            <Link to={l.eleve} className="a-btn-discret a-petit">Fiche de l’élève</Link>
          </div>
        )}

        {!p.lecture && !fini && (
          <>
            <div className="pl-statut">
              <label className="a-champ">Statut du cours
                <select value={s.statut} onChange={(e) => changer(e.target.value as StatutSeance)}>
                  {STATUTS.concat(STATUTS.includes(s.statut) ? [] : [s.statut]).map((k) => <option key={k} value={k}>{STATUTS_SEANCE[k].nom}</option>)}
                </select>
              </label>
              <label className="a-champ">Commentaire facultatif
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : connexion impossible, maladie…" />
              </label>
              {s.statut === 'prevu' && passee(s) && <button type="button" className="a-btn a-petit" style={{ justifySelf: 'start' }} onClick={() => changer('effectue')}>Marquer comme effectué</button>}
            </div>
            <details className="pl-autres" open={!!mode}>
              <summary>Autres actions</summary>
              <div className="pl-actions" style={{ marginTop: 10 }}>
                {s.statut === 'prevu' && <button type="button" className="a-btn-contour a-petit" onClick={() => setMode(mode === 'reporter' ? null : 'reporter')}>Reporter le cours</button>}
                {s.statut === 'prevu' && <button type="button" className="a-btn-contour a-petit" onClick={() => changer('absence-eleve')}>Signaler une absence</button>}
                {['annule', 'absence-eleve', 'absence-enseignante', 'a-rattraper'].includes(s.statut) && !s.rattrapeePar && <button type="button" className="a-btn-contour a-petit" onClick={() => setMode(mode === 'rattraper' ? null : 'rattraper')}>Organiser un rattrapage</button>}
                <button type="button" className="a-btn-discret a-petit" onClick={() => setMode(mode === 'lien' ? null : 'lien')}>Modifier le lien de ce cours</button>
                {p.admin && !s.creneau && <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer ce cours ponctuel ?')) { supprimerSeance(s.id); fermer() } }}>Supprimer</button>}
              </div>
              {(mode === 'reporter' || mode === 'rattraper') && (
                <form className="pl-sous" onSubmit={(e) => { e.preventDefault(); const id = mode === 'reporter' ? reporter(s, date, heure, p.par) : planifierRattrapage(s, date, heure, p.par); setMode(null); ouvrir(id) }}>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: 14 }}>{mode === 'reporter' ? 'Nouvelle date du cours' : 'Date du rattrapage'}</p>
                  <div className="pl-date-heure">
                    <label className="a-champ">Date<input type="date" value={date} min={aujourdhui()} onChange={(e) => setDate(e.target.value)} required /></label>
                    <label className="a-champ">Heure<input type="time" value={heure} onChange={(e) => setHeure(e.target.value)} required /></label>
                  </div>
                  <p className="discret" style={{ margin: '6px 0 0', fontSize: 12 }}>Heure de cet appareil. L’élève la verra à son heure locale et recevra une notification.</p>
                  <button type="submit" className="a-btn a-petit" style={{ marginTop: 10 }}>{mode === 'reporter' ? 'Reporter le cours' : 'Planifier le rattrapage'}</button>
                </form>
              )}
              {mode === 'lien' && (
                <form className="pl-sous" onSubmit={(e) => { e.preventDefault(); modifierLien(s, lien.trim(), p.par); setMode(null) }}>
                  <label className="a-champ">Lien de connexion de ce cours uniquement<input type="url" value={lien} onChange={(e) => setLien(e.target.value)} placeholder="https://meet.google.com/…" /></label>
                  <button type="submit" className="a-btn a-petit" style={{ marginTop: 10 }}>Enregistrer le lien</button>
                </form>
              )}
            </details>
          </>
        )}

        {!p.lecture && s.historique.length > 0 && (
          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13.5, fontWeight: 700 }}>Historique ({s.historique.length})</summary>
            <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'grid', gap: 6 }}>
              {[...s.historique].reverse().map((h, i) => (
                <li key={i} style={{ fontSize: 13 }}><span className="discret">{new Date(h.le).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {h.par}</span><br />{h.action}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  )
}
