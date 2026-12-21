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
import BandeauReajustement from '../programme/Reajustement'
import { ResultatsEvaluations } from '../evaluations/Resultats'
import { useMesEleves } from '../donnees/mesEleves'
import { PageJuz, PageSourate } from './Pages'
import { definirCible } from '../donnees/cible'
import { ResumeProgramme } from '../programme/ProgrammeEnseignante'

/** Élève de l'adresse, ouverte pour la progression et le programme. */
export function useEleveParam() { const { eleve = '' } = useParams(); definirCible(eleve); return eleve }

export { useMesEleves }
const useAuteur = () => { const moi = useEquipe().enseignantes[moiId('amina')]; return moi ? `Moualima ${moi.prenom}` : 'Moualima' }

export function ListeEleves() {
  const eleves = useMesEleves()
  const lien = { display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'var(--encre)' } as const
  return (
    <div className="ecran">
      <h1 className="titre-page">Mes élèves</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>Pour chaque élève : sa progression, ses suivis quotidiens et ses fiches de suivi.</p>
      {eleves.length === 0 && <p style={{ marginTop: 22, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Aucune élève ne vous est encore attribuée. L’administration vous les attribue depuis leur dossier.</p>}
      <ul className="liste liste-eleves" style={{ marginTop: 18 }}>
        {eleves.map((e) => (
          <li key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to={`/enseignante/eleves/${e.id}`} style={{ ...lien, flex: 1, minWidth: 180 }}>
              <AvatarPerso p={e} taille={42} />
              <span><span style={{ fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{e.prenom} {e.nom}</span><span className="discret" style={{ display: 'block', fontSize: 12.5 }}>Progression</span></span>
            </Link>
            <Link to={`/enseignante/eleves/${e.id}/programme`} style={{ height: 36, padding: '0 12px', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--bordeaux)', borderRadius: 7, color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Programme</Link>
            <Link to={`/enseignante/eleves/${e.id}/suivis`} style={{ height: 36, padding: '0 12px', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--bordeaux)', borderRadius: 7, color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Suivis</Link>
            <Link to={`/enseignante/eleves/${e.id}/fiches`} style={{ height: 36, padding: '0 12px', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--bordeaux)', borderRadius: 7, color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Fiches de suivi</Link>
            <Link to={`/enseignante/eleves/${e.id}/devoirs`} style={{ height: 36, padding: '0 12px', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--bordeaux)', borderRadius: 7, color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Devoirs</Link>
            <Link to={`/enseignante/eleves/${e.id}/evaluations`} style={{ height: 36, padding: '0 12px', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--bordeaux)', borderRadius: 7, color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Évaluations</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ProgressionEleve() {
  const eleve = useEleveParam()
  const p = useProfils().eleves[eleve]
  const prenom = p?.prenom ?? ''
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to="/enseignante/eleves" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p className="etiquette" style={{ margin: 0 }}>Mes élèves</p>
      </header>
      <h1 className="titre-page" style={{ marginTop: 6 }}>Progression de {prenom}</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>Vos mises à jour apparaissent aussitôt chez {prenom}, avec votre nom.</p>
      <p style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '10px 0 0' }}>
        <Link to={`/enseignante/eleves/${eleve}/programme`} style={{ fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Programme ›</Link>
        <Link to={`/enseignante/eleves/${eleve}/suivis`} style={{ fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Suivis quotidiens ›</Link>
        <Link to={`/enseignante/eleves/${eleve}/fiches`} style={{ fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Fiches de suivi ›</Link>
        <Link to={`/enseignante/eleves/${eleve}/devoirs`} style={{ fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Devoirs ›</Link>
        <Link to={`/enseignante/eleves/${eleve}/evaluations`} style={{ fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>Évaluations ›</Link>
      </p>
      <ResumeProgramme eleve={eleve} prenom={prenom} />
      <BandeauReajustement qui="enseignante" prenom={prenom} />
      <Tracker base={`/enseignante/eleves/${eleve}`} auteur={useAuteur()} />
    </div>
  )
}

export function JuzEleve() {
  const eleve = useEleveParam()
  return <PageJuz base={`/enseignante/eleves/${eleve}`} retour={`/enseignante/eleves/${eleve}`} auteur={useAuteur()} />
}
export function SourateEleve() {
  const eleve = useEleveParam()
  return <PageSourate base={`/enseignante/eleves/${eleve}`} retour={`/enseignante/eleves/${eleve}?vue=sourate`} auteur={useAuteur()} />
}

/** Évaluations de l'élève : résultats publiés par l'administration (lecture seule, sans copie corrigée). */
export function EvaluationsEleveEnseignante() {
  const eleve = useEleveParam()
  const prenom = useProfils().eleves[eleve]?.prenom ?? ''
  return (
    <div className="ecran ecran-etroit">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to={`/enseignante/eleves/${eleve}`} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p className="etiquette" style={{ margin: 0 }}>{prenom}</p>
      </header>
      <h1 className="titre-page" style={{ marginTop: 6 }}>Évaluations</h1>
      <p className="discret" style={{ margin: '6px 0 14px', fontSize: 13 }}>Résultats publiés par l’administration : note, statut, appréciation, points à retravailler et rattrapages.</p>
      <ResultatsEvaluations eleve={eleve} mode="enseignante" />
    </div>
  )
}
