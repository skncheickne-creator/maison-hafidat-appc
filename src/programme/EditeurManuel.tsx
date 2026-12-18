// Création manuelle du programme, en deux temps :
// 1. une page épurée (période, jours de repos, « Mon travail ») où chaque tâche s'ajoute ou se modifie dans un panneau
//    qui remonte du bas de l'écran ; les catégories se personnalisent depuis l'icône de réglages ;
// 2. un aperçu complet de la période, où l'on vérifie, corrige (déplacer, retirer) puis valide.
// Toutes les règles de calcul restent celles du moteur.

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { JUZ_NOMS } from '../donnees/noms'
import { EditeurPassage, Palette } from './Champs'
import { CATEGORIES_BASE, JOURS, PALETTE, ajouterJours, aujourdhuiIso, dateAbregee, dateLongue, generer, joursEntre, jourSemaine, libellePassage, lundiDe, nbVersets, nomSourate,
  nouvelId, pagesDe, pagesJuz, premierVersetPage, type Categorie, type Consigne, type Parametres, type Passage, type Tache } from './moteur'
import { enregistrerProgramme, programmeActuel } from './store'
import { contexteEleve } from './contexte'
import { retireesApresAjustement } from './reajuster'
import { arrondiPages, memorise, statistiques } from '../progression/calcul'
import { progressionActuelle } from '../progression/store'
import { CarteTache } from './VueProgramme'
import { enregistrerAlternatif, nomAlternatif, programmeEnEdition } from './alternatifs'
/** Programme alternatif en cours d'édition (« ?alt=… » dans l'adresse), sinon le programme habituel. */
const altCourant = () => new URLSearchParams(window.location.search).get('alt')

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
  const p = programmeEnEdition(altCourant(), programmeActuel())
  if (p.source !== 'demo' && p.consignes.length) return { parametres: p.parametres, consignes: p.consignes, categories: p.categories }
  return { parametres: { ...periodeParDefaut(), repos: [] }, consignes: [], categories: CATEGORIES_BASE }
}

const AUTRES = (cat: string) => !['revision', 'apprentissage', 'jadid'].includes(cat)
/** Un parcours d'apprentissage va du point de départ jusqu'à la fin du Coran, dans le sens choisi. */
function finSelonSens(p: Passage, sens: 'croissant' | 'decroissant'): Passage {
  if (sens === 'decroissant') return p.type === 'pages' ? { type: 'versets', de: premierVersetPage(p.de), a: { s: 1, a: 7 } } : { ...p, a: { s: 1, a: 7 } }
  return p.type === 'pages' ? { ...p, a: 604 } : { ...p, a: { s: 114, a: 6 } }
}

function consigneVierge(cat: string): Consigne {
  const base = { id: nouvelId('c'), cat, mode: 'repartir' as const }
  if (cat === 'revision') return { ...base, acquis: [], acquisAuto: true }
  if (cat === 'apprentissage') return { ...base, passage: { type: 'versets', de: { s: 68, a: 1 }, a: { s: 114, a: 6 } }, quantite: { valeur: 0.5, unite: 'page' } }
  if (cat === 'jadid') return { ...base, mode: 'quotidien', derniersJours: 5 }
  return { ...base, portee: 'semaine', passages: [{ type: 'pages', de: 2, a: 11 }] }
}
const passagesDe = (c: Consigne): Passage[] => (c.passages?.length ? c.passages : c.passage ? [c.passage] : [])

/* ---------- Libellés compacts ---------- */

const ORDRE = [1, 2, 3, 4, 5, 6, 0]
export function phraseJours(jours: number[]) {
  const j = ORDRE.filter((x) => jours.includes(x))
  if (j.length === 0) return 'Aucun jour'
  if (j.length === 7) return 'Tous les jours'
  const idx = j.map((x) => ORDRE.indexOf(x))
  const suite = idx.every((v, k) => k === 0 || v === idx[k - 1] + 1)
  if (suite && j.length >= 3) return `Du ${JOURS[j[0]].toLowerCase()} au ${JOURS[j[j.length - 1]].toLowerCase()}`
  const noms = j.map((x) => JOURS[x].toLowerCase())
  const t = noms.length === 1 ? noms[0] : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function nomPassage(p: Passage): string {
  const [a, b] = pagesDe(p)
  for (let j = 1; j <= 30; j++) { const [x, y] = pagesJuz(j); if (x === a && y === b) return j >= 29 ? `Juz ${JUZ_NOMS[j - 1]}` : `Juz ${j}` }
  if (p.type === 'versets') {
    if (p.de.s === p.a.s) return p.de.a === 1 && p.a.a === nbVersets(p.de.s) ? nomSourate(p.de.s) : `${nomSourate(p.de.s)} · versets ${p.de.a} à ${p.a.a}`
    return `${nomSourate(p.de.s)} → ${nomSourate(p.a.s)}`
  }
  return `${libellePassage(p).titre} · ${a === b ? `page ${a}` : `pages ${a} à ${b}`}`
}

function quantiteTexte(q: Consigne['quantite']) {
  if (!q) return ''
  if (q.unite === 'verset') return `${q.valeur} versets par jour`
  return q.valeur < 1 ? '½ page par jour' : `${q.valeur} page${q.valeur > 1 ? 's' : ''} par jour`
}

function resumeCompact(c: Consigne, repos: number[]): { passage: string; jours: string } {
  const jours = c.jours?.length ? c.jours : ORDRE.filter((j) => !repos.includes(j))
  let jt = phraseJours(jours)
  let passage: string
  if (c.cat === 'revision') passage = (c.acquis ?? []).map(nomPassage).join(' + ') + (c.sourates ? ' · sourates entières' : '')
  else if (c.cat === 'apprentissage' && c.passage) {
    const d = c.passage.type === 'pages' ? `Page ${c.passage.de}` : c.passage.de.a > 1 ? `${nomSourate(c.passage.de.s)}, verset ${c.passage.de.a}` : nomSourate(c.passage.de.s)
    passage = `${d} · ${quantiteTexte(c.quantite)}`
  } else if (c.cat === 'jadid' && !c.passage) passage = `Mes ${c.derniersJours ?? 5} derniers jours d’apprentissage`
  else {
    passage = passagesDe(c).map(nomPassage).join(' + ')
    if (AUTRES(c.cat)) jt += c.mode === 'quotidien' ? ' · le même passage' : c.portee === 'periode' ? ' · une fois sur la période' : ' · répartie sur la semaine'
  }
  return { passage, jours: jt }
}

/* ---------- Petits éléments ---------- */

const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const IconeCrayon = () => <svg width="19" height="19" viewBox="0 0 24 24" {...trait}><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
const IconeReglages = () => <svg width="20" height="20" viewBox="0 0 24 24" {...trait}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
const IconeFermer = () => <svg width="20" height="20" viewBox="0 0 24 24" {...trait}><path d="M6 6l12 12M18 6L6 18" /></svg>
const boutonIcone = { width: 40, height: 40, border: 0, background: 'none', color: 'var(--encre-douce)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 20, flexShrink: 0 } as const
const lienDiscret = { border: 0, background: 'none', padding: '8px 0', color: 'var(--bordeaux)', fontSize: 14, fontWeight: 700, textAlign: 'left' as const }
const sousTitre = { margin: 0, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase' as const, fontWeight: 700, color: 'var(--discret)' }
const BEIGE_SOUTENU = '#F3DFC3'

function CerclesJours({ valeur, onChange, desactives = [], etiquette }: { valeur: number[]; onChange: (j: number[]) => void; desactives?: number[]; etiquette: string }) {
  return (
    <div role="group" aria-label={etiquette} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
      {ORDRE.map((j) => {
        const actif = valeur.includes(j), off = desactives.includes(j)
        return (
          <button key={j} type="button" aria-pressed={actif} aria-label={JOURS[j]} disabled={off} onClick={() => onChange(actif ? valeur.filter((x) => x !== j) : [...valeur, j])}
            style={{ width: 40, height: 40, borderRadius: 20, padding: 0, fontSize: 13.5, fontWeight: 700, transition: 'background 180ms, color 180ms',
              border: actif ? '1px solid var(--bordeaux)' : '1px solid rgba(110,38,51,0.18)', background: actif ? 'var(--bordeaux)' : 'transparent',
              color: actif ? 'var(--beige)' : off ? '#C9B49E' : 'var(--encre)' }}>
            {JOURS[j].slice(0, 1)}
          </button>
        )
      })}
    </div>
  )
}

function Segments<T extends string | number>({ options, valeur, onChange, etiquette }: { options: [T, string][]; valeur: T | null; onChange: (v: T) => void; etiquette: string }) {
  return (
    <div role="radiogroup" aria-label={etiquette} style={{ display: 'flex', padding: 3, borderRadius: 12, background: BEIGE_SOUTENU }}>
      {options.map(([v, l]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={valeur === v} onClick={() => onChange(v)}
          style={{ flex: 1, height: 36, border: 0, borderRadius: 9, fontSize: 13, fontWeight: 700, background: valeur === v ? 'var(--beige-clair)' : 'transparent', color: valeur === v ? 'var(--bordeaux)' : 'var(--encre-douce)', boxShadow: valeur === v ? '0 1px 2px rgba(43,29,24,0.08)' : 'none', transition: 'background 160ms' }}>{l}</button>
      ))}
    </div>
  )
}

/** Panneau qui remonte depuis le bas de l'écran. */
function Feuille({ titre, onFermer, children, pied }: { titre: string; onFermer: () => void; children: React.ReactNode; pied?: React.ReactNode }) {
  const [visible, setVisible] = useState(false)
  const fermer = () => { setVisible(false); window.setTimeout(onFermer, 220) }
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true))
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') { setVisible(false); window.setTimeout(onFermer, 220) } }
    window.addEventListener('keydown', echap)
    const avant = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', echap); document.body.style.overflow = avant }
  }, [onFermer])
  return (
    <div role="dialog" aria-modal="true" aria-label={titre} onClick={fermer}
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: visible ? 'rgba(43,29,24,0.32)' : 'rgba(43,29,24,0)', transition: 'background 240ms ease', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 560, maxHeight: '90dvh', display: 'flex', flexDirection: 'column', background: 'var(--beige)', borderRadius: '20px 20px 0 0',
          transform: visible ? 'translateY(0)' : 'translateY(100%)', transition: 'transform 280ms cubic-bezier(.22,.8,.3,1)' }}>
        <div style={{ padding: '8px 20px 0', flexShrink: 0 }}>
          <span aria-hidden="true" style={{ display: 'block', width: 36, height: 4, borderRadius: 2, background: '#DCC6A8', margin: '0 auto 10px' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 className="titre-section" style={{ fontSize: 24 }}>{titre}</h2>
            <button type="button" aria-label="Fermer" onClick={fermer} style={{ ...boutonIcone, marginRight: -10 }}><IconeFermer /></button>
          </div>
        </div>
        <div style={{ overflowY: 'auto', padding: '6px 20px 20px', flex: 1, overscrollBehavior: 'contain' }}>{children}</div>
        {pied && <div style={{ padding: '12px 20px calc(env(safe-area-inset-bottom) + 14px)', borderTop: '1px solid var(--sable)', flexShrink: 0 }}>{pied}</div>}
      </div>
    </div>
  )
}

const Rubrique = ({ titre, children, aide }: { titre: string; children: React.ReactNode; aide?: string }) => (
  <section style={{ marginTop: 22 }}>
    <p style={sousTitre}>{titre}</p>
    {aide && <p className="discret" style={{ margin: '3px 0 0', fontSize: 12.5 }}>{aide}</p>}
    <div style={{ marginTop: 10 }}>{children}</div>
  </section>
)

const Compteur = ({ valeur, min, max, onChange, avant, apres, etiquette }: { valeur: number; min: number; max: number; onChange: (v: number) => void; avant?: string; apres: string; etiquette: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 15 }}>
    <button type="button" aria-label={`Diminuer : ${etiquette}`} onClick={() => onChange(Math.max(min, valeur - 1))} style={{ ...boutonIcone, border: '1px solid var(--sable-fonce)', width: 36, height: 36, color: 'var(--encre)' }}>−</button>
    <span style={{ minWidth: 120, textAlign: 'center' }}>{avant} <b style={{ fontFamily: 'var(--titre)', fontSize: 24 }}>{valeur}</b> {apres}</span>
    <button type="button" aria-label={`Augmenter : ${etiquette}`} onClick={() => onChange(Math.min(max, valeur + 1))} style={{ ...boutonIcone, border: '1px solid var(--sable-fonce)', width: 36, height: 36, color: 'var(--encre)' }}>+</button>
  </div>
)

/* ---------- Panneau d'une tâche ---------- */

function FeuilleTache({ initiale, nouvelle, categories, repos, aApprentissage, onEnregistrer, onSupprimer, onFermer }: {
  initiale: Consigne; nouvelle: boolean; categories: Categorie[]; repos: number[]; aApprentissage: boolean
  onEnregistrer: (c: Consigne) => void; onSupprimer: () => void; onFermer: () => void
}) {
  const [c, setC] = useState<Consigne>(initiale)
  const change = (m: Partial<Consigne>) => setC({ ...c, ...m })
  const passages = passagesDe(c)
  const setPassages = (l: Passage[]) => change({ passages: l, passage: l[0] })
  const joursEffectifs = c.jours?.length ? c.jours : ORDRE.filter((j) => !repos.includes(j))
  const [quantiteVersets, setQuantiteVersets] = useState(c.quantite?.unite === 'verset')

  const listePassages = (l: Passage[], maj: (l: Passage[]) => void, libelleAjout: string, defaut: Passage) => (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {l.map((p, k) => (
        <div key={k} style={{ padding: '12px 0', borderTop: k ? '1px solid var(--sable)' : 'none' }}>
          {l.length > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="discret" style={{ fontSize: 12.5 }}>Passage {k + 1}</span>
              <button type="button" onClick={() => maj(l.filter((_, i) => i !== k))} style={{ ...lienDiscret, padding: 0, fontSize: 12.5, color: '#B3261E', fontWeight: 400 }}>Retirer</button>
            </div>
          )}
          <EditeurPassage valeur={p} onChange={(np) => maj(l.map((x, i) => (i === k ? np : x)))} />
        </div>
      ))}
      <button type="button" onClick={() => maj([...l, defaut])} style={lienDiscret}>+ {libelleAjout}</button>
    </div>
  )

  return (
    <Feuille titre={nouvelle ? 'Nouvelle tâche' : 'Modifier la tâche'} onFermer={onFermer}
      pied={
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {!nouvelle && <button type="button" onClick={onSupprimer} style={{ ...lienDiscret, color: '#B3261E', fontWeight: 400 }}>Supprimer</button>}
          <button type="button" className="bouton" style={{ flex: 1, height: 50 }} disabled={joursEffectifs.length === 0} onClick={() => onEnregistrer(c)}>Enregistrer</button>
        </div>
      }>
      <Rubrique titre="Catégorie">
        <div style={{ position: 'relative' }}>
          <span aria-hidden="true" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', width: 10, height: 10, borderRadius: 5, background: (categories.find((k) => k.cle === c.cat) ?? categories[0]).couleur, pointerEvents: 'none' }} />
          <select aria-label="Catégorie" value={c.cat} onChange={(e) => { if (e.target.value !== c.cat) setC({ ...consigneVierge(e.target.value), id: c.id, jours: c.jours, joursLibres: c.joursLibres }) }}
            style={{ width: '100%', height: 48, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 40px 0 34px', font: '16px var(--texte)', color: 'var(--encre)', appearance: 'none', WebkitAppearance: 'none' }}>
            {categories.map((k) => <option key={k.cle} value={k.cle}>{k.nom}</option>)}
          </select>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--encre-douce)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}><path d="M6 9l6 6 6-6" /></svg>
        </div>
      </Rubrique>

      {c.cat === 'revision' && (
        <>
          <Rubrique titre="Mes acquis à réviser" aide="Tes révisions seront automatiquement réparties sur les jours sélectionnés.">
            <Segments etiquette="Acquis à réviser" valeur={c.acquisAuto ? 'auto' : 'liste'} options={[['auto', 'Mes acquis de Mon Coran'], ['liste', 'Une sélection']]}
              onChange={(v) => change(v === 'auto' ? { acquisAuto: true } : { acquisAuto: false, acquis: c.acquis?.length ? c.acquis : [{ type: 'pages', de: 582, a: 604 }] })} />
            {c.acquisAuto
              ? <p style={{ margin: '10px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>{(() => { const n = memorise(statistiques(progressionActuelle().memo).global); return n > 0 ? `${arrondiPages(n)} pages mémorisées dans Mon Coran. Elles sont reprises à chaque actualisation : tes nouveaux acquis s’y ajoutent automatiquement.` : 'Aucun acquis n’est encore renseigné dans Mon Coran : renseigne-les d’abord, ou choisis « Une sélection ».' })()}</p>
              : <div style={{ marginTop: 12 }}>{listePassages(c.acquis ?? [], (l) => change({ acquis: l }), 'Ajouter un passage', { type: 'pages', de: 1, a: 21 })}</div>}
          </Rubrique>
        </>
      )}

      {c.cat === 'apprentissage' && c.passage && (
        <>
          <Rubrique titre="Sens d’apprentissage">
            <Segments etiquette="Sens d’apprentissage" valeur={c.sens ?? 'croissant'} options={[['croissant', 'Al-Fatiha → An-Nas'], ['decroissant', 'An-Nas → Al-Fatiha']]}
              onChange={(v) => { const sens = v as 'croissant' | 'decroissant'; change({ sens, passage: finSelonSens(c.passage!, sens) }) }} />
          </Rubrique>
          <Rubrique titre="Point de départ">
            <EditeurPassage debutSeulement valeur={c.passage} onChange={(p) => change({ passage: finSelonSens(p, c.sens ?? 'croissant') })} />
          </Rubrique>
          <Rubrique titre="Passages déjà mémorisés" aide="D’après Mon Coran, au verset près. Si un passage connu se trouve sur ton parcours, tu passes directement au suivant.">
            <Segments etiquette="Passages déjà mémorisés" valeur={c.ignorerAcquis ? 'inclure' : 'sauter'} options={[['sauter', 'Les sauter'], ['inclure', 'Les apprendre aussi']]}
              onChange={(v) => change({ ignorerAcquis: v === 'inclure' })} />
            {!c.ignorerAcquis && (
              <div style={{ marginTop: 12 }}>
                <p className="discret" style={{ margin: '0 0 6px', fontSize: 13 }}>Passages connus à réapprendre malgré tout (facultatif) :</p>
                {listePassages(c.reapprendre ?? [], (l) => change({ reapprendre: l.length ? l : undefined }), 'Ajouter un passage à réapprendre', { type: 'versets', de: { s: 78, a: 1 }, a: { s: 78, a: 40 } })}
              </div>
            )}
          </Rubrique>
          <Rubrique titre="Chaque jour">
            <Segments etiquette="Quantité par jour" valeur={quantiteVersets ? 'v' : c.quantite?.valeur === 0.5 ? '0.5' : c.quantite?.valeur === 1 ? '1' : c.quantite?.valeur === 2 ? '2' : null}
              options={[['0.5', '½ page'], ['1', '1 page'], ['2', '2 pages'], ['v', 'Versets']]}
              onChange={(v) => { if (v === 'v') { setQuantiteVersets(true); change({ quantite: { valeur: c.quantite?.unite === 'verset' ? c.quantite.valeur : 5, unite: 'verset' } }) } else { setQuantiteVersets(false); change({ quantite: { valeur: Number(v), unite: 'page' } }) } }} />
            {quantiteVersets && <div style={{ marginTop: 12 }}><Compteur etiquette="versets par jour" valeur={c.quantite?.valeur ?? 5} min={1} max={50} apres="versets" onChange={(v) => change({ quantite: { valeur: v, unite: 'verset' } })} /></div>}
          </Rubrique>
        </>
      )}

      {c.cat === 'jadid' && (
        <Rubrique titre="À revoir chaque jour">
          <Segments etiquette="Source du jadid" valeur={c.passage ? 'fixe' : 'recent'} options={[['recent', 'Mes derniers jours'], ['fixe', 'Un passage fixe']]}
            onChange={(v) => change(v === 'fixe' ? { passage: { type: 'pages', de: 562, a: 564 } } : { passage: undefined, passages: undefined })} />
          {!c.passage ? (
            <div style={{ marginTop: 14 }}>
              <Compteur etiquette="jours" valeur={c.derniersJours ?? 5} min={1} max={14} avant="les" apres="derniers jours" onChange={(v) => change({ derniersJours: v })} />
              {!aApprentissage && <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#8A4B20' }}>Ajoute aussi une tâche d’apprentissage pour que ce calcul fonctionne.</p>}
            </div>
          ) : (
            <div style={{ marginTop: 12 }}><EditeurPassage valeur={c.passage} onChange={(p) => change({ passage: p })} /></div>
          )}
        </Rubrique>
      )}

      {AUTRES(c.cat) && (
        <>
          <Rubrique titre="Passages">{listePassages(passages, setPassages, 'Ajouter un autre passage', { type: 'pages', de: 1, a: 5 })}</Rubrique>
          <Rubrique titre="Fréquence">
            <div role="radiogroup" aria-label="Fréquence" style={{ display: 'flex', flexDirection: 'column' }}>
              {([['quotidien', undefined, 'Le même passage chaque jour'], ['repartir', 'semaine', 'Réparti sur la semaine'], ['repartir', 'periode', 'Une seule fois sur toute la période']] as const).map(([m, po, l]) => {
                const actif = c.mode === m && (m === 'quotidien' || (c.portee ?? 'semaine') === po)
                return (
                  <button key={l} type="button" role="radio" aria-checked={actif} onClick={() => change({ mode: m, portee: po })}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, border: 0, background: 'none', padding: '9px 0', fontSize: 15, color: 'var(--encre)', textAlign: 'left' }}>
                    <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: 10, border: `1.5px solid ${actif ? 'var(--bordeaux)' : '#C9B49E'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {actif && <span style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--bordeaux)' }} />}
                    </span>{l}
                  </button>
                )
              })}
            </div>
          </Rubrique>
        </>
      )}

      <Rubrique titre="Jours concernés">
        <CerclesJours etiquette="Jours concernés" valeur={joursEffectifs} onChange={(j) => change({ jours: j, joursLibres: true })} />
      </Rubrique>
    </Feuille>
  )
}

/* ---------- Panneau des catégories ---------- */

function FeuilleCategories({ categories, consignes, onChange, onFermer }: { categories: Categorie[]; consignes: Consigne[]; onChange: (c: Categorie[], supprimee?: string) => void; onFermer: () => void }) {
  const [couleurOuverte, setCouleurOuverte] = useState<string | null>(null)
  const ajouter = () => {
    const cle = 'perso-' + Date.now().toString(36)
    const couleur = PALETTE.find((x) => !categories.some((k) => k.couleur === x)) ?? PALETTE[0]
    onChange([...categories, { cle, nom: 'Nouvelle catégorie', couleur, perso: true }])
    setCouleurOuverte(cle)
  }
  return (
    <Feuille titre="Mes catégories" onFermer={onFermer}>
      <p className="discret" style={{ margin: '0 0 6px', fontSize: 13 }}>Touche un nom pour le modifier, ou une pastille pour changer la couleur.</p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {categories.map((k) => {
          const utilisee = consignes.filter((c) => c.cat === k.cle).length
          return (
            <li key={k.cle} style={{ padding: '10px 0', borderBottom: '1px solid var(--sable)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button type="button" aria-label={`Couleur de ${k.nom}`} aria-expanded={couleurOuverte === k.cle} onClick={() => setCouleurOuverte(couleurOuverte === k.cle ? null : k.cle)}
                  style={{ width: 28, height: 28, borderRadius: 14, border: 0, background: k.couleur, flexShrink: 0, boxShadow: couleurOuverte === k.cle ? '0 0 0 2px var(--beige), 0 0 0 3px var(--encre)' : 'none' }} />
                <input aria-label="Nom de la catégorie" value={k.nom} maxLength={24} onChange={(e) => onChange(categories.map((x) => (x.cle === k.cle ? { ...x, nom: e.target.value } : x)))}
                  style={{ flex: 1, minWidth: 0, height: 40, border: 0, borderBottom: '1px solid transparent', background: 'none', font: '600 19px var(--titre)', color: 'var(--encre)', padding: 0, borderRadius: 0 }}
                  onFocus={(e) => { e.currentTarget.style.borderBottomColor = 'var(--sable-fonce)' }} onBlur={(e) => { e.currentTarget.style.borderBottomColor = 'transparent' }} />
                {k.perso && (
                  <button type="button" onClick={() => onChange(categories.filter((x) => x.cle !== k.cle), k.cle)} style={{ ...lienDiscret, padding: 0, fontSize: 12.5, color: '#B3261E', fontWeight: 400 }}>
                    Supprimer{utilisee ? ` (${utilisee} tâche${utilisee > 1 ? 's' : ''})` : ''}
                  </button>
                )}
              </div>
              {couleurOuverte === k.cle && <div style={{ marginTop: 12, paddingLeft: 40 }}><Palette valeur={k.couleur} onChange={(x) => onChange(categories.map((y) => (y.cle === k.cle ? { ...y, couleur: x } : y)))} /></div>}
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={ajouter} style={{ ...lienDiscret, marginTop: 8 }}>+ Nouvelle catégorie</button>
    </Feuille>
  )
}

/* ---------- Page ---------- */

export default function EditeurManuel() {
  const naviguer = useNavigate()
  const [b, setB] = useState<Brouillon>(brouillonInitial)
  const { parametres: par, consignes, categories } = b
  const [tacheOuverte, setTacheOuverte] = useState<{ c: Consigne; nouvelle: boolean } | null>(null)
  const [categoriesOuvertes, setCategoriesOuvertes] = useState(false)
  const [alerte, setAlerte] = useState<string | null>(null)
  const [etape, setEtape] = useState<'travail' | 'apercu'>('travail')

  const generees = useMemo(() => generer(par, consignes, contexteEleve()), [par, consignes])
  const [taches, setTaches] = useState<Tache[]>(generees)
  const [ajuste, setAjuste] = useState(false)
  useEffect(() => { setTaches(generees); setAjuste(false) }, [generees])
  const [menu, setMenu] = useState<string | null>(null)
  const [semaine, setSemaine] = useState(0)
  const fermerTache = useMemo(() => () => setTacheOuverte(null), [])
  const fermerCategories = useMemo(() => () => setCategoriesOuvertes(false), [])

  const setPar = (m: Partial<Parametres>) => setB({ ...b, parametres: { ...par, ...m } })
  const dates = joursEntre(par.debut, par.fin)
  const lundis = [...new Set(dates.map(lundiDe))]
  const lundi = lundis[Math.min(semaine, lundis.length - 1)] ?? lundiDe(par.debut)
  const periodeOk = par.debut <= par.fin && dates.length <= 120

  const enregistrerTache = (c: Consigne) => {
    const existe = consignes.some((x) => x.id === c.id)
    setB({ ...b, consignes: existe ? consignes.map((x) => (x.id === c.id ? c : x)) : [...consignes, c] })
    setTacheOuverte(null)
  }
  const valider = () => {
    const alt = altCourant()
    if (alt) {
      enregistrerAlternatif(alt, { parametres: par, consignes, categories, taches, source: 'manuel', retirees: retireesApresAjustement(generees, taches) })
      naviguer('/eleve/coran', { state: { message: `« ${nomAlternatif(alt)} » est enregistré. Ton programme habituel reste inchangé.` } })
      return
    }
    enregistrerProgramme({ parametres: par, consignes, categories, taches, source: 'manuel', retirees: retireesApresAjustement(generees, taches) })
    naviguer('/eleve/coran', { state: { message: 'Ton programme est enregistré. Il apparaît aussi dans ton suivi du jour.' } })
  }
  const categorie = (cle: string) => categories.find((k) => k.cle === cle) ?? { cle, nom: cle, couleur: '#7A6456' }
  const champDate = { width: '100%', border: 0, borderBottom: '1px solid var(--sable-fonce)', background: 'none', padding: '6px 0 8px', font: '600 20px var(--titre)', color: 'var(--encre)', borderRadius: 0, minWidth: 0 } as const

  /* ----- Étape 2 : aperçu ----- */
  if (etape === 'apercu') {
    return (
      <div className="ecran">
        <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" aria-label="Revenir à mon travail" onClick={() => setEtape('travail')} style={{ ...boutonIcone, marginLeft: -12, color: 'var(--encre)' }}><Retour /></button>
          <p style={sousTitre}>Étape 2 sur 2</p>
        </header>
        <h1 className="titre-page" style={{ fontSize: 30 }}>Aperçu de mon programme</h1>
        <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Du {dateAbregee(par.debut)} au {dateAbregee(par.fin)} · {taches.length} tâche{taches.length > 1 ? 's' : ''}. Touche une tâche pour la déplacer ou la retirer.</p>
        {ajuste && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#8A4B20' }}>Tu as ajusté certains jours. Revenir modifier ton travail recalculera l’aperçu.</p>}

        {lundis.length > 1 && (
          <div role="tablist" aria-label="Semaines" style={{ display: 'flex', gap: 20, overflowX: 'auto', marginTop: 16, borderBottom: '1px solid var(--sable)', scrollbarWidth: 'none' }}>
            {lundis.map((l, i) => (
              <button key={l} type="button" role="tab" aria-selected={i === semaine} onClick={() => setSemaine(i)}
                style={{ flexShrink: 0, border: 0, background: 'none', padding: '8px 0 10px', fontSize: 14, fontWeight: i === semaine ? 700 : 400, color: i === semaine ? 'var(--bordeaux)' : 'var(--discret)', borderBottom: `2px solid ${i === semaine ? 'var(--bordeaux)' : 'transparent'}`, marginBottom: -1 }}>
                Semaine {i + 1}
              </button>
            ))}
          </div>
        )}

        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {dates.filter((d) => lundiDe(d) === lundi).map((d) => {
            const duJour = taches.filter((t) => t.date === d)
            const repos = par.repos.includes(jourSemaine(d))
            return (
              <div key={d}>
                <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, color: repos ? '#A08A78' : 'var(--encre-douce)' }}>{dateLongue(d)}</p>
                {duJour.length === 0 ? (
                  <p className="discret" style={{ margin: '4px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17 }}>{repos ? 'Jour de repos' : 'Rien de prévu'}</p>
                ) : (
                  <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {duJour.map((t) => (
                      <div key={t.id}>
                        <button type="button" onClick={() => setMenu(menu === t.id ? null : t.id)} aria-expanded={menu === t.id} style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer' }}>
                          <CarteTache t={t} p={{ ...programmeActuel(), categories }} />
                        </button>
                        {menu === t.id && (
                          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', padding: '8px 2px 2px', animation: 'apparition 180ms ease-out' }}>
                            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>Déplacer au
                              <select value={t.date} onChange={(e) => { setTaches(taches.map((x) => (x.id === t.id ? { ...x, date: e.target.value, manuel: true } : x)).sort((x, y) => x.date.localeCompare(y.date))); setAjuste(true); setMenu(null) }}
                                style={{ height: 34, borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', font: '16px var(--texte)', maxWidth: 190 }}>
                                {dates.map((x) => <option key={x} value={x}>{JOURS[jourSemaine(x)]} {x.slice(8)}/{x.slice(5, 7)}</option>)}
                              </select>
                            </label>
                            <button type="button" onClick={() => { setTaches(taches.filter((x) => x.id !== t.id)); setAjuste(true); setMenu(null) }} style={{ ...lienDiscret, padding: 0, color: '#B3261E', fontWeight: 400, fontSize: 13 }}>Retirer ce jour</button>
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

        <div style={{ marginTop: 28 }}>
          <button type="button" className="bouton large" disabled={taches.length === 0} onClick={valider}>Valider mon programme</button>
          <button type="button" onClick={() => setEtape('travail')} style={{ ...lienDiscret, display: 'block', margin: '10px auto 0', fontWeight: 400, color: 'var(--encre-douce)' }}>Revenir modifier mon travail</button>
          <p className="discret" style={{ margin: '6px 0 0', textAlign: 'center', fontSize: 12 }}>Il remplacera ton programme actuel et sera relié à ton suivi quotidien.</p>
        </div>
      </div>
    )
  }

  /* ----- Étape 1 : mon travail ----- */
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to="/eleve/coran" aria-label="Retour" style={{ ...boutonIcone, marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p style={sousTitre}>Étape 1 sur 2</p>
      </header>
      <h1 className="titre-page" style={{ fontSize: 30 }}>{altCourant() ? nomAlternatif(altCourant()) ?? 'Programme alternatif' : 'Créer mon programme'}</h1>

      <section aria-label="Période et repos" style={{ marginTop: 22, padding: '16px 18px 18px', borderRadius: 16, background: BEIGE_SOUTENU }}>
        <p style={sousTitre}>Période</p>
        <div style={{ marginTop: 6, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'end', gap: 14 }}>
          <label style={{ minWidth: 0 }}><span className="discret" style={{ fontSize: 12 }}>Du</span>
            <input type="date" value={par.debut} onChange={(e) => e.target.value && setPar({ debut: e.target.value, fin: e.target.value > par.fin ? ajouterJours(e.target.value, 6) : par.fin })} style={champDate} />
          </label>
          <span aria-hidden="true" style={{ paddingBottom: 10, color: 'var(--discret)' }}>→</span>
          <label style={{ minWidth: 0 }}><span className="discret" style={{ fontSize: 12 }}>Au</span>
            <input type="date" value={par.fin} min={par.debut} onChange={(e) => e.target.value && setPar({ fin: e.target.value })} style={champDate} />
          </label>
        </div>
        {!periodeOk && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#B3261E' }}>Choisis une fin après le début, sur quatre mois au plus.</p>}

        <p style={{ ...sousTitre, marginTop: 20 }}>Jours de repos</p>
        <div style={{ marginTop: 10 }}>
          <CerclesJours etiquette="Jours de repos" valeur={par.repos} onChange={(j) => {
            if (j.length > 2) { setAlerte('Deux jours de repos au maximum par semaine.'); return }
            setAlerte(null); setPar({ repos: j })
          }} />
        </div>
        <p role={alerte ? 'alert' : undefined} style={{ margin: '8px 0 0', fontSize: 12.5, minHeight: 18, color: alerte ? '#B3261E' : 'var(--bordeaux)' }}>{alerte ?? (par.repos.length ? '' : 'Sélectionne tes jours de repos.')}</p>
      </section>

      <section aria-label="Mon travail" style={{ marginTop: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="titre-section" style={{ fontSize: 24 }}>Mon travail</h2>
          <button type="button" aria-label="Personnaliser les catégories" onClick={() => setCategoriesOuvertes(true)} style={{ ...boutonIcone, marginRight: -10 }}><IconeReglages /></button>
        </div>

        <p className="discret" style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>Ajoute une tâche pour chaque catégorie de travail : révision, apprentissage, tilawah…</p>
        {consignes.length === 0 ? null : (
          <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
            {consignes.map((c) => {
              const k = categorie(c.cat)
              const r = resumeCompact(c, par.repos)
              return (
                <li key={c.id} style={{ borderBottom: '1px solid var(--sable)' }}>
                  <button type="button" onClick={() => setTacheOuverte({ c, nouvelle: false })} aria-label={`Modifier : ${k.nom}, ${r.passage}`}
                    style={{ width: '100%', display: 'flex', alignItems: 'stretch', gap: 14, border: 0, background: 'none', padding: '14px 0', textAlign: 'left', color: 'var(--encre)' }}>
                    <span aria-hidden="true" style={{ width: 2, borderRadius: 1, background: k.couleur, flexShrink: 0 }} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 11, letterSpacing: '0.13em', textTransform: 'uppercase', fontWeight: 700, color: k.couleur }}>{k.nom}</span>
                      <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600, lineHeight: 1.2 }}>{r.passage}</span>
                      <span className="discret" style={{ display: 'block', marginTop: 2, fontSize: 13 }}>{r.jours}</span>
                    </span>
                    <span style={{ alignSelf: 'center', color: 'var(--discret)' }}><IconeCrayon /></span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <button type="button" onClick={() => setTacheOuverte({ c: consigneVierge('revision'), nouvelle: true })} style={{ ...lienDiscret, marginTop: 6 }}>+ Ajouter une tâche</button>
      </section>

      <div style={{ marginTop: 30 }}>
        <button type="button" className="bouton large" disabled={!periodeOk || consignes.length === 0 || par.repos.length === 0} style={{ opacity: !periodeOk || consignes.length === 0 || par.repos.length === 0 ? 0.45 : 1 }}
          onClick={() => { setSemaine(0); setEtape('apercu'); window.scrollTo({ top: 0 }) }}>Générer mon programme</button>
        {(consignes.length === 0 || par.repos.length === 0) && <p className="discret" style={{ margin: '8px 0 0', textAlign: 'center', fontSize: 12 }}>{par.repos.length === 0 ? 'Sélectionne tes jours de repos pour générer ton programme.' : 'Ajoute au moins une tâche pour générer ton programme.'}</p>}
      </div>

      {tacheOuverte && (
        <FeuilleTache initiale={tacheOuverte.c} nouvelle={tacheOuverte.nouvelle} categories={categories} repos={par.repos}
          aApprentissage={consignes.some((x) => x.cat === 'apprentissage')}
          onEnregistrer={enregistrerTache}
          onSupprimer={() => { setB({ ...b, consignes: consignes.filter((x) => x.id !== tacheOuverte.c.id) }); setTacheOuverte(null) }}
          onFermer={fermerTache} />
      )}
      {categoriesOuvertes && (
        <FeuilleCategories categories={categories} consignes={consignes} onFermer={fermerCategories}
          onChange={(cats, supprimee) => setB({ ...b, categories: cats, consignes: supprimee ? consignes.filter((c) => c.cat !== supprimee) : consignes })} />
      )}
    </div>
  )
}
