// Espace enseignante › fiche d'une élève › Programme de révision et d'apprentissage.
// Lecture seule du programme réel de l'élève (synchronisé : toute modification de l'élève apparaît ici), avec le
// suivi quand il est renseigné. Programme particulier (alternatif) : seules les tâches et les jours de repos sont
// visibles, jamais son nom ni son motif (la projection « adapte » ne les contient pas).

import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { useProfils } from '../profil/store'
import { phraseDetail, useSuivis, suiviDe, type Choix, type SuiviJour } from '../suivi/store'
import { JOURS, MOIS, ajouterJours, aujourdhuiIso, dateLongue, jourSemaine, lundiDe, versDate, type Tache } from './moteur'
import { categorieDe, programmeActif, useProgrammes, type ProgrammeEleve } from './store'
import { CarteTache } from './VueProgramme'
import { definirCible } from '../donnees/cible'

type Etat = Choix | 'a-faire' | 'non-renseigne'
const ETATS: Record<Etat, { texte: string; fond: string; encre: string }> = {
  fait: { texte: 'Fait', fond: '#E3E8D5', encre: '#3F4A26' },
  partiel: { texte: 'En partie', fond: '#F3E3C2', encre: '#7A5212' },
  'non-fait': { texte: 'Non fait', fond: '#F2D9D3', encre: '#8A2A22' },
  'a-faire': { texte: 'À faire', fond: '#EFE3D3', encre: '#5C4A3A' },
  'non-renseigne': { texte: 'Suivi non renseigné', fond: '#EFE3D3', encre: '#7A6456' },
}

/** État d'une tâche d'après le suivi de l'élève (tâche par tâche, ou à défaut l'apprentissage / la révision du jour). */
export function etatTache(t: Tache, s: SuiviJour | undefined, aujourdhui: string): Etat {
  const c = s ? s.taches?.[t.id] ?? (t.cat === 'apprentissage' ? s.apprentissage : t.cat === 'revision' ? s.revision : null) : null
  if (c) return c
  return t.date >= aujourdhui ? 'a-faire' : 'non-renseigne'
}

function Pastille({ e }: { e: Etat }) {
  const x = ETATS[e]
  return <span style={{ justifySelf: 'start', alignSelf: 'flex-start', flexShrink: 0, padding: '3px 9px', borderRadius: 999, background: x.fond, color: x.encre, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{x.texte}</span>
}

function Tache1({ t, p, s, aujourdhui, grande }: { t: Tache; p: ProgrammeEleve; s?: SuiviJour; aujourdhui: string; grande?: boolean }) {
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <CarteTache t={t} p={p} grande={grande} />
      <Pastille e={etatTache(t, s, aujourdhui)} />
      {phraseDetail(s?.details?.[t.id]) && <p className="discret" style={{ margin: 0, fontSize: 12.5, lineHeight: 1.45 }}>{phraseDetail(s?.details?.[t.id])}</p>}
    </div>
  )
}

const repos = (p: ProgrammeEleve | undefined, d: string) => !!p && p.parametres.repos.includes(jourSemaine(d)) && !p.taches.some((t) => t.date === d)
const adapteCe = (p: ProgrammeEleve | undefined, d: string) => !!p?.adapte && (p.adapte.periodes.some((x) => x.debut && x.fin && x.debut <= d && d <= x.fin) || !!p.adapte.manuel)

function libelleSemaine(lundi: string) {
  const a = versDate(lundi), b = versDate(ajouterJours(lundi, 6))
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${MOIS[b.getMonth()]}` : `${a.getDate()} ${MOIS[a.getMonth()].slice(0, 4)}. – ${b.getDate()} ${MOIS[b.getMonth()].slice(0, 4)}.`
}

const boutonRond = { width: 40, height: 40, borderRadius: 20, border: '1px solid var(--sable-fonce)', background: 'transparent', color: 'var(--encre)', display: 'flex', alignItems: 'center', justifyContent: 'center' } as const
const Fleche = ({ sens }: { sens: 'g' | 'd' }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={sens === 'g' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>

/** Résumé pour la fiche de l'élève : la semaine en cours. */
export function ResumeProgramme({ eleve, prenom }: { eleve: string; prenom: string }) {
  const tous = useProgrammes(); const d = useSuivis()
  const auj = aujourdhuiIso(), lundi = lundiDe(auj)
  const jours = Array.from({ length: 7 }, (_, k) => ajouterJours(lundi, k))
  const taches = jours.flatMap((j) => { const p = programmeActif(eleve, j, tous[eleve]); return p ? p.taches.filter((t) => t.date === j).map((t) => ({ t, p })) : [] })
  const faites = taches.filter(({ t }) => etatTache(t, suiviDe(eleve, t.date, d), auj) === 'fait').length
  const cats = [...new Map(taches.map(({ t, p }) => [t.cat, categorieDe(t.cat, p)])).values()]
  return (
    <section aria-labelledby="titre-programme-eleve" style={{ marginTop: 18, padding: '14px 16px', border: '1px solid var(--sable)', borderRadius: 12, background: 'var(--beige-clair)' }}>
      <h2 id="titre-programme-eleve" className="titre-section" style={{ fontSize: 21, margin: 0 }}>Programme de révision et d’apprentissage</h2>
      {taches.length === 0 ? (
        <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>{tous[eleve]?.taches.length ? 'Rien de prévu cette semaine.' : `${prenom} n’a pas encore créé de programme.`}</p>
      ) : (
        <>
          <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Cette semaine : {taches.length} tâche{taches.length > 1 ? 's' : ''} prévue{taches.length > 1 ? 's' : ''}, {faites} faite{faites > 1 ? 's' : ''} d’après son suivi.</p>
          <p style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '10px 0 0' }}>
            {cats.map((c) => <span key={c.cle} style={{ padding: '3px 9px', borderRadius: 999, background: '#fff6', border: `1px solid ${c.couleur}`, color: c.couleur, fontSize: 12, fontWeight: 700 }}>{c.nom}</span>)}
          </p>
        </>
      )}
      <Link to={`/enseignante/eleves/${eleve}/programme`} className="bouton-contour" style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 14px', textDecoration: 'none' }}>Voir le programme</Link>
    </section>
  )
}

export default function ProgrammeEleveEnseignante() {
  const { eleve = '' } = useParams(); definirCible(eleve)
  const prenom = useProfils().eleves[eleve]?.prenom ?? ''
  const tous = useProgrammes(); const d = useSuivis()
  const auj = aujourdhuiIso()
  const [vue, setVue] = useState<'semaine' | 'jour'>('semaine')
  const [lundi, setLundi] = useState(lundiDe(auj))
  const [jour, setJour] = useState(auj)
  const prog = tous[eleve]
  const pDu = (j: string) => programmeActif(eleve, j, prog)
  const segment = (k: 'jour' | 'semaine', l: string) => (
    <button type="button" role="tab" aria-selected={vue === k} onClick={() => setVue(k)}
      style={{ flex: 1, height: 34, border: 0, borderRadius: 17, fontSize: 13, fontWeight: 700, background: vue === k ? 'var(--bordeaux)' : 'transparent', color: vue === k ? 'var(--beige)' : 'var(--encre-douce)' }}>{l}</button>
  )
  const jours = Array.from({ length: 7 }, (_, k) => ajouterJours(lundi, k))
  const tachesDuJour = (j: string) => pDu(j)?.taches.filter((t) => t.date === j) ?? []
  const noteAdaptee = <span className="discret" style={{ display: 'block', fontSize: 12, marginTop: 2 }}>Programme adapté pour une période particulière</span>

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to={`/enseignante/eleves/${eleve}`} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p className="etiquette" style={{ margin: 0 }}>{prenom}</p>
      </header>
      <h1 className="titre-page" style={{ marginTop: 6 }}>Programme {/^[aeiouyhàâéèêîôûAEIOUYHÀÂÉÈÊÎÔÛ]/.test(prenom) ? `d’${prenom}` : `de ${prenom}`}</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>Le programme tel que {prenom} le voit, mis à jour dès qu’elle le modifie. Les tâches faites apparaissent quand son suivi est renseigné.</p>
      {!prog?.taches.length && !prog?.adapte ? (
        <p style={{ marginTop: 22, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>{prenom} n’a pas encore créé de programme.</p>
      ) : (
        <>
          <div role="tablist" aria-label="Affichage" style={{ marginTop: 16, display: 'flex', padding: 3, borderRadius: 20, border: '1px solid var(--sable-fonce)', maxWidth: 420 }}>
            {segment('jour', 'Jour')}{segment('semaine', 'Semaine')}
          </div>
          {vue === 'semaine' ? (
            <>
              <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <button type="button" aria-label="Semaine précédente" onClick={() => setLundi(ajouterJours(lundi, -7))} style={boutonRond}><Fleche sens="g" /></button>
                <div style={{ textAlign: 'center' }}>
                  <p className="etiquette" style={{ margin: 0 }}>{lundi === lundiDe(auj) ? 'Cette semaine' : lundi < lundiDe(auj) ? 'Semaine passée' : 'À venir'}</p>
                  <p style={{ margin: '2px 0 0', fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600 }}>{libelleSemaine(lundi)}</p>
                </div>
                <button type="button" aria-label="Semaine suivante" onClick={() => setLundi(ajouterJours(lundi, 7))} style={boutonRond}><Fleche sens="d" /></button>
              </div>
              <ol style={{ listStyle: 'none', margin: '14px 0 0', padding: 0 }}>
                {jours.map((j) => {
                  const p = pDu(j), ts = tachesDuJour(j), s = suiviDe(eleve, j, d)
                  return (
                    <li key={j} style={{ padding: '12px 0', borderTop: '1px solid var(--sable)' }}>
                      <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, color: j === auj ? 'var(--bordeaux)' : 'var(--encre-douce)' }}>{JOURS[jourSemaine(j)]} {versDate(j).getDate()} {MOIS[versDate(j).getMonth()]}{j === auj ? ' · aujourd’hui' : ''}</p>
                      {adapteCe(prog, j) && noteAdaptee}
                      {ts.length ? (
                        <div className="grille-taches-ens" style={{ marginTop: 8, display: 'grid', gap: 10 }}>
                          {ts.map((t) => <Tache1 key={t.id} t={t} p={p!} s={s} aujourdhui={auj} />)}
                        </div>
                      ) : <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5, fontStyle: 'italic' }}>{repos(p, j) ? 'Jour de repos' : 'Rien de prévu'}</p>}
                    </li>
                  )
                })}
              </ol>
            </>
          ) : (
            <>
              <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <button type="button" aria-label="Jour précédent" onClick={() => setJour(ajouterJours(jour, -1))} style={boutonRond}><Fleche sens="g" /></button>
                <div style={{ textAlign: 'center' }}>
                  <p className="etiquette" style={{ margin: 0 }}>{jour === auj ? 'Aujourd’hui' : jour < auj ? 'Passé' : 'À venir'}</p>
                  <p style={{ margin: '2px 0 0', fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600 }}>{dateLongue(jour)}</p>
                </div>
                <button type="button" aria-label="Jour suivant" onClick={() => setJour(ajouterJours(jour, 1))} style={boutonRond}><Fleche sens="d" /></button>
              </div>
              {adapteCe(prog, jour) && <p style={{ textAlign: 'center', margin: '6px 0 0' }}>{noteAdaptee}</p>}
              {tachesDuJour(jour).length ? (
                <div style={{ marginTop: 14, display: 'grid', gap: 12 }}>
                  {tachesDuJour(jour).map((t) => <Tache1 key={t.id} t={t} p={pDu(jour)!} s={suiviDe(eleve, jour, d)} aujourdhui={auj} grande />)}
                </div>
              ) : (
                <div style={{ marginTop: 18, padding: '26px 18px', border: '1px dashed var(--sable-fonce)', borderRadius: 12, textAlign: 'center' }}>
                  <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 21, fontStyle: 'italic' }}>{repos(pDu(jour), jour) ? 'Jour de repos' : 'Rien de prévu ce jour-là'}</p>
                </div>
              )}
              {suiviDe(eleve, jour, d)?.commentaire && <p style={{ marginTop: 14, padding: '10px 12px', borderRadius: 10, background: '#EFE3D3', fontSize: 13.5 }}><strong>Mot de {prenom} :</strong> {suiviDe(eleve, jour, d)!.commentaire}</p>}
            </>
          )}
        </>
      )}
    </div>
  )
}
