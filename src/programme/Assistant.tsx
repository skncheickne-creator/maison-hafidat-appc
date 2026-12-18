// Assistant coranique : l'élève explique ses objectifs avec ses mots, l'assistant pose les questions
// qui manquent, propose un programme calculé par le moteur de règles, l'ajuste à la demande, puis l'enregistre.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { devoirs, eleve, pointsATravailler } from '../donnees/demo'
import { MODE_REEL } from '../auth/local'
import { moiId } from '../auth/session'
import { lireProfils } from '../profil/store'
import { lireCours } from '../cours/store'
import { arrondiPages, memorise, passagesMemorises, statistiques } from '../progression/calcul'
import { progressionActuelle } from '../progression/store'
import { CATEGORIES_BASE, JOURS, ajouterJours, dateCourte, generer, joursEntre, jourSemaine, libellePassage, lundiDe, nbVersets, nomSourate, nouvelId, pagesDe, resumeConsigne, resumeRevision,
  premierVersetPage, type Categorie, type Consigne, type Parametres, type Passage } from './moteur'
import { contexteEleve } from './contexte'
import { comprendre, joursCites, mode as modeCite, normaliser, passagesCites, quantite as quantiteCitee, type Intention } from './comprendre'
import { CLE_BROUILLON, periodeParDefaut } from './EditeurManuel'
import { comprendreAvecIA } from './ia'
import { enregistrerProgramme, programmeActuel } from './store'
import { CarteTache } from './VueProgramme'
import { enregistrerAlternatif, nomAlternatif, programmeEnEdition } from './alternatifs'
/** Programme alternatif en cours d'édition (« ?alt=… » dans l'adresse), sinon le programme habituel. */
const altCourant = () => new URLSearchParams(window.location.search).get('alt')

/* ---------- Ce que l'assistant sait déjà ---------- */

// Progression de l'élève (onglet Progression) : passages mémorisés, maîtrisés ou à consolider, regroupés.
function acquisProgression(): Passage[] {
  const r: Passage[] = []
  for (const x of passagesMemorises(progressionActuelle().memo)) {
    const der = r[r.length - 1]
    if (der && der.type === 'versets' && der.a.a === nbVersets(der.a.s) && der.a.s + 1 === x.s && x.de === 1) der.a = { s: x.s, a: x.a }
    else r.push({ type: 'versets', de: { s: x.s, a: x.de }, a: { s: x.s, a: x.a } })
  }
  return r
}
function resumeProgression() {
  const st = statistiques(progressionActuelle().memo)
  const enCours = Array.from({ length: 114 }, (_, i) => i + 1).filter((s) => st.versets[s].apprentissage > 0)
  return { pages: arrondiPages(memorise(st.global)), consolider: arrondiPages(st.global.consolider), enCours: enCours.map((s) => nomSourate(s)) }
}
// Devoir de la dernière fiche de cours, structuré par l'enseignante.
const DEVOIR = { texte: devoirs[0], passage: { type: 'versets', de: { s: 68, a: 1 }, a: { s: 68, a: 15 } } as Passage }
// En service réel, les devoirs des fiches sont du texte libre (sans passage structuré) : l'assistant les rappelle
// dans son introduction, sans les ajouter automatiquement au programme.
const DEVOIR_ACTIF = !MODE_REEL
function introDevoirs(): string | null {
  if (!MODE_REEL) return `Dans ta dernière fiche de cours, ta moualima t’a demandé : ${devoirs.join(' ; ')}. Points à travailler : ${pointsATravailler.join(' ; ')}.`
  const moi = moiId('maryam'); const c = lireCours()
  const derniere = c.fiches.filter((f) => f.eleve === moi).sort((a, b) => b.date.localeCompare(a.date))[0]
  const pts = c.points.filter((p) => p.eleve === moi && !p.acquisLe).map((p) => p.texte)
  const dev = derniere?.devoirs.map((d) => d.texte).filter(Boolean) ?? []
  if (!dev.length && !pts.length) return null
  return [dev.length ? `Dans ta dernière fiche de cours, ta moualima t’a demandé : ${dev.join(' ; ')}.` : '', pts.length ? `Points à travailler : ${pts.join(' ; ')}.` : ''].filter(Boolean).join(' ')
}
const CAT_DEVOIR: Categorie = { cle: 'devoir', nom: 'Devoir', couleur: '#B4685A', perso: true }

/* ---------- Brouillon de programme ---------- */

type Autre = { passage?: Passage; mode?: 'quotidien' | 'repartir'; portee?: 'semaine' | 'periode'; jours?: number[] }
interface Brouillon {
  par: Parametres
  reposDit: boolean
  acquis: Passage[]
  revision?: { sourates?: boolean; jours?: number[] }
  appr?: { quantite?: { valeur: number; unite: 'page' | 'verset' }; depart?: Passage; jours?: number[]; sens?: 'croissant' | 'decroissant' }
  jadid?: { derniersJours?: number; passage?: Passage }
  autres: Record<string, Autre>
  devoir?: boolean
}

const NOMS: Record<string, string> = Object.fromEntries(CATEGORIES_BASE.map((c) => [c.cle, c.nom]))

function versConsignes(b: Brouillon): Consigne[] {
  const c: Consigne[] = []
  // Révision de tous les acquis de Mon Coran : reprise automatiquement à chaque actualisation (nouveaux acquis compris).
  const auto = b.acquis.length > 0 && JSON.stringify(b.acquis) === JSON.stringify(acquisProgression())
  if (b.revision && b.acquis.length) c.push({ id: 'revision', cat: 'revision', mode: 'repartir', acquis: b.acquis, acquisAuto: auto, sourates: b.revision.sourates, jours: b.revision.jours })
  if (b.appr?.quantite && b.appr.depart) {
    const d = b.appr.depart
    const sens = b.appr.sens ?? 'croissant'
    const de = d.type === 'pages' ? premierVersetPage(d.de) : d.de
    const passage: Passage = sens === 'decroissant' ? { type: 'versets', de, a: { s: 1, a: 7 } } : d.type === 'pages' ? { type: 'pages', de: d.de, a: 604 } : { type: 'versets', de: d.de, a: { s: 114, a: 6 } }
    // Les passages déjà mémorisés (Mon Coran) sont sautés automatiquement par le moteur.
    c.push({ id: 'apprentissage', cat: 'apprentissage', mode: 'repartir', passage, quantite: b.appr.quantite, jours: b.appr.jours, sens })
  }
  if (b.jadid) c.push({ id: 'jadid', cat: 'jadid', mode: 'quotidien', derniersJours: b.jadid.derniersJours ?? 5, passage: b.jadid.passage })
  for (const [cat, a] of Object.entries(b.autres)) if (a.passage && (a.mode || (a.jours?.length === 1))) {
    c.push({ id: cat, cat, passage: a.passage, mode: a.mode ?? 'quotidien', portee: a.portee, jours: a.jours })
  }
  if (b.devoir) c.push({ id: 'devoir', cat: 'devoir', mode: 'quotidien', passage: DEVOIR.passage })
  return c
}

/* ---------- Messages ---------- */

type Choix = { libelle: string; intentions: Intention[]; sujet?: string }
interface Message { id: string; de: 'assistant' | 'eleve'; lignes: string[]; choix?: Choix[]; apercu?: boolean }

const msgA = (lignes: string[], extra: Partial<Message> = {}): Message => ({ id: nouvelId('m'), de: 'assistant', lignes, ...extra })

const listeJours = (j: number[]) => j.length === 0 ? 'aucun jour' : [1, 2, 3, 4, 5, 6, 0].filter((x) => j.includes(x)).map((x) => JOURS[x].toLowerCase()).join(' et ')
const libPassage = (p: Passage) => { const l = libellePassage(p); return `${l.titre}, ${l.detail}` }

function departsProposes(b: Brouillon): Choix[] {
  const r: Choix[] = []
  const pages = new Set<number>()
  b.acquis.forEach((p) => { const [a, z] = pagesDe(p); for (let i = a; i <= z; i++) pages.add(i) })
  if (pages.has(1) || pages.has(2)) { let p = 1; while (pages.has(p) || (p === 1 && pages.has(2))) p++; if (p <= 604) r.push({ libelle: `Page ${p}, à la suite de mes acquis`, intentions: [{ type: 'apprentissage', depart: { type: 'pages', de: p, a: p } }] }) }
  if (DEVOIR_ACTIF && DEVOIR.passage.type === 'versets') {
    const fin = DEVOIR.passage.a
    if (fin.a < nbVersets(fin.s)) r.push({ libelle: `Al-Qalam, verset ${fin.a + 1} (après mon devoir)`, intentions: [{ type: 'apprentissage', depart: { type: 'versets', de: { s: fin.s, a: fin.a + 1 }, a: { s: fin.s, a: nbVersets(fin.s) } } }] })
  }
  return r
}

/** Prochaine question à poser, ou null si le programme peut être proposé. */
function prochaineQuestion(b: Brouillon, refusees: Set<string>): Message | null {
  const rien = !b.revision && !b.appr && !b.jadid && Object.keys(b.autres).length === 0
  if (rien) return msgA(['Pour construire ton programme, dis-moi ce que tu veux travailler : ce que tu connais déjà et veux réviser, ce que tu veux apprendre chaque jour, ta tilawah, ta lecture…'], {
    choix: [{ libelle: 'Réviser tous mes acquis chaque semaine', intentions: [{ type: 'revision' }] }],
  })
  if (b.revision && b.acquis.length === 0) return msgA([
    'Quels passages veux-tu réviser ? D’après ta progression, tu as mémorisé :',
    ...acquisProgression().map((p) => `• ${libPassage(p)}`),
  ], { choix: acquisProgression().length ? [{ libelle: 'Oui, réviser tout cela', sujet: 'acquis', intentions: [{ type: 'acquis', passages: acquisProgression() }] }] : [] })
  if (b.appr && !b.appr.quantite) return msgA(['Combien veux-tu apprendre chaque jour ?'], {
    choix: [
      { libelle: 'Une demi-page', intentions: [{ type: 'apprentissage', quantite: { valeur: 0.5, unite: 'page' } }] },
      { libelle: 'Une page', intentions: [{ type: 'apprentissage', quantite: { valeur: 1, unite: 'page' } }] },
      { libelle: '5 versets', intentions: [{ type: 'apprentissage', quantite: { valeur: 5, unite: 'verset' } }] },
    ],
  })
  if (b.appr && !b.appr.depart) return msgA(['Où veux-tu commencer ton apprentissage ? Tu peux aussi m’écrire une sourate et un verset, ou un numéro de page.'], { choix: departsProposes(b) })
  for (const [cat, a] of Object.entries(b.autres)) {
    if (!a.passage) return msgA([`Quel passage veux-tu pour ta ${NOMS[cat]?.toLowerCase() ?? cat} ? Par exemple « de la page 120 à la page 130 » ou « sourate Al-Kahf ».`])
    if (!a.mode && a.jours?.length !== 1) return msgA([`Pour ta ${NOMS[cat]?.toLowerCase() ?? cat} (${libPassage(a.passage)}), préfères-tu :`], {
      choix: [
        { libelle: 'La même chaque jour', sujet: 'mode:' + cat, intentions: [{ type: 'passage', cat, mode: 'quotidien' }] },
        { libelle: 'Répartie sur la semaine', sujet: 'mode:' + cat, intentions: [{ type: 'passage', cat, mode: 'repartir', portee: 'semaine' }] },
        { libelle: 'Une seule fois sur la période', sujet: 'mode:' + cat, intentions: [{ type: 'passage', cat, mode: 'repartir', portee: 'periode' }] },
      ],
    })
  }
  if (DEVOIR_ACTIF && b.devoir === undefined && !refusees.has('devoir')) return msgA([
    `Ta moualima t’a donné ce devoir dans ta dernière fiche de cours : « ${DEVOIR.texte} ».`,
    'Veux-tu que je l’ajoute chaque jour à ton programme, dans une catégorie « Devoir » ?',
  ], { choix: [{ libelle: 'Oui, ajoute-le', intentions: [{ type: 'oui' }], sujet: 'devoir' }, { libelle: 'Non merci', intentions: [{ type: 'non' }], sujet: 'devoir' }] })
  if (!b.reposDit) return msgA(['Quels jours veux-tu garder pour te reposer ? Deux jours au maximum par semaine.'], {
    choix: [
      { libelle: 'Samedi et dimanche', sujet: 'repos', intentions: [{ type: 'repos', jours: [6, 0] }] },
      { libelle: 'Vendredi et samedi', sujet: 'repos', intentions: [{ type: 'repos', jours: [5, 6] }] },
      { libelle: 'Aucun jour de repos', sujet: 'repos', intentions: [{ type: 'repos', jours: [] }] },
    ],
  })
  return null
}

/** Applique des intentions au brouillon et décrit ce qui a changé. */
function appliquer(b0: Brouillon, intentions: Intention[], sujet: string | undefined): { b: Brouillon; faits: string[]; erreurs: string[]; valider: boolean; refus?: string } {
  const b: Brouillon = { ...b0, par: { ...b0.par }, autres: { ...b0.autres } }
  const faits: string[] = [], erreurs: string[] = []
  let valider = false, refus: string | undefined
  for (const it of intentions) {
    switch (it.type) {
      case 'acquis': b.acquis = it.passages; b.revision = b.revision ?? {}; faits.push(`Acquis à réviser : ${it.passages.map(libPassage).join(' + ')}`); break
      case 'revision':
        b.revision = { ...(b.revision ?? {}), ...(it.sourates !== undefined ? { sourates: it.sourates } : {}), ...(it.jours ? { jours: it.jours } : {}) }
        if (it.sourates !== undefined) faits.push(it.sourates ? 'Ta révision se fera par sourates entières.' : 'Ta révision se fera par pages.')
        break
      case 'apprentissage':
        b.appr = { ...(b.appr ?? {}), ...(it.quantite ? { quantite: it.quantite } : {}), ...(it.depart ? { depart: it.depart } : {}), ...(it.jours ? { jours: it.jours } : {}), ...(it.sens ? { sens: it.sens } : {}) }
        if (it.sens) faits.push(it.sens === 'decroissant' ? 'Sens d’apprentissage : des dernières sourates vers les premières.' : 'Sens d’apprentissage : dans l’ordre du mushaf.')
        if (it.quantite) faits.push(`Apprentissage : ${it.quantite.unite === 'page' ? (it.quantite.valeur < 1 ? 'une demi-page' : `${it.quantite.valeur} page${it.quantite.valeur > 1 ? 's' : ''}`) : `${it.quantite.valeur} versets`} par jour.`)
        if (it.depart) faits.push(`Départ de l’apprentissage : ${it.depart.type === 'pages' ? `page ${it.depart.de}` : `${libellePassage(it.depart).titre} ${it.depart.de.s}:${it.depart.de.a}`}. Les passages que tu as déjà mémorisés (Mon Coran) seront sautés automatiquement.`)
        break
      case 'jadid': b.jadid = { ...(b.jadid ?? {}), ...it }; faits.push(it.passage ? `Jadid récent : ${libPassage(it.passage)} chaque jour.` : `Jadid récent : ce que tu as appris ces ${it.derniersJours ?? b.jadid.derniersJours ?? 5} derniers jours.`); break
      case 'passage': {
        const a = { ...(b.autres[it.cat] ?? {}) }
        if (it.passage) a.passage = it.passage
        if (it.mode) { a.mode = it.mode; a.portee = it.portee }
        if (it.jours) a.jours = it.jours
        b.autres[it.cat] = a
        if (it.mode) faits.push(`${NOMS[it.cat] ?? it.cat} : ${it.mode === 'quotidien' ? 'le même passage chaque jour' : it.portee === 'periode' ? 'répartie une fois sur la période' : 'répartie sur la semaine'}.`)
        break
      }
      case 'repos':
        if (it.jours.length > 2) { erreurs.push('Tu peux garder deux jours de repos au maximum par semaine. Lesquels préfères-tu ?'); break }
        b.par.repos = it.jours; b.reposDit = true; faits.push(`Jours de repos : ${listeJours(it.jours)}.`); break
      case 'periode':
        if (joursEntre(it.debut, it.fin).length > 120) { erreurs.push('Je peux préparer un programme sur quatre mois au plus.'); break }
        b.par.debut = it.debut; b.par.fin = it.fin; faits.push(`Période : du ${dateCourte(it.debut)} au ${dateCourte(it.fin)}.`); break
      case 'allege': b.par.allege = [...new Set([...b.par.allege, ...it.jours])]; faits.push(`J’allège le ${listeJours(it.jours)} : la révision et les passages répartis y sont réduits de moitié.`); break
      case 'deplacer': {
        if (it.cat === 'revision' && b.revision) { b.revision = { ...b.revision, jours: it.jours }; faits.push(`Ta révision se fait désormais le ${listeJours(it.jours)}.`) }
        else if (it.cat === 'apprentissage' && b.appr) { b.appr = { ...b.appr, jours: it.jours }; faits.push(`Ton apprentissage se fait désormais le ${listeJours(it.jours)}.`) }
        else if (b.autres[it.cat]) { b.autres[it.cat] = { ...b.autres[it.cat], jours: it.jours, mode: b.autres[it.cat].mode ?? 'repartir', portee: b.autres[it.cat].portee ?? 'semaine' }; faits.push(`Ta ${NOMS[it.cat]?.toLowerCase() ?? it.cat} passe au ${listeJours(it.jours)}.`) }
        else erreurs.push(`Tu n’as pas encore de ${NOMS[it.cat]?.toLowerCase() ?? it.cat} dans ton programme. Dis-moi quel passage tu veux.`)
        if (it.jours.some((j) => b.par.repos.includes(j))) erreurs.push(`Attention, le ${listeJours(it.jours.filter((j) => b.par.repos.includes(j)))} est un jour de repos : rien n’y sera placé.`)
        break
      }
      case 'retirer':
        if (it.cat === 'revision') b.revision = undefined
        else if (it.cat === 'apprentissage') b.appr = undefined
        else if (it.cat === 'jadid') b.jadid = undefined
        else delete b.autres[it.cat]
        faits.push(`J’ai retiré la ${NOMS[it.cat]?.toLowerCase() ?? it.cat} de ton programme.`); break
      case 'oui': if (sujet === 'devoir') { b.devoir = true; faits.push('Ton devoir est ajouté chaque jour.') } break
      case 'non': if (sujet === 'devoir') { b.devoir = false; refus = 'devoir' } break
      case 'valider': valider = true; break
    }
  }
  return { b, faits, erreurs, valider, refus }
}

/** Interprète une réponse libre à la question en cours (ex. « répartie sur la semaine » après une question de fréquence). */
function reponseContextuelle(sujet: string | undefined, texte: string, b: Brouillon): Intention[] {
  if (!sujet) return []
  const t = normaliser(texte)
  if (sujet === 'repos') { const j = joursCites(t); if (j.length) return [{ type: 'repos', jours: j }]; if (/aucun|pas de/.test(t)) return [{ type: 'repos', jours: [] }] }
  if (sujet === 'acquis') { const p = passagesCites(t); if (p.length) return [{ type: 'acquis', passages: p }]; if (/^(oui|ok|d'accord|tout)/.test(t)) return [{ type: 'acquis', passages: acquisProgression() }] }
  if (sujet === 'quantite') { const q = quantiteCitee(t); if (q) return [{ type: 'apprentissage', quantite: q }] }
  if (sujet === 'depart') { const p = passagesCites(t); if (p.length) return [{ type: 'apprentissage', depart: p[0] }] }
  if (sujet.startsWith('mode:')) { const m = modeCite(t); if (m.mode) return [{ type: 'passage', cat: sujet.slice(5), ...m }] }
  if (sujet.startsWith('passage:')) { const p = passagesCites(t); if (p.length) return [{ type: 'passage', cat: sujet.slice(8), passage: p[0] }] }
  if (sujet === 'devoir') { if (/^(oui|ok|d'accord|ajoute|volontiers)/.test(t)) return [{ type: 'oui' }]; if (/^non/.test(t)) return [{ type: 'non' }] }
  void b
  return []
}

function sujetDe(m: Message | null, b: Brouillon): string | undefined {
  if (!m) return undefined
  const s = m.choix?.find((c) => c.sujet)?.sujet
  if (s) return s
  if (b.appr && !b.appr.quantite) return 'quantite'
  if (b.appr && !b.appr.depart) return 'depart'
  const sansPassage = Object.entries(b.autres).find(([, a]) => !a.passage)
  if (sansPassage) return 'passage:' + sansPassage[0]
  return undefined
}

/* ---------- Écran ---------- */

export default function Assistant() {
  const naviguer = useNavigate()
  const [b, setB] = useState<Brouillon>(() => ({ par: periodeParDefaut(), reposDit: false, acquis: [], autres: {} }))
  const [refusees, setRefusees] = useState<Set<string>>(new Set())
  const [messages, setMessages] = useState<Message[]>(() => [msgA([
    `As salam aleyki ${MODE_REEL ? lireProfils().eleves[moiId('maryam')]?.prenom ?? '' : eleve.prenom}, je suis ton assistant coranique.`,
    (() => { const r = resumeProgression(); return `J’ai repris ta progression : ${r.pages} pages mémorisées, dont ${r.consolider} à consolider${r.enCours.length ? `, et ${r.enCours.join(', ')} en cours d’apprentissage` : ''}.` })(),
    ...(introDevoirs() ? [introDevoirs()!] : []),
    'Explique-moi avec tes mots ce que tu veux travailler, et je te propose un programme. Tu peux choisir la période en haut de l’écran.',
  ], { choix: [{ libelle: 'Exemple : réviser mes acquis, apprendre une demi-page par jour', intentions: [] }] })])
  const [texte, setTexte] = useState('')
  const [reflechit, setReflechit] = useState(false)
  const fil = useRef<HTMLDivElement>(null)
  const zone = useRef<HTMLTextAreaElement>(null)

  const consignes = useMemo(() => versConsignes(b), [b])
  const categories = useMemo(() => (b.devoir ? [...CATEGORIES_BASE, CAT_DEVOIR] : CATEGORIES_BASE), [b.devoir])
  const taches = useMemo(() => generer(b.par, consignes, contexteEleve()), [b.par, consignes])
  const dernierApercu = [...messages].reverse().find((m) => m.apercu)?.id

  useEffect(() => { fil.current?.scrollTo({ top: fil.current.scrollHeight, behavior: 'smooth' }) }, [messages, reflechit])

  const repondre = (texteEleve: string, intentionsDirectes?: Intention[], sujetChoix?: string) => {
    if (!texteEleve.trim()) return
    const derniere = [...messages].reverse().find((m) => m.de === 'assistant') ?? null
    const sujet = sujetChoix ?? sujetDe(derniere, b)
    setMessages((m) => [...m, { id: nouvelId('m'), de: 'eleve', lignes: [texteEleve] }])
    setReflechit(true)
    window.setTimeout(async () => {
      let intentions = intentionsDirectes ?? comprendre(texteEleve)
      if (!intentionsDirectes) {
        const ctx = reponseContextuelle(sujet, texteEleve, b)
        if (ctx.length && !intentions.some((i) => !['oui', 'non'].includes(i.type))) intentions = ctx
        else if (ctx.length && intentions.length === 0) intentions = ctx
        // L'IA (Cloudflare Workers AI) prend le relais quand la compréhension locale ne suffit pas.
        if (intentions.length === 0 || (texteEleve.length > 140 && intentions.length < 2)) {
          const ia = await comprendreAvecIA(texteEleve, derniere?.lignes.filter((l) => !l.startsWith('• ')).join(' ') ?? '')
          if (ia && ia.length > intentions.length) intentions = ia
        }
      }
      const { b: nb, faits, erreurs, valider, refus } = appliquer(b, intentions, sujet)
      const nRef = new Set(refusees); if (refus) nRef.add(refus)
      setRefusees(nRef)
      setB(nb)
      const sortie: Message[] = []
      if (valider) {
        const cs = versConsignes(nb)
        const ts = generer(nb.par, cs, contexteEleve())
        if (ts.length === 0) sortie.push(msgA(['Il n’y a encore rien à enregistrer. Dis-moi ce que tu veux travailler.']))
        else {
          const nouveau = { parametres: nb.par, consignes: cs, categories: nb.devoir ? [...CATEGORIES_BASE, CAT_DEVOIR] : CATEGORIES_BASE, taches: ts, source: 'assistant' as const }
          const alt = altCourant()
          if (alt) {
            enregistrerAlternatif(alt, nouveau)
            naviguer('/eleve/coran', { state: { message: `« ${nomAlternatif(alt)} » est enregistré. Ton programme habituel reste inchangé.` } })
          } else {
            enregistrerProgramme(nouveau)
            naviguer('/eleve/coran', { state: { message: 'Ton programme est enregistré. Il apparaît aussi dans ton suivi du jour.' } })
          }
          return
        }
      }
      if (intentions.length === 0) {
        sortie.push(msgA(['Je n’ai pas bien compris. Peux-tu reformuler ? Par exemple : « je connais le Juz Amma et je veux le réviser chaque semaine », « apprendre 5 versets par jour à partir d’Al-Qalam verset 16 », « ma tilawah de la page 120 à 130 ».']))
      } else {
        if (erreurs.length) sortie.push(msgA(erreurs))
        const q = prochaineQuestion(nb, nRef)
        if (q) { if (faits.length) q.lignes = ['C’est noté.', ...q.lignes]; sortie.push(q) }
        else {
          const cs = versConsignes(nb)
          const avertis: string[] = []
          const rev = cs.find((c) => c.cat === 'revision')
          if (rev) {
            const r = resumeRevision(nb.par, rev)
            avertis.push(`Révision : ${r.pages} pages à revoir chaque semaine sur ${r.jours} jours, soit environ ${String(Math.round(r.parJour * 10) / 10).replace('.', ',')} pages par jour${nb.par.allege.length ? ' (moitié moins les jours allégés)' : ''}.`)
            if (rev.sourates && rev.acquis?.some((p) => p.type === 'pages' ? p.a - p.de >= 40 : false)) avertis.push('Certaines sourates, comme Al-Baqara, sont plus longues qu’une journée de révision : ces jours-là seront plus chargés.')
          }
          const premiere = !messages.some((m) => m.apercu)
          sortie.push(msgA([
            premiere ? 'Voici ce que j’ai compris :' : faits.length ? 'C’est fait. Voici ton programme mis à jour :' : 'Voici ton programme :',
            ...(premiere ? cs.map((c) => `• ${categories.find((k) => k.cle === c.cat)?.nom ?? (c.cat === 'devoir' ? 'Devoir' : c.cat)} : ${resumeConsigne(c)}`) : faits.map((f) => `• ${f}`)),
            `• Repos : ${listeJours(nb.par.repos)}. Période : du ${dateCourte(nb.par.debut)} au ${dateCourte(nb.par.fin)}.`,
            ...avertis,
            'Tu peux me demander des changements, par exemple « allège mon mercredi » ou « déplace ma tilawah au vendredi », ou valider ton programme.',
          ], { apercu: true }))
        }
      }
      setMessages((m) => [...m, ...sortie])
      setReflechit(false)
    }, 450)
  }

  const envoyer = () => { const t = texte; setTexte(''); repondre(t); zone.current?.focus() }
  const choisir = (c: Choix) => {
    if (c.intentions.length === 0 && c.libelle.startsWith('Exemple')) {
      setTexte('Je connais les 60 premières pages du Coran ainsi que le Juz Amma. J’aimerais revoir l’ensemble de mes acquis chaque semaine, apprendre une demi-page par jour et faire ma tilawah de la page 120 à la page 130. Je souhaite garder le samedi et le dimanche comme jours de repos.')
      zone.current?.focus(); return
    }
    repondre(c.libelle, c.intentions, c.sujet)
  }
  const modifierALaMain = () => {
    try { sessionStorage.setItem(CLE_BROUILLON, JSON.stringify({ parametres: b.par, consignes, categories })) } catch { /* rien */ }
    naviguer('/eleve/coran/programme/manuel' + (altCourant() ? `?alt=${altCourant()}` : ''))
  }
  const changerPeriode = (m: Partial<Parametres>) => setB({ ...b, par: { ...b.par, ...m } })

  const dates = joursEntre(b.par.debut, b.par.fin)
  const lundis = [...new Set(dates.map(lundiDe))]
  const [semaine, setSemaine] = useState(0)
  const lundi = lundis[Math.min(semaine, lundis.length - 1)] ?? lundiDe(b.par.debut)
  const pFictif = { ...programmeActuel(), categories }

  return (
    <div className="assistant-racine" style={{ maxWidth: 560, margin: '0 auto', height: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--beige)' }}>
      <header style={{ padding: 'calc(env(safe-area-inset-top) + 12px) 18px 12px', borderBottom: '1px solid var(--sable)', background: 'var(--beige)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link to="/eleve/coran" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -10, color: 'var(--encre)' }}><Retour /></Link>
          <div style={{ flex: 1 }}>
            <h1 className="titre-page" style={{ fontSize: 24 }}>Assistant coranique</h1>
            <p className="discret" style={{ margin: 0, fontSize: 11.5 }}>{altCourant() ? `Pour « ${nomAlternatif(altCourant())} »` : 'IA Cloudflare · calculs sur le mushaf de Médine'}</p>
          </div>
        </div>
        <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'auto 1fr auto 1fr', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--encre-douce)' }}>
          <span>Du</span>
          <input aria-label="Date de début" type="date" value={b.par.debut} onChange={(e) => e.target.value && changerPeriode({ debut: e.target.value, fin: e.target.value > b.par.fin ? ajouterJours(e.target.value, 6) : b.par.fin })}
            style={{ height: 38, minWidth: 0, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 8px', font: '16px var(--texte)', color: 'var(--encre)' }} />
          <span>au</span>
          <input aria-label="Date de fin" type="date" value={b.par.fin} min={b.par.debut} onChange={(e) => e.target.value && changerPeriode({ fin: e.target.value })}
            style={{ height: 38, minWidth: 0, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 8px', font: '16px var(--texte)', color: 'var(--encre)' }} />
        </div>
      </header>

      <div ref={fil} role="log" aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 8px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.map((m) => (
          <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: m.de === 'eleve' ? 'flex-end' : 'flex-start', gap: 8 }}>
            <div style={{ maxWidth: m.apercu && m.id === dernierApercu ? '100%' : '88%', width: m.apercu && m.id === dernierApercu ? '100%' : undefined, padding: '11px 14px', borderRadius: m.de === 'eleve' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
              background: m.de === 'eleve' ? 'var(--bordeaux)' : 'var(--beige-clair)', color: m.de === 'eleve' ? 'var(--beige)' : 'var(--encre)', border: m.de === 'eleve' ? 'none' : '1px solid var(--sable)', fontSize: 14.5, lineHeight: 1.5 }}>
              {m.lignes.map((l, k) => l.startsWith('• ')
                ? <p key={k} style={{ margin: '4px 0 0', paddingLeft: 14, textIndent: -10 }}>{l}</p>
                : <p key={k} style={{ margin: k ? '8px 0 0' : 0 }}>{l}</p>)}

              {m.apercu && m.id === dernierApercu && (
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--sable)' }}>
                  <p className="etiquette" style={{ margin: 0 }}>Aperçu de ton programme</p>
                  {lundis.length > 1 && (
                    <div style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '8px 0 2px', scrollbarWidth: 'none' }}>
                      {lundis.map((l, i) => <button key={l} type="button" onClick={() => setSemaine(i)} className={'puce' + (i === semaine ? ' active' : '')} style={{ flexShrink: 0, height: 30, fontSize: 12 }}>Sem. {i + 1}</button>)}
                    </div>
                  )}
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {dates.filter((d) => lundiDe(d) === lundi).map((d) => {
                      const duJour = taches.filter((t) => t.date === d)
                      return (
                        <div key={d}>
                          <p style={{ margin: 0, fontSize: 11.5, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, color: b.par.repos.includes(jourSemaine(d)) ? '#A08A78' : 'var(--encre-douce)' }}>{JOURS[jourSemaine(d)]} {dateCourte(d)}</p>
                          {duJour.length === 0
                            ? <p className="discret" style={{ margin: '2px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 16 }}>{b.par.repos.includes(jourSemaine(d)) ? 'Jour de repos' : 'Rien de prévu'}</p>
                            : <div style={{ marginTop: 5, display: 'flex', flexDirection: 'column', gap: 6 }}>{duJour.map((t) => <CarteTache key={t.id} t={t} p={pFictif} />)}</div>}
                        </div>
                      )
                    })}
                  </div>
                  <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <button type="button" className="bouton large" disabled={taches.length === 0} onClick={() => repondre('Je valide mon programme', [{ type: 'valider' }])}>Valider mon programme</button>
                    <button type="button" className="bouton-contour" onClick={modifierALaMain} style={{ justifyContent: 'center' }}>Modifier à la main</button>
                  </div>
                </div>
              )}
            </div>
            {m.choix && m.id === messages[messages.length - 1].id && !reflechit && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxWidth: '100%' }}>
                {m.choix.map((c) => (
                  <button key={c.libelle} type="button" onClick={() => choisir(c)}
                    style={{ minHeight: 36, padding: '7px 13px', borderRadius: 18, border: '1px solid var(--bordeaux)', background: 'transparent', color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700, textAlign: 'left' }}>{c.libelle}</button>
                ))}
              </div>
            )}
          </div>
        ))}
        {reflechit && <p className="discret" aria-label="L’assistant réfléchit" style={{ margin: 0, fontSize: 20, letterSpacing: 3 }}>···</p>}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); envoyer() }}
        style={{ padding: '10px 14px calc(env(safe-area-inset-bottom) + 10px)', borderTop: '1px solid var(--sable)', background: 'var(--beige-clair)', display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <textarea ref={zone} rows={1} value={texte} placeholder="Écris ce que tu souhaites…" aria-label="Ton message"
          onChange={(e) => { setTexte(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px' }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoyer() } }}
          style={{ flex: 1, minHeight: 44, maxHeight: 140, resize: 'none', borderRadius: 22, border: '1px solid var(--sable-fonce)', background: 'var(--beige)', padding: '11px 16px', font: '16px/1.4 var(--texte)', color: 'var(--encre)' }} />
        <button type="submit" aria-label="Envoyer" disabled={!texte.trim() || reflechit}
          style={{ width: 44, height: 44, borderRadius: 22, border: 0, background: 'var(--bordeaux)', color: 'var(--beige)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: !texte.trim() || reflechit ? 0.45 : 1, flexShrink: 0 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </div>
  )
}
