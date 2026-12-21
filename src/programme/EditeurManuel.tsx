// Création manuelle du programme, en deux temps :
// 1. une page épurée (période, jours de repos, « Mon travail ») où chaque tâche s'ajoute ou se modifie dans un panneau
//    qui remonte du bas de l'écran ; les catégories se personnalisent depuis l'icône de réglages ;
// 2. un aperçu complet de la période, où l'on vérifie, corrige (déplacer, retirer) puis valide.
// Toutes les règles de calcul restent celles du moteur.

import { useCategoriesPeda } from '../pedagogie/categories'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { JUZ_NOMS } from '../donnees/noms'
import { EditeurPassage, Palette } from './Champs'
import { CATEGORIES_BASE, JOURS, JOURS_COURTS, PALETTE, ajouterJours, aujourdhuiIso, dateAbregee, dateLongue, generer, joursEntre, joursTravail, jourSemaine, libelleLibre, libellePagesLivre, libellePassage, lundiDe, nbVersets, nomSourate,
  nouvelId, pagesDe, pagesDesVersets, travailLibreParJour, versetsRevision, pagesJuz, premierVersetPage, type Categorie, type Consigne, type Parametres, type Passage, type Tache, type TravailLibre } from './moteur'
import { ChoixSupport } from './supports'
import { enregistrerProgramme, jadidSansApprentissage, programmeActuel } from './store'
import { contexteEleve, validationSuivi } from './contexte'
import { actualiserProgramme, retireesApresAjustement } from './reajuster'
import { arrondiPages, memorise, refVerset, statistiques, versetsAConsolider } from '../progression/calcul'
import { progressionActuelle } from '../progression/store'
import { CarteTache, TEXTE_JADID_VIDE } from './VueProgramme'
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
/** Catégories principales, liées au travail du Coran, proposées d'emblée. */
const PRINCIPALES = ['revision', 'apprentissage', 'jadid', 'tilawah', 'recuperation']
/** Catégories coraniques (calculées sur le Moushaf) : toutes les autres sont des travaux hors Coran. */
const CORAN = [...PRINCIPALES, 'lecture']
export const estHorsCoran = (cle: string) => !CORAN.includes(cle)
/** Un parcours d'apprentissage va du point de départ jusqu'au bout du Coran, dans le sens choisi. */
function finSelonSens(p: Passage, sens: 'croissant' | 'decroissant'): Passage {
  if (sens === 'decroissant') return p.type === 'pages' ? { type: 'versets', de: premierVersetPage(p.de), a: { s: 1, a: 7 } } : { ...p, a: { s: 1, a: 7 } }
  return p.type === 'pages' ? { ...p, a: 604 } : { ...p, a: { s: 114, a: 6 } }
}
/** Départ proposé selon le sens : An-Nas en remontant, Al-Baqara en avançant (les acquis sont sautés ensuite). */
const DEPART: Record<'croissant' | 'decroissant', { s: number; a: number }> = { croissant: { s: 2, a: 1 }, decroissant: { s: 114, a: 1 } }

function consigneVierge(cat: string): Consigne {
  const base = { id: nouvelId('c'), cat, mode: 'repartir' as const }
  if (cat === 'revision') return { ...base, acquis: [], acquisAuto: true }
  if (cat === 'apprentissage') return { ...base, sens: 'decroissant', passage: { type: 'versets', de: DEPART.decroissant, a: { s: 1, a: 7 } }, quantite: { valeur: 0.5, unite: 'page' } }
  if (cat === 'jadid') return { ...base, mode: 'quotidien', derniersJours: 5 }
  if (cat === 'recuperation') return { ...base, portee: 'semaine', acquisAuto: true, passages: [] }
  if (cat === 'nourania') return { ...base, mode: 'quotidien', libre: { repartition: 'auto', parJour: 2, repeter: 1 } }
  if (estHorsCoran(cat)) return { ...base, mode: 'quotidien', libre: { repartition: 'chaque' } }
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
  if (c.cat === 'revision') passage = (c.acquisAuto ? 'Mes acquis de Mon Coran' : (c.acquis ?? []).map(nomPassage).join(' + ')) + (c.sourates ? ' · sourates entières' : '')
  else if (c.libre) {
    const l = c.libre, t = libelleLibre({ ...l, livre: l.livre ? [l.livre.de, l.livre.a] : undefined, support: undefined })
    passage = l.repartition === 'chaque' ? t.titre : [l.repartition === 'manuel' ? [...new Set(ORDRE.filter((j) => (c.jours?.length ? c.jours : ORDRE.filter((x) => !repos.includes(x))).includes(j) && pagesValides(l.plan?.[j])).map((j) => libellePagesLivre([l.plan![j].de, l.plan![j].a])))].join(', ') || 'Pages à choisir'
      : l.livre && l.livre.a >= l.livre.de ? libellePagesLivre([l.livre.de, l.livre.a]) : '', l.lecon?.trim() && (/^\d+$/.test(l.lecon.trim()) ? `leçon ${l.lecon.trim()}` : l.lecon.trim())].filter(Boolean).join(' · ')
    if (l.repartition === 'auto') jt += ` · ${l.parJour ?? 1} page${(l.parJour ?? 1) > 1 ? 's' : ''} par jour`
    else if (l.repartition === 'manuel') jt += ' · pages choisies jour par jour'
    if (l.support) jt += ' · avec support'
  }
  else if (c.cat === 'recuperation' && c.acquisAuto) passage = 'Mes passages à consolider'
  else if (c.cat === 'apprentissage' && c.passage) {
    const d = c.passage.type === 'pages' ? `Page ${c.passage.de}` : c.passage.de.a > 1 ? `${nomSourate(c.passage.de.s)}, verset ${c.passage.de.a}` : nomSourate(c.passage.de.s)
    passage = `${d} · ${c.sens === 'decroissant' ? 'en remontant' : 'en avançant'} · ${quantiteTexte(c.quantite)}`
  } else if (c.cat === 'jadid' && !c.passage) passage = `Mes ${c.derniersJours ?? 5} derniers jours d’apprentissage`
  else {
    passage = passagesDe(c).map(nomPassage).join(' + ')
    if (AUTRES(c.cat)) jt += c.mode === 'quotidien' ? ' · le même passage' : c.portee === 'periode' ? ' · une fois sur la période' : ' · répartie sur la semaine'
  }
  return { passage, jours: jt }
}

/** Pourquoi une tâche ne produit rien sur la période : affiché, jamais passé sous silence. */
function aucuneTache(c: Consigne): string {
  if (c.cat === 'apprentissage') return 'Aucune portion : tout est déjà mémorisé à partir de ce départ, dans ce sens.'
  if (c.cat === 'revision') return 'Aucune révision : aucun acquis à réviser.'
  if (c.cat === 'jadid') return 'Aucun jadid : il faut d’abord un apprentissage.'
  if (c.cat === 'recuperation' && c.acquisAuto) return 'Aucune récupération : aucun passage « à consolider » dans Mon Coran.'
  if (c.libre) return 'Aucune tâche : vérifie les pages et les jours choisis.'
  return 'Aucune tâche sur cette période.'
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

/** Paramètres secondaires, repliés par défaut. */
function PlusOptions({ children }: { children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <section style={{ marginTop: 22 }}>
      <button type="button" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)} style={{ ...lienDiscret, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--encre-douce)' }}>
        Plus d’options
        <svg width="14" height="14" viewBox="0 0 24 24" {...trait} style={{ transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 160ms' }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {ouvert && <div style={{ animation: 'apparition 180ms ease-out' }}>{children}</div>}
    </section>
  )
}

/** Choix visuel entre deux options, avec une ligne d'explication chacune. */
function DeuxChoix<T extends string>({ valeur, options, onChange, etiquette }: { valeur: T; options: [T, string, string][]; onChange: (v: T) => void; etiquette: string }) {
  return (
    <div role="radiogroup" aria-label={etiquette} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      {options.map(([v, titre, sous]) => {
        const actif = v === valeur
        return (
          <button key={v} type="button" role="radio" aria-checked={actif} onClick={() => onChange(v)}
            style={{ textAlign: 'left', padding: '12px 12px 11px', borderRadius: 12, border: `1.5px solid ${actif ? 'var(--bordeaux)' : 'rgba(110,38,51,0.16)'}`, background: actif ? 'var(--beige-clair)' : 'transparent', color: 'var(--encre)' }}>
            <span style={{ display: 'block', fontWeight: 700, fontSize: 14, color: actif ? 'var(--bordeaux)' : 'var(--encre)' }}>{titre}</span>
            <span className="discret" style={{ display: 'block', marginTop: 3, fontSize: 12.5, lineHeight: 1.35 }}>{sous}</span>
          </button>
        )
      })}
    </div>
  )
}

const DESCRIPTIONS: Record<string, string> = {
  apprentissage: 'Apprendre de nouveaux passages',
  revision: 'Revoir ce que je connais déjà',
  jadid: 'Consolider ce que je viens d’apprendre',
  recuperation: 'Reprendre un passage oublié ou fragile',
  tilawah: 'Réciter ou lire régulièrement',
  lecture: 'Lire un passage',
}

const PROPOSEES: [string, string, string][] = [
  ['nourania', 'Nourania', 'Ton livre de Nourania, leçon par leçon'],
  ['exercice', 'Exercice pratique', 'Des pages, une leçon, une durée ou une consigne'],
]
const DESCRIPTION_LIBRE = 'Mon activité personnelle'

function FeuilleChoixCategorie({ categories, onChoisir, onFermer }: { categories: Categorie[]; onChoisir: (cle: string, nouvelle?: Categorie) => void; onFermer: () => void }) {
  // D'emblée : les catégories du Coran, puis celles que l'élève a déjà ajoutées. Le reste se découvre avec « + Ajouter une catégorie ».
  const [etape, setEtape] = useState<'liste' | 'ajout' | 'creer'>('liste')
  const [nom, setNom] = useState('')
  const [couleur, setCouleur] = useState(() => PALETTE.find((x) => !categories.some((k) => k.couleur === x)) ?? PALETTE[6])
  const peda = useCategoriesPeda()
  const principales = PRINCIPALES.map((cle) => categories.find((k) => k.cle === cle) ?? CATEGORIES_BASE.find((k) => k.cle === cle)!).filter(Boolean)
  const miennes = categories.filter((k) => estHorsCoran(k.cle))
  const proposees = PROPOSEES.filter(([cle]) => !miennes.some((k) => k.cle === cle))
  const ligne = (k: Categorie, description?: string, nouvelle?: boolean) => (
    <li key={k.cle}>
      <button type="button" onClick={() => onChoisir(k.cle, nouvelle ? k : undefined)} className="ligne-categorie">
        <span aria-hidden="true" style={{ width: 3, borderRadius: 2, background: k.couleur, flexShrink: 0 }} />
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{k.nom}</span>
          {description && <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 2 }}>{description}</span>}
        </span>
      </button>
    </li>
  )
  const retour = <button type="button" onClick={() => setEtape(etape === 'creer' && proposees.length ? 'ajout' : 'liste')} style={{ ...lienDiscret, fontWeight: 400, color: 'var(--encre-douce)', marginTop: 10 }}>Retour</button>
  const existante = categories.find((k) => k.nom.trim().toLowerCase() === nom.trim().toLowerCase())

  if (etape === 'creer') return (
    <Feuille titre="Ma catégorie" onFermer={onFermer}>
      <form onSubmit={(e) => {
        e.preventDefault()
        if (!nom.trim()) return
        if (existante) { onChoisir(existante.cle); return }
        onChoisir('perso-' + Date.now().toString(36), { cle: 'perso-' + Date.now().toString(36), nom: nom.trim(), couleur, perso: true })
      }}>
        <Rubrique titre="Nom">
          <input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={24} autoFocus aria-label="Nom de la catégorie" placeholder="Lecture, Prononciation, Tajwid…"
            style={{ width: '100%', height: 44, border: 0, borderBottom: '1px solid var(--sable-fonce)', background: 'none', font: '600 21px var(--titre)', color: 'var(--encre)', padding: 0, borderRadius: 0 }} />
          {existante && <p className="discret" style={{ margin: '8px 0 0', fontSize: 12.5 }}>Tu as déjà cette catégorie : elle sera reprise.</p>}
        </Rubrique>
        {!existante && <Rubrique titre="Couleur"><Palette valeur={couleur} onChange={setCouleur} /></Rubrique>}
        <button type="submit" className="bouton" disabled={!nom.trim()} style={{ width: '100%', height: 50, marginTop: 26 }}>Continuer</button>
        {retour}
      </form>
    </Feuille>
  )

  if (etape === 'ajout') return (
    <Feuille titre="Ajouter une catégorie" onFermer={onFermer}>
      <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }}>
        {proposees.map(([cle, n, d]) => ligne({ cle, nom: n, couleur: peda.find((x) => x.cle === cle)?.couleur ?? '#4F6B5E', perso: true }, d, true))}
        <li>
          <button type="button" onClick={() => setEtape('creer')} className="ligne-categorie">
            <span aria-hidden="true" className="ligne-categorie-plus">+</span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>Créer ma propre catégorie</span>
              <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 2 }}>Lecture, prononciation, tajwid ou toute autre activité</span>
            </span>
          </button>
        </li>
      </ul>
      {retour}
    </Feuille>
  )

  return (
    <Feuille titre="Que veux-tu ajouter ?" onFermer={onFermer}>
      <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }}>
        {principales.map((k) => ligne(k, DESCRIPTIONS[k.cle]))}
        {miennes.map((k) => ligne(k, PROPOSEES.find(([c]) => c === k.cle)?.[2] ?? DESCRIPTION_LIBRE))}
      </ul>
      <button type="button" onClick={() => setEtape(proposees.length ? 'ajout' : 'creer')} style={{ ...lienDiscret, marginTop: 8 }}>+ Ajouter une catégorie</button>
    </Feuille>
  )
}

/* ---------- Travail hors Coran (Nourania, exercice pratique, catégories personnelles) ---------- */

/** Deux champs de pages du livre (« de… à… »), indépendants des pages du Moushaf. */
function ChampPages({ valeur, onChange, etiquette }: { valeur?: { de: number; a: number }; onChange: (v: { de: number; a: number }) => void; etiquette: string }) {
  const n = (x: string) => Math.max(0, Math.min(9999, parseInt(x, 10) || 0))
  const style = { width: '100%', minWidth: 0, border: 0, borderBottom: '1px solid var(--sable-fonce)', background: 'none', padding: '6px 0 8px', font: '600 21px var(--titre)', color: 'var(--encre)', borderRadius: 0 } as const
  return (
    <div role="group" aria-label={etiquette} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'end', gap: 14 }}>
      <label style={{ minWidth: 0 }}><span className="discret" style={{ fontSize: 12 }}>De la page</span>
        <input type="number" inputMode="numeric" min={1} value={valeur?.de || ''} placeholder="5" onChange={(e) => onChange({ de: n(e.target.value), a: valeur?.a ?? 0 })} style={style} />
      </label>
      <span aria-hidden="true" style={{ paddingBottom: 10, color: 'var(--discret)' }}>→</span>
      <label style={{ minWidth: 0 }}><span className="discret" style={{ fontSize: 12 }}>À la page</span>
        <input type="number" inputMode="numeric" min={valeur?.de || 1} value={valeur?.a || ''} placeholder="14" onChange={(e) => onChange({ de: valeur?.de ?? 0, a: n(e.target.value) })} style={style} />
      </label>
    </div>
  )
}
const pagesValides = (l?: { de: number; a: number }) => !!l && l.de >= 1 && l.a >= l.de

/** Aperçu de la répartition sur les premiers jours, pour que l'élève voie tout de suite ce que donne son choix. */
function ApercuRepartition({ l, jours }: { l: TravailLibre; jours: string[] }) {
  const parJour = travailLibreParJour(l, jours)
  if (!parJour.length) return null
  const premiers = parJour.slice(0, 5)
  const fin = l.repartition === 'auto' && l.livre ? parJour.find(([, x]) => x.livre && x.livre[1] >= l.livre!.a) : undefined
  return (
    <div role="status" className="apercu-repartition">
      <ul>
        {premiers.map(([d, x]) => <li key={d}><span>{JOURS_COURTS[jourSemaine(d)]} {Number(d.slice(8))}</span><b>{x.livre ? libellePagesLivre(x.livre) : '—'}</b></li>)}
      </ul>
      {parJour.length > premiers.length && <p>{fin ? `Dernières pages le ${dateLongue(fin[0]).toLowerCase()}.` : `Et ainsi de suite, ${parJour.length} jours sur la période.`}</p>}
    </div>
  )
}

const FORMATS: [string, string][] = [['pages', 'Pages'], ['lecon', 'Leçon ou exercice'], ['duree', 'Durée'], ['texte', 'Consigne']]

function FormulaireLibre({ c, onChange, nourania, joursEffectifs, joursPeriode, jours }: {
  c: Consigne; onChange: (l: TravailLibre) => void; nourania: boolean; joursEffectifs: number[]; joursPeriode: string[]; jours: React.ReactNode
}) {
  const l = c.libre!
  const set = (m: Partial<TravailLibre>) => onChange({ ...l, ...m })
  // Formats ouverts par l'élève (un format vide reste ouvert tant qu'elle ne le referme pas).
  const [ouverts, setOuverts] = useState<string[]>(() => [l.livre || l.nbPages ? 'pages' : '', l.lecon ? 'lecon' : '', l.duree ? 'duree' : '', l.texte ? 'texte' : ''].filter(Boolean))
  const [plage, setPlage] = useState(!!l.livre || !l.nbPages)
  const [consigneOuverte, setConsigneOuverte] = useState(!!l.texte)
  const basculer = (f: string) => {
    if (ouverts.includes(f)) {
      setOuverts(ouverts.filter((x) => x !== f))
      set(f === 'pages' ? { livre: undefined, nbPages: undefined, repartition: 'chaque' } : f === 'lecon' ? { lecon: undefined } : f === 'duree' ? { duree: undefined } : { texte: undefined })
    } else setOuverts([...ouverts, f])
  }
  const champTexte = { width: '100%', borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '10px 12px', font: '16px/1.45 var(--texte)', color: 'var(--encre)' } as const
  const plan = (
    <Rubrique titre="Pages de chaque jour" aide="Tu peux mettre les mêmes pages plusieurs jours.">
      {joursEffectifs.length === 0 ? <p className="discret" style={{ margin: 0, fontSize: 13 }}>Choisis d’abord tes jours.</p> : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {ORDRE.filter((j) => joursEffectifs.includes(j)).map((j) => {
            const v = l.plan?.[j]
            return (
              <div key={j} style={{ display: 'grid', gridTemplateColumns: '92px minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--sable)' }}>
                <span style={{ fontSize: 14.5, fontWeight: 700 }}>{JOURS[j]}</span>
                {(['de', 'a'] as const).map((k, i) => (
                  <span key={k} style={{ display: 'contents' }}>
                    {i === 1 && <span aria-hidden="true" className="discret" style={{ fontSize: 13 }}>à</span>}
                    <input type="number" inputMode="numeric" min={1} aria-label={`${JOURS[j]} : ${k === 'de' ? 'première page' : 'dernière page'}`} value={v?.[k] || ''} placeholder={k === 'de' ? 'p.' : ''}
                      onChange={(e) => { const x = Math.max(0, parseInt(e.target.value, 10) || 0); const cur = v ?? { de: 0, a: 0 }; const nv = { ...cur, [k]: x }; if (k === 'de' && (!cur.a || cur.a < x)) nv.a = x; set({ plan: { ...l.plan, [j]: nv } }) }}
                      style={{ width: '100%', minWidth: 0, height: 40, border: 0, borderBottom: '1px solid var(--sable-fonce)', background: 'none', font: '600 19px var(--titre)', color: 'var(--encre)', textAlign: 'center', borderRadius: 0 }} />
                  </span>
                ))}
              </div>
            )
          })}
        </div>
      )}
    </Rubrique>
  )
  // En passant à « je choisis chaque jour », les pages proposées partent de la répartition automatique.
  const versManuel = () => {
    const auto = travailLibreParJour({ ...l, repartition: 'auto' }, joursPeriode.slice(0, 7))
    const p: Record<number, { de: number; a: number }> = { ...l.plan }
    for (const [d, x] of auto) if (x.livre && !p[jourSemaine(d)]) p[jourSemaine(d)] = { de: x.livre[0], a: x.livre[1] }
    set({ repartition: 'manuel', plan: p })
  }
  const choixRepartition = (
    <Rubrique titre="Comment répartir ?">
      <DeuxChoix etiquette="Répartition des pages" valeur={l.repartition === 'manuel' ? 'manuel' : 'auto'}
        options={[['auto', 'Automatiquement', 'Selon le nombre de pages par jour'], ['manuel', 'Je choisis', 'Les pages de chaque jour']]}
        onChange={(v) => (v === 'manuel' ? versManuel() : set({ repartition: 'auto', parJour: l.parJour ?? 2 }))} />
    </Rubrique>
  )
  const parJour = (
    <Rubrique titre="Combien par jour ?">
      <Compteur etiquette="pages par jour" valeur={l.parJour ?? 2} min={1} max={30} apres={(l.parJour ?? 2) > 1 ? 'pages' : 'page'} onChange={(v) => set({ parJour: v })} />
    </Rubrique>
  )
  const support = (
    <Rubrique titre="Support" aide="Facultatif : un PDF, une photo, un lien ou une ressource de Maison Hafidat.">
      <ChoixSupport valeur={l.support} onChange={(s) => set({ support: s })} />
    </Rubrique>
  )

  if (nourania) return (
    <>
      <Rubrique titre="Leçon">
        <input value={l.lecon ?? ''} onChange={(e) => set({ lecon: e.target.value || undefined })} maxLength={60} aria-label="Numéro ou nom de la leçon" placeholder="Numéro ou nom de la leçon"
          style={{ width: '100%', height: 44, border: 0, borderBottom: '1px solid var(--sable-fonce)', background: 'none', font: '600 20px var(--titre)', color: 'var(--encre)', padding: 0, borderRadius: 0 }} />
      </Rubrique>
      {l.repartition !== 'manuel' && <Rubrique titre="Pages du livre"><ChampPages etiquette="Pages du livre" valeur={l.livre} onChange={(v) => set({ livre: v })} /></Rubrique>}
      {choixRepartition}
      {l.repartition !== 'manuel' && parJour}
      {jours}
      {l.repartition === 'manuel' ? plan : pagesValides(l.livre) && <ApercuRepartition l={l} jours={joursPeriode} />}
      {l.repartition !== 'manuel' && (
        <PlusOptions>
          <Compteur etiquette="jours par portion" valeur={l.repeter ?? 1} min={1} max={7} avant="travailler chaque portion" apres={(l.repeter ?? 1) > 1 ? 'jours' : 'jour'} onChange={(v) => set({ repeter: v })} />
        </PlusOptions>
      )}
      <Rubrique titre="Consigne">
        {consigneOuverte
          ? <textarea rows={3} autoFocus={!l.texte} value={l.texte ?? ''} maxLength={400} onChange={(e) => set({ texte: e.target.value || undefined })} aria-label="Consigne" placeholder="Ce que tu veux travailler sur ces pages" style={champTexte} />
          : <button type="button" onClick={() => setConsigneOuverte(true)} style={{ ...lienDiscret, paddingTop: 0 }}>+ Ajouter une consigne</button>}
      </Rubrique>
      {support}
    </>
  )

  return (
    <>
      <Rubrique titre="Quel travail ?" aide="Choisis ce qui décrit ton travail. Tout est facultatif.">
        <div role="group" aria-label="Format du travail" className="puces-formats">
          {FORMATS.map(([f, nom]) => <button key={f} type="button" aria-pressed={ouverts.includes(f)} onClick={() => basculer(f)}>{nom}</button>)}
        </div>
      </Rubrique>
      {ouverts.includes('pages') && (
        <Rubrique titre="Pages">
          <Segments etiquette="Pages" valeur={plage ? 'plage' : 'nombre'} options={[['nombre', 'Un nombre de pages'], ['plage', 'De… à…']]}
            onChange={(v) => { setPlage(v === 'plage'); set(v === 'plage' ? { nbPages: undefined } : { livre: undefined, repartition: 'chaque', nbPages: l.nbPages ?? 2 }) }} />
          <div style={{ marginTop: 14 }}>
            {plage ? <ChampPages etiquette="Pages" valeur={l.livre} onChange={(v) => set({ livre: v })} />
              : <Compteur etiquette="pages" valeur={l.nbPages ?? 2} min={1} max={50} apres={(l.nbPages ?? 2) > 1 ? 'pages' : 'page'} onChange={(v) => set({ nbPages: v })} />}
          </div>
          {plage && pagesValides(l.livre) && (
            <div style={{ marginTop: 14 }}>
              <DeuxChoix etiquette="Ces pages" valeur={l.repartition === 'auto' ? 'auto' : 'chaque'}
                options={[['chaque', 'Les mêmes', 'Chaque jour choisi'], ['auto', 'Les répartir', 'Quelques pages par jour']]}
                onChange={(v) => set(v === 'auto' ? { repartition: 'auto', parJour: l.parJour ?? 2 } : { repartition: 'chaque' })} />
            </div>
          )}
        </Rubrique>
      )}
      {ouverts.includes('pages') && plage && l.repartition === 'auto' && parJour}
      {ouverts.includes('lecon') && (
        <Rubrique titre="Leçon ou exercice">
          <input value={l.lecon ?? ''} onChange={(e) => set({ lecon: e.target.value || undefined })} maxLength={60} autoFocus={!l.lecon} aria-label="Leçon ou exercice" placeholder="Numéro ou nom"
            style={{ width: '100%', height: 44, border: 0, borderBottom: '1px solid var(--sable-fonce)', background: 'none', font: '600 20px var(--titre)', color: 'var(--encre)', padding: 0, borderRadius: 0 }} />
        </Rubrique>
      )}
      {ouverts.includes('duree') && (
        <Rubrique titre="Durée">
          <Segments etiquette="Durée" valeur={l.duree ?? null} options={[[10, '10 min'], [15, '15 min'], [20, '20 min'], [30, '30 min'], [45, '45 min']]} onChange={(v) => set({ duree: v })} />
        </Rubrique>
      )}
      {ouverts.includes('texte') && (
        <Rubrique titre="Consigne">
          <textarea rows={3} autoFocus={!l.texte} value={l.texte ?? ''} maxLength={400} onChange={(e) => set({ texte: e.target.value || undefined })} aria-label="Consigne" placeholder="Ex. : travailler les points de sortie des lettres" style={champTexte} />
        </Rubrique>
      )}
      {jours}
      {l.repartition === 'auto' && pagesValides(l.livre) && <ApercuRepartition l={l} jours={joursPeriode} />}
      {support}
    </>
  )
}

function FeuilleTache({ initiale, nouvelle, categories, par, aApprentissage, onEnregistrer, onSupprimer, onFermer }: {
  initiale: Consigne; nouvelle: boolean; categories: Categorie[]; par: Parametres; aApprentissage: boolean
  onEnregistrer: (c: Consigne) => void; onSupprimer: () => void; onFermer: () => void
}) {
  const repos = par.repos
  const [c, setC] = useState<Consigne>(initiale)
  const change = (m: Partial<Consigne>) => setC({ ...c, ...m })
  const passages = passagesDe(c)
  const setPassages = (l: Passage[]) => change({ passages: l, passage: l[0] })
  const joursEffectifs = c.jours?.length ? c.jours : ORDRE.filter((j) => !repos.includes(j))
  const [quantiteVersets, setQuantiteVersets] = useState(c.quantite?.unite === 'verset')
  const k = categories.find((x) => x.cle === c.cat) ?? { cle: c.cat, nom: c.cat, couleur: '#7A6456' }
  const memo = progressionActuelle().memo
  const sens = c.sens ?? 'croissant'

  // Première portion réelle (acquis de Mon Coran déjà sautés), pour que l'élève voie tout de suite par où elle commence.
  const premiere = useMemo(() => {
    if (c.cat !== 'apprentissage' || !c.passage || !c.quantite) return null
    const debut = par.debut, essai = { ...par, fin: ajouterJours(debut, 13) }
    return generer(essai, [{ ...c, jours: undefined, joursLibres: false }], contexteEleve()).find((x) => x.cat === 'apprentissage') ?? false
  }, [c, par])
  // Départ et sens ne menant qu'à des passages déjà mémorisés : solutions proposées à l'élève.
  const solutions = useMemo(() => {
    if (premiere !== false || !c.passage) return null
    const essai = { ...par, fin: ajouterJours(par.debut, 13) }
    const premiereDe = (sensX: 'croissant' | 'decroissant', de: { s: number; a: number }) =>
      generer(essai, [{ ...c, sens: sensX, jours: undefined, joursLibres: false, passage: finSelonSens({ type: 'versets', de, a: de }, sensX) }], contexteEleve()).find((x) => x.cat === 'apprentissage')
    const de = c.passage.type === 'versets' ? c.passage.de : premierVersetPage(c.passage.de)
    const autreSens: 'croissant' | 'decroissant' = sens === 'croissant' ? 'decroissant' : 'croissant'
    const t1 = premiereDe(sens, DEPART[sens])
    const depart = t1?.versets?.[0] ? refVerset(t1.versets[0][0]) : null
    return { depart, nomDepart: t1?.titre, autreSens: premiereDe(autreSens, de) ? autreSens : null }
  }, [premiere, c, par, sens])
  const nbAConsolider = useMemo(() => (c.cat === 'recuperation' ? versetsAConsolider(memo).reduce((s, x) => s + x, 0) : 0), [c.cat, memo])
  const pagesMem = useMemo(() => memorise(statistiques(memo).global), [memo])
  // Charge hebdomadaire des révisions : tous les acquis (ou la sélection) parcourus une fois par semaine.
  const charge = useMemo(() => {
    if (c.cat !== 'revision') return null
    const ids = versetsRevision(c, contexteEleve())
    const pages = ids ? pagesDesVersets(ids) : 0
    const n = joursEffectifs.length
    if (!pages || !n) return null
    const parJour = pages / n
    const lo = Math.floor(parJour), hi = Math.ceil(parJour)
    const quantite = parJour < 1 ? 'moins d’une page par jour' : lo === hi ? `${lo} page${lo > 1 ? 's' : ''} par jour` : `environ ${lo} à ${hi} pages par jour`
    return `${pages >= 10 ? Math.round(pages) : arrondiPages(pages)} page${pages >= 2 ? 's' : ''} à réviser sur ${n} jour${n > 1 ? 's' : ''} par semaine, soit ${quantite}.`
  }, [c, joursEffectifs.length, memo])

  const listePassages = (l: Passage[], maj: (l: Passage[]) => void, libelleAjout: string, defaut: Passage) => (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {l.map((p, i) => (
        <div key={i} style={{ padding: '12px 0', borderTop: i ? '1px solid var(--sable)' : 'none' }}>
          {l.length > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="discret" style={{ fontSize: 12.5 }}>Passage {i + 1}</span>
              <button type="button" onClick={() => maj(l.filter((_, x) => x !== i))} style={{ ...lienDiscret, padding: 0, fontSize: 12.5, color: '#B3261E', fontWeight: 400 }}>Retirer</button>
            </div>
          )}
          <EditeurPassage valeur={p} onChange={(np) => maj(l.map((x, y) => (y === i ? np : x)))} />
        </div>
      ))}
      <button type="button" onClick={() => maj([...l, defaut])} style={lienDiscret}>+ {libelleAjout}</button>
    </div>
  )

  const frequence = (
    <Rubrique titre="Répartition">
      <div role="radiogroup" aria-label="Répartition" style={{ display: 'flex', flexDirection: 'column' }}>
        {([['repartir', 'semaine', 'Réparti sur la semaine'], ['quotidien', undefined, 'Le même passage chaque jour'], ['repartir', 'periode', 'Une seule fois sur toute la période']] as const).map(([m, po, l]) => {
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
  )
  const jours = (titre = 'Quels jours ?') => (
    <Rubrique titre={titre}>
      <CerclesJours etiquette={titre} valeur={joursEffectifs} onChange={(j) => change({ jours: j, joursLibres: true })} />
    </Rubrique>
  )
  const libreInvalide = !!c.libre && (c.libre.repartition === 'auto' ? !pagesValides(c.libre.livre)
    : c.libre.repartition === 'manuel' ? !joursEffectifs.some((j) => pagesValides(c.libre!.plan?.[j])) : false)
  const vide = (c.cat === 'revision' && !c.acquisAuto && !(c.acquis ?? []).length) || (c.cat === 'recuperation' && !c.acquisAuto && !passages.length) || libreInvalide

  return (
    <Feuille titre={k.nom} onFermer={onFermer}
      pied={
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {!nouvelle && <button type="button" onClick={onSupprimer} style={{ ...lienDiscret, color: '#B3261E', fontWeight: 400 }}>Supprimer</button>}
          <button type="button" className="bouton" style={{ flex: 1, height: 50 }} disabled={joursEffectifs.length === 0 || vide || premiere === false} onClick={() => onEnregistrer(c)}>{nouvelle ? 'Ajouter' : 'Enregistrer'}</button>
        </div>
      }>

      {c.cat === 'apprentissage' && c.passage && (
        <>
          <Rubrique titre="Par où commences-tu ?">
            <EditeurPassage debutSeulement valeur={c.passage} onChange={(p) => change({ passage: finSelonSens(p, sens) })} />
          </Rubrique>
          <Rubrique titre="Dans quel sens ?">
            <DeuxChoix etiquette="Sens d’apprentissage" valeur={sens}
              options={[['decroissant', 'En remontant', 'D’An-Nas vers Al-Baqara'], ['croissant', 'En avançant', 'D’Al-Baqara vers An-Nas']]}
              onChange={(v) => {
                // Départ encore celui proposé par défaut : il suit le sens choisi.
                const d = c.passage!.type === 'versets' ? c.passage!.de : null
                const parDefaut = d && d.s === DEPART[sens].s && d.a === DEPART[sens].a
                const p: Passage = parDefaut ? { type: 'versets', de: DEPART[v], a: DEPART[v] } : c.passage!
                change({ sens: v, passage: finSelonSens(p, v) })
              }} />
          </Rubrique>
          <div role="status" style={{ marginTop: 14, padding: '12px 14px', borderRadius: 12, background: BEIGE_SOUTENU, fontSize: 14, lineHeight: 1.45 }}>
            {premiere
              ? <>Tu commenceras par <b>{premiere.titre}</b> <span className="discret">({premiere.detail})</span>. Ce que tu connais déjà est sauté.</>
              : <>
                  <b>Tout est déjà mémorisé à partir de ce départ, dans ce sens.</b> Aucun apprentissage ne serait prévu.
                  <span style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    {solutions?.depart && <button type="button" className="bouton-contour" style={{ height: 36, fontSize: 13 }} onClick={() => change({ passage: finSelonSens({ type: 'versets', de: solutions.depart!, a: solutions.depart! }, sens) })}>Commencer à {solutions.nomDepart?.split(' → ')[0]}{solutions.depart.a > 1 ? ` v. ${solutions.depart.a}` : ''}</button>}
                    {solutions?.autreSens && <button type="button" className="bouton-contour" style={{ height: 36, fontSize: 13 }} onClick={() => change({ sens: solutions.autreSens!, passage: finSelonSens(c.passage!, solutions.autreSens!) })}>{solutions.autreSens === 'croissant' ? 'Apprendre en avançant' : 'Apprendre en remontant'}</button>}
                  </span>
                </>}
          </div>
          <Rubrique titre="Combien par jour ?">
            <Segments etiquette="Quantité par jour" valeur={quantiteVersets ? null : c.quantite?.valeur === 0.5 ? '0.5' : c.quantite?.valeur === 1 ? '1' : c.quantite?.valeur === 2 ? '2' : null}
              options={[['0.5', '½ page'], ['1', '1 page'], ['2', '2 pages']]}
              onChange={(v) => { setQuantiteVersets(false); change({ quantite: { valeur: Number(v), unite: 'page' } }) }} />
            {quantiteVersets && <div style={{ marginTop: 12 }}><Compteur etiquette="versets par jour" valeur={c.quantite?.valeur ?? 5} min={1} max={50} apres="versets" onChange={(v) => change({ quantite: { valeur: v, unite: 'verset' } })} /></div>}
          </Rubrique>
          {jours()}
          {!quantiteVersets && (
            <PlusOptions>
              <button type="button" onClick={() => { setQuantiteVersets(true); change({ quantite: { valeur: 5, unite: 'verset' } }) }} style={lienDiscret}>Compter en versets plutôt qu’en pages</button>
            </PlusOptions>
          )}
        </>
      )}

      {c.cat === 'revision' && (
        <>
          <Rubrique titre="Que veux-tu réviser ?">
            <DeuxChoix etiquette="Acquis à réviser" valeur={c.acquisAuto ? 'auto' : 'liste'}
              options={[['auto', 'Tous mes acquis', pagesMem > 0 ? `${pagesMem >= 10 ? Math.round(pagesMem) : arrondiPages(pagesMem)} pages dans Mon Coran` : 'D’après Mon Coran'], ['liste', 'Une sélection', 'Je choisis les passages']]}
              onChange={(v) => change(v === 'auto' ? { acquisAuto: true } : { acquisAuto: false, acquis: c.acquis?.length ? c.acquis : [{ type: 'pages', de: 582, a: 604 }] })} />
            {c.acquisAuto && pagesMem === 0 && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#8A4B20' }}>Aucun acquis dans Mon Coran pour l’instant : renseigne-les, ou choisis une sélection.</p>}
            {!c.acquisAuto && <div style={{ marginTop: 12 }}>{listePassages(c.acquis ?? [], (l) => change({ acquis: l }), 'Ajouter un passage', { type: 'pages', de: 1, a: 21 })}</div>}
          </Rubrique>
          {jours()}
          {charge && <p role="status" style={{ margin: '14px 0 0', padding: '12px 14px', borderRadius: 12, background: BEIGE_SOUTENU, fontSize: 14, lineHeight: 1.45 }}>{charge}</p>}
          <PlusOptions>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, padding: '6px 0' }}>
              <input type="checkbox" checked={!!c.sourates} onChange={(e) => change({ sourates: e.target.checked || undefined })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />
              Réviser par sourates entières
            </label>
          </PlusOptions>
        </>
      )}

      {c.cat === 'jadid' && (
        <>
          {!c.passage ? (
            <Rubrique titre="Que veux-tu revoir ?">
              <Compteur etiquette="jours" valeur={c.derniersJours ?? 5} min={1} max={14} avant="mes" apres="derniers jours d’apprentissage" onChange={(v) => change({ derniersJours: v })} />
              {!aApprentissage && <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#8A4B20' }}>Ajoute aussi ton apprentissage : le jadid en dépend.</p>}
            </Rubrique>
          ) : (
            <Rubrique titre="Passage à revoir chaque jour"><EditeurPassage valeur={c.passage} onChange={(p) => change({ passage: p })} /></Rubrique>
          )}
          {jours()}
          <PlusOptions>
            <button type="button" onClick={() => change(c.passage ? { passage: undefined, passages: undefined } : { passage: { type: 'pages', de: 562, a: 564 } })} style={lienDiscret}>
              {c.passage ? 'Revenir à mes derniers jours d’apprentissage' : 'Choisir plutôt un passage fixe'}
            </button>
          </PlusOptions>
        </>
      )}

      {c.cat === 'recuperation' && (
        <>
          <Rubrique titre="Que veux-tu reprendre ?">
            <DeuxChoix etiquette="Passages à reprendre" valeur={c.acquisAuto ? 'auto' : 'liste'}
              options={[['auto', 'Mes passages fragiles', nbAConsolider ? `« À consolider » dans Mon Coran` : 'D’après Mon Coran'], ['liste', 'Une sélection', 'Je choisis les passages']]}
              onChange={(v) => change(v === 'auto' ? { acquisAuto: true } : { acquisAuto: false, passages: passages.length ? passages : [{ type: 'pages', de: 2, a: 5 }] })} />
            {c.acquisAuto && nbAConsolider === 0 && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#8A4B20' }}>Aucun passage « à consolider » dans Mon Coran pour l’instant : choisis une sélection.</p>}
            {!c.acquisAuto && <div style={{ marginTop: 12 }}>{listePassages(passages, setPassages, 'Ajouter un passage', { type: 'pages', de: 1, a: 5 })}</div>}
          </Rubrique>
          {jours()}
          <PlusOptions>{frequence}</PlusOptions>
        </>
      )}

      {c.libre && (
        <FormulaireLibre c={c} nourania={c.cat === 'nourania'} onChange={(l) => change({ libre: l })} joursEffectifs={joursEffectifs}
          joursPeriode={joursTravail({ ...par, debut: par.debut < aujourdhuiIso() ? aujourdhuiIso() : par.debut }, c.jours, c.joursLibres)} jours={jours()} />
      )}

      {!c.libre && AUTRES(c.cat) && c.cat !== 'recuperation' && (
        <>
          <Rubrique titre="Quel passage ?">{listePassages(passages, setPassages, 'Ajouter un autre passage', { type: 'pages', de: 1, a: 5 })}</Rubrique>
          {jours()}
          <PlusOptions>{frequence}</PlusOptions>
        </>
      )}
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
  const [choixOuvert, setChoixOuvert] = useState(false)
  const fermerChoix = useMemo(() => () => setChoixOuvert(false), [])
  // Programme en cours de modification : ses jours passés restent tels quels, la suite est recalculée.
  const ancien = useMemo(() => programmeEnEdition(altCourant(), programmeActuel()), [])
  const [categoriesOuvertes, setCategoriesOuvertes] = useState(false)
  const [alerte, setAlerte] = useState<string | null>(null)
  const [etape, setEtape] = useState<'travail' | 'apercu'>('travail')

  const actualise = useMemo(() => actualiserProgramme(ancien, par, consignes, progressionActuelle().memo, validationSuivi()), [ancien, par, consignes])
  const generees = actualise.taches
  const passeConserve = generees.some((t) => t.date < aujourdhuiIso())
  const tachesParConsigne = (id: string) => generees.filter((t) => t.consigne === id).length
  const [taches, setTaches] = useState<Tache[]>(generees)
  const [ajuste, setAjuste] = useState(false)
  useEffect(() => { setTaches(generees); setAjuste(false) }, [generees])
  /** Premier jour où le programme (re)commence : les jours d'avant, déjà passés, restent tels quels. */
  const premierJour = taches.map((t) => t.date).filter((d) => d >= aujourdhuiIso()).sort()[0]

  const [menu, setMenu] = useState<string | null>(null)
  const [semaine, setSemaine] = useState(0)
  const fermerTache = useMemo(() => () => setTacheOuverte(null), [])
  const fermerCategories = useMemo(() => () => setCategoriesOuvertes(false), [])

  const setPar = (m: Partial<Parametres>) => setB({ ...b, parametres: { ...par, ...m } })
  const dates = joursEntre(par.debut, par.fin)
  const lundis = [...new Set(dates.map(lundiDe))]
  const lundi = lundis[Math.min(semaine, lundis.length - 1)] ?? lundiDe(par.debut)
  const periodeOk = par.debut <= par.fin && dates.length <= 120

  const enregistrerTache = (c0: Consigne) => {
    const avant = consignes.find((x) => x.id === c0.id)
    // Travail hors Coran nouveau ou modifié : sa répartition commence aujourd'hui (ou au début de la période).
    const { debut: _d, ...sansDebut } = avant?.libre ?? ({} as TravailLibre)
    const { debut: _e, ...nouveau } = c0.libre ?? ({} as TravailLibre)
    const c = c0.libre && (!avant || JSON.stringify(sansDebut) !== JSON.stringify(nouveau) || JSON.stringify(avant.jours) !== JSON.stringify(c0.jours))
      ? { ...c0, libre: { ...c0.libre, debut: par.debut < aujourdhuiIso() ? aujourdhuiIso() : par.debut } } : c0
    const existe = !!avant
    setB({ ...b, consignes: existe ? consignes.map((x) => (x.id === c.id ? c : x)) : [...consignes, c] })
    setTacheOuverte(null)
  }
  const valider = () => {
    const alt = altCourant()
    if (alt) {
      enregistrerAlternatif(alt, { parametres: par, consignes, categories, taches, source: 'manuel', retirees: [...actualise.retirees, ...retireesApresAjustement(generees, taches)] })
      naviguer('/eleve/coran', { state: { message: `« ${nomAlternatif(alt)} » est enregistré. Ton programme habituel reste inchangé.` } })
      return
    }
    enregistrerProgramme({ parametres: par, consignes, categories, taches, source: 'manuel', retirees: [...actualise.retirees, ...retireesApresAjustement(generees, taches)] })
    const debut = premierJour && premierJour > aujourdhuiIso() ? ` Il commence le ${dateLongue(premierJour).toLowerCase()}.` : ''
    naviguer('/eleve/coran', { state: { message: `Ton programme est enregistré.${debut}` } })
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
        <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Du {dateAbregee(par.debut)} au {dateAbregee(par.fin).replace(/\.$/, '')}. Touche une tâche pour la déplacer ou la retirer.</p>
        {passeConserve && premierJour && <p role="status" style={{ margin: '10px 0 0', padding: '10px 14px', borderRadius: 10, background: BEIGE_SOUTENU, fontSize: 13.5, lineHeight: 1.45 }}>Les jours passés restent tels quels. Ton programme modifié commence le {dateLongue(premierJour).toLowerCase()}.</p>}
        {ajuste && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#8A4B20' }}>Si tu reviens modifier ton travail, ces ajustements seront recalculés.</p>}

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
                <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, color: repos || d < aujourdhuiIso() ? '#A08A78' : 'var(--encre-douce)' }}>{dateLongue(d)}{d < aujourdhuiIso() && <span style={{ fontWeight: 400, letterSpacing: 0, textTransform: 'none' }}> · passé</span>}</p>
                {duJour.length === 0 ? (
                  <p className="discret" style={{ margin: '4px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17 }}>{repos ? 'Jour de repos' : 'Rien de prévu'}</p>
                ) : (
                  <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {duJour.map((t) => (
                      <div key={t.id}>
                        <button type="button" onClick={() => setMenu(menu === t.id ? null : t.id)} aria-expanded={menu === t.id} style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer' }}>
                          <CarteTache t={t} p={{ ...programmeActuel(), categories }} sansSupport />
                        </button>
                        {menu === t.id && (
                          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', padding: '8px 2px 2px', animation: 'apparition 180ms ease-out' }}>
                            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>Déplacer au
                              <select value={t.date} onChange={(e) => { setTaches(taches.map((x) => (x.id === t.id ? { ...x, date: e.target.value, manuel: true, origine: x.origine ?? x.date } : x)).sort((x, y) => x.date.localeCompare(y.date))); setAjuste(true); setMenu(null) }}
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
                {d >= aujourdhuiIso() && jadidSansApprentissage({ ...programmeActuel(), parametres: par, consignes, taches }, d) && <p className="discret" style={{ margin: '6px 0 0', fontSize: 12.5 }}>{TEXTE_JADID_VIDE}</p>}
              </div>
            )
          })}
        </div>

        <div style={{ marginTop: 28 }}>
          <button type="button" className="bouton large" disabled={taches.length === 0} onClick={valider}>Valider mon programme</button>
          <button type="button" onClick={() => setEtape('travail')} style={{ ...lienDiscret, display: 'block', margin: '10px auto 0', fontWeight: 400, color: 'var(--encre-douce)' }}>Revenir en arrière</button>
          <p className="discret" style={{ margin: '6px 0 0', textAlign: 'center', fontSize: 12 }}>{passeConserve ? 'Les jours déjà passés ne changent pas.' : 'Il remplacera ton programme actuel.'}</p>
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
        <p role={alerte ? 'alert' : undefined} style={{ margin: '8px 0 0', fontSize: 12.5, minHeight: 18, color: alerte ? '#B3261E' : 'var(--bordeaux)' }}>{alerte ?? (par.repos.length ? '' : 'Touche tes jours de repos.')}</p>
      </section>

      <section aria-label="Mon travail" style={{ marginTop: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="titre-section" style={{ fontSize: 24 }}>Mon travail</h2>
          <button type="button" aria-label="Personnaliser les catégories" onClick={() => setCategoriesOuvertes(true)} style={{ ...boutonIcone, marginRight: -10 }}><IconeReglages /></button>
        </div>

        {consignes.length === 0 && <p className="discret" style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>Ajoute ton premier travail : apprentissage, révision, Nourania…</p>}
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
                      {periodeOk && tachesParConsigne(c.id) === 0 && <span style={{ display: 'block', marginTop: 4, fontSize: 12.5, color: '#B3261E' }}>{aucuneTache(c)}</span>}
                    </span>
                    <span style={{ alignSelf: 'center', color: 'var(--discret)' }}><IconeCrayon /></span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <button type="button" onClick={() => setChoixOuvert(true)} style={{ ...lienDiscret, marginTop: 6 }}>+ Ajouter une tâche</button>
      </section>

      <div style={{ marginTop: 30 }}>
        <button type="button" className="bouton large" disabled={!periodeOk || consignes.length === 0 || par.repos.length === 0} style={{ opacity: !periodeOk || consignes.length === 0 || par.repos.length === 0 ? 0.45 : 1 }}
          onClick={() => { const d = generees.map((x) => x.date).filter((x) => x >= aujourdhuiIso()).sort()[0]; setSemaine(Math.max(0, d ? lundis.indexOf(lundiDe(d)) : 0)); setEtape('apercu'); window.scrollTo({ top: 0 }) }}>Voir l’aperçu</button>
        {(consignes.length === 0 || par.repos.length === 0) && <p className="discret" style={{ margin: '8px 0 0', textAlign: 'center', fontSize: 12 }}>{par.repos.length === 0 ? 'Choisis d’abord tes jours de repos.' : 'Ajoute au moins une tâche.'}</p>}
      </div>

      {tacheOuverte && (
        <FeuilleTache initiale={tacheOuverte.c} nouvelle={tacheOuverte.nouvelle} categories={categories} par={par}
          aApprentissage={consignes.some((x) => x.cat === 'apprentissage')}
          onEnregistrer={enregistrerTache}
          onSupprimer={() => { setB({ ...b, consignes: consignes.filter((x) => x.id !== tacheOuverte.c.id) }); setTacheOuverte(null) }}
          onFermer={fermerTache} />
      )}
      {choixOuvert && (
        <FeuilleChoixCategorie categories={categories} onFermer={fermerChoix}
          onChoisir={(cle, nouvelle) => { setChoixOuvert(false); if (nouvelle) setB((x) => ({ ...x, categories: [...x.categories, nouvelle] })); setTacheOuverte({ c: consigneVierge(cle), nouvelle: true }) }} />
      )}
      {categoriesOuvertes && (
        <FeuilleCategories categories={categories} consignes={consignes} onFermer={fermerCategories}
          onChange={(cats, supprimee) => setB({ ...b, categories: cats, consignes: supprimee ? consignes.filter((c) => c.cat !== supprimee) : consignes })} />
      )}
    </div>
  )
}
