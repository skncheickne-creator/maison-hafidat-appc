// « Mes cours du jour » (accueil de l'élève et de l'enseignante) : une carte par cours, avec un bouton
// « Rejoindre le cours » qui ouvre directement la visioconférence. Sans cours aujourd'hui : « Mon prochain cours ».

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { STATUTS_SEANCE, ajouterJoursA, aujourdhui, etatCours, finDe, heureLocale, jourLocal, peutRejoindre, seancesEntre, usePlanning, type Seance } from './store'

function useMinute() { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set((x) => x + 1), 30000); return () => clearInterval(t) }, []) }

const Camera = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="12.5" height="12" rx="2.5" /><path d="M15.5 10.5 21 7.5v9l-5.5-3" /></svg>
const ETATS = {
  avenir: { nom: 'À venir', couleur: 'var(--encre-douce)' }, bientot: { nom: 'Bientôt', couleur: 'var(--bordeaux)' },
  encours: { nom: 'En cours', couleur: '#3F6B3A' }, termine: { nom: 'Terminé', couleur: 'var(--discret)' }, annule: { nom: '', couleur: '#8A2A22' },
} as const
const dateLongue = (iso: string) => { const s = new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1) }

export function CarteCours({ s, nom, avecDate, lienPlanning }: { s: Seance; nom: string; avecDate?: boolean; lienPlanning?: string }) {
  const e = etatCours(s)
  const ouvert = peutRejoindre(s)
  const ouverture = new Date(new Date(s.debut).getTime() - 15 * 60000).toISOString()
  const libelleEtat = e === 'annule' ? STATUTS_SEANCE[s.statut].nom : ETATS[e].nom
  return (
    <article className="carte-cours" aria-label={`Cours de ${heureLocale(s.debut)}`} style={{ opacity: e === 'termine' || e === 'annule' ? 0.72 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {avecDate && <p style={{ margin: '0 0 2px', fontSize: 12.5, fontWeight: 700, letterSpacing: '.02em', color: 'var(--bordeaux)' }}>{dateLongue(s.debut)}</p>}
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, lineHeight: 1.1, textDecoration: e === 'annule' ? 'line-through' : 'none' }}>
            {heureLocale(s.debut)} <span style={{ fontSize: 18, color: 'var(--encre-douce)' }}>– {heureLocale(finDe(s))}</span>
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nom}</p>
          <p className="discret" style={{ margin: '1px 0 0', fontSize: 12.5 }}>{s.duree} min{s.rattrapageDe ? ' · rattrapage' : s.remplace ? ' · cours déplacé' : ''}</p>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: ETATS[e].couleur, whiteSpace: 'nowrap' }}>
          {e === 'encours' && <span className="mh-pulse" aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 4, background: '#3F6B3A' }} />}{libelleEtat}
        </span>
      </div>
      {e !== 'annule' && e !== 'termine' || ouvert ? (
        s.lien ? (
          ouvert ? (
            <a href={s.lien} target="_blank" rel="noreferrer" className="bouton-rejoindre"><Camera />Rejoindre le cours</a>
          ) : (
            <>
              <span className="bouton-rejoindre inactif" aria-disabled="true"><Camera />Rejoindre le cours</span>
              <p className="discret" style={{ margin: '6px 0 0', fontSize: 12, textAlign: 'center' }}>Le bouton s’active à {heureLocale(ouverture)}{jourLocal(s.debut) !== aujourdhui() ? `, le ${new Date(s.debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''}, 15 minutes avant le cours.</p>
            </>
          )
        ) : <p className="discret" style={{ margin: '10px 0 0', fontSize: 12.5 }}>Le lien de connexion n’est pas encore renseigné.{lienPlanning ? <> <Link to={lienPlanning} style={{ color: 'var(--bordeaux)' }}>Ajouter le lien</Link></> : ' L’administration va l’ajouter.'}</p>
      ) : null}
    </article>
  )
}

/** Cours du jour, ou à défaut le prochain cours. `garder` choisit les élèves, `nomDe` le nom à afficher. */
export function MesCoursDuJour({ garder, nomDe, lienPlanning, titreTout }: { garder: (eleve: string) => boolean; nomDe: (s: Seance) => string; lienPlanning?: string; titreTout?: { lien: string; texte: string } }) {
  const d = usePlanning(); useMinute()
  const t = aujourdhui()
  const duJour = seancesEntre(t, t, d, garder)
  const prochain = duJour.length ? undefined : seancesEntre(ajouterJoursA(t, 1), ajouterJoursA(t, 60), d, garder).find((s) => s.statut === 'prevu')
  if (!duJour.length && !prochain) return null
  return (
    <section className="section" aria-label={duJour.length ? 'Mes cours du jour' : 'Mon prochain cours'}>
      <div className="entete-rubrique">
        <h2 className="titre-rubrique">{duJour.length ? 'Mes cours du jour' : 'Mon prochain cours'}</h2>
        {titreTout && <Link to={titreTout.lien} className="lien-rubrique">{titreTout.texte}</Link>}
      </div>
      <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
        {duJour.map((s) => <CarteCours key={s.id} s={s} nom={nomDe(s)} lienPlanning={lienPlanning} />)}
        {prochain && <CarteCours s={prochain} nom={nomDe(prochain)} avecDate lienPlanning={lienPlanning} />}
      </div>
    </section>
  )
}
