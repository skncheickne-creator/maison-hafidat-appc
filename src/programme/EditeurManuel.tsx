// Création manuelle du programme : période, jours de repos, catégories (couleurs, catégories personnelles),
// tâches (passage, jours, fréquence), puis aperçu jour par jour où chaque tâche peut être déplacée ou retirée.

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { ChipsJours, EditeurPassage, ORDRE_JOURS, Palette } from './Champs'
import { CATEGORIES_BASE, JOURS, PALETTE, ajouterJours, aujourdhuiIso, dateLongue, generer, joursEntre, jourSemaine, lundiDe, nouvelId, resumeConsigne,
  type Categorie, type Consigne, type Parametres, type Tache } from './moteur'
import { enregistrerProgramme, programmeActuel } from './store'
import { CarteTache, teinte } from './VueProgramme'

export const CLE_BROUILLON = 'mh-brouillon-programme'
type Brouillon = { parametres: Parametres; consignes: Consigne[]; categories: Categorie[] }

export function periodeParDefaut(): Parametres {
  const auj = aujourdhuiIso()
  const debut = [6, 0].includes(jourSemaine(auj)) ? ajouterJours(lundiDe(auj), 7) : auj
  return { debut, fin: ajouterJours(lundiDe(debut), 13), repos: [6, 0], allege: [] }
}

function brouillonInitial(): Brouillon {
  try {
    const b = sessionStorage.getItem(CLE_BROUILLON)
    if (b) { sessionStorage.removeItem(CLE_BROUILLON); return JSON.parse(b) }
  } catch { /* rien */ }
  const p = programmeActuel()
  if (p.source !== 'demo' && p.consignes.length) return { parametres: p.parametres, consignes: p.consignes, categories: p.categories }
  return { parametres: periodeParDefaut(), consignes: [], categories: CATEGORIES_BASE }
}

function consigneVierge(cat: string): Consigne {
  const base = { id: nouvelId('c'), cat, mode: 'repartir' as const }
  if (cat === 'revision') return { ...base, acquis: [{ type: 'pages', de: 582, a: 604 }] }
  if (cat === 'apprentissage') return { ...base, passage: { type: 'versets', de: { s: 68, a: 1 }, a: { s: 114, a: 6 } }, quantite: { valeur: 5, unite: 'verset' } }
  if (cat === 'jadid') return { ...base, mode: 'quotidien', derniersJours: 5 }
  return { ...base, portee: 'semaine', passage: { type: 'pages', de: 1, a: 10 } }
}

const Bloc = ({ titre, aide, children }: { titre: string; aide?: string; children: React.ReactNode }) => (
  <section style={{ marginTop: 26 }}>
    <h2 className="titre-section" style={{ fontSize: 22 }}>{titre}</h2>
    {aide && <p className="discret" style={{ margin: '2px 0 0', fontSize: 12.5 }}>{aide}</p>}
    <div style={{ marginTop: 12 }}>{children}</div>
  </section>
)

const petitBouton = { height: 34, padding: '0 12px', borderRadius: 17, border: '1px solid var(--sable-fonce)', background: 'transparent', color: 'var(--encre)', fontSize: 12.5, fontWeight: 700 } as const

function FormulaireConsigne({ c, categories, repos, aApprentissage, onChange, onFermer }: {
  c: Consigne; categories: Categorie[]; repos: number[]; aApprentissage: boolean; onChange: (c: Consigne) => void; onFermer: () => void
}) {
  const cat = categories.find((x) => x.cle === c.cat)!
  const change = (m: Partial<Consigne>) => onChange({ ...c, ...m })
  return (
    <div style={{ marginTop: 10, padding: 14, borderRadius: 12, border: `1px solid ${cat.couleur}`, background: 'var(--beige-clair)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <p className="etiquette">Catégorie</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {categories.map((k) => (
            <button key={k.cle} type="button" aria-pressed={k.cle === c.cat} onClick={() => onChange({ ...consigneVierge(k.cle), id: c.id, jours: c.jours })}
              style={{ ...petitBouton, borderColor: k.cle === c.cat ? k.couleur : 'var(--sable-fonce)', background: k.cle === c.cat ? k.couleur : 'transparent', color: k.cle === c.cat ? '#FFF8EE' : 'var(--encre)' }}>{k.nom}</button>
          ))}
        </div>
      </div>

      {c.cat === 'revision' ? (
        <div>
          <p className="etiquette">Mes acquis à réviser</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {(c.acquis ?? []).map((p, k) => (
              <div key={k} style={{ paddingBottom: 12, borderBottom: '1px solid var(--sable)' }}>
                <EditeurPassage valeur={p} onChange={(np) => change({ acquis: c.acquis!.map((x, i) => (i === k ? np : x)) })} />
                {c.acquis!.length > 1 && <button type="button" onClick={() => change({ acquis: c.acquis!.filter((_, i) => i !== k) })} style={{ ...petitBouton, marginTop: 8, color: '#B3261E' }}>Retirer ce passage</button>}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => change({ acquis: [...(c.acquis ?? []), { type: 'pages', de: 1, a: 21 }] })} style={{ ...petitBouton, marginTop: 10 }}>+ Ajouter un passage</button>
          <label style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
            <input type="checkbox" checked={!!c.sourates} onChange={(e) => change({ sourates: e.target.checked })} style={{ width: 20, height: 20, accentColor: 'var(--bordeaux)' }} />
            Réviser par sourates entières
          </label>
          <p className="discret" style={{ margin: '6px 0 0', fontSize: 12 }}>Tous tes acquis sont revus chaque semaine, répartis sur tes jours de travail.</p>
        </div>
      ) : c.cat === 'apprentissage' && c.passage && c.quantite ? (
        <>
          <div>
            <p className="etiquette">Point de départ</p>
            <EditeurPassage debutSeulement valeur={c.passage} onChange={(p) => change({ passage: p.type === 'pages' ? { ...p, a: 604 } : { ...p, a: { s: 114, a: 6 } } })} />
          </div>
          <div>
            <p className="etiquette">Quantité par jour</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {([[0.5, 'page', '½ page'], [1, 'page', '1 page'], [2, 'page', '2 pages']] as const).map(([v, u, l]) => {
                const actif = c.quantite!.unite === u && c.quantite!.valeur === v
                return <button key={l} type="button" aria-pressed={actif} onClick={() => change({ quantite: { valeur: v, unite: u } })} style={{ ...petitBouton, background: actif ? 'var(--encre)' : 'transparent', color: actif ? 'var(--beige)' : 'var(--encre)' }}>{l}</button>
              })}
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                <input aria-label="Nombre de versets par jour" type="number" inputMode="numeric" min={1} max={50}
                  value={c.quantite.unite === 'verset' ? c.quantite.valeur : ''} placeholder="—"
                  onChange={(e) => change({ quantite: { valeur: Math.max(1, Math.min(50, Number(e.target.value) || 1)), unite: 'verset' } })}
                  style={{ width: 58, height: 34, borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige)', textAlign: 'center', font: '16px var(--texte)' }} />
                versets
              </span>
            </div>
          </div>
        </>
      ) : c.cat === 'jadid' && !c.passage ? (
        <div>
          <p className="etiquette">Ce que tu as appris ces derniers jours</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
            Les
            <input aria-label="Nombre de jours" type="number" inputMode="numeric" min={1} max={14} value={c.derniersJours ?? 5}
              onChange={(e) => change({ derniersJours: Math.max(1, Math.min(14, Number(e.target.value) || 5)) })}
              style={{ width: 58, height: 36, borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige)', textAlign: 'center', font: '16px var(--texte)' }} />
            derniers jours d’apprentissage
          </div>
          {!aApprentissage && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#8A4B20' }}>Ajoute une tâche d’apprentissage pour que le jadid récent se calcule, ou choisis un passage fixe.</p>}
          <button type="button" onClick={() => change({ passage: { type: 'pages', de: 562, a: 564 } })} style={{ ...petitBouton, marginTop: 10 }}>Choisir plutôt un passage fixe</button>
        </div>
      ) : c.passage ? (
        <>
          <div>
            <p className="etiquette">Passage</p>
            <EditeurPassage valeur={c.passage} onChange={(p) => change({ passage: p })} />
          </div>
          <div>
            <p className="etiquette">Fréquence</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {([['quotidien', undefined, 'Le même passage chaque jour'], ['repartir', 'semaine', 'Réparti sur la semaine (revu chaque semaine)'], ['repartir', 'periode', 'Réparti sur toute la période (une seule fois)']] as const).map(([m, po, l]) => {
                const actif = c.mode === m && (m === 'quotidien' || (c.portee ?? 'semaine') === po)
                return (
                  <label key={l} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                    <input type="radio" name={'freq-' + c.id} checked={actif} onChange={() => change({ mode: m, portee: po })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />{l}
                  </label>
                )
              })}
            </div>
          </div>
        </>
      ) : null}

      <div>
        <p className="etiquette">Jours concernés</p>
        <ChipsJours etiquette="Jours concernés" valeur={c.jours?.length ? c.jours : ORDRE_JOURS.filter((j) => !repos.includes(j))} desactives={repos}
          onChange={(j) => change({ jours: j.filter((x) => !repos.includes(x)) })} />
      </div>
      <button type="button" className="bouton" onClick={onFermer} style={{ height: 44, alignSelf: 'flex-start' }}>Terminé</button>
    </div>
  )
}

export default function EditeurManuel() {
  const naviguer = useNavigate()
  const [b, setB] = useState<Brouillon>(brouillonInitial)
  const [ouverte, setOuverte] = useState<string | null>(null)
  const [catEdit, setCatEdit] = useState<string | null>(null)
  const [alerte, setAlerte] = useState<string | null>(null)
  const { parametres: par, consignes, categories } = b

  const generees = useMemo(() => generer(par, consignes), [par, consignes])
  const [taches, setTaches] = useState<Tache[]>(generees)
  const [ajuste, setAjuste] = useState(false)
  useEffect(() => { setTaches(generees); setAjuste(false) }, [generees])
  const [menu, setMenu] = useState<string | null>(null)
  const [semaine, setSemaine] = useState(0)

  const setPar = (m: Partial<Parametres>) => setB({ ...b, parametres: { ...par, ...m } })
  const setConsignes = (c: Consigne[]) => setB({ ...b, consignes: c })
  const dates = joursEntre(par.debut, par.fin)
  const lundis = [...new Set(dates.map(lundiDe))]
  const lundi = lundis[Math.min(semaine, lundis.length - 1)] ?? lundiDe(par.debut)
  const joursSemaine = dates.filter((d) => lundiDe(d) === lundi)
  const periodeOk = par.debut <= par.fin && dates.length <= 120

  const ajouterCategorie = () => {
    const cle = 'perso-' + Date.now().toString(36)
    const couleur = PALETTE.find((c) => !categories.some((k) => k.couleur === c)) ?? PALETTE[0]
    setB({ ...b, categories: [...categories, { cle, nom: 'Nouvelle catégorie', couleur, perso: true }] })
    setCatEdit(cle)
  }
  const deplacer = (i: number, d: number) => {
    const c = [...consignes]; const j = i + d
    if (j < 0 || j >= c.length) return
    ;[c[i], c[j]] = [c[j], c[i]]; setConsignes(c)
  }
  const enregistrer = () => {
    enregistrerProgramme({ parametres: par, consignes, categories, taches, source: 'manuel' })
    naviguer('/eleve/coran', { state: { message: 'Ton programme est enregistré. Il apparaît aussi dans ton suivi du jour.' } })
  }

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to="/eleve/coran" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <div>
          <p className="etiquette" style={{ margin: 0 }}>Mon programme</p>
          <h1 className="titre-page" style={{ fontSize: 28 }}>Créer moi-même</h1>
        </div>
      </header>

      <Bloc titre="Période">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label className="champ" style={{ minWidth: 0 }}>Du<input type="date" value={par.debut} onChange={(e) => e.target.value && setPar({ debut: e.target.value })} /></label>
          <label className="champ" style={{ minWidth: 0 }}>Au<input type="date" value={par.fin} min={par.debut} onChange={(e) => e.target.value && setPar({ fin: e.target.value })} /></label>
        </div>
        {!periodeOk && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#B3261E' }}>Choisis une date de fin après la date de début, sur quatre mois au plus.</p>}
      </Bloc>

      <Bloc titre="Jours de repos" aide="Deux jours au maximum par semaine.">
        <ChipsJours etiquette="Jours de repos" valeur={par.repos} onChange={(j) => {
          if (j.length > 2) { setAlerte('Tu peux garder deux jours de repos au maximum.'); return }
          setAlerte(null); setPar({ repos: j })
        }} />
        {alerte && <p role="alert" style={{ margin: '8px 0 0', fontSize: 12.5, color: '#B3261E' }}>{alerte}</p>}
      </Bloc>

      <Bloc titre="Mes catégories" aide="Touche une catégorie pour changer sa couleur ou son nom.">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {categories.map((k) => (
            <button key={k.cle} type="button" aria-expanded={catEdit === k.cle} onClick={() => setCatEdit(catEdit === k.cle ? null : k.cle)}
              style={{ ...petitBouton, display: 'inline-flex', alignItems: 'center', gap: 7, borderColor: catEdit === k.cle ? k.couleur : 'var(--sable-fonce)' }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: k.couleur }} />{k.nom}
            </button>
          ))}
          <button type="button" onClick={ajouterCategorie} style={{ ...petitBouton, borderStyle: 'dashed' }}>+ Nouvelle</button>
        </div>
        {catEdit && (() => {
          const k = categories.find((x) => x.cle === catEdit)!
          const maj = (m: Partial<Categorie>) => setB({ ...b, categories: categories.map((x) => (x.cle === k.cle ? { ...x, ...m } : x)) })
          return (
            <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: 'var(--beige-clair)', border: '1px solid var(--sable)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {k.perso && <label className="champ">Nom<input value={k.nom} maxLength={24} onChange={(e) => maj({ nom: e.target.value })} /></label>}
              <Palette valeur={k.couleur} onChange={(c) => maj({ couleur: c })} />
              {k.perso && (
                <button type="button" onClick={() => { setB({ ...b, categories: categories.filter((x) => x.cle !== k.cle), consignes: consignes.filter((c) => c.cat !== k.cle) }); setCatEdit(null) }}
                  style={{ ...petitBouton, alignSelf: 'flex-start', color: '#B3261E' }}>Supprimer cette catégorie</button>
              )}
            </div>
          )
        })()}
      </Bloc>

      <Bloc titre="Mes tâches" aide="Chaque tâche indique un passage, ses jours et sa fréquence.">
        {consignes.length === 0 && <p className="discret" style={{ margin: '0 0 10px', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Aucune tâche pour l’instant.</p>}
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {consignes.map((c, i) => {
            const k = categories.find((x) => x.cle === c.cat) ?? categories[0]
            return (
              <li key={c.id}>
                <div style={{ display: 'flex', gap: 12, padding: '12px 12px 12px 14px', borderRadius: 10, background: teinte(k.couleur, 0.07) }}>
                  <span aria-hidden="true" style={{ width: 3, borderRadius: 2, background: k.couleur, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 10.5, letterSpacing: '0.13em', textTransform: 'uppercase', fontWeight: 700, color: k.couleur }}>{k.nom}</p>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.45 }}>{resumeConsigne(c)}</p>
                    <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => setOuverte(ouverte === c.id ? null : c.id)} style={petitBouton}>{ouverte === c.id ? 'Fermer' : 'Modifier'}</button>
                      <button type="button" aria-label="Monter" disabled={i === 0} onClick={() => deplacer(i, -1)} style={{ ...petitBouton, opacity: i === 0 ? 0.4 : 1 }}>↑</button>
                      <button type="button" aria-label="Descendre" disabled={i === consignes.length - 1} onClick={() => deplacer(i, 1)} style={{ ...petitBouton, opacity: i === consignes.length - 1 ? 0.4 : 1 }}>↓</button>
                      <button type="button" onClick={() => setConsignes(consignes.filter((x) => x.id !== c.id))} style={{ ...petitBouton, color: '#B3261E' }}>Supprimer</button>
                    </div>
                  </div>
                </div>
                {ouverte === c.id && (
                  <FormulaireConsigne c={c} categories={categories} repos={par.repos} aApprentissage={consignes.some((x) => x.cat === 'apprentissage')}
                    onChange={(n) => setConsignes(consignes.map((x) => (x.id === c.id ? n : x)))} onFermer={() => setOuverte(null)} />
                )}
              </li>
            )
          })}
        </ol>
        <button type="button" className="bouton-contour" style={{ marginTop: 12 }} onClick={() => { const c = consigneVierge('revision'); setConsignes([...consignes, c]); setOuverte(c.id) }}>+ Ajouter une tâche</button>
      </Bloc>

      <Bloc titre="Aperçu" aide={ajuste ? 'Tu as ajusté certains jours. Modifier une tâche plus haut recalcule l’aperçu.' : 'Touche une tâche pour la déplacer à un autre jour ou la retirer.'}>
        {lundis.length > 1 && (
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, scrollbarWidth: 'none' }}>
            {lundis.map((l, i) => (
              <button key={l} type="button" aria-pressed={i === semaine} onClick={() => setSemaine(i)} className={'puce' + (i === semaine ? ' active' : '')} style={{ flexShrink: 0, height: 32 }}>Semaine {i + 1}</button>
            ))}
          </div>
        )}
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {joursSemaine.map((d) => {
            const duJour = taches.filter((t) => t.date === d)
            const repos = par.repos.includes(jourSemaine(d))
            return (
              <div key={d}>
                <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, color: repos ? '#A08A78' : 'var(--encre-douce)' }}>{dateLongue(d)}</p>
                {duJour.length === 0 ? (
                  <p className="discret" style={{ margin: '4px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 16 }}>{repos ? 'Jour de repos' : 'Rien de prévu'}</p>
                ) : (
                  <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {duJour.map((t) => (
                      <div key={t.id}>
                        <button type="button" onClick={() => setMenu(menu === t.id ? null : t.id)} aria-expanded={menu === t.id} style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer' }}>
                          <CarteTache t={t} p={{ ...programmeActuel(), categories }} />
                        </button>
                        {menu === t.id && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', padding: '8px 2px 2px' }}>
                            <label style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>Déplacer au
                              <select value={t.date} onChange={(e) => { setTaches(taches.map((x) => (x.id === t.id ? { ...x, date: e.target.value } : x)).sort((x, y) => x.date.localeCompare(y.date))); setAjuste(true); setMenu(null) }}
                                style={{ height: 34, borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', font: '16px var(--texte)', maxWidth: 190 }}>
                                {dates.map((x) => <option key={x} value={x}>{JOURS[jourSemaine(x)]} {x.slice(8)}/{x.slice(5, 7)}</option>)}
                              </select>
                            </label>
                            <button type="button" onClick={() => { setTaches(taches.filter((x) => x.id !== t.id)); setAjuste(true); setMenu(null) }} style={{ ...petitBouton, color: '#B3261E' }}>Retirer ce jour</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Bloc>

      <div style={{ marginTop: 28 }}>
        <button type="button" className="bouton large" disabled={!periodeOk || taches.length === 0} onClick={enregistrer} style={{ opacity: !periodeOk || taches.length === 0 ? 0.5 : 1 }}>Enregistrer mon programme</button>
        <p className="discret" style={{ margin: '10px 0 0', textAlign: 'center', fontSize: 12 }}>Il remplacera ton programme actuel et sera relié à ton suivi quotidien.</p>
      </div>
    </div>
  )
}
