// Côté élève : prochain cours (accueil) et « Mes cours » (Mon Coran). L'enseignante apparaît en « Moualima + prénom ».

import { useCallback, useEffect, useState } from 'react'
import Calendrier from './Calendrier'
import { EnTete } from '../profil/Profil'
import { Link } from 'react-router-dom'
import { MODE_REEL } from '../auth/local'
import { moiId } from '../auth/session'
import { eleve as demoEleve } from '../donnees/demo'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { STATUTS_SEANCE, ajouterJoursA, aujourdhui, finDe, heureLocale, jourLocal, prochainesSeances, rejoignable, seancesEntre, usePlanning, type Seance } from './store'

const IconeVideo = () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="12.5" height="12" rx="2.5" /><path d="M15.5 10.5 21 7.5v9l-5.5-3" /></svg>

export function useMoualima() {
  const moi = moiId('maryam')
  const p = useProfils().eleves[moi]
  const ens = useEquipe().enseignantes[p?.enseignanteId ?? (MODE_REEL ? '' : 'amina')]
  return ens ? `Moualima ${ens.prenom}` : MODE_REEL ? 'Ton enseignante' : demoEleve.moualima
}

/** Se met à jour chaque minute (états « Commence bientôt », « En cours »). */
function useMinute() { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set((x) => x + 1), 60000); return () => clearInterval(t) }, []) }

export function ProchainCours() {
  const d = usePlanning(); useMinute()
  const moualima = useMoualima()
  const s = prochainesSeances(moiId('maryam'), 1, d)[0]
  if (!s) return null
  const jour = new Date(s.debut)
  const auj = jourLocal(s.debut) === aujourdhui()
  return (
    <section className="section suite" aria-label="Prochain cours" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '13px 18px', borderRadius: 14, background: '#E9D7BD' }}>
      <div style={{ width: 46, textAlign: 'center', borderRight: '1px solid rgba(110,38,51,0.18)', paddingRight: 12, flexShrink: 0 }}>
        <p style={{ margin: 0, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--encre-douce)' }}>{auj ? 'Auj.' : jour.toLocaleDateString('fr-FR', { weekday: 'short' })}</p>
        <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, lineHeight: 1, color: 'var(--bordeaux)' }}>{jour.getDate()}</p>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 className="titre-rubrique" style={{ fontSize: 18, color: 'var(--bordeaux)', whiteSpace: 'nowrap' }}>{s.rattrapageDe ? 'Cours de rattrapage' : 'Prochain cours'}</h2>
        <p style={{ margin: '2px 0 0', fontSize: 15.5, fontWeight: 700, lineHeight: 1.2 }}>{heureLocale(s.debut)}<span style={{ fontWeight: 400, fontSize: 13, color: 'var(--encre-douce)' }}> · {s.duree} min</span></p>
        <p style={{ margin: '1px 0 0', fontSize: 13.5, color: 'var(--encre-douce)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{moualima}</p>
      </div>
      {s.lien && rejoignable(s) && (
        <a href={s.lien} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 40, padding: '0 14px', borderRadius: 8, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 13.5, fontWeight: 700, textDecoration: 'none', flexShrink: 0 }}><IconeVideo />Rejoindre</a>
      )}
    </section>
  )
}

const libelleJour = (s: Seance) => { const x = new Date(s.debut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return x.charAt(0).toUpperCase() + x.slice(1) }

/** Mes cours : les prochains cours et les changements récents (reports, annulations, rattrapages). */
export function MesCours() {
  const d = usePlanning(); useMinute()
  const moualima = useMoualima()
  const moi = moiId('maryam')
  const t = aujourdhui()
  const liste = seancesEntre(ajouterJoursA(t, -14), ajouterJoursA(t, 28), d, (e) => e === moi)
  const avenir = liste.filter((s) => new Date(finDe(s)).getTime() > Date.now()).slice(0, 6)
  const changes = liste.filter((s) => new Date(finDe(s)).getTime() <= Date.now() && ['annule', 'absence-enseignante', 'a-rattraper', 'reporte'].includes(s.statut)).reverse().slice(0, 3)
  if (!avenir.length && !changes.length) return null
  return (
    <section style={{ marginTop: 22 }} aria-label="Mes cours">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <h2 className="titre-rubrique" style={{ fontSize: 20, color: 'var(--bordeaux)' }}>Mes cours</h2>
        <Link to="/eleve/planning" style={{ fontSize: 13, fontWeight: 700, color: 'var(--bordeaux)' }}>Mon planning ›</Link>
      </div>
      <p className="discret" style={{ margin: '2px 0 10px', fontSize: 12.5 }}>Avec {moualima} · heures de ton appareil</p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {[...avenir, ...changes].map((s) => {
          const change = s.statut !== 'prevu'
          return (
            <li key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderBottom: '1px solid var(--sable)' }}>
              <span aria-hidden="true" style={{ width: 2, alignSelf: 'stretch', background: change ? STATUTS_SEANCE[s.statut].encre : 'var(--bordeaux)' }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, textDecoration: s.statut === 'annule' ? 'line-through' : 'none' }}>{libelleJour(s)}</span>
                <span className="discret" style={{ fontSize: 12.5 }}>{heureLocale(s.debut)} · {s.duree} min{s.rattrapageDe ? ' · rattrapage' : s.remplace ? ' · cours déplacé' : ''}</span>
              </span>
              {change ? <span className="a-badge" style={{ background: STATUTS_SEANCE[s.statut].fond, color: STATUTS_SEANCE[s.statut].encre }}>{STATUTS_SEANCE[s.statut].nom}</span>
                : s.lien && rejoignable(s) ? <a href={s.lien} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 700, color: 'var(--bordeaux)' }}>Rejoindre</a> : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Page « Mon planning » de l'élève : cours habituels, calendrier jour / semaine / mois (lecture seule), historique. */
export function MonPlanningEleve() {
  const d = usePlanning(); useMinute()
  const moualima = useMoualima()
  const moi = moiId('maryam')
  const garder = useCallback((e: string) => e === moi, [moi])
  const t = aujourdhui()
  const proches = seancesEntre(t, ajouterJoursA(t, 13), d, garder)
  const habituels = Object.values(proches.filter((s) => s.creneau).reduce<Record<string, Seance>>((m, s) => { if (!m[s.creneau!]) m[s.creneau!] = s; return m }, {}))
    .sort((a, b) => ((new Date(a.debut).getDay() + 6) % 7) - ((new Date(b.debut).getDay() + 6) % 7) || heureLocale(a.debut).localeCompare(heureLocale(b.debut)))
  const historique = seancesEntre(ajouterJoursA(t, -90), t, d, garder).filter((s) => new Date(finDe(s)).getTime() <= Date.now()).reverse()
  const [tout, setTout] = useState(false)
  const jourNom = (s: Seance) => { const x = new Date(s.debut).toLocaleDateString('fr-FR', { weekday: 'long' }); return x.charAt(0).toUpperCase() + x.slice(1) }
  return (
    <div className="ecran" style={{ maxWidth: 1100 }}>
      <EnTete titre="Mon planning" retour="/eleve" />
      <p className="discret" style={{ margin: '4px 0 0', fontSize: 13.5 }}>Avec {moualima} · heures de ton appareil</p>
      {habituels.length > 0 && (
        <section aria-label="Mes cours habituels" className="pl-habituels">
          <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Mes cours habituels</h2>
          <ul>{habituels.map((s) => <li key={s.creneau}><strong>{jourNom(s)}</strong><span>{heureLocale(s.debut)} – {heureLocale(finDe(s))}</span><span className="discret">{s.duree} min</span></li>)}</ul>
        </section>
      )}
      {!habituels.length && !proches.length && <p className="pl-habituels" style={{ fontSize: 15 }}>Aucun cours programmé pour le moment.</p>}
      <div style={{ marginTop: 18 }}>
        <Calendrier garder={garder} nomEleve={() => moualima} par="Élève" lecture />
      </div>
      <section aria-label="Historique de mes cours" style={{ marginTop: 26 }}>
        <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Historique</h2>
        {historique.length ? (
          <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
            {(tout ? historique : historique.slice(0, 8)).map((s) => (
              <li key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--sable)' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700 }}>{libelleJour(s)}</span>
                  <span className="discret" style={{ fontSize: 12.5 }}>{heureLocale(s.debut)} – {heureLocale(finDe(s))} · {s.duree} min{s.rattrapageDe ? ' · rattrapage' : ''}</span>
                </span>
                <span className="a-badge" style={{ background: STATUTS_SEANCE[s.statut].fond, color: STATUTS_SEANCE[s.statut].encre, whiteSpace: 'nowrap' }}>{s.statut === 'prevu' ? 'Passé' : STATUTS_SEANCE[s.statut].nom}</span>
              </li>
            ))}
          </ul>
        ) : <p className="discret" style={{ fontSize: 14 }}>Pas encore de cours passé.</p>}
        {historique.length > 8 && <button type="button" className="lien-texte" onClick={() => setTout(!tout)}>{tout ? 'Afficher moins' : `Afficher tout (${historique.length})`}</button>}
      </section>
    </div>
  )
}
