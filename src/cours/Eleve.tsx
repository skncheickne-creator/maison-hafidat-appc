// Côté élève : blocs de l'accueil (Mes devoirs, Mon dernier cours, Mes points à retravailler),
// onglet Cours de Mon Coran (Fiches de suivi, Évaluations) et pages de détail.
// Tout est lu dans les données partagées avec l'enseignante, sans la note privée.

import { useProfils } from '../profil/store'
import AvatarCompte from '../commun/AvatarCompte'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import AvatarFemme, { avatars } from '../commun/AvatarFemme'
import { Retour } from '../commun/Icones'
import { dateCourte, dateLongue, MOIS } from '../programme/moteur'
import { useCoursEleve, type Element } from './store'
import { infoCategorie, listeCategoriesPeda, useCategoriesPeda } from '../pedagogie/categories'
import { moiId } from '../auth/session'
import { MesCours } from '../planning/Eleve'
import { EvaluationsInstitut } from '../evaluations/Eleve'
import { useEvaluations } from '../evaluations/store'

/** Élève connectée (dossier). */
export const eleveMoi = () => moiId('maryam')
const FOND_DOUX = '#F6E3C8'
const sousTitre = { margin: 0, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase' as const, fontWeight: 700, color: 'var(--discret)' }
const boutonRect = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: 46, borderRadius: 8, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 14, fontWeight: 700, textDecoration: 'none' } as const
const lienDiscret = { fontSize: 12.5, color: 'var(--bordeaux)' } as const

/** Avatar à jour de l'enseignante de l'élève (photo ou avatar choisi par elle). */
function AvatarMonEnseignante({ taille }: { taille: number }) {
  const ens = useProfils().eleves[eleveMoi()]?.enseignanteId
  return <AvatarCompte id={ens ? `enseignante:${ens}` : undefined} repli={avatars.terre} taille={taille} />
}

const heure = (dt: string) => { const [h, m] = dt.slice(11, 16).split(':'); return m === '00' ? `${Number(h)} h` : `${Number(h)} h ${m}` }

function ParCategorie({ elements, compact = false }: { elements: Element[]; compact?: boolean }) {
  useCategoriesPeda()
  // Dans l'ordre choisi par l'administration ; une catégorie inconnue (ajoutée ailleurs, pas encore chargée) à la fin.
  const ordre = [...listeCategoriesPeda().map((x) => x.cle), ...elements.map((e) => e.cat)]
  const groupes = [...new Set(ordre)].map((c) => ({ c, items: elements.filter((e) => e.cat === c) })).filter((g) => g.items.length)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 12 : 16 }}>
      {groupes.map(({ c, items }) => (
        <div key={c} style={{ display: 'flex', gap: 12 }}>
          <span aria-hidden="true" style={{ width: 2, borderRadius: 1, background: infoCategorie(c, items[0]).couleur, flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700, color: infoCategorie(c, items[0]).couleur }}>{infoCategorie(c, items[0]).nom}</p>
            {items.map((e, k) => <p key={k} style={{ margin: '3px 0 0', fontSize: 15, lineHeight: 1.45 }}>{e.texte}</p>)}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- Accueil ---------- */

export function MesDevoirs() {
  const { derniere } = useCoursEleve(eleveMoi())
  return (
    <section className="section" aria-label="Pour mon prochain cours" style={{ padding: '18px 20px 20px', borderRadius: 14, background: FOND_DOUX }}>
      <h2 className="titre-rubrique">Pour mon prochain cours</h2>
      {derniere?.prochainCours && <p className="discret" style={{ margin: '3px 0 0', fontSize: 12.5 }}>Pour le {dateLongue(derniere.prochainCours.slice(0, 10)).toLowerCase()} · {heure(derniere.prochainCours)}</p>}
      <div style={{ marginTop: 14 }}>
        {derniere?.devoirs.length ? <ParCategorie elements={derniere.devoirs} compact />
          : <p className="discret" style={{ margin: 0, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17 }}>Aucun devoir pour le moment.</p>}
      </div>
    </section>
  )
}

export function MonDernierCours() {
  const { derniere } = useCoursEleve(eleveMoi())
  if (!derniere) return null
  return (
    <section className="section" aria-label="Mon dernier cours">
      <h2 className="titre-rubrique">Mon dernier cours</h2>
      <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
        <AvatarMonEnseignante taille={44} />
        <div>
          <p style={{ margin: 0, fontSize: 15.5, fontWeight: 700, lineHeight: 1.25 }}>{derniere.enseignante}</p>
          <p className="discret" style={{ margin: '2px 0 0', fontSize: 12.5 }}>{dateLongue(derniere.date)}</p>
        </div>
      </div>
      <p style={{ margin: '14px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17, lineHeight: 1.5, color: 'var(--encre-douce)' }}>« {derniere.appreciation} »</p>
      <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Link to={`/eleve/coran/fiches/${derniere.id}`} style={{ ...boutonRect, width: 'auto', height: 40, padding: '0 16px', fontSize: 13.5 }}>Consulter ma fiche de suivi</Link>
        <Link to="/eleve/coran?onglet=cours" style={lienDiscret}>Anciennes fiches</Link>
      </div>
    </section>
  )
}

export function MesPoints() {
  const { points } = useCoursEleve(eleveMoi())
  return (
    <section className="section" aria-label="Mes points à retravailler">
      <div className="entete-rubrique">
        <h2 className="titre-rubrique">Mes points à retravailler</h2>
        <Link to="/eleve/coran/points" className="lien-rubrique">Tout voir</Link>
      </div>
      {points.length === 0 ? <p className="discret" style={{ margin: '12px 0 0', fontSize: 14 }}>Aucun point en cours, macha Allah.</p> : (
        <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }}>
          {points.slice(0, 2).map((p, k) => (
            <li key={p.id} style={{ padding: '12px 0', borderBottom: k < Math.min(points.length, 2) - 1 ? '1px solid var(--sable)' : 'none', display: 'flex', gap: 12 }}>
              <span aria-hidden="true" style={{ width: 2, borderRadius: 1, background: infoCategorie(p.cat, p).couleur, flexShrink: 0 }} />
              <span>
                <span style={{ display: 'block', fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700, color: infoCategorie(p.cat, p).couleur }}>{infoCategorie(p.cat, p).nom}</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 15 }}>{p.texte}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {points.length > 2 && <p className="discret" style={{ margin: '6px 0 0', fontSize: 12.5 }}>et {points.length - 2} autre{points.length - 2 > 1 ? 's' : ''} à retrouver dans « Tout voir »</p>}
    </section>
  )
}

/* ---------- Mon Coran › Cours ---------- */

export function OngletCours() {
  const [params, setParams] = useSearchParams()
  const espace = params.get('espace') === 'evaluations' ? 'evaluations' : 'fiches'
  const evInst = useEvaluations()
  const aEvaluationsInstitut = Object.values(evInst.epreuves).some((x) => x.eleves.includes(moiId('maryam')))
  const { fiches, points, evaluations } = useCoursEleve(eleveMoi())
  const onglet = (k: 'fiches' | 'evaluations', l: string) => (
    <button type="button" role="tab" aria-selected={espace === k} onClick={() => { const p = new URLSearchParams(params); p.set('espace', k); setParams(p, { replace: true }) }}
      style={{ flex: 1, height: 44, border: 0, background: 'none', borderBottom: `2px solid ${espace === k ? 'var(--bordeaux)' : 'var(--sable)'}`, color: espace === k ? 'var(--bordeaux)' : 'var(--discret)', fontWeight: espace === k ? 700 : 400, fontSize: 15 }}>{l}</button>
  )
  const moyenne = evaluations.length ? evaluations.reduce((t, e) => t + (e.note / e.sur) * 20, 0) / evaluations.length : 0
  const histo = [...evaluations].reverse()

  return (
    <div style={{ marginTop: 16 }}>
      <MesCours />
      <div role="tablist" aria-label="Cours" style={{ display: 'flex', marginTop: 18 }}>{onglet('fiches', 'Fiches de suivi')}{onglet('evaluations', 'Évaluations')}</div>

      {espace === 'fiches' ? (
        <>
          <Link to="/eleve/coran/points" style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderRadius: 10, background: FOND_DOUX, textDecoration: 'none', color: 'var(--encre)' }}>
            <span><span style={{ display: 'block', fontWeight: 700, fontSize: 14.5 }}>Mes points à retravailler</span><span className="discret" style={{ fontSize: 12.5 }}>{points.length} en cours</span></span>
            <span aria-hidden="true" style={{ color: 'var(--bordeaux)', fontSize: 20 }}>›</span>
          </Link>
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
            {fiches.map((f) => {
              const d = new Date(f.date + 'T12:00')
              return (
                <li key={f.id} style={{ borderBottom: '1px solid var(--sable)' }}>
                  <Link to={`/eleve/coran/fiches/${f.id}`} style={{ display: 'flex', gap: 16, padding: '16px 0', textDecoration: 'none', color: 'var(--encre)' }}>
                    <span style={{ width: 46, textAlign: 'center', flexShrink: 0 }}>
                      <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 28, fontWeight: 600, lineHeight: 1 }}>{d.getDate()}</span>
                      <span className="discret" style={{ display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 2 }}>{MOIS[d.getMonth()].slice(0, 4)}.</span>
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700 }}>{f.enseignante}</span>
                      <span className="discret" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: 13.5, marginTop: 2, lineHeight: 1.45 }}>{f.appreciation}</span>
                    </span>
                    <span aria-hidden="true" style={{ alignSelf: 'center', color: 'var(--discret)', fontSize: 20 }}>›</span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {fiches.length === 0 && <p className="discret" style={{ marginTop: 18, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Aucune fiche pour le moment.</p>}
        </>
      ) : (
        <>
          <EvaluationsInstitut />
          {evaluations.length > 0 && aEvaluationsInstitut && <h2 className="titre-rubrique" style={{ fontSize: 20, marginTop: 18 }}>Évaluations de ma Moualima</h2>}
          {evaluations.length > 0 && (
            <section aria-label="Historique des résultats" style={{ marginTop: 16, padding: '16px 16px 14px', borderRadius: 12, background: FOND_DOUX }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
                <div>
                  <p style={sousTitre}>Moyenne</p>
                  <p style={{ margin: '4px 0 0', fontFamily: 'var(--titre)', fontSize: 34, fontWeight: 600, lineHeight: 1, color: 'var(--bordeaux)' }}>{moyenne.toFixed(1).replace('.', ',')}<span style={{ fontSize: 18 }}> /20</span></p>
                  <p className="discret" style={{ margin: '4px 0 0', fontSize: 12 }}>{evaluations.length} évaluation{evaluations.length > 1 ? 's' : ''}</p>
                </div>
                <div role="img" aria-label="Évolution des notes" style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 64 }}>
                  {histo.map((e) => (
                    <span key={e.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontSize: 10.5, color: 'var(--encre-douce)' }}>{e.note}</span>
                      <span style={{ width: 14, height: Math.max(6, (e.note / e.sur) * 44), borderRadius: 3, background: 'var(--bordeaux)', opacity: 0.55 + 0.45 * (e.note / e.sur) }} />
                    </span>
                  ))}
                </div>
              </div>
            </section>
          )}
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
            {evaluations.map((e) => (
              <li key={e.id} style={{ borderBottom: '1px solid var(--sable)' }}>
                <Link to={`/eleve/coran/evaluations/${e.id}`} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 0', textDecoration: 'none', color: 'var(--encre)' }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600 }}>{e.titre}</span>
                    <span className="discret" style={{ display: 'block', fontSize: 12.5, marginTop: 2 }}>{e.type} · {dateCourte(e.date)}</span>
                  </span>
                  <span style={{ fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, color: 'var(--bordeaux)', whiteSpace: 'nowrap' }}>{e.note}/{e.sur}</span>
                  <span aria-hidden="true" style={{ color: 'var(--discret)', fontSize: 20 }}>›</span>
                </Link>
              </li>
            ))}
          </ul>
          {evaluations.length === 0 && !aEvaluationsInstitut && <p className="discret" style={{ marginTop: 18, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Aucune évaluation pour le moment.</p>}
        </>
      )}
    </div>
  )
}

/* ---------- Pages de détail ---------- */

const EnTete = ({ retour, etiquette }: { retour: string; etiquette: string }) => (
  <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
    <Link to={retour} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
    <p style={sousTitre}>{etiquette}</p>
  </header>
)
const Bloc = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <section style={{ marginTop: 24 }}>
    <h2 style={sousTitre}>{titre}</h2>
    <div style={{ marginTop: 10 }}>{children}</div>
  </section>
)

export function PageFiche() {
  const { id } = useParams()
  const { fiches } = useCoursEleve(eleveMoi())
  const i = fiches.findIndex((f) => f.id === id)
  const f = fiches[i]
  if (!f) return <div className="ecran"><EnTete retour="/eleve/coran?onglet=cours" etiquette="Fiche de suivi" /><p style={{ fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Cette fiche n’est pas disponible.</p></div>
  const avant = fiches[i + 1], apres = fiches[i - 1]
  return (
    <div className="ecran">
      <EnTete retour="/eleve/coran?onglet=cours" etiquette="Fiche de suivi" />
      <h1 className="titre-page" style={{ fontSize: 30 }}>{dateLongue(f.date)}</h1>
      <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
        <AvatarMonEnseignante taille={40} />
        <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{f.enseignante}</p>
      </div>

      <section style={{ marginTop: 22, padding: '18px 18px', borderRadius: 14, background: FOND_DOUX }}>
        <h2 style={sousTitre}>Appréciation</h2>
        <p style={{ margin: '10px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 20, lineHeight: 1.4 }}>« {f.appreciation} »</p>
      </section>

      <Bloc titre="Travail réalisé"><p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>{f.travail}</p></Bloc>
      {f.recitation && (
        <Bloc titre="Récitation">
          <p style={{ margin: 0, fontSize: 15, display: 'flex', justifyContent: 'space-between', gap: 12 }}><span>{f.recitation.passage}</span><span style={{ fontWeight: 700, color: 'var(--bordeaux)' }}>{f.recitation.niveau}</span></p>
        </Bloc>
      )}
      {f.devoirs.length > 0 && (
        <Bloc titre={f.prochainCours ? `Devoirs pour le ${dateLongue(f.prochainCours.slice(0, 10)).toLowerCase()}` : 'Devoirs'}><ParCategorie elements={f.devoirs} /></Bloc>
      )}

      <nav aria-label="Autres fiches" style={{ marginTop: 30, display: 'flex', justifyContent: 'space-between', gap: 12, borderTop: '1px solid var(--sable)', paddingTop: 16 }}>
        {avant ? <Link to={`/eleve/coran/fiches/${avant.id}`} style={{ fontSize: 13.5, color: 'var(--encre-douce)' }}>‹ {dateCourte(avant.date)}</Link> : <span />}
        {apres ? <Link to={`/eleve/coran/fiches/${apres.id}`} style={{ fontSize: 13.5, color: 'var(--encre-douce)' }}>{dateCourte(apres.date)} ›</Link> : <span />}
      </nav>
    </div>
  )
}

export function PageEvaluation() {
  const { id } = useParams()
  const { evaluations } = useCoursEleve(eleveMoi())
  const e = evaluations.find((x) => x.id === id)
  if (!e) return <div className="ecran"><EnTete retour="/eleve/coran?onglet=cours&espace=evaluations" etiquette="Évaluation" /><p style={{ fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Cette évaluation n’est pas disponible.</p></div>
  return (
    <div className="ecran">
      <EnTete retour="/eleve/coran?onglet=cours&espace=evaluations" etiquette={`${e.type} · ${dateCourte(e.date)}`} />
      <h1 className="titre-page" style={{ fontSize: 30 }}>{e.titre}</h1>
      <section style={{ marginTop: 18, padding: '18px 18px', borderRadius: 14, background: FOND_DOUX }}>
        <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 52, fontWeight: 600, lineHeight: 0.9, color: 'var(--bordeaux)' }}>{e.note}<span style={{ fontSize: 24 }}> /{e.sur}</span></p>
        <div style={{ marginTop: 12, height: 6, borderRadius: 3, background: '#E8CFAE', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${(e.note / e.sur) * 100}%`, background: 'var(--bordeaux)' }} /></div>
        <p className="discret" style={{ margin: '10px 0 0', fontSize: 12.5 }}>Évaluée par {e.enseignante}</p>
      </section>
      <Bloc titre="Appréciation"><p style={{ margin: 0, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19, lineHeight: 1.4 }}>« {e.appreciation} »</p></Bloc>
      {e.corrections.length > 0 && (
        <Bloc titre="Corrections">
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {e.corrections.map((c) => <li key={c} style={{ padding: '10px 0', borderBottom: '1px solid var(--sable)', fontSize: 15, lineHeight: 1.45 }}>{c}</li>)}
          </ul>
        </Bloc>
      )}
    </div>
  )
}

export function PagePoints() {
  const { points, pointsAcquis } = useCoursEleve(eleveMoi())
  return (
    <div className="ecran">
      <EnTete retour="/eleve" etiquette="Mon Coran" />
      <h1 className="titre-page" style={{ fontSize: 30 }}>Mes points à retravailler</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Ils sont mis à jour par ton enseignante après chaque cours.</p>
      <Bloc titre={`En cours · ${points.length}`}>
        {points.length === 0 ? <p className="discret" style={{ margin: 0 }}>Aucun point en cours.</p> : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {points.map((p) => (
              <li key={p.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--sable)', display: 'flex', gap: 12 }}>
                <span aria-hidden="true" style={{ width: 2, borderRadius: 1, background: infoCategorie(p.cat, p).couleur, flexShrink: 0 }} />
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700, color: infoCategorie(p.cat, p).couleur }}>{infoCategorie(p.cat, p).nom}</span>
                  <span style={{ display: 'block', marginTop: 2, fontSize: 15 }}>{p.texte}</span>
                  <span className="discret" style={{ display: 'block', marginTop: 2, fontSize: 12 }}>depuis le {dateCourte(p.depuis)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Bloc>
      {pointsAcquis.length > 0 && (
        <Bloc titre="Acquis">
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {pointsAcquis.map((p) => (
              <li key={p.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--sable)', display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, color: 'var(--encre-douce)' }}>
                <span><span style={{ color: '#5E6B3A', marginRight: 8 }}>✓</span>{p.texte}</span>
                <span className="discret" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{dateCourte(p.acquisLe!)}</span>
              </li>
            ))}
          </ul>
        </Bloc>
      )}
    </div>
  )
}
