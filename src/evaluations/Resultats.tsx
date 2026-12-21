// Résultats d'évaluations d'une élève, lus dans la seule source de la rubrique « Évaluations » :
// fiche pédagogique (administration) et fiche de l'élève (enseignante). Aucune saisie ici : tout se fait une fois,
// dans Administration › Évaluations.
// - Administration : toutes les tentatives (publiées ou non), copie corrigée signalée.
// - Enseignante : uniquement ce qui est publié pour l'élève, jamais la copie corrigée.

import { ouvrirAPart } from '../commun/modeAutonome'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { urlDe } from '../ressources/fichiers'
import {
  STATUTS_EVAL, aCopie, dateFrEval, libelleSession, noteEval, resultatsDe, useEvaluations,
  type CopieCorrigee, type StatutTentative, type Tentative,
} from './store'

export const BadgeEval = ({ s }: { s: StatutTentative }) => (
  <span style={{ background: STATUTS_EVAL[s].fond, color: STATUTS_EVAL[s].encre, borderRadius: 6, padding: '3px 8px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{STATUTS_EVAL[s].nom}</span>
)
const liste = (titre: string, l: string[]) => l.length > 0 && (
  <div><p style={{ margin: 0, fontWeight: 700, fontSize: 13 }}>{titre}</p><ul style={{ margin: '3px 0 0', paddingLeft: 18, fontSize: 14, lineHeight: 1.5 }}>{l.map((c) => <li key={c}>{c}</li>)}</ul></div>
)

export function ResultatsEvaluations({ eleve, mode }: { eleve: string; mode: 'admin' | 'enseignante' }) {
  const d = useEvaluations()
  const lignes = resultatsDe(eleve, d, mode === 'enseignante').filter((l) => mode === 'admin' || l.resultat?.tentatives.some((t) => t.publieLe))
  if (!lignes.length) return <p className="discret" style={{ fontSize: 13.5, margin: 0 }}>Aucune évaluation pour le moment.</p>
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
      {lignes.map(({ epreuve: e, resultat: r, retenue, date }) => {
        const tentatives = (r?.tentatives ?? []).filter((t) => mode === 'admin' || t.publieLe)
        const plusieurs = tentatives.filter((t) => t.note !== undefined).length > 1
        return (
          <li key={e.id} style={{ border: '1px solid var(--sable-fonce)', borderRadius: 10, padding: '12px 14px', display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
              <span style={{ minWidth: 0 }}>
                <strong style={{ fontSize: 15, overflowWrap: 'anywhere' }}>{e.titre}</strong>
                <span className="discret" style={{ display: 'block', fontSize: 12.5 }}>{e.categorie} · {dateFrEval(date)} · validation à partir de {String(e.seuil).replace('.', ',')}/{e.bareme}</span>
              </span>
              <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {retenue && <BadgeEval s={retenue.statut} />}
                {retenue?.note !== undefined && <span style={{ fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, color: 'var(--bordeaux)', whiteSpace: 'nowrap' }}>{noteEval(retenue)}</span>}
              </span>
            </div>
            {plusieurs && retenue && <span className="discret" style={{ fontSize: 12.5 }}>Note finale retenue : {libelleSession(retenue.session).toLowerCase()}.</span>}
            {retenue?.appreciation && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{retenue.appreciation}</p>}
            {retenue && liste('Points à retravailler', retenue.aRetravailler)}
            {tentatives.length > 0 && (
              <details>
                <summary style={{ cursor: 'pointer', fontSize: 13, color: 'var(--bordeaux)', fontWeight: 700 }}>Historique des tentatives ({tentatives.length})</summary>
                <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'grid', gap: 8 }}>
                  {tentatives.map((t) => <LigneTentative key={t.session} t={t} mode={mode} retenue={t === retenue && plusieurs} />)}
                </ul>
              </details>
            )}
            {!tentatives.length && <span className="discret" style={{ fontSize: 13 }}>Aucun résultat saisi.</span>}
            {mode === 'admin' && <Link to={`/admin/evaluations/${e.id}`} style={{ fontSize: 13, color: 'var(--bordeaux)', justifySelf: 'start' }}>Ouvrir dans Évaluations ›</Link>}
          </li>
        )
      })}
    </ul>
  )
}

function LigneTentative({ t, mode, retenue }: { t: Tentative; mode: 'admin' | 'enseignante'; retenue: boolean }) {
  return (
    <li style={{ borderTop: '1px solid var(--sable)', paddingTop: 8, display: 'grid', gap: 6 }}>
      <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13.5 }}>
        <strong>{libelleSession(t.session)}</strong>
        {t.date && <span className="discret">{dateFrEval(t.date)}</span>}
        <BadgeEval s={t.statut} />
        {t.note !== undefined && <strong style={{ color: 'var(--bordeaux)' }}>{noteEval(t)}</strong>}
        {retenue && <span className="discret" style={{ fontSize: 12.5 }}>· retenue</span>}
        {mode === 'admin' && <span className="discret" style={{ fontSize: 12.5 }}>{t.publieLe ? `· publiée le ${dateFrEval(t.publieLe)}` : t.statut !== 'a-passer' && t.statut !== 'rattrapage-prevu' ? '· non publiée' : ''}</span>}
        {mode === 'admin' && aCopie(t.copie) && <span className="discret" style={{ fontSize: 12.5 }}>· copie corrigée {t.publieLe ? 'visible par l’élève' : 'jointe'}</span>}
      </span>
      {t.appreciation && !retenue && <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{t.appreciation}</p>}
      {liste('Points à corriger', t.corrections)}
      {!retenue && liste('Points à retravailler', t.aRetravailler)}
    </li>
  )
}

/** Bouton « Consulter ma copie corrigée » : lien Google Forms, ou PDF ouvert par un lien temporaire. */
export function BoutonCopie({ copie }: { copie?: CopieCorrigee }) {
  const [erreur, setErreur] = useState('')
  const [encours, setEncours] = useState(false)
  if (!aCopie(copie)) return null
  if (copie!.lien) return <a href={copie!.lien} target="_blank" rel="noopener noreferrer" className="bouton-copie">Consulter ma copie corrigée</a>
  const ouvrir = async () => {
    setEncours(true); setErreur('')
    // Fenêtre ouverte tout de suite (exigence des navigateurs), puis dirigée vers le lien temporaire du PDF.
    const f = window.open('', '_blank')
    const url = await urlDe(copie!.pieces[0].ref).catch(() => null)
    setEncours(false)
    if (url) ouvrirAPart(url, f) // jamais dans la fenêtre de l'application (mode autonome conservé)
    else { f?.close(); setErreur('La copie n’a pas pu être ouverte. Réessaie dans un instant.') }
  }
  return (
    <span style={{ display: 'grid', gap: 4 }}>
      <button type="button" className="bouton-copie" onClick={ouvrir} disabled={encours}>{encours ? 'Ouverture…' : 'Consulter ma copie corrigée'}</button>
      {erreur && <span role="alert" style={{ fontSize: 13, color: '#8A2A22' }}>{erreur}</span>}
    </span>
  )
}
