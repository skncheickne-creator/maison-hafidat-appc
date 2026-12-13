// Accès enseignante à ses élèves : liste, progression et fiches de suivi de chacune.
// L'enseignante voit et met à jour les mêmes données que l'élève.

import { Link, useParams } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import AvatarPerso from '../commun/AvatarPerso'
import { MODE_REEL } from '../auth/local'
import { moiId } from '../auth/session'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import Tracker from './Tracker'
import { PageJuz, PageSourate } from './Pages'

/** Élèves de l'enseignante connectée. En démonstration : Maryam, à qui appartiennent les données fictives. */
export function useMesEleves() {
  const { eleves } = useProfils()
  const moi = moiId('amina')
  return Object.values(eleves)
    .filter((e) => (MODE_REEL ? e.enseignanteId === moi : e.id === 'maryam'))
    .sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'))
}
const useAuteur = () => { const moi = useEquipe().enseignantes[moiId('amina')]; return moi ? `Moualima ${moi.prenom}` : 'Moualima' }

export function ListeEleves() {
  const eleves = useMesEleves()
  const lien = { display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'var(--encre)' } as const
  return (
    <div className="ecran">
      <h1 className="titre-page">Mes élèves</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>Ouvrez une élève pour sa progression, ou ses fiches de suivi.</p>
      {eleves.length === 0 && <p style={{ marginTop: 22, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Aucune élève ne vous est encore attribuée. L’administration vous les attribue depuis leur dossier.</p>}
      <ul className="liste" style={{ marginTop: 18 }}>
        {eleves.map((e) => (
          <li key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to={`/enseignante/eleves/${e.id}`} style={{ ...lien, flex: 1, minWidth: 180 }}>
              <AvatarPerso p={e} taille={42} />
              <span><span style={{ fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{e.prenom} {e.nom}</span><span className="discret" style={{ display: 'block', fontSize: 12.5 }}>Progression</span></span>
            </Link>
            <Link to={`/enseignante/eleves/${e.id}/fiches`} style={{ height: 36, padding: '0 12px', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--bordeaux)', borderRadius: 7, color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Fiches de suivi</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ProgressionEleve() {
  const { eleve = '' } = useParams()
  const p = useProfils().eleves[eleve]
  const prenom = p?.prenom ?? ''
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to="/enseignante/eleves" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p className="etiquette" style={{ margin: 0 }}>Mes élèves</p>
      </header>
      <h1 className="titre-page">Progression de {prenom}</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>{MODE_REEL ? `Pour l’instant, la progression reste enregistrée sur cet appareil. Son partage avec ${prenom} arrive à la prochaine mise à jour.` : `Vos mises à jour apparaissent aussitôt chez ${prenom}, avec votre nom.`}</p>
      <Link to={`/enseignante/eleves/${eleve}/fiches`} style={{ display: 'inline-block', marginTop: 10, fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Fiches de suivi de {prenom} ›</Link>
      <Tracker base={`/enseignante/eleves/${eleve}`} />
    </div>
  )
}

export function JuzEleve() {
  const { eleve = '' } = useParams()
  return <PageJuz base={`/enseignante/eleves/${eleve}`} retour={`/enseignante/eleves/${eleve}`} auteur={useAuteur()} />
}
export function SourateEleve() {
  const { eleve = '' } = useParams()
  return <PageSourate base={`/enseignante/eleves/${eleve}`} retour={`/enseignante/eleves/${eleve}?vue=sourate`} auteur={useAuteur()} />
}
