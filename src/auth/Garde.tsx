// Protège les espaces : il faut être connectée, avec un compte actif et le bon rôle.
// L'administration peut ouvrir tous les espaces ; une élève ou une enseignante, seulement le sien.
// En service réel, les données partagées sont chargées avant l'affichage de l'espace.

import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { authConfiguree } from './client'
import { espaceDe, useSession, type Role } from './session'
import { demarrerSynchro } from '../donnees/synchro'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import { definirCible } from '../donnees/cible'
import { retablirSiPossible } from '../notifs/push'
import { IndicationPleinEcran } from '../commun/Installer'

const roleRequis = (chemin: string): Role => (chemin.startsWith('/enseignante') ? 'enseignante' : chemin.startsWith('/eleve') ? 'eleve' : 'admin')
const fond = { minHeight: '100dvh', background: '#FDF2EA', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 28, textAlign: 'center', gap: 14 } as const

function Message({ titre, texte, action }: { titre: string; texte: string; action?: React.ReactNode }) {
  return (
    <div style={fond}>
      <img src="/images/logo-complet-bordeaux.png" alt="Maison Hafidat" width={600} height={415} style={{ width: 120, height: 'auto' }} />
      <h1 style={{ margin: '8px 0 0', fontFamily: 'var(--titre)', fontWeight: 500, fontSize: 26, color: 'var(--bordeaux)' }}>{titre}</h1>
      <p style={{ margin: 0, maxWidth: 380, fontSize: 15, lineHeight: 1.6, color: 'var(--encre)' }}>{texte}</p>
      {action}
    </div>
  )
}

export default function Garde() {
  const { pret, session, compte, donneesPretes } = useSession()
  const { pathname } = useLocation()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const [echec, setEchec] = useState(false)
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    if (!authConfiguree || !compte || donneesPretes) return
    demarrerSynchro().catch(() => setEchec(true))
  }, [compte, donneesPretes, essai])
  // Notifications : l'appareil déjà autorisé est rattaché automatiquement au compte connecté (première connexion,
  // reconnexion, changement de compte), sans rien redemander ; vérifié de nouveau au retour sur l'application.
  useEffect(() => {
    if (!authConfiguree || !compte?.id) return
    void retablirSiPossible()
    const surRetour = () => { if (document.visibilityState === 'visible') void retablirSiPossible() }
    document.addEventListener('visibilitychange', surRetour)
    return () => document.removeEventListener('visibilitychange', surRetour)
  }, [compte?.id])

  if (!authConfiguree) return <Outlet />
  if (!pret) return <div style={fond} aria-busy="true" />
  if (!session || !compte || compte.statut === 'suspendu') return <Navigate to="/" replace />
  const requis = roleRequis(pathname)
  if (compte.role !== 'admin' && compte.role !== requis) return <Navigate to={espaceDe(compte.role)} replace />
  if (echec) return <Message titre="Connexion au serveur impossible" texte="Vos données n’ont pas pu être chargées. Vérifiez votre accès à internet puis réessayez."
    action={<button type="button" className="bouton" onClick={() => { setEchec(false); setEssai((n) => n + 1) }} style={{ borderRadius: 8, padding: '0 22px' }}>Réessayer</button>} />
  if (!donneesPretes) return <Message titre="Chargement…" texte="Préparation de votre espace." />
  // Une élève ou une enseignante dont la fiche n'existe pas encore côté serveur.
  const fiche = compte.role === 'eleve' ? eleves[compte.dossier ?? ''] : compte.role === 'enseignante' ? enseignantes[compte.dossier ?? ''] : true
  if (compte.role === 'eleve') definirCible(compte.dossier ?? '')
  if (!fiche) return <Message titre="Votre espace n’est pas encore prêt" texte="Votre fiche n’a pas encore été créée par l’administration de Maison Hafidat. Contactez-la, puis reconnectez-vous."
    action={<Link to="/?deconnexion=1" style={{ color: 'var(--bordeaux)', fontWeight: 700 }}>Se déconnecter</Link>} />
  return <><IndicationPleinEcran style={{ padding: 'calc(env(safe-area-inset-top) + 6px) 16px 6px', background: '#F3E6D6' }} /><Outlet /></>
}
