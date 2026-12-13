// Administration › Suivi pédagogique : suivis quotidiens (sans statut « traité » : on regarde qui renseigne et qui ne
// renseigne pas, jours de repos exclus), fiches de cours, évaluations, présences. Filtres par élève, enseignante et période.

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCoursTous } from '../cours/store'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { STATUTS_PRESENCE, useAdmin, type StatutPresence } from './store'
import { BILANS, bilan, commentaireDe, joursManquants, suivisDe, useSuivis, type SuiviJour } from '../suivi/store'
import { SEUIL_ALERTE } from '../suivi/notifs'
import { useProgrammes } from '../programme/store'
import { useEcrire } from './Eleves'
import CadreAdmin, { EnTeteAdmin, Filtres, Note, Selecteur, Statut, Tableau, Vide, dateFr } from './ui'

type Vue = 'suivis' | 'fiches' | 'evaluations' | 'presences'

export default function PedagogieAdmin() {
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const cours = useCoursTous()
  const [params, setParams] = useSearchParams()
  const vue = (params.get('vue') ?? 'suivis') as Vue
  const statut = params.get('statut') ?? 'toutes'
  const ds = useSuivis(); useProgrammes()
  const [eleve, setEleve] = useState(params.get('eleve') ?? 'toutes')
  const [ens, setEns] = useState(params.get('enseignante') ?? 'toutes')
  const [periode, setPeriode] = useState('30')
  const [presence, setPresence] = useState<StatutPresence | 'tous'>('tous')
  const depuis = periode === 'tout' ? '0000' : new Date(Date.now() - Number(periode) * 86400000).toISOString().slice(0, 10)
  const ensDeNom = (nom: string) => Object.values(enseignantes).find((e) => nom.includes(e.prenom))?.id
  const filtre = <T extends { eleve: string; date: string }>(xs: T[], ensDe: (x: T) => string | undefined) => xs
    .filter((x) => eleve === 'toutes' || x.eleve === eleve)
    .filter((x) => ens === 'toutes' || ensDe(x) === ens)
    .filter((x) => x.date >= depuis)
    .sort((a, b) => b.date.localeCompare(a.date))
  const nomE = (id: string) => eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}` : id
  const lignesSuivi = Object.values(d.eleves)
    .filter((x) => x.statut === 'active' || x.statut === 'inscription')
    .filter((x) => eleve === 'toutes' || x.id === eleve)
    .filter((x) => ens === 'toutes' || x.enseignante === ens)
    .map((x) => ({ id: x.id, enseignante: x.enseignante, dernier: suivisDe(x.id, ds)[0], manquants: joursManquants(x.id, 7, ds) }))
    .sort((a, b) => b.manquants.length - a.manquants.length || nomE(a.id).localeCompare(nomE(b.id), 'fr'))
  const aRelancer = lignesSuivi.filter((x) => x.manquants.length >= SEUIL_ALERTE)
  const choix = (v: Vue) => setParams((p) => { const n = new URLSearchParams(p); n.set('vue', v); n.delete('statut'); return n })

  return (
    <CadreAdmin actif="pedagogie">
      <EnTeteAdmin titre="Suivi pédagogique" />
      <nav className="a-onglets" aria-label="Vues">
        {([['suivis', 'Suivis quotidiens'], ['fiches', 'Fiches de cours'], ['evaluations', 'Évaluations'], ['presences', 'Présences et cours']] as [Vue, string][]).map(([k, l]) => (
          <button key={k} type="button" className={vue === k ? 'actif' : ''} onClick={() => choix(k)}>{l}</button>
        ))}
      </nav>
      <div className="a-outils" style={{ marginTop: 14 }}>
        <Selecteur label="Élève" valeur={eleve} onChange={setEleve} options={[['toutes', 'Toutes les élèves'], ...Object.keys(d.eleves).filter((id) => eleves[id]).map((id) => [id, nomE(id)] as [string, string])]} />
        <Selecteur label="Enseignante" valeur={ens} onChange={setEns} options={[['toutes', 'Toutes les enseignantes'], ...Object.values(enseignantes).map((e) => [e.id, `${e.prenom} ${e.nom}`] as [string, string])]} />
        <Selecteur label="Période" valeur={periode} onChange={setPeriode} options={[['7', '7 derniers jours'], ['30', '30 derniers jours'], ['90', '3 derniers mois'], ['tout', 'Toute la période']]} />
      </div>

      {vue === 'suivis' && (
        <>
          <Filtres label="Élèves" valeur={statut} onChange={(v) => setParams((p) => { const n = new URLSearchParams(p); n.set('statut', v); return n })} options={[
            ['toutes', 'Toutes', lignesSuivi.length], ['non-renseigne', `Sans suivi depuis ${SEUIL_ALERTE} jours ou plus`, aRelancer.length],
          ]} />
          <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
            {(statut === 'non-renseigne' ? aRelancer : lignesSuivi).map((x) => <LigneSuivi key={x.id} {...x} nomEleve={nomE(x.id)} nomEns={x.enseignante && enseignantes[x.enseignante] ? `${enseignantes[x.enseignante].prenom} ${enseignantes[x.enseignante].nom}` : 'Sans enseignante'} />)}
          </ul>
          {!lignesSuivi.length && <Vide>Aucune élève sur cette sélection.</Vide>}
        </>
      )}

      {vue === 'fiches' && (
        <Tableau colonnes={[{ titre: 'Élève', largeur: '.9fr', mobile: 'titre' }, { titre: 'Date', largeur: '.7fr' }, { titre: 'Enseignante', largeur: '.9fr' }, { titre: 'Travail réalisé', largeur: '2.4fr' }]}
          lignes={filtre(cours.fiches, (f) => ensDeNom(f.enseignante)).map((f) => ({ cle: f.id, cellules: [nomE(f.eleve), dateFr(f.date), f.enseignante, f.travail] }))}
          vide="Aucune fiche de cours sur cette période." />
      )}

      {vue === 'evaluations' && (
        <Tableau colonnes={[{ titre: 'Évaluation', largeur: '1.6fr', mobile: 'titre' }, { titre: 'Élève', largeur: '.9fr' }, { titre: 'Date', largeur: '.7fr' }, { titre: 'Résultat', largeur: '.6fr', mobile: 'droite' }]}
          lignes={filtre(cours.evaluations, (e) => ensDeNom(e.enseignante)).map((e) => ({ cle: e.id, cellules: [e.titre, nomE(e.eleve), dateFr(e.date), <strong>{e.note}/{e.sur}</strong>] }))}
          vide="Aucune évaluation sur cette période." />
      )}

      {vue === 'presences' && (
        <>
          <Filtres label="Statut du cours" valeur={presence} onChange={setPresence} options={[['tous', 'Tous'], ...(Object.keys(STATUTS_PRESENCE) as StatutPresence[]).map((k) => [k, STATUTS_PRESENCE[k].nom, d.presences.filter((c) => c.statut === k).length] as [StatutPresence, string, number])]} />
          <Tableau colonnes={[{ titre: 'Cours', largeur: '1fr', mobile: 'titre' }, { titre: 'Statut', largeur: '1fr', mobile: 'droite' }, { titre: 'Élève', largeur: '1fr' }, { titre: 'Enseignante', largeur: '.9fr' }, { titre: 'Précision', largeur: '1.4fr' }]}
            lignes={filtre(d.presences, (c) => c.enseignante).filter((c) => presence === 'tous' || c.statut === presence).map((c) => ({ cle: c.id, cellules: [`${dateFr(c.date)} · ${c.heure}`, <Statut fond={STATUTS_PRESENCE[c.statut].fond} encre={STATUTS_PRESENCE[c.statut].encre}>{STATUTS_PRESENCE[c.statut].nom}</Statut>, nomE(c.eleve), enseignantes[c.enseignante]?.prenom ?? c.enseignante, c.motif ?? ''] }))}
            vide="Aucun cours sur cette période." />
        </>
      )}

      <Note>{vue === 'presences' ? 'Présences : enregistrées sur cet appareil pour l’instant ; leur partage arrive avec le planning des cours.' : vue === 'suivis' ? `Les jours de repos du programme de chaque élève ne sont jamais comptés comme manquants. Le suivi d’un jour reste modifiable jusqu’au lendemain midi.` : 'Mêmes données que les espaces élève et enseignante.'}</Note>
    </CadreAdmin>
  )
}

function LigneSuivi({ id, dernier, manquants, nomEleve, nomEns }: { id: string; dernier?: SuiviJour; manquants: string[]; nomEleve: string; nomEns: string }) {
  const ecrire = useEcrire()
  const { eleves } = useProfils()
  const ds = useSuivis()
  const [ouvert, setOuvert] = useState(false)
  const recents = suivisDe(id, ds).slice(0, 7)
  const alerte = manquants.length >= SEUIL_ALERTE
  return (
    <li style={{ borderBottom: '1px solid var(--sable)' }}>
      <button type="button" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} style={{ width: '100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', padding: '12px 0', border: 0, background: 'none', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
        <span style={{ flex: '1 1 180px', minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{nomEleve}</span>
          <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 2 }}>{nomEns} · {dernier ? `dernier suivi le ${dateFr(dernier.date)}` : 'aucun suivi renseigné'}</span>
        </span>
        {alerte
          ? <Statut fond="#F2D9D3" encre="#8A2A22">{manquants.length} jours sans suivi</Statut>
          : manquants.length === 1 ? <Statut fond="#EFE0C6" encre="#6B4A1F">1 jour sans suivi</Statut> : dernier ? <Statut fond="#E1E7D3" encre="#3F4A26">À jour</Statut> : null}
      </button>
      {ouvert && (
        <div style={{ padding: '0 0 14px' }}>
          {manquants.length > 0 && <p style={{ margin: '0 0 8px', fontSize: 13.5 }}>Jours sans suivi (repos exclus) : {manquants.map((j) => dateFr(j)).join(', ')}.</p>}
          {recents.length > 0 && (
            <ul style={{ listStyle: 'none', margin: '0 0 10px', padding: 0, fontSize: 13.5, lineHeight: 1.6 }}>
              {recents.map((r) => { const c = commentaireDe(id, r.date, ds); return <li key={r.date}><strong>{dateFr(r.date)}</strong> · {BILANS[bilan(r)].nom}{r.commentaire ? ` · « ${r.commentaire} »` : ''}{c ? <span className="discret"> · mot de {c.par} : {c.texte}</span> : null}</li> })}
            </ul>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="a-btn-contour a-petit" onClick={() => eleves[id] && ecrire(eleves[id], 'eleves')}>Écrire à l’élève</button>
            <Link to={`/admin/eleves/${id}`} className="a-btn-discret a-petit">Dossier</Link>
          </div>
        </div>
      )}
    </li>
  )
}
