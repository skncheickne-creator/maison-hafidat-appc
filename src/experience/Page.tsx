// « L'expérience Maison Hafidat » : page informative pour les élèves inscrites (pas une page de vente).
// Trois parties bien distinctes : ce que comprend l'accompagnement (selon la formule de l'élève), ce qu'elle va
// acquérir, et les projets à venir (clairement séparés de l'abonnement).

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { moiId } from '../auth/session'
import { useProfils } from '../profil/store'
import { STATUTS, prestationsPour, texteCours, useExperience, type Application, type Experience } from './store'

const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const Coche = () => <svg width="16" height="16" viewBox="0 0 24 24" {...trait} strokeWidth={2}><path d="M5 12.5l4.2 4.2L19 7" /></svg>
const Losange = () => <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 0.8 9.2 5 5 9.2 0.8 5z" fill="currentColor" /></svg>
const Chevron = ({ ouvert }: { ouvert: boolean }) => <svg width="14" height="14" viewBox="0 0 24 24" {...trait} style={{ transition: 'transform 200ms', transform: ouvert ? 'rotate(180deg)' : 'none' }}><path d="M6 9l6 6 6-6" /></svg>

function DetailApplication({ a }: { a: Application }) {
  const [ouvert, setOuvert] = useState(false)
  if (!a.intro && !a.points.length) return null
  return (
    <div className="exp-appli">
      <button type="button" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        <span>{ouvert ? 'Masquer le détail' : 'Découvrir'}</span><Chevron ouvert={ouvert} />
      </button>
      {ouvert && (
        <div className="exp-appli-detail">
          {a.intro && <p>{a.intro}</p>}
          {a.points.length > 0 && <ul>{a.points.map((x, k) => <li key={k}>{x}</li>)}</ul>}
        </div>
      )}
    </div>
  )
}

/** Contenu de la page (réutilisé par l'aperçu de l'administration). */
export function ContenuExperience({ e, formule, seances }: { e: Experience; formule?: string; seances?: number }) {
  const prestations = prestationsPour(e, formule)
  const benefices = e.benefices.filter((b) => !b.masque)
  const projets = e.projets.filter((p) => !p.masque)
  return (
    <>
      {prestations.length > 0 && (
        <section className="exp-partie" aria-labelledby="exp-p1">
          <h2 id="exp-p1" className="exp-titre">{e.partie1.titre}</h2>
          {e.partie1.intro && <p className="exp-intro">{e.partie1.intro}</p>}
          <ul className="exp-prestations">
            {prestations.map((p) => (
              <li key={p.id}>
                <span className="exp-coche"><Coche /></span>
                <span style={{ minWidth: 0 }}>
                  {p.cours ? texteCours(seances, p.texte) : p.texte}
                  {p.application && <DetailApplication a={e.applications[p.application]} />}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {benefices.length > 0 && (
        <section className="exp-partie" aria-labelledby="exp-p2">
          <h2 id="exp-p2" className="exp-titre">{e.partie2.titre}</h2>
          {e.partie2.intro && <p className="exp-intro">{e.partie2.intro}</p>}
          <ul className="exp-benefices">
            {benefices.map((b) => (
              <li key={b.id}>
                <span className="exp-losange"><Losange /></span>
                <span><strong>{b.titre}</strong>{b.texte && <span>{b.texte}</span>}</span>
              </li>
            ))}
          </ul>
          {e.partie2.conclusion && <p className="exp-conclusion">{e.partie2.conclusion}</p>}
        </section>
      )}

      {projets.length > 0 && (
        <section className="exp-partie exp-avenir" aria-labelledby="exp-p3">
          <h2 id="exp-p3" className="exp-titre">{e.partie3.titre}</h2>
          {e.partie3.intro && <p className="exp-intro">{e.partie3.intro}</p>}
          <ul className="exp-projets">
            {projets.map((p) => (
              <li key={p.id}>
                <span className="exp-projet-tete"><strong>{p.titre}</strong><span className={'exp-statut exp-statut-' + p.statut}>{STATUTS[p.statut]}</span></span>
                {p.texte && <span className="discret">{p.texte}</span>}
              </li>
            ))}
          </ul>
          {e.partie3.mention && <p className="exp-mention">{e.partie3.mention}</p>}
          {e.partie3.conclusion && <p className="exp-conclusion">{e.partie3.conclusion}</p>}
        </section>
      )}
    </>
  )
}

export default function PageExperience() {
  const e = useExperience()
  const { abonnements } = useProfils()
  const ab = abonnements[moiId('maryam')]
  return (
    <div className="ecran exp-page">
      <header style={{ display: 'flex', alignItems: 'center' }}>
        <Link to="/eleve/profil" aria-label="Retour au profil" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <span className="discret" style={{ fontSize: 13 }}>Mon profil</span>
      </header>
      <div className="exp-entete">
        <h1 className="titre-page">{e.titre}</h1>
        {ab?.formule && <p className="exp-formule">Formule {ab.formule}</p>}
        <span className="exp-filet" aria-hidden="true"><Losange /></span>
      </div>
      <ContenuExperience e={e} formule={ab?.formule} seances={ab?.seances} />
    </div>
  )
}
