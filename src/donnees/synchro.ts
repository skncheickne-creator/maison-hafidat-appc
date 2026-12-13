// Synchronisation avec Supabase (table « enregistrements »).
// À la connexion, les fiches que la personne a le droit de lire sont chargées dans les magasins de l'application ;
// ensuite, chaque modification est envoyée au serveur. Les règles d'accès (RLS) décident côté serveur
// de ce que chacune peut lire ou modifier : ce fichier n'est qu'un transport.
//
// Étape A : profils des élèves, abonnements, profils des enseignantes, dossiers administratifs.

import { supabase } from '../auth/client'
import { lireSession, marquerDonneesPretes, type Role } from '../auth/session'
import { ecouterAdmin, injecterAdmin, lireAdmin } from '../admin/store'
import { ecouterProfils, injecterProfils, lireProfils, type ProfilEleve } from '../profil/store'
import { ecouterEquipe, injecterEquipe, lireEquipe } from '../profil/equipe'

interface Ligne { collection: string; cle: string; eleve: string | null; enseignante: string | null; donnees: unknown }
type Portee = Pick<Ligne, 'eleve' | 'enseignante' | 'donnees'>

interface Liaison {
  collection: string
  roles: Role[]                                          // qui charge cette collection
  ecrit: (role: Role, cle: string, moi: string) => boolean // qui peut l'envoyer (l'administration : tout)
  extraire: () => Record<string, Portee>
  injecter: (lignes: Ligne[]) => void
  ecouter: (f: () => void) => () => void
}

const enseignanteDe = (eleve: string) => lireAdmin().eleves[eleve]?.enseignante ?? null
const sansCle = <T extends object, K extends keyof T>(o: T, k: K) => { const c = { ...o }; delete c[k]; return c }

const LIAISONS: Liaison[] = [
  {
    collection: 'profil_eleve', roles: ['admin', 'eleve', 'enseignante'],
    ecrit: (role, cle, moi) => role === 'eleve' && cle === moi,
    extraire: () => Object.fromEntries(Object.entries(lireProfils().eleves).map(([id, p]) =>
      [id, { eleve: id, enseignante: enseignanteDe(id) ?? p.enseignanteId ?? null, donnees: sansCle(p, 'enseignanteId') }])),
    injecter: (l) => injecterProfils({ eleves: Object.fromEntries(l.map((x) => [x.cle, { ...(x.donnees as ProfilEleve), enseignanteId: x.enseignante ?? undefined }])) }),
    ecouter: ecouterProfils,
  },
  {
    collection: 'abonnement', roles: ['admin', 'eleve', 'enseignante'],
    ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireProfils().abonnements).map(([id, a]) => [id, { eleve: id, enseignante: enseignanteDe(id), donnees: a }])),
    injecter: (l) => injecterProfils({ abonnements: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterProfils,
  },
  {
    collection: 'profil_enseignante', roles: ['admin', 'eleve', 'enseignante'],
    ecrit: (role, cle, moi) => role === 'enseignante' && cle === moi,
    extraire: () => Object.fromEntries(Object.entries(lireEquipe().enseignantes).map(([id, p]) => [id, { eleve: null, enseignante: id, donnees: p }])),
    injecter: (l) => injecterEquipe({ enseignantes: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterEquipe,
  },
  {
    collection: 'dossier_eleve', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireAdmin().eleves).map(([id, d]) => [id, { eleve: id, enseignante: d.enseignante, donnees: d }])),
    injecter: (l) => injecterAdmin({ eleves: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterAdmin,
  },
  {
    collection: 'dossier_enseignante', roles: ['admin'], ecrit: () => false,
    extraire: () => Object.fromEntries(Object.entries(lireAdmin().enseignantes).map(([id, d]) => [id, { eleve: null, enseignante: id, donnees: d }])),
    injecter: (l) => injecterAdmin({ enseignantes: Object.fromEntries(l.map((x) => [x.cle, x.donnees])) as never }),
    ecouter: ecouterAdmin,
  },
]

/* ---------- État ---------- */

const instantanes = new Map<string, Record<string, string>>() // dernière version connue du serveur, par collection
let enCours: Promise<void> | null = null
let minuteur: number | undefined
let demarree = false
let enAttente = false
const etatEnvoi = { erreur: false }
const abonnesEnvoi = new Set<() => void>()
export const ecouterEtatEnvoi = (f: () => void) => { abonnesEnvoi.add(f); return () => { abonnesEnvoi.delete(f) } }
export const lireEtatEnvoi = () => etatEnvoi.erreur
const signalerErreur = (e: boolean) => { if (etatEnvoi.erreur !== e) { etatEnvoi.erreur = e; abonnesEnvoi.forEach((f) => f()) } }

const empreinte = (p: Portee) => JSON.stringify(p)
const instantane = (l: Liaison) => Object.fromEntries(Object.entries(l.extraire()).map(([k, v]) => [k, empreinte(v)]))
const actives = () => { const r = lireSession().compte?.role; return r ? LIAISONS.filter((l) => l.roles.includes(r)) : [] }

/* ---------- Lecture ---------- */

async function toutLire(): Promise<Ligne[]> {
  const lignes: Ligne[] = []
  const collections = Array.from(new Set(actives().map((l) => l.collection)))
  for (let depuis = 0; ; depuis += 1000) {
    const { data, error } = await supabase().from('enregistrements').select('collection, cle, eleve, enseignante, donnees')
      .in('collection', collections).order('collection').order('cle').range(depuis, depuis + 999)
    if (error) throw error
    lignes.push(...(data as Ligne[]))
    if (!data || data.length < 1000) return lignes
  }
}

async function charger() {
  const lignes = await toutLire()
  for (const l of actives()) {
    l.injecter(lignes.filter((x) => x.collection === l.collection))
    instantanes.set(l.collection, instantane(l))
  }
}

/* ---------- Envoi ---------- */

async function envoyer() {
  const compte = lireSession().compte
  if (!compte) return
  const admin = compte.role === 'admin'
  let echec = false
  for (const l of actives()) {
    const avant = instantanes.get(l.collection) ?? {}
    const maintenant = l.extraire()
    const nouveau: Record<string, string> = { ...avant }
    const changees = Object.entries(maintenant).filter(([k, v]) => avant[k] !== empreinte(v))
    const supprimees = Object.keys(avant).filter((k) => !(k in maintenant))
    if (admin && changees.length) {
      const { error } = await supabase().from('enregistrements')
        .upsert(changees.map(([cle, v]) => ({ collection: l.collection, cle, ...v })), { onConflict: 'collection,cle' })
      if (error) { echec = true; console.warn('Synchronisation', l.collection, error.message) } else changees.forEach(([k, v]) => { nouveau[k] = empreinte(v) })
    } else {
      for (const [cle, v] of changees) {
        if (!l.ecrit(compte.role, cle, compte.dossier ?? '')) { nouveau[cle] = empreinte(v); continue } // modification locale non autorisée : ignorée
        const { error } = await supabase().from('enregistrements').update({ donnees: v.donnees }).eq('collection', l.collection).eq('cle', cle)
        if (error) { echec = true; console.warn('Synchronisation', l.collection, error.message) } else nouveau[cle] = empreinte(v)
      }
    }
    if (admin && supprimees.length) {
      const { error } = await supabase().from('enregistrements').delete().eq('collection', l.collection).in('cle', supprimees)
      if (error) { echec = true; console.warn('Synchronisation', l.collection, error.message) } else supprimees.forEach((k) => { delete nouveau[k] })
    }
    instantanes.set(l.collection, nouveau)
  }
  signalerErreur(echec)
  if (echec) planifier(10_000) // nouvel essai
}

function planifier(delai = 600) {
  enAttente = true
  window.clearTimeout(minuteur)
  minuteur = window.setTimeout(() => {
    enAttente = false
    enCours = (enCours ?? Promise.resolve()).then(envoyer).catch((e) => { console.warn(e); signalerErreur(true); planifier(10_000) })
  }, delai)
}

/** Rafraîchit depuis le serveur (retour sur l'application), sauf si des modifications attendent d'être envoyées. */
async function rafraichir() {
  if (enAttente || !lireSession().compte) return
  await enCours
  try { await charger() } catch (e) { console.warn('Rafraîchissement', e) }
}

/** Appelée à l'ouverture d'un espace par une personne connectée. Lève une erreur si le chargement échoue (nouvel essai possible). */
export async function demarrerSynchro() {
  if (demarree) return
  // Sans chargement réussi, rien n'est envoyé : on ne risque pas d'écraser le serveur avec une copie ancienne.
  await charger()
  demarree = true
  const vues = new Set<(f: () => void) => () => void>(actives().map((l) => l.ecouter))
  vues.forEach((ecouter) => ecouter(() => planifier()))
  window.addEventListener('focus', () => { void rafraichir() })
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void rafraichir() })
  marquerDonneesPretes()
}
