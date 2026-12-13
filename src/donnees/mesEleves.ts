import { MODE_REEL } from '../auth/local'
import { moiId } from '../auth/session'
import { useProfils } from '../profil/store'

/** Élèves de l'enseignante connectée. En démonstration : Maryam, à qui appartiennent les données fictives. */
export function useMesEleves() {
  const { eleves } = useProfils()
  const moi = moiId('amina')
  return Object.values(eleves)
    .filter((e) => (MODE_REEL ? e.enseignanteId === moi : e.id === 'maryam'))
    .sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'))
}
