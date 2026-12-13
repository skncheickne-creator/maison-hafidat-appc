// Notifications calculées à partir des données partagées (aucune saisie manuelle) :
// · enseignante : nouveau suivi renseigné par une de ses élèves ; élève sans suivi depuis plusieurs jours (jours de repos exclus) ;
// · élève : nouvelle fiche de cours ; mot de son enseignante sur un suivi.
// Les identifiants sont ceux que le serveur utilise (fonction « automatisations ») : une notification n'apparaît qu'une fois.

import { moiId } from '../auth/session'
import type { Notif } from '../commun/Notifications'
import { useMesEleves } from '../donnees/mesEleves'
import { useProgrammes } from '../programme/store'
import { useCoursTous } from '../cours/store'
import { dateCourte } from '../programme/moteur'
import { joursManquants, useSuivis } from './store'

const ilYa = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
const DEUX_JOURS = 2 * 24 * 60

/** Nombre de jours sans suivi à partir duquel l'enseignante et l'administration sont alertées. */
export const SEUIL_ALERTE = 2

export function useNotifsEnseignante(): Notif[] {
  const d = useSuivis(); useProgrammes()
  const eleves = useMesEleves()
  const notifs: Notif[] = []
  for (const e of eleves) {
    for (const s of Object.values(d.suivis)) {
      if (s.eleve !== e.id || ilYa(s.renseigneLe) > DEUX_JOURS) continue
      notifs.push({ id: `suivi-${s.eleve}-${s.date}`, categorie: 'suivis', titre: `${e.prenom} a renseigné son suivi du ${dateCourte(s.date)}.`,
        ilYaMin: ilYa(s.renseigneLe), lien: `/enseignante/eleves/${e.id}/suivis`, action: 'Consulter le suivi' })
    }
    const manquants = joursManquants(e.id, 7, d)
    if (manquants.length >= SEUIL_ALERTE)
      notifs.push({ id: `alerte-${e.id}-${manquants[manquants.length - 1]}`, categorie: 'suivis', titre: `${e.prenom} n’a pas renseigné son suivi depuis ${manquants.length} jours.`,
        detail: 'Jours de repos non comptés.', ilYaMin: 0, lien: `/enseignante/eleves/${e.id}/suivis`, action: 'Voir ses suivis' })
  }
  return notifs
}

export function useNotifsEleve(): Notif[] {
  const d = useSuivis()
  const { fiches } = useCoursTous()
  const moi = moiId('maryam')
  const notifs: Notif[] = []
  for (const c of Object.values(d.commentaires)) {
    if (c.eleve !== moi || ilYa(c.le) > DEUX_JOURS) continue
    notifs.push({ id: `mot-${c.eleve}-${c.date}`, categorie: 'devoirs', titre: `${c.par} a commenté ton suivi du ${dateCourte(c.date)}.`, ilYaMin: ilYa(c.le), lien: '/eleve/suivi', action: 'Lire' })
  }
  for (const f of fiches) {
    if (f.eleve !== moi || !f.publieeLe || ilYa(f.publieeLe) > DEUX_JOURS) continue
    notifs.push({ id: `fiche-${f.id}`, categorie: 'devoirs', titre: 'Ta fiche de suivi est disponible.', detail: `Cours du ${dateCourte(f.date)}`, ilYaMin: ilYa(f.publieeLe), lien: `/eleve/coran/fiches/${f.id}`, action: 'Consulter ma fiche' })
  }
  return notifs
}
