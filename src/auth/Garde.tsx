// Protège les espaces : il faut être connectée, avec un compte actif et le bon rôle.
// L'administration peut ouvrir tous les espaces ; une élève ou une enseignante, seulement le sien.

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { authConfiguree } from './client'
import { espaceDe, useSession, type Role } from './session'

const roleRequis = (chemin: string): Role => (chemin.startsWith('/enseignante') ? 'enseignante' : chemin.startsWith('/eleve') ? 'eleve' : 'admin')

export default function Garde() {
  const { pret, session, compte } = useSession()
  const { pathname } = useLocation()
  if (!authConfiguree) return <Outlet />
  if (!pret) return <div style={{ minHeight: '100dvh', background: '#FDF2EA' }} aria-busy="true" />
  if (!session || !compte || compte.statut === 'suspendu') return <Navigate to="/" replace />
  const requis = roleRequis(pathname)
  if (compte.role !== 'admin' && compte.role !== requis) return <Navigate to={espaceDe(compte.role)} replace />
  return <Outlet />
}
