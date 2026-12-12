// Appel de l'IA (Cloudflare Workers AI, via /api/assistant) et conversion de sa réponse en intentions.
// Chaque passage renvoyé par l'IA est revérifié ici avec les données du mushaf : les noms de sourates
// priment sur les numéros, les bornes sont ramenées dans les limites réelles. Rien n'est calculé par l'IA.

import { aujourdhuiIso, nbVersets, pagesJuz, type Passage } from './moteur'
import { passagesCites, type CatCle, type Intention } from './comprendre'

type RefIA = {
  nom_sourate_debut?: string; sourate_debut?: number; verset_debut?: number
  nom_sourate_fin?: string; sourate_fin?: number; verset_fin?: number
  page_debut?: number; page_fin?: number; juz_debut?: number; juz_fin?: number
}
type IntentionIA = {
  type?: string; categorie?: string; passages?: RefIA[]; quantite_valeur?: number; quantite_unite?: string
  mode?: string; portee?: string; jours?: number[]; sourates_entieres?: boolean; derniers_jours?: number; debut?: string; fin?: string
}

const entier = (x: unknown, min: number, max: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : undefined)
const CATS: CatCle[] = ['revision', 'apprentissage', 'jadid', 'tilawah', 'lecture', 'recuperation']
const date = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : undefined)

/** Numéro de sourate à partir de son nom, avec la même table que la compréhension locale. */
function sourateDuNom(nom: string | undefined): number | undefined {
  if (!nom) return undefined
  const p = passagesCites(nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''))
  return p[0]?.type === 'versets' ? p[0].de.s : undefined
}

function versPassage(r: RefIA): Passage | undefined {
  const jd = entier(r.juz_debut, 1, 30)
  if (jd) { const jf = entier(r.juz_fin, jd, 30) ?? jd; return { type: 'pages', de: pagesJuz(jd)[0], a: pagesJuz(jf)[1] } }
  const pd = entier(r.page_debut, 1, 604)
  if (pd) { const pf = entier(r.page_fin, 1, 604) ?? pd; return { type: 'pages', de: Math.min(pd, pf), a: Math.max(pd, pf) } }
  const s1 = sourateDuNom(r.nom_sourate_debut) ?? entier(r.sourate_debut, 1, 114)
  if (!s1) return undefined
  const s2 = sourateDuNom(r.nom_sourate_fin) ?? entier(r.sourate_fin, 1, 114) ?? s1
  const [a, b] = s1 <= s2 ? [s1, s2] : [s2, s1]
  const v1 = entier(r.verset_debut, 1, nbVersets(a)) ?? 1
  const v2 = entier(r.verset_fin, 1, nbVersets(b)) ?? nbVersets(b)
  if (a === b && v2 < v1) return { type: 'versets', de: { s: a, a: v2 }, a: { s: a, a: v1 } }
  return { type: 'versets', de: { s: a, a: v1 }, a: { s: b, a: v2 } }
}

export function depuisIA(liste: unknown[]): Intention[] {
  const r: Intention[] = []
  for (const brut of liste) {
    const i = brut as IntentionIA
    const passages = (Array.isArray(i.passages) ? i.passages : []).map(versPassage).filter((p): p is Passage => !!p)
    const jours = Array.isArray(i.jours) ? [...new Set(i.jours.map((j) => entier(j, 0, 6)).filter((j): j is number => j !== undefined))] : undefined
    const cat = CATS.includes(i.categorie as CatCle) ? (i.categorie as CatCle) : undefined
    switch (i.type) {
      case 'acquis': if (passages.length) r.push({ type: 'acquis', passages }); break
      case 'revision': r.push({ type: 'revision', ...(typeof i.sourates_entieres === 'boolean' ? { sourates: i.sourates_entieres } : {}), ...(jours?.length ? { jours } : {}) }); break
      case 'apprentissage': {
        const v = typeof i.quantite_valeur === 'number' && i.quantite_valeur > 0 ? Math.min(i.quantite_valeur, i.quantite_unite === 'verset' ? 50 : 10) : undefined
        const quantite = v ? { valeur: i.quantite_unite === 'verset' ? Math.round(v) : Math.max(0.5, Math.round(v * 2) / 2), unite: (i.quantite_unite === 'verset' ? 'verset' : 'page') as 'page' | 'verset' } : undefined
        r.push({ type: 'apprentissage', ...(quantite ? { quantite } : {}), ...(passages[0] ? { depart: passages[0] } : {}), ...(jours?.length ? { jours } : {}) }); break
      }
      case 'jadid': r.push({ type: 'jadid', ...(entier(i.derniers_jours, 1, 14) ? { derniersJours: entier(i.derniers_jours, 1, 14) } : {}), ...(passages[0] ? { passage: passages[0] } : {}) }); break
      case 'passage':
        if (cat && !['revision', 'apprentissage', 'jadid'].includes(cat)) r.push({ type: 'passage', cat, ...(passages[0] ? { passage: passages[0] } : {}),
          ...(i.mode === 'quotidien' || i.mode === 'repartir' ? { mode: i.mode } : {}), ...(i.portee === 'semaine' || i.portee === 'periode' ? { portee: i.portee } : {}), ...(jours?.length ? { jours } : {}) })
        break
      case 'repos': if (jours) r.push({ type: 'repos', jours }); break
      case 'periode': { const d = date(i.debut), f = date(i.fin); if (d && f && d <= f) r.push({ type: 'periode', debut: d, fin: f }); break }
      case 'allege': if (jours?.length) r.push({ type: 'allege', jours }); break
      case 'deplacer': if (cat && jours?.length) r.push({ type: 'deplacer', cat, jours }); break
      case 'retirer': if (cat) r.push({ type: 'retirer', cat }); break
      case 'valider': r.push({ type: 'valider' }); break
      case 'oui': r.push({ type: 'oui' }); break
      case 'non': r.push({ type: 'non' }); break
    }
  }
  return r
}

/** Demande à l'IA de comprendre un message. Renvoie null si le service est indisponible (hors ligne, quota du jour atteint…). */
export async function comprendreAvecIA(message: string, question: string): Promise<Intention[] | null> {
  try {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 15000)
    const r = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, question, aujourdhui: aujourdhuiIso() }), signal: ctl.signal })
    clearTimeout(t)
    if (!r.ok) return null
    const j = await r.json() as { intentions?: unknown[] }
    return Array.isArray(j.intentions) ? depuisIA(j.intentions) : null
  } catch { return null }
}
