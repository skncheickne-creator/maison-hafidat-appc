// Worker Cloudflare de Maison Hafidat.
// Il sert l'application (fichiers statiques) et une seule route d'API : /api/assistant,
// qui demande à Workers AI (offre gratuite) de traduire le message de l'élève en consignes structurées.
// L'IA ne calcule rien : les pages, versets et répartitions sont faits par le moteur de règles de l'application.

interface Env {
  AI: { run: (modele: string, entree: unknown) => Promise<unknown> }
  ASSETS: { fetch: (r: Request) => Promise<Response> }
}

const MODELE = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'

const REF = {
  type: 'object',
  properties: {
    nom_sourate_debut: { type: 'string' }, sourate_debut: { type: 'integer' }, verset_debut: { type: 'integer' },
    nom_sourate_fin: { type: 'string' }, sourate_fin: { type: 'integer' }, verset_fin: { type: 'integer' },
    page_debut: { type: 'integer' }, page_fin: { type: 'integer' },
    juz_debut: { type: 'integer' }, juz_fin: { type: 'integer' },
  },
}

const SCHEMA = {
  type: 'object',
  properties: {
    intentions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['acquis', 'revision', 'apprentissage', 'jadid', 'passage', 'repos', 'periode', 'allege', 'deplacer', 'retirer', 'valider', 'oui', 'non'] },
          categorie: { type: 'string', enum: ['revision', 'apprentissage', 'jadid', 'tilawah', 'lecture', 'recuperation'] },
          passages: { type: 'array', items: REF },
          quantite_valeur: { type: 'number' },
          quantite_unite: { type: 'string', enum: ['page', 'verset'] },
          mode: { type: 'string', enum: ['quotidien', 'repartir'] },
          portee: { type: 'string', enum: ['semaine', 'periode'] },
          jours: { type: 'array', items: { type: 'integer' } },
          sourates_entieres: { type: 'boolean' },
          derniers_jours: { type: 'integer' },
          debut: { type: 'string' },
          fin: { type: 'string' },
        },
        required: ['type'],
      },
    },
  },
  required: ['intentions'],
}

function consignes(aujourdhui: string, question: string) {
  return `Tu aides une élève d'un institut de mémorisation du Coran à préparer son programme. Tu ne réponds pas avec des phrases :
tu extrais UNIQUEMENT ce que l'élève a dit, sous forme d'intentions JSON. N'invente jamais de passage, de quantité ou de jour qu'elle n'a pas mentionné.
Aujourd'hui : ${aujourdhui}. Jours : 0 = dimanche, 1 = lundi, 2 = mardi, 3 = mercredi, 4 = jeudi, 5 = vendredi, 6 = samedi.
${question ? `Question à laquelle elle répond : « ${question} ».` : ''}

Types d'intentions :
- acquis : passages qu'elle connaît déjà par cœur (« je connais », « j'ai mémorisé »). Mets-les dans passages.
- revision : elle veut réviser ses acquis. sourates_entieres = true si elle préfère réviser par sourates entières, false si par pages. jours si elle précise des jours.
- apprentissage : nouvelle mémorisation. quantite_valeur + quantite_unite (« une demi-page » = 0.5 page, « 5 versets » = 5 verset). Le point de départ éventuel dans passages.
- jadid : révision de ce qu'elle a appris récemment. derniers_jours si précisé.
- passage : tilawah, lecture ou récupération (categorie). passages, mode (quotidien = le même passage chaque jour ; repartir = réparti), portee (semaine ou periode), jours.
- repos : jours de repos (jours, liste vide si aucun).
- periode : dates debut et fin au format AAAA-MM-JJ.
- allege : alléger certains jours (jours).
- deplacer : déplacer une catégorie vers certains jours (categorie, jours).
- retirer : retirer une catégorie (categorie).
- valider : elle valide son programme. oui / non : réponse simple à la question posée.

Passages : utilise les champs qui correspondent exactement à ce qu'elle a dit.
- Sourates : nom_sourate_debut (nom tel qu'elle l'écrit) ET sourate_debut (numéro de la sourate dans le Coran), verset_debut si précisé ; de même pour la fin.
- Pages du mushaf de Médine : page_debut, page_fin (« les 60 premières pages » = page 1 à 60).
- Juz : juz_debut, juz_fin (Juz Amma = 30, Juz Tabarak = 29).
Réponds seulement avec le JSON demandé.`
}

async function assistant(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const origine = request.headers.get('Origin')
  if (origine && new URL(origine).host !== url.host) return Response.json({ erreur: 'origine' }, { status: 403 })
  let corps: { message?: unknown; question?: unknown; aujourdhui?: unknown }
  try { corps = await request.json() } catch { return Response.json({ erreur: 'format' }, { status: 400 }) }
  const message = typeof corps.message === 'string' ? corps.message.slice(0, 1500).trim() : ''
  if (!message) return Response.json({ erreur: 'message vide' }, { status: 400 })
  const question = typeof corps.question === 'string' ? corps.question.slice(0, 400) : ''
  const aujourdhui = typeof corps.aujourdhui === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corps.aujourdhui) ? corps.aujourdhui : new Date().toISOString().slice(0, 10)

  try {
    const r = await env.AI.run(MODELE, {
      messages: [{ role: 'system', content: consignes(aujourdhui, question) }, { role: 'user', content: message }],
      response_format: { type: 'json_schema', json_schema: SCHEMA },
      max_tokens: 700,
      temperature: 0,
    }) as { response?: unknown }
    const brut = r?.response
    const donnees = typeof brut === 'string' ? JSON.parse(brut) : brut
    const intentions = Array.isArray((donnees as { intentions?: unknown })?.intentions) ? (donnees as { intentions: unknown[] }).intentions.slice(0, 12) : []
    return Response.json({ intentions }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    // Quota gratuit du jour atteint, ou réponse inexploitable : l'application garde sa compréhension locale.
    return Response.json({ erreur: 'ia indisponible', detail: String(e).slice(0, 200) }, { status: 503 })
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/assistant') {
      if (request.method === 'POST') return assistant(request, env)
      if (request.method === 'GET') return Response.json({ assistant: 'Workers AI', branche: typeof env.AI?.run === 'function' })
      return new Response(null, { status: 405 })
    }
    if (url.pathname.startsWith('/api/')) return Response.json({ erreur: 'introuvable' }, { status: 404 })
    return env.ASSETS.fetch(request)
  },
}
