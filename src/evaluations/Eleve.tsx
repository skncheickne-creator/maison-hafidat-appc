// Espace élève : évaluations attribuées par l'administration (à venir, rattrapages, résultats publiés, corrigés).

import { Link, useParams } from 'react-router-dom'
import { moiId } from '../auth/session'
import { EnTete } from '../profil/Profil'
import { ListePieces } from '../devoirs/Pieces'
import { BoutonCopie } from './Resultats'
import { STATUTS_EVAL, dateFrEval, libelleSession, tentativeRetenue, useEvaluations, type Epreuve, type Resultat, type Session, type StatutTentative } from './store'

const aujourdhui = () => new Date().toISOString().slice(0, 10)
const note = (n?: number, sur?: number) => (n === undefined ? '' : `${String(n).replace('.', ',')}/${sur}`)
const Badge = ({ s }: { s: StatutTentative }) => <span className="badge-statut" style={{ justifySelf: 'start', background: STATUTS_EVAL[s].fond, color: STATUTS_EVAL[s].encre, borderRadius: 6, padding: '3px 8px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{STATUTS_EVAL[s].nom}</span>

/** Session à venir ou en cours pour l'élève : l'initiale si aucun résultat, sinon le dernier rattrapage prévu. */
export function sessionEnCours(e: Epreuve, r: Resultat | undefined): Session | undefined {
  const prevus = e.sessions.filter((s) => (s.n === 0 ? !r?.tentatives.some((t) => t.session === 0 && t.statut !== 'a-passer') : r?.tentatives.some((t) => t.session === s.n && (t.statut === 'rattrapage-prevu' || t.statut === 'a-passer'))))
  return prevus.filter((s) => (s.dateLimite ?? s.date) >= aujourdhui() || s.n > 0).sort((a, b) => b.n - a.n)[0]
}

function useMesEvaluations() {
  const d = useEvaluations()
  const moi = moiId('maryam')
  const liste = Object.values(d.epreuves).filter((e) => e.eleves.includes(moi) && !e.archivee)
  return { d, moi, liste, res: (e: Epreuve) => d.resultats[`${e.id}:${moi}`] }
}

/** Bloc placé en tête de l'onglet « Évaluations » de l'élève. */
export function EvaluationsInstitut() {
  const { liste, res } = useMesEvaluations()
  if (!liste.length) return null
  const avenir = liste.map((e) => ({ e, s: sessionEnCours(e, res(e)) })).filter((x) => x.s).sort((a, b) => a.s!.date.localeCompare(b.s!.date))
  const resultats = liste.filter((e) => res(e)?.tentatives.some((t) => t.publieLe || t.statut === 'en-correction'))
  return (
    <>
      {avenir.length > 0 && (
        <section aria-label="Évaluations à venir" style={{ marginTop: 16 }}>
          <h2 className="titre-rubrique" style={{ fontSize: 20 }}>À venir</h2>
          <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
            {avenir.map(({ e, s }) => (
              <li key={e.id} style={{ borderBottom: '1px solid var(--sable)' }}>
                <Link to={`/eleve/evaluations/${e.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', color: 'var(--encre)', textDecoration: 'none' }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600 }}>{e.titre}</span>
                    <span className="discret" style={{ display: 'block', fontSize: 12.5, marginTop: 2 }}>{e.categorie} · {s!.n ? `${libelleSession(s!.n)} · ` : ''}{dateFrEval(s!.date)}{s!.dateLimite ? ` · jusqu’au ${dateFrEval(s!.dateLimite)}` : ''}</span>
                  </span>
                  <Badge s={s!.n ? 'rattrapage-prevu' : 'a-passer'} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {resultats.length > 0 && (
        <section aria-label="Résultats de l’institut" style={{ marginTop: 16 }}>
          <h2 className="titre-rubrique" style={{ fontSize: 20 }}>Mes résultats</h2>
          <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
            {resultats.map((e) => {
              const t = tentativeRetenue(res(e)!, true) ?? res(e)!.tentatives.find((x) => x.statut === 'en-correction')
              return (
                <li key={e.id} style={{ borderBottom: '1px solid var(--sable)' }}>
                  <Link to={`/eleve/evaluations/${e.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', color: 'var(--encre)', textDecoration: 'none' }}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600 }}>{e.titre}</span>
                      <span style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>{t && <Badge s={t.statut} />}<span className="discret" style={{ fontSize: 12.5 }}>{e.categorie}</span></span>
                    </span>
                    {t?.note !== undefined && <span style={{ fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, color: 'var(--bordeaux)', whiteSpace: 'nowrap' }}>{note(t.note, t.bareme)}</span>}
                    <span aria-hidden="true" style={{ color: 'var(--discret)', fontSize: 20 }}>›</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

/** Encart d'accueil : seulement s'il y a une évaluation dans les 14 prochains jours. */
export function EncartEvaluations() {
  const { liste, res } = useMesEvaluations()
  const limite = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10)
  const proches = liste.map((e) => ({ e, s: sessionEnCours(e, res(e)) })).filter((x) => x.s && x.s.date <= limite).sort((a, b) => a.s!.date.localeCompare(b.s!.date))
  if (!proches.length) return null
  const { e, s } = proches[0]
  return (
    <section className="section" aria-label="Évaluation à venir">
      <Link to={`/eleve/evaluations/${e.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: 12, background: 'var(--beige-clair, #FDF2EA)', border: '1px solid var(--sable)', color: 'var(--encre)', textDecoration: 'none' }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="discret" style={{ display: 'block', fontSize: 11.5, letterSpacing: '.08em', textTransform: 'uppercase' }}>{s!.n ? 'Rattrapage prévu' : 'Évaluation à venir'}</span>
          <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600, marginTop: 2 }}>{e.titre}</span>
          <span className="discret" style={{ fontSize: 12.5 }}>{s!.date === aujourdhui() ? 'Aujourd’hui' : dateFrEval(s!.date)}{proches.length > 1 ? ` · et ${proches.length - 1} autre${proches.length > 2 ? 's' : ''}` : ''}</span>
        </span>
        <span aria-hidden="true" style={{ color: 'var(--bordeaux)', fontSize: 20 }}>›</span>
      </Link>
    </section>
  )
}

const texte = { margin: 0, fontSize: 15, lineHeight: 1.6, whiteSpace: 'pre-wrap' } as const

export function EvaluationEleveInstitut() {
  const { id = '' } = useParams()
  const { d, moi } = useMesEvaluations()
  const e = d.epreuves[id]
  const retour = '/eleve/coran?onglet=cours&espace=evaluations'
  if (!e || !e.eleves.includes(moi)) return <div className="ecran ecran-etroit"><EnTete rubrique="Évaluations" titre="Évaluation" retour={retour} /><p className="discret">Cette évaluation n’est pas disponible.</p></div>
  const r = d.resultats[`${e.id}:${moi}`]
  const s = sessionEnCours(e, r)
  const publiees = (r?.tentatives ?? []).filter((t) => t.publieLe).sort((a, b) => b.session - a.session)
  const retenue = r ? tentativeRetenue(r, true) : undefined
  const enAttente = (r?.tentatives ?? []).some((t) => !t.publieLe && t.statut !== 'a-passer' && t.statut !== 'rattrapage-prevu')
  return (
    <div className="ecran ecran-etroit">
      <EnTete rubrique="Évaluations" titre={e.titre} retour={retour} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>{e.categorie}{e.duree ? ` · environ ${e.duree} min` : ''} · noté sur {e.bareme}, validation à partir de {String(e.seuil).replace('.', ',')}</p>

      {s && (
        <section aria-label="Prochaine session" style={{ marginTop: 18, padding: 16, borderRadius: 12, background: 'var(--beige-clair, #FDF2EA)', border: '1px solid var(--sable)', display: 'grid', gap: 10 }}>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><Badge s={s.n ? 'rattrapage-prevu' : 'a-passer'} /><strong style={{ fontSize: 14.5 }}>{libelleSession(s.n)} · {dateFrEval(s.date)}</strong></span>
          {s.dateLimite && <span className="discret" style={{ fontSize: 13 }}>À faire au plus tard le {dateFrEval(s.dateLimite)}.</span>}
          {s.lien ? (
            <a href={s.lien} target="_blank" rel="noopener noreferrer" className="bouton-rejoindre" style={{ justifySelf: 'start' }}>Accéder à l’évaluation</a>
          ) : <span className="discret" style={{ fontSize: 13 }}>Le lien de l’évaluation sera ajouté par l’administration.</span>}
        </section>
      )}

      {e.description && <section style={{ marginTop: 18 }}><h2 className="titre-rubrique" style={{ fontSize: 19 }}>Consignes</h2><p style={{ ...texte, marginTop: 6 }}>{e.description}</p></section>}
      {e.pieces.length > 0 && <section style={{ marginTop: 14 }}><ListePieces pieces={e.pieces} /></section>}

      {enAttente && !publiees.length && <p className="discret" style={{ marginTop: 18, fontSize: 14 }}>Ton évaluation est en cours de correction. Tu seras prévenue dès que le résultat sera disponible.</p>}

      {publiees.length > 0 && (
        <section aria-label="Mes résultats" style={{ marginTop: 22, display: 'grid', gap: 12 }}>
          <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Mes résultats</h2>
          {publiees.map((t) => (
            <article key={t.session} style={{ padding: 16, borderRadius: 12, background: t === retenue ? '#F4EDE3' : 'transparent', border: '1px solid var(--sable)', display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13.5, fontWeight: 700 }}>{libelleSession(t.session)}{t.date ? ` · ${dateFrEval(t.date)}` : ''}{t === retenue && publiees.length > 1 ? ' · résultat retenu' : ''}</span>
                {t.note !== undefined && <span style={{ fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, color: 'var(--bordeaux)' }}>{note(t.note, t.bareme)}</span>}
              </div>
              <Badge s={t.statut} />
              {t.appreciation && <p style={texte}>{t.appreciation}</p>}
              {t.corrections.length > 0 && <div><p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>Points à corriger</p><ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 14.5, lineHeight: 1.55 }}>{t.corrections.map((c) => <li key={c}>{c}</li>)}</ul></div>}
              {t.aRetravailler.length > 0 && <div><p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>Points à retravailler</p><ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 14.5, lineHeight: 1.55 }}>{t.aRetravailler.map((c) => <li key={c}>{c}</li>)}</ul></div>}
              {(() => {
                const lien = e.sessions.find((x) => x.n === t.session)?.lien
                const copie = d.copies?.[`${e.id}:${moi}`]?.copies[String(t.session)] ?? t.copie
                if (!lien && !copie) return null
                return (
                  <div className="eval-boutons">
                    {lien && <a href={lien} target="_blank" rel="noopener noreferrer" className="bouton-evaluation">Accéder à l’évaluation</a>}
                    <BoutonCopie copie={copie} />
                  </div>
                )
              })()}
            </article>
          ))}
        </section>
      )}

      {e.corrige?.publie && (e.corrige.pieces.length > 0 || e.corrige.lien) && (
        <section aria-label="Corrigé" style={{ marginTop: 22, display: 'grid', gap: 8 }}>
          <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Corrigé</h2>
          <ListePieces pieces={e.corrige.pieces} />
          {e.corrige.lien && <a href={e.corrige.lien} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--bordeaux)', fontWeight: 700, fontSize: 14 }}>Ouvrir le corrigé ›</a>}
        </section>
      )}
    </div>
  )
}
