// Suivi automatique des abonnements et des paiements (sans prélèvement bancaire) :
// rappel avant l'échéance, demande de paiement le jour de l'échéance, première et deuxième relances, alerte à
// l'administration en cas de retard persistant. Le bouton « Payé » arrête les relances et confirme à l'élève.
// Les envois sont faits chaque matin par le serveur ; chaque étape ne part qu'une fois par échéance.

import { useSyncExternalStore } from 'react'
import { cleLocale } from '../auth/local'
import { lireProfils, majAbonnement, type Abonnement } from '../profil/store'
import { envoyerNotif } from '../notifs/store'
import { aujourdhui, lireAdmin, maj, nouvelId } from './store'

export type Etape = 'avant' | 'demande' | 'relance1' | 'relance2' | 'confirmation'
export interface ReglagesRelances {
  actif: boolean
  joursAvant: number
  relance1: number // jours après l'échéance
  relance2: number
  alerteAdmin: number
  email: boolean
  messages: Record<Etape, { titre: string; texte: string }>
}
export const ETAPES: Record<Etape, string> = {
  avant: 'Rappel avant l’échéance', demande: 'Demande de paiement (jour de l’échéance)', relance1: 'Première relance', relance2: 'Deuxième relance', confirmation: 'Confirmation de paiement',
}
export const REGLAGES_DEFAUT: ReglagesRelances = {
  actif: false, joursAvant: 5, relance1: 3, relance2: 10, alerteAdmin: 15, email: false,
  messages: {
    avant: { titre: '{prenom}, ton abonnement arrive à échéance', texte: 'Ton abonnement {formule} arrive à échéance le {echeance} ({montant}). Merci de prévoir ton règlement.' },
    demande: { titre: 'Règlement de ton abonnement', texte: 'Ton abonnement {formule} est à régler aujourd’hui : {montant}. Qu’Allah te facilite.' },
    relance1: { titre: '{prenom}, ton règlement est en attente', texte: 'Nous n’avons pas encore reçu le règlement de ton abonnement ({montant}, échéance du {echeance}). Si c’est déjà fait, merci de nous le signaler.' },
    relance2: { titre: 'Deuxième rappel : règlement de ton abonnement', texte: 'Ton règlement de {montant} (échéance du {echeance}) est toujours en attente. N’hésite pas à écrire à l’administration en cas de difficulté.' },
    confirmation: { titre: 'Merci {prenom}, ton paiement est bien reçu', texte: 'Ton règlement de {montant} est enregistré. Prochaine échéance : {echeance}.' },
  },
}

const CLE = 'mh-reglages-relances'
const abonnes = new Set<() => void>()
let cache: ReglagesRelances | null = null
const lire = (): ReglagesRelances => {
  if (cache) return cache
  try { const b = localStorage.getItem(cleLocale(CLE)); cache = b ? { ...REGLAGES_DEFAUT, ...JSON.parse(b) } : REGLAGES_DEFAUT } catch { cache = REGLAGES_DEFAUT }
  return cache!
}
const ecrire = (r: ReglagesRelances) => { cache = r; try { localStorage.setItem(cleLocale(CLE), JSON.stringify(r)) } catch { /* */ } abonnes.forEach((f) => f()) }
export const lireReglagesRelances = lire
export const injecterReglagesRelances = (r: ReglagesRelances) => ecrire({ ...REGLAGES_DEFAUT, ...r, messages: { ...REGLAGES_DEFAUT.messages, ...r.messages } })
export const ecouterReglagesRelances = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useReglagesRelances = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, lire, lire)
export const enregistrerReglagesRelances = (r: ReglagesRelances) => ecrire(r)

const MOIS: Record<string, number> = { Mensuelle: 1, Trimestrielle: 3, Semestrielle: 6, Annuelle: 12 }
export const montantDe = (a: Abonnement) => { const f = lireAdmin().formules[a.formule]; return f?.tarifs?.[a.periodicite] ?? f?.tarif ?? 0 }
const euros = (n: number) => `${n.toLocaleString('fr-FR')} €`
const dateFr = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
export const remplir = (t: string, v: Record<string, string>) => t.replace(/\{(prenom|formule|montant|echeance)\}/g, (_, k) => v[k] ?? '')

/** Bouton « Payé » : enregistre le paiement, avance l'échéance, arrête les relances et confirme à l'élève. */
export function marquerPaye(eleve: string, mode = 'À préciser') {
  const a = lireProfils().abonnements[eleve]; if (!a) return
  const montant = montantDe(a)
  const echeance = new Date(a.renouvellement + 'T12:00:00Z'); echeance.setUTCMonth(echeance.getUTCMonth() + (MOIS[a.periodicite] ?? 1))
  const suivante = echeance.toISOString().slice(0, 10)
  majAbonnement(eleve, { ...a, statut: 'À jour', renouvellement: suivante })
  const prenom = lireProfils().eleves[eleve]?.prenom ?? ''
  maj((d) => ({ paiements: [{ id: nouvelId('pay'), eleve, montant, date: aujourdhui(), mode, periode: `${a.periodicite} · échéance du ${dateFr(a.renouvellement)}`, statut: 'recu' as const }, ...d.paiements] }), `Paiement reçu : ${prenom} (${euros(montant)})`)
  const r = lire()
  const v = { prenom, formule: a.formule, montant: euros(montant), echeance: dateFr(suivante) }
  envoyerNotif({ pour: { type: 'eleve', id: eleve }, categorie: 'institut', titre: remplir(r.messages.confirmation.titre, v), detail: remplir(r.messages.confirmation.texte, v), lien: '/eleve/profil', action: 'Voir mon abonnement' })
}
export function suspendreRelances(eleve: string, suspendre: boolean) {
  const a = lireProfils().abonnements[eleve]; if (!a) return
  majAbonnement(eleve, { ...a, relancesSuspendues: suspendre })
  maj(() => ({}), `Relances automatiques ${suspendre ? 'suspendues' : 'réactivées'} : ${lireProfils().eleves[eleve]?.prenom ?? eleve}`)
}
