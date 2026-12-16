// Calendrier des cours (jour, semaine, mois), partagé par l'administration et les enseignantes.
// Toucher un cours ouvre sa fiche : statut, report, rattrapage, lien de connexion, historique.

import { useEffect, useMemo, useState } from 'react'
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
}

function Pastille({ s }: { s: Seance }) {
  const aRenseigner = s.statut === 'prevu' && passee(s)
  const st = aRenseigner ? { nom: 'À renseigner', fond: '#F5E1C8', encre: '#8A5A1C' } : STATUTS_SEANCE[s.statut]
  return <span className="a-badge" style={{ background: st.fond, color: st.encre, whiteSpace: 'nowrap' }}>{st.nom}</span>
}

function LigneSeance({ s, p, ouvrir, compacte }: { s: Seance; p: PropsCalendrier; ouvrir: (s: Seance) => void; compacte?: boolean }) {
  const barre = s.statut === 'prevu' ? 'var(--bordeaux)' : STATUTS_SEANCE[s.statut].encre
  return (
    <button type="button" onClick={() => ouvrir(s)} className="pl-seance" style={{ borderLeftColor: barre, opacity: ['annule', 'reporte'].includes(s.statut) ? 0.7 : 1 }}>
      <span style={{ fontWeight: 700, fontSize: compacte ? 12.5 : 14, whiteSpace: 'nowrap' }}>{heureLocale(s.debut)}</span>
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: compacte ? 12.5 : 14.5, textDecoration: s.statut === 'annule' ? 'line-through' : 'none' }}>
        {p.nomEleve(s.eleve)}{!compacte && <span className="discret" style={{ fontSize: 12.5 }}> · {s.duree} min{s.rattrapageDe ? ' · rattrapage' : s.remplace ? ' · cours reporté' : ''}</span>}
      </span>
      {!compacte && <Pastille s={s} />}
    </button>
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

      {vue === 'jour' && (
        <div style={{ display: 'grid', gap: 8 }}>
          {parJour(ref).map((s) => <LigneSeance key={s.id} s={s} p={p} ouvrir={(x) => setOuverte(x.id)} />)}
          {!parJour(ref).length && <p className="discret pl-vide">Aucun cours ce jour-là.</p>}
        </div>
      )}

      {vue === 'semaine' && (
        <div className="pl-semaine">
          {Array.from({ length: 7 }, (_, i) => ajouterJoursA(du, i)).map((j) => (
            <section key={j} className={'pl-jour' + (j === aujourdhui() ? ' pl-auj' : '')}>
              <h3>{titreJour(j, { weekday: 'short', day: 'numeric' })}</h3>
              <div style={{ display: 'grid', gap: 6 }}>
                {parJour(j).map((s) => <LigneSeance key={s.id} s={s} p={p} ouvrir={(x) => setOuverte(x.id)} compacte />)}
                {!parJour(j).length && <span className="discret" style={{ fontSize: 12 }}>—</span>}
              </div>
            </section>
          ))}
        </div>
      )}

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
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer() }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [fermer])
  const STATUTS: StatutSeance[] = ['prevu', 'effectue', 'absence-eleve', 'absence-enseignante', 'annule', 'a-rattraper']
  const fini = ['reporte', 'rattrape'].includes(s.statut)

  return (
    <div className="pl-voile" onClick={fermer}>
      <div role="dialog" aria-modal="true" aria-label="Cours" className="pl-fiche" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
          <div>
            <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>{titreJour(jourLocal(s.debut))} · {heureLocale(s.debut)} – {heureLocale(finDe(s))}</p>
            <h2 style={{ margin: '4px 0 0', fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, lineHeight: 1.15 }}>{p.nomEleve(s.eleve)}</h2>
            {p.detailEleve && <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>{p.detailEleve(s.eleve)}</p>}
          </div>
          <button type="button" aria-label="Fermer" onClick={fermer} className="pl-nav">×</button>
        </div>

        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Pastille s={s} />
          {s.rattrapageDe && <button type="button" className="pl-lien" onClick={() => ouvrir(s.rattrapageDe!)}>Rattrapage d’un cours manqué</button>}
          {s.remplace && <button type="button" className="pl-lien" onClick={() => ouvrir(s.remplace!)}>Remplace un cours reporté</button>}
          {s.reporteeVers && <button type="button" className="pl-lien" onClick={() => ouvrir(s.reporteeVers!)}>Voir le nouveau cours</button>}
          {s.rattrapeePar && <button type="button" className="pl-lien" onClick={() => ouvrir(s.rattrapeePar!)}>Voir le rattrapage</button>}
        </div>
        {s.note && <p style={{ margin: '10px 0 0', fontSize: 14 }}>{s.note}</p>}

        {s.lien ? (
          <a href={s.lien} target="_blank" rel="noreferrer" className={rejoignable(s) ? 'a-btn' : 'a-btn-contour'} style={{ marginTop: 14, textDecoration: 'none', justifyContent: 'center', width: '100%' }}>Ouvrir le lien du cours</a>
        ) : <p className="discret" style={{ margin: '12px 0 0', fontSize: 13 }}>Aucun lien de connexion pour ce cours.</p>}

        {!fini && (
          <>
            <label className="a-champ" style={{ marginTop: 16 }}>Statut du cours
              <select value={s.statut} onChange={(e) => changerStatut(s, e.target.value as StatutSeance, p.par, note.trim() || undefined)}>
                {STATUTS.concat(STATUTS.includes(s.statut) ? [] : [s.statut]).map((k) => <option key={k} value={k}>{STATUTS_SEANCE[k].nom}</option>)}
              </select>
            </label>
            <label className="a-champ" style={{ marginTop: 10 }}>Précision (facultative, avant de changer le statut)
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : connexion impossible, maladie…" />
            </label>
            <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {s.statut === 'prevu' && <button type="button" className="a-btn-contour a-petit" onClick={() => setMode(mode === 'reporter' ? null : 'reporter')}>Reporter</button>}
              {['annule', 'absence-eleve', 'absence-enseignante', 'a-rattraper'].includes(s.statut) && !s.rattrapeePar && <button type="button" className="a-btn-contour a-petit" onClick={() => setMode(mode === 'rattraper' ? null : 'rattraper')}>Planifier un rattrapage</button>}
              <button type="button" className="a-btn-discret a-petit" onClick={() => setMode(mode === 'lien' ? null : 'lien')}>Modifier le lien</button>
              {p.admin && !s.creneau && <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer ce cours ponctuel ?')) { supprimerSeance(s.id); fermer() } }}>Supprimer</button>}
            </div>
            {(mode === 'reporter' || mode === 'rattraper') && (
              <form className="pl-sous" onSubmit={(e) => { e.preventDefault(); const id = mode === 'reporter' ? reporter(s, date, heure, p.par) : planifierRattrapage(s, date, heure, p.par); setMode(null); ouvrir(id) }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 14 }}>{mode === 'reporter' ? 'Nouvelle date du cours' : 'Date du rattrapage'}</p>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <label className="a-champ" style={{ flex: 1 }}>Date<input type="date" value={date} min={aujourdhui()} onChange={(e) => setDate(e.target.value)} required /></label>
                  <label className="a-champ" style={{ width: 120 }}>Heure<input type="time" value={heure} onChange={(e) => setHeure(e.target.value)} required /></label>
                </div>
                <p className="discret" style={{ margin: '6px 0 0', fontSize: 12 }}>Heure de cet appareil. L’élève la verra à son heure locale et recevra une notification.</p>
                <button type="submit" className="a-btn a-petit" style={{ marginTop: 10 }}>{mode === 'reporter' ? 'Reporter le cours' : 'Planifier le rattrapage'}</button>
              </form>
            )}
            {mode === 'lien' && (
              <form className="pl-sous" onSubmit={(e) => { e.preventDefault(); modifierLien(s, lien.trim(), p.par); setMode(null) }}>
                <label className="a-champ">Lien de connexion de ce cours<input type="url" value={lien} onChange={(e) => setLien(e.target.value)} placeholder="https://meet.google.com/…" /></label>
                <button type="submit" className="a-btn a-petit" style={{ marginTop: 10 }}>Enregistrer le lien</button>
              </form>
            )}
          </>
        )}

        {s.historique.length > 0 && (
          <details style={{ marginTop: 16 }}>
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
