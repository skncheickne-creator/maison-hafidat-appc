// Administration › Suivi pédagogique : suivis quotidiens, fiches de cours, évaluations, présences. Filtres par élève,
// enseignante, période et statut ; interventions de l'administration ; historique des suivis traités.

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMessagerie } from '../commun/messagerieStore'
import { useCoursTous } from '../cours/store'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { conversationsAdmin } from './conversations'
import { STATUTS_PRESENCE, STATUTS_SUIVI, aujourdhui, compteActif, maj, nouvelId, useAdmin, type StatutPresence, type Suivi } from './store'
import { useEcrire } from './Eleves'
import CadreAdmin, { EnTeteAdmin, Filtres, Note, Selecteur, Statut, Tableau, Vide, dateFr } from './ui'

type Vue = 'suivis' | 'historique' | 'fiches' | 'evaluations' | 'presences'
const heure = () => new Date().toTimeString().slice(0, 5)

export default function PedagogieAdmin() {
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const cours = useCoursTous()
  const [params, setParams] = useSearchParams()
  const vue = (params.get('vue') ?? 'suivis') as Vue
  const statut = params.get('statut') ?? 'a-traiter'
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
  const suivisFiltres = filtre(d.suivis, (x) => x.enseignante)
  const ouverts = suivisFiltres.filter((s) => s.statut !== 'traite')
  const choix = (v: Vue) => setParams((p) => { const n = new URLSearchParams(p); n.set('vue', v); n.delete('statut'); return n })
  const nomE = (id: string) => eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}` : id

  return (
    <CadreAdmin actif="pedagogie">
      <EnTeteAdmin titre="Suivi pédagogique" />
      <nav className="a-onglets" aria-label="Vues">
        {([['suivis', 'Suivis à superviser'], ['historique', 'Historique des suivis traités'], ['fiches', 'Fiches de cours'], ['evaluations', 'Évaluations'], ['presences', 'Présences et cours']] as [Vue, string][]).map(([k, l]) => (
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
          <Filtres label="Statut" valeur={statut} onChange={(v) => setParams((p) => { const n = new URLSearchParams(p); n.set('statut', v); return n })} options={[
            ['a-traiter', 'Tous', ouverts.length], ['non-renseigne', 'Non renseignés par les élèves', ouverts.filter((s) => s.statut === 'non-renseigne').length],
            ['attente', 'À traiter par les enseignantes', ouverts.filter((s) => s.statut === 'attente').length], ['attention', 'Attention requise', ouverts.filter((s) => s.attention).length],
          ]} />
          <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
            {ouverts.filter((s) => statut === 'a-traiter' || (statut === 'attention' ? s.attention : s.statut === statut)).map((s) => <LigneSuivi key={s.id} s={s} nomEleve={nomE(s.eleve)} nomEns={enseignantes[s.enseignante] ? `${enseignantes[s.enseignante].prenom} ${enseignantes[s.enseignante].nom}` : s.enseignante} />)}
          </ul>
          {!ouverts.length && <Vide>Aucun suivi à superviser.</Vide>}
        </>
      )}

      {vue === 'historique' && (
        <Tableau colonnes={[{ titre: 'Élève', largeur: '1.1fr', mobile: 'titre' }, { titre: 'Suivi du', largeur: '.7fr' }, { titre: 'Enseignante', largeur: '.8fr' }, { titre: 'Traité le', largeur: '.7fr' }, { titre: 'Contenu', largeur: '2fr', mobile: 'cache' }]}
          lignes={suivisFiltres.filter((s) => s.statut === 'traite').map((s) => ({ cle: s.id, cellules: [nomE(s.eleve), dateFr(s.date), enseignantes[s.enseignante]?.prenom ?? s.enseignante, s.traiteLe ? dateFr(s.traiteLe) : '—', s.resume ?? '—'] }))}
          vide="Aucun suivi traité sur cette période." />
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

      <Note>{vue === 'fiches' || vue === 'evaluations' ? 'Fiches et évaluations : mêmes données que les espaces élève et enseignante.' : 'Suivis quotidiens et présences : données de démonstration. Ils seront reliés au suivi quotidien des élèves et au traitement des enseignantes avec le serveur.'}</Note>
    </CadreAdmin>
  )
}

function LigneSuivi({ s, nomEleve, nomEns }: { s: Suivi; nomEleve: string; nomEns: string }) {
  const ecrire = useEcrire()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const { creer, conversations } = useMessagerie('admin', conversationsAdmin)
  const [ouvert, setOuvert] = useState(false)
  const st = STATUTS_SUIVI[s.statut]
  const retard = Math.round((new Date(aujourdhui()).getTime() - new Date(s.date).getTime()) / 86400000)
  const intervenir = (texte: string, journal: string) => maj((x) => ({ suivis: x.suivis.map((y) => (y.id === s.id ? { ...y, interventions: [{ id: nouvelId('i'), texte, le: aujourdhui(), par: compteActif(x).prenom }, ...y.interventions] } : y)) }), journal)
  const relancer = () => {
    const ens = enseignantes[s.enseignante]
    const texte = s.statut === 'attente'
      ? `Assalamou ‘aleykoum ${ens?.prenom}, le suivi de ${eleves[s.eleve]?.prenom} du ${dateFr(s.date)} attend ton retour. Merci de le traiter dès que possible.`
      : `Assalamou ‘aleykoum ${ens?.prenom}, ${eleves[s.eleve]?.prenom} n’a pas renseigné son suivi du ${dateFr(s.date)}. Peux-tu prendre de ses nouvelles ?`
    const conv = conversations.find((c) => c.id === s.enseignante) ?? { id: s.enseignante, groupe: 'enseignantes', nom: `Moualima ${ens?.prenom}`, initiales: (ens?.prenom ?? '?').slice(0, 1), apercu: '', messages: [] }
    creer({ ...conv, messages: conversationsAdmin.find((c) => c.id === conv.id)?.messages ?? [] }, { de: 'moi', texte, heure: heure() })
    intervenir(`Enseignante relancée par message.`, `Relance envoyée à ${ens?.prenom} (suivi de ${eleves[s.eleve]?.prenom})`)
  }
  return (
    <li style={{ borderBottom: '1px solid var(--sable)' }}>
      <button type="button" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} style={{ width: '100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', padding: '12px 0', border: 0, background: 'none', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
        <span style={{ flex: '1 1 180px', minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{nomEleve}{s.attention && <span className="a-badge" style={{ marginLeft: 8, background: '#F2D9D3', color: '#8A2A22' }}>Attention</span>}</span>
          <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 2 }}>Suivi du {dateFr(s.date)} · {nomEns}{retard > 0 ? ` · depuis ${retard} jour${retard > 1 ? 's' : ''}` : ''}</span>
          <span style={{ display: 'block', fontSize: 12.5, marginTop: 2, color: s.statut === 'attente' ? '#6B4A1F' : '#8A2A22' }}>{s.statut === 'attente' ? 'Action attendue : l’enseignante' : 'Action attendue : l’élève'}</span>
        </span>
        <Statut fond={st.fond} encre={st.encre}>{st.nom}</Statut>
      </button>
      {ouvert && (
        <div style={{ padding: '0 0 14px' }}>
          {s.resume && <p style={{ margin: '0 0 10px', fontSize: 14, lineHeight: 1.5 }}>{s.resume}</p>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="a-btn a-petit" onClick={relancer}>{s.statut === 'attente' ? 'Relancer l’enseignante' : 'Prévenir l’enseignante'}</button>
            <button type="button" className="a-btn-contour a-petit" onClick={() => eleves[s.eleve] && ecrire(eleves[s.eleve], 'eleves')}>Écrire à l’élève</button>
            <button type="button" className="a-btn-discret a-petit" onClick={() => intervenir('Pris en charge par l’administration.', `Suivi de ${eleves[s.eleve]?.prenom} pris en charge`)}>Je m’en occupe</button>
            <Link to={`/admin/eleves/${s.eleve}`} className="a-btn-discret a-petit">Dossier</Link>
          </div>
          {s.interventions.length > 0 && (
            <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, fontSize: 12.5 }} className="discret">
              {s.interventions.map((i) => <li key={i.id}>{dateFr(i.le)} · {i.par} : {i.texte}</li>)}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}
