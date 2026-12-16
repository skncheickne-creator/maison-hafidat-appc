// Groupe officiel « Groupe pédagogique Maison Hafidat » : l'administration et toutes les enseignantes au compte actif.
// La liste des membres est tenue à jour depuis l'espace d'administration : une enseignante activée rejoint le groupe,
// une enseignante suspendue ou partie en sort (elle ne reçoit plus les nouveaux messages et le groupe disparaît
// de sa messagerie). Chaque changement est annoncé dans le groupe par un court message de l'administration.

import { useEffect } from 'react'
import { MODE_REEL } from '../auth/local'
import { supabase } from '../auth/client'
import { useSession } from '../auth/session'
import { lireEquipe } from '../profil/equipe'
import { envoyerMessage, lireMessages } from './store'

export const CONV_PEDAGOGIQUE = 'groupe-pedagogique'
export const NOM_PEDAGOGIQUE = 'Groupe pédagogique Maison Hafidat'

let enCours = false
async function synchroniser() {
  if (enCours) return
  enCours = true
  try {
    const { data, error } = await supabase().from('comptes').select('role, dossier, statut').eq('role', 'enseignante')
    if (error || !data) return // liste illisible : on ne touche à rien
    const attendus = ['direction', ...data.filter((c) => c.role === 'enseignante' && c.statut === 'actif' && c.dossier).map((c) => `enseignante:${c.dossier}`)].sort()
    const dernier = Object.values(lireMessages()).filter((m) => m.conv === CONV_PEDAGOGIQUE).sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe))[0]
    const actuels = dernier ? [...dernier.membres].sort() : null
    if (actuels && actuels.join(',') === attendus.join(',')) return
    if (!actuels && attendus.length < 2) return // aucune enseignante active : le groupe sera créé avec la première
    const nom = (p: string) => `Moualima ${lireEquipe().enseignantes[p.slice(12)]?.prenom ?? ''}`.trim()
    const arrivees = attendus.filter((p) => !actuels?.includes(p)).filter((p) => p !== 'direction')
    const departs = (actuels ?? []).filter((p) => !attendus.includes(p))
    const texte = !actuels
      ? 'Bienvenue dans le groupe pédagogique de Maison Hafidat. Il réunit l’administration et toutes les enseignantes de l’institut.'
      : [arrivees.length ? `${arrivees.map(nom).join(', ')} ${arrivees.length > 1 ? 'rejoignent' : 'rejoint'} le groupe.` : '', departs.length ? `${departs.map(nom).join(', ')} ne ${departs.length > 1 ? 'font' : 'fait'} plus partie du groupe.` : ''].filter(Boolean).join(' ')
    envoyerMessage(CONV_PEDAGOGIQUE, attendus, texte, NOM_PEDAGOGIQUE)
  } finally { enCours = false }
}

/** À placer dans l'espace d'administration : vérifie le groupe à l'ouverture et toutes les 5 minutes. */
export function useGroupePedagogique() {
  const { compte, donneesPretes } = useSession()
  const admin = compte?.role === 'admin'
  useEffect(() => {
    if (!MODE_REEL || !admin || !donneesPretes) return
    void synchroniser()
    const t = window.setInterval(() => void synchroniser(), 5 * 60_000)
    return () => window.clearInterval(t)
  }, [admin, donneesPretes])
}
