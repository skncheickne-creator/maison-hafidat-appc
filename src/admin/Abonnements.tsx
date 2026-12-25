// Administration › Abonnements et paiements : formule de chaque élève, échéances, paiements, relances et
// configuration des formules. Synchronisé avec « Mon abonnement » dans le profil de l'élève.
// Outil de gestion : aucun paiement n'est encaissé dans l'application.

import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMessagerie } from '../commun/messagerieStore'
import { useEnregistrement, LIBELLES_ENREGISTREMENT } from '../donnees/useEnregistrement'
import { lireProfils, majAbonnement, useProfils, type Abonnement, type Formule } from '../profil/store'
import { ETAPES, REGLAGES_DEFAUT, enregistrerReglagesRelances, marquerPaye, suspendreRelances, useReglagesRelances, type Etape, type ReglagesRelances } from './relancesAuto'
import { conversationsAdmin } from './conversations'
import { joursAvant } from './Accueil'
import { aujourdhui, compteActif, formulesActives, maj, nouvelId, toutesFormules, useAdmin, type ConfigFormule, type Paiement } from './store'
import { Link } from 'react-router-dom'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Recherche, Section, Statut, Tableau, dateFr, euros } from './ui'
import { BoutonIA } from './AssistantIA'

const PERIODICITES = ['Mensuelle', 'Trimestrielle', 'Semestrielle', 'Annuelle'] as const
const STATUT_AB: Record<Abonnement['statut'], { fond: string; encre: string }> = { 'À jour': { fond: '#E1E7D3', encre: '#3F4A26' }, 'En attente': { fond: '#EFE0C6', encre: '#6B4A1F' }, 'En retard': { fond: '#F2D9D3', encre: '#8A2A22' } }
type Onglet = 'eleves' | 'paiements' | 'relances' | 'automatique' | 'formules'

export default function AbonnementsAdmin() {
  const [params, setParams] = useSearchParams()
  const onglet = (params.get('onglet') ?? 'eleves') as Onglet
  return (
    <CadreAdmin actif="abonnements">
      <EnTeteAdmin titre="Abonnements et paiements" actions={<Link to="/admin/experience" className="a-btn-contour a-petit">Page « L’expérience Maison Hafidat »</Link>} />
      <nav className="a-onglets" aria-label="Rubriques">
        {([['eleves', 'Abonnements des élèves'], ['paiements', 'Paiements'], ['relances', 'Relances'], ['automatique', 'Relances automatiques'], ['formules', 'Formules']] as [Onglet, string][]).map(([k, l]) => (
          <button key={k} type="button" className={onglet === k ? 'actif' : ''} onClick={() => setParams({ onglet: k })}>{l}</button>
        ))}
      </nav>
      {onglet === 'eleves' && <AbonnementsEleves />}
      {onglet === 'paiements' && <Paiements />}
      {onglet === 'relances' && <Relances />}
      {onglet === 'formules' && <Formules />}
      {onglet === 'automatique' && <RelancesAutomatiques />}
      <Note>Outil de gestion et de suivi : aucun paiement n’est encaissé dans l’application. Les modifications d’abonnement apparaissent aussitôt dans « Mon abonnement » de l’élève.</Note>
    </CadreAdmin>
  )
}

function AbonnementsEleves() {
  const d = useAdmin()
  const { eleves, abonnements } = useProfils()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const filtre = params.get('filtre') ?? 'tous'
  const ouvert = params.get('eleve')
  const ids = Object.keys(abonnements).filter((id) => d.eleves[id] && d.eleves[id].statut !== 'ancienne' && eleves[id])
  const renouveler = (id: string) => { const j = joursAvant(abonnements[id].renouvellement); return j <= 14 && j >= -30 }
  const liste = ids
    .filter((id) => filtre === 'tous' || (filtre === 'renouveler' ? renouveler(id) : abonnements[id].statut === filtre))
    .filter((id) => !q.trim() || `${eleves[id].prenom} ${eleves[id].nom}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => abonnements[a].renouvellement.localeCompare(abonnements[b].renouvellement))
  const ouvrir = (id: string | null) => setParams((p) => { const n = new URLSearchParams(p); if (id) n.set('eleve', id); else n.delete('eleve'); return n })
  return (
    <>
      <div className="a-outils" style={{ marginTop: 14 }}><Recherche valeur={q} onChange={setQ} placeholder="Rechercher une élève…" /></div>
      <Filtres label="Filtre" valeur={filtre} onChange={(v) => setParams((p) => { const n = new URLSearchParams(p); n.set('filtre', v); return n })} options={[
        ['tous', 'Tous', ids.length], ['renouveler', 'À renouveler (14 jours)', ids.filter(renouveler).length],
        ['En attente', 'Paiement en attente', ids.filter((id) => abonnements[id].statut === 'En attente').length], ['En retard', 'En retard', ids.filter((id) => abonnements[id].statut === 'En retard').length],
      ]} />
      {ouvert && abonnements[ouvert] && <EditeurAbonnement key={ouvert} id={ouvert} fermer={() => ouvrir(null)} />}
      <div className="a-tableau" role="table" style={{ ['--cols' as string]: '1.3fr .8fr .9fr .9fr 1fr' }}>
        <div className="a-tete" role="row">{['Élève', 'Formule', 'Paiement', 'Renouvellement', 'Statut'].map((t) => <span key={t} role="columnheader">{t}</span>)}</div>
        {liste.map((id) => {
          const a = abonnements[id], j = joursAvant(a.renouvellement)
          return (
            <button key={id} type="button" role="row" className="a-rangee" onClick={() => ouvrir(id)} style={{ width: '100%', border: 0, borderBottom: '1px solid var(--sable)', background: ouvert === id ? 'rgba(230,211,184,.35)' : 'none', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
              <span role="cell" className="c-titre">{eleves[id].prenom} {eleves[id].nom}</span>
              <span role="cell" className="c-detail">{a.formule} · {a.seances}/sem.</span>
              <span role="cell" className="c-detail">{a.periodicite}</span>
              <span role="cell" className="c-detail" style={{ color: j <= 7 ? '#8A2A22' : undefined }}>{dateFr(a.renouvellement)}{j >= 0 && j <= 14 ? ` (J−${j})` : j < 0 ? ' (dépassé)' : ''}</span>
              <span role="cell" className="c-droite"><Statut {...STATUT_AB[a.statut]}>{a.statut}</Statut></span>
              <span className="a-chevron" aria-hidden="true">{IA.fleche}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function EditeurAbonnement({ id, fermer }: { id: string; fermer: () => void }) {
  const d = useAdmin()
  const { eleves, abonnements } = useProfils()
  const [a, setA] = useState<Abonnement>(abonnements[id])
  const [debut, setDebut] = useState(d.eleves[id]?.debutAbonnement ?? aujourdhui())
  const { etat, detail, enregistrer: confirmer } = useEnregistrement(['abonnement', 'dossier_eleve'])
  const nom = `${eleves[id].prenom} ${eleves[id].nom}`
  const enregistre = abonnements[id]
  const modifie = JSON.stringify(a) !== JSON.stringify(enregistre) || debut !== (d.eleves[id]?.debutAbonnement ?? debut)
  const inconnue = !d.formules[a.formule]
  const enregistrer = () => confirmer(() => {
    // Seuls les champs modifiés ici sont appliqués, sur la version la plus récente (paiement, relances…).
    const actuel = lireProfils().abonnements[id] ?? a
    majAbonnement(id, { ...actuel, formule: a.formule, seances: a.seances, periodicite: a.periodicite, renouvellement: a.renouvellement, statut: a.statut })
    maj((x) => ({ eleves: { ...x.eleves, [id]: { ...x.eleves[id], debutAbonnement: debut } } }), `Abonnement de ${nom} : ${a.formule}, ${a.periodicite.toLowerCase()}, ${a.statut.toLowerCase()}`)
  })
  return (
    <div className="a-carte" style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <h2 className="titre-section" style={{ fontSize: 22 }}>{nom}</h2>
        <button type="button" onClick={fermer} className="a-btn-discret a-petit">Fermer</button>
      </div>
      <div className="a-form" style={{ marginTop: 12 }}>
        <label className="a-champ">Formule<select value={a.formule} onChange={(e) => { const f = e.target.value as Formule; setA({ ...a, formule: f, seances: d.formules[f]?.seances ?? a.seances }) }}>{[...new Set([a.formule, ...formulesActives(d)])].map((f) => <option key={f} value={f}>{f}{!d.formules[f] ? ' (formule introuvable)' : d.formules[f].statut && d.formules[f].statut !== 'active' ? ' (désactivée)' : ''}</option>)}</select></label>
        <label className="a-champ">Séances par semaine<input type="number" min={1} max={7} value={a.seances} onChange={(e) => setA({ ...a, seances: Math.max(1, Math.min(7, Number(e.target.value) || 1)) })} /></label>
        <label className="a-champ">Périodicité<select value={a.periodicite} onChange={(e) => setA({ ...a, periodicite: e.target.value as Abonnement['periodicite'] })}>{PERIODICITES.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label className="a-champ">Date de début<input type="date" value={debut} onChange={(e) => setDebut(e.target.value)} /></label>
        <label className="a-champ">Renouvellement<input type="date" value={a.renouvellement} onChange={(e) => e.target.value && setA({ ...a, renouvellement: e.target.value })} /></label>
        <label className="a-champ">Statut du paiement<select value={a.statut} onChange={(e) => setA({ ...a, statut: e.target.value as Abonnement['statut'] })}>{(['À jour', 'En attente', 'En retard'] as const).map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
      {inconnue && <p role="alert" style={{ margin: '10px 0 0', fontSize: 13, color: '#8A2A22' }}>La formule « {a.formule} » n’existe plus dans la liste des formules. Elle est conservée telle quelle : choisissez la bonne formule puis enregistrez.</p>}
      {modifie && etat !== 'encours' && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#8A5A1C' }}>Modifications non enregistrées.</p>}
      {etat === 'erreur' && <p role="alert" style={{ margin: '10px 0 0', fontSize: 13, color: '#8A2A22', overflowWrap: 'anywhere' }}>{LIBELLES_ENREGISTREMENT.erreur}{detail && <><br />{detail}</>}</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        <button type="button" className="a-btn a-petit" disabled={etat === 'encours'} onClick={() => void enregistrer()}>{etat === 'encours' ? 'Enregistrement…' : etat === 'ok' ? 'Enregistré' : 'Enregistrer'}</button>
        {abonnements[id].statut !== 'À jour' && <button type="button" className="a-btn a-petit" style={{ background: 'var(--olive)' }} disabled={modifie} title={modifie ? 'Enregistrez d’abord vos modifications' : undefined} onClick={() => { if (window.confirm(`Marquer l’échéance du ${dateFr(abonnements[id].renouvellement)} comme payée ? Les relances s’arrêtent et ${eleves[id].prenom} reçoit une confirmation.`)) { marquerPaye(id); setA(lireProfils().abonnements[id]); void confirmer(() => undefined) } }}>Payé</button>}
        <NouveauPaiement eleve={id} />
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}><input type="checkbox" checked={!!abonnements[id].relancesSuspendues} onChange={(e) => { suspendreRelances(id, e.target.checked); setA((x) => ({ ...x, relancesSuspendues: e.target.checked })); void confirmer(() => undefined) }} style={{ width: 16, height: 16, accentColor: 'var(--bordeaux)' }} />Suspendre les relances automatiques pour cette élève</label>
      </div>
    </div>
  )
}

function NouveauPaiement({ eleve }: { eleve?: string }) {
  const d = useAdmin()
  const { eleves, abonnements } = useProfils()
  const [ouvert, setOuvert] = useState(false)
  const [p, setP] = useState<Omit<Paiement, 'id'>>({ eleve: eleve ?? '', montant: eleve && abonnements[eleve] ? (d.formules[abonnements[eleve].formule]?.tarifs?.[abonnements[eleve].periodicite] ?? d.formules[abonnements[eleve].formule]?.tarif ?? 0) : 0, date: aujourdhui(), mode: 'Virement', periode: '', statut: 'recu' })
  if (!ouvert) return <button type="button" className="a-btn-contour a-petit" onClick={() => setOuvert(true)}>Enregistrer un paiement</button>
  return (
    <form className="a-carte" style={{ flexBasis: '100%', background: 'var(--beige-clair)', marginTop: 4 }} onSubmit={(e) => {
      e.preventDefault(); if (!p.eleve || !p.montant) return
      maj((x) => ({ paiements: [{ ...p, id: nouvelId('p') }, ...x.paiements] }), `Paiement enregistré : ${eleves[p.eleve]?.prenom}, ${euros(p.montant)}`)
      { const actuel = lireProfils().abonnements[p.eleve]; if (p.statut === 'recu' && actuel && actuel.statut !== 'À jour') majAbonnement(p.eleve, { ...actuel, statut: 'À jour' }) }
      setOuvert(false)
    }}>
      <div className="a-form">
        {!eleve && <label className="a-champ">Élève<select value={p.eleve} onChange={(e) => setP({ ...p, eleve: e.target.value, montant: d.formules[abonnements[e.target.value]?.formule ?? ""]?.tarif ?? p.montant })}><option value="">Choisir…</option>{Object.keys(abonnements).filter((id) => eleves[id]).map((id) => <option key={id} value={id}>{eleves[id].prenom} {eleves[id].nom}</option>)}</select></label>}
        <label className="a-champ">Montant (€)<input type="number" min={0} value={p.montant || ''} onChange={(e) => setP({ ...p, montant: Number(e.target.value) })} /></label>
        <label className="a-champ">Date<input type="date" value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} /></label>
        <label className="a-champ">Mode<select value={p.mode} onChange={(e) => setP({ ...p, mode: e.target.value })}>{['Virement', 'Carte', 'Espèces', 'Autre'].map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="a-champ">Période couverte<input value={p.periode} onChange={(e) => setP({ ...p, periode: e.target.value })} placeholder="Ex. : Janvier 2027" /></label>
        <label className="a-champ">Statut<select value={p.statut} onChange={(e) => setP({ ...p, statut: e.target.value as Paiement['statut'] })}><option value="recu">Reçu</option><option value="attente">En attente</option></select></label>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="submit" className="a-btn a-petit">Ajouter</button>
        <button type="button" className="a-btn-discret a-petit" onClick={() => setOuvert(false)}>Annuler</button>
      </div>
    </form>
  )
}

function Paiements() {
  const d = useAdmin()
  const { eleves, abonnements } = useProfils()
  const [vue, setVue] = useState<'attente' | 'historique'>('attente')
  const liste = d.paiements.filter((p) => (vue === 'attente' ? p.statut === 'attente' : p.statut === 'recu')).sort((a, b) => b.date.localeCompare(a.date))
  const recu = (p: Paiement) => {
    maj((x) => ({ paiements: x.paiements.map((y) => (y.id === p.id ? { ...y, statut: 'recu' as const } : y)) }), `Paiement reçu : ${eleves[p.eleve]?.prenom}, ${euros(p.montant)}`)
    { const actuel = lireProfils().abonnements[p.eleve]; if (actuel && !d.paiements.some((y) => y.id !== p.id && y.eleve === p.eleve && y.statut === 'attente')) majAbonnement(p.eleve, { ...actuel, statut: 'À jour' }) }
  }
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 14 }}>
        <Filtres label="Paiements" valeur={vue} onChange={setVue} options={[['attente', 'En attente', d.paiements.filter((p) => p.statut === 'attente').length], ['historique', 'Historique']]} />
        <NouveauPaiement />
      </div>
      <Tableau colonnes={[{ titre: 'Élève', largeur: '1.2fr', mobile: 'titre' }, { titre: 'Montant', largeur: '.6fr', mobile: 'droite' }, { titre: 'Période', largeur: '1fr' }, { titre: 'Date', largeur: '.7fr' }, { titre: 'Mode', largeur: '.6fr' }, { titre: '', largeur: '1.2fr' , mobile: 'bloc' }]}
        lignes={liste.map((p) => ({ cle: p.id, cellules: [
          eleves[p.eleve] ? `${eleves[p.eleve].prenom} ${eleves[p.eleve].nom}` : p.eleve, <strong>{euros(p.montant)}</strong>, p.periode, dateFr(p.date), p.mode,
          p.statut === 'attente' ? <span style={{ display: 'inline-flex', gap: 6 }}><button type="button" className="a-btn a-petit" onClick={() => recu(p)}>Marquer reçu</button><RelanceRapide eleve={p.eleve} motif={`Paiement ${p.periode}`} /></span> : <Statut fond="#E1E7D3" encre="#3F4A26">Reçu</Statut>,
        ] }))}
        vide={vue === 'attente' ? 'Aucun paiement en attente.' : 'Aucun paiement enregistré.'} />
    </>
  )
}

function RelanceRapide({ eleve, motif }: { eleve: string; motif: string }) {
  const { eleves } = useProfils()
  const { creer, conversations } = useMessagerie('admin', conversationsAdmin)
  const [fait, setFait] = useState(false)
  if (fait) return <span className="discret" style={{ fontSize: 12.5, alignSelf: 'center' }}>Relance envoyée</span>
  return (
    <button type="button" className="a-btn-discret a-petit" onClick={() => {
      const e = eleves[eleve]
      const conv = conversations.find((c) => c.id === eleve) ?? { id: eleve, groupe: 'eleves', nom: `${e?.prenom} ${e?.nom}`, initiales: (e?.prenom ?? '?').slice(0, 1), apercu: '', messages: [] }
      creer({ ...conv, messages: conversationsAdmin.find((c) => c.id === eleve)?.messages ?? [] }, { de: 'moi', texte: `Assalamou ‘aleykoum ${e?.prenom}, sauf erreur de notre part, le règlement « ${motif} » n’a pas encore été reçu. Merci de régulariser dès que possible.`, heure: new Date().toTimeString().slice(0, 5) })
      maj((x) => ({ relances: [{ id: nouvelId('r'), eleve, date: aujourdhui(), motif, canal: 'Messagerie', par: compteActif(x).prenom }, ...x.relances] }), `Relance de paiement : ${e?.prenom}`)
      setFait(true)
    }}>Relancer</button>
  )
}

function Relances() {
  const d = useAdmin()
  const { eleves } = useProfils()
  return (
    <>
      <Tableau colonnes={[{ titre: 'Élève', largeur: '1.1fr', mobile: 'titre' }, { titre: 'Motif', largeur: '1.6fr' }, { titre: 'Date', largeur: '.7fr' }, { titre: 'Canal', largeur: '.7fr' }, { titre: 'Par', largeur: '.7fr', mobile: 'cache' }]}
        lignes={[...d.relances].sort((a, b) => b.date.localeCompare(a.date)).map((r) => ({ cle: r.id, cellules: [eleves[r.eleve] ? `${eleves[r.eleve].prenom} ${eleves[r.eleve].nom}` : r.eleve, r.motif, dateFr(r.date), r.canal, r.par] }))}
        vide="Aucune relance." />
      <p className="discret" style={{ fontSize: 13, marginTop: 10 }}>Pour relancer, ouvrez l’onglet « Paiements » et choisissez « Relancer » sur un paiement en attente. Les relances automatiques se règlent dans « Messages automatiques ».</p>
    </>
  )
}

function Formules() {
  const d = useAdmin()
  const { abonnements } = useProfils()
  const [voirArchives, setVoirArchives] = useState(false)
  const [nouvelle, setNouvelle] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const noms = toutesFormules(d).filter((f) => (d.formules[f].statut === 'archivee') === voirArchives)
  const creer = () => {
    const nom = nouvelle.trim()
    if (!nom) return
    if (Object.keys(d.formules).some((k) => k.toLowerCase() === nom.toLowerCase())) return setErreur('Une formule porte déjà ce nom.')
    maj((x) => ({ formules: { ...x.formules, [nom]: { seances: 1, tarif: 0, tarifs: { Mensuelle: 0 }, periodicites: ['Mensuelle'], modalites: '', description: '', duree: 45, statut: 'active', ordre: Object.keys(x.formules).length } } }), `Formule créée : ${nom}`)
    setNouvelle(''); setErreur(null)
  }
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end', marginTop: 16 }}>
        <label className="a-champ" style={{ minWidth: 240 }}>Nouvelle formule<input value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} placeholder="Nom de l’accompagnement" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); creer() } }} /></label>
        <button type="button" className="a-btn" disabled={!nouvelle.trim()} onClick={creer}>Créer</button>
        <span style={{ flex: 1 }} />
        <button type="button" className={'a-filtre' + (!voirArchives ? ' actif' : '')} onClick={() => setVoirArchives(false)}>Formules</button>
        <button type="button" className={'a-filtre' + (voirArchives ? ' actif' : '')} onClick={() => setVoirArchives(true)}>Archivées</button>
      </div>
      {erreur && <Note ton="alerte">{erreur}</Note>}
      <div className="a-grille" style={{ marginTop: 16 }}>
        {noms.map((f) => <CarteFormule key={f} nom={f} config={d.formules[f]} eleves={Object.values(abonnements).filter((a) => a.formule === f).length} />)}
      </div>
      {!noms.length && <p className="discret">{voirArchives ? 'Aucune formule archivée.' : 'Aucune formule.'}</p>}
      <Note>Une formule désactivée n’est plus proposée aux nouvelles inscriptions ; les élèves qui l’ont gardent leur abonnement. Les formules existantes ne sont jamais supprimées : on les archive.</Note>
    </>
  )
}
function CarteFormule({ nom, config, eleves }: { nom: Formule; config: ConfigFormule; eleves: number }) {
  const [c, setC] = useState(config)
  const [ok, setOk] = useState(false)
  return (
    <form className="a-carte" onSubmit={(e) => { e.preventDefault(); maj((x) => ({ formules: { ...x.formules, [nom]: c } }), `Formule ${nom} modifiée`); setOk(true); window.setTimeout(() => setOk(false), 2000) }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <h2 style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, color: 'var(--bordeaux)' }}>{nom}</h2>
        {(c.statut ?? 'active') !== 'active' && <Statut fond="#EFE3D3" encre="#5C4A3A">{c.statut === 'archivee' ? 'Archivée' : 'Désactivée'}</Statut>}
      </div>
      <p className="discret" style={{ margin: '2px 0 0', fontSize: 12.5 }}>{eleves} élève{eleves > 1 ? 's' : ''} avec cette formule</p>
      <div style={{ display: 'grid', gap: 12, marginTop: 10 }}>
        <label className="a-champ">Description<input value={c.description} onChange={(e) => setC({ ...c, description: e.target.value })} /></label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label className="a-champ">Séances / semaine<input type="number" min={1} max={7} value={c.seances} onChange={(e) => setC({ ...c, seances: Number(e.target.value) || 1 })} /></label>
          <label className="a-champ">Frais d’inscription (€)<input type="number" min={0} value={c.fraisInscription ?? 0} onChange={(e) => setC({ ...c, fraisInscription: Number(e.target.value) || 0 })} /></label>
          <label className="a-champ">Durée d’une séance (min)<input type="number" min={15} step={5} value={c.duree ?? ''} onChange={(e) => setC({ ...c, duree: Number(e.target.value) || undefined })} /></label>
        </div>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className="a-champ" style={{ marginBottom: 6 }}>Périodicités proposées</legend>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PERIODICITES.map((p) => { const on = c.periodicites.includes(p); return <button key={p} type="button" aria-pressed={on} className={'a-filtre' + (on ? ' actif' : '')} onClick={() => setC({ ...c, periodicites: on ? c.periodicites.filter((x) => x !== p) : [...c.periodicites, p] })}>{p}</button> })}
          </div>
        </fieldset>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className="a-champ" style={{ marginBottom: 6 }}>Tarifs par périodicité (€)</legend>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {PERIODICITES.filter((p) => c.periodicites.includes(p)).map((p) => (
              <label key={p} className="a-champ" style={{ fontWeight: 400 }}>{p}<input type="number" min={0} value={c.tarifs?.[p] ?? ''} onChange={(e) => { const v = Number(e.target.value) || 0; setC({ ...c, tarifs: { ...c.tarifs, [p]: v }, tarif: p === 'Mensuelle' ? v : c.tarif }) }} /></label>
            ))}
          </div>
        </fieldset>
        <label className="a-champ">Modalités de paiement<textarea rows={2} value={c.modalites} onChange={(e) => setC({ ...c, modalites: e.target.value })} /></label>
        <label className="a-champ">Conditions particulières<textarea rows={2} value={c.conditions ?? ''} onChange={(e) => setC({ ...c, conditions: e.target.value })} placeholder="Ex. : engagement de trois mois, rattrapage sous 15 jours…" /></label>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
        <button type="submit" className="a-btn a-petit">{ok ? 'Enregistré' : 'Enregistrer'}</button>
        {(c.statut ?? 'active') === 'active'
          ? <button type="button" className="a-btn-discret a-petit" onClick={() => { const n = { ...c, statut: 'desactivee' as const }; setC(n); maj((x) => ({ formules: { ...x.formules, [nom]: n } }), `Formule ${nom} désactivée`) }}>Désactiver</button>
          : <button type="button" className="a-btn-discret a-petit" onClick={() => { const n = { ...c, statut: 'active' as const }; setC(n); maj((x) => ({ formules: { ...x.formules, [nom]: n } }), `Formule ${nom} réactivée`) }}>Réactiver</button>}
        {c.statut !== 'archivee' && <button type="button" className="a-btn-discret a-petit" onClick={() => { const n = { ...c, statut: 'archivee' as const }; setC(n); maj((x) => ({ formules: { ...x.formules, [nom]: n } }), `Formule ${nom} archivée`) }}>Archiver</button>}
      </div>
      <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>S’applique aux nouvelles inscriptions ; les abonnements en cours ne changent pas.</p>
    </form>
  )
}

function RelancesAutomatiques() {
  const r0 = useReglagesRelances()
  const [r, setR] = useState<ReglagesRelances>(r0)
  const [ok, setOk] = useState(false)
  const num = (k: 'joursAvant' | 'relance1' | 'relance2' | 'alerteAdmin', l: string) => (
    <label className="a-champ">{l}<input type="number" min={0} max={60} value={r[k]} onChange={(e) => setR({ ...r, [k]: Math.max(0, Number(e.target.value) || 0) })} /></label>
  )
  return (
    <div style={{ display: 'grid', gap: 16, marginTop: 16, maxWidth: 820 }}>
      <Section titre="Fonctionnement">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700 }}><input type="checkbox" checked={r.actif} onChange={(e) => setR({ ...r, actif: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Relances automatiques activées</label>
        <ol className="discret" style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.6 }}>
          <li>{r.joursAvant} jour{r.joursAvant > 1 ? 's' : ''} avant l’échéance : rappel à l’élève.</li>
          <li>Le jour de l’échéance : demande de paiement, statut « En attente ».</li>
          <li>{r.relance1} jours après : première relance, statut « En retard ».</li>
          <li>{r.relance2} jours après : deuxième relance.</li>
          <li>{r.alerteAdmin} jours après : alerte à l’administration.</li>
          <li>Le bouton « Payé » (fiche abonnement de l’élève) arrête tout et envoie la confirmation.</li>
        </ol>
        <div className="a-form" style={{ marginTop: 12 }}>
          {num('joursAvant', 'Rappel avant (jours)')}{num('relance1', 'Première relance (jours après)')}{num('relance2', 'Deuxième relance (jours après)')}{num('alerteAdmin', 'Alerte administration (jours après)')}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, marginTop: 10 }}><input type="checkbox" checked={r.email} onChange={(e) => setR({ ...r, email: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Envoyer aussi par e-mail (clé Brevo nécessaire)</label>
      </Section>
      <Section titre="Messages">
        <p className="discret" style={{ margin: '0 0 10px', fontSize: 12.5 }}>Variables : {'{prenom}'}, {'{formule}'}, {'{montant}'}, {'{echeance}'}.</p>
        <div style={{ display: 'grid', gap: 14 }}>
          {(Object.keys(ETAPES) as Etape[]).map((k) => (
            <div key={k} style={{ display: 'grid', gap: 6 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><span style={{ fontWeight: 700, fontSize: 13.5 }}>{ETAPES[k]}</span><BoutonIA valeur={r.messages[k].texte} onChange={(v) => setR({ ...r, messages: { ...r.messages, [k]: { ...r.messages[k], texte: v } } })} contexte="Message de suivi de paiement d’abonnement à une élève : clair, respectueux, jamais culpabilisant." /></span>
              <input aria-label={`Titre : ${ETAPES[k]}`} value={r.messages[k].titre} onChange={(e) => setR({ ...r, messages: { ...r.messages, [k]: { ...r.messages[k], titre: e.target.value } } })} style={{ height: 38, borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '14.5px var(--texte)' }} />
              <textarea aria-label={`Texte : ${ETAPES[k]}`} rows={2} value={r.messages[k].texte} onChange={(e) => setR({ ...r, messages: { ...r.messages, [k]: { ...r.messages[k], texte: e.target.value } } })} style={{ borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '8px 10px', font: '14.5px var(--texte)' }} />
            </div>
          ))}
        </div>
      </Section>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="a-btn" onClick={() => { enregistrerReglagesRelances(r); maj(() => ({}), `Relances automatiques ${r.actif ? 'activées' : 'désactivées'}`); setOk(true); window.setTimeout(() => setOk(false), 2000) }}>{ok ? 'Enregistré' : 'Enregistrer'}</button>
        <button type="button" className="a-btn-discret" onClick={() => setR({ ...REGLAGES_DEFAUT, actif: r.actif })}>Messages par défaut</button>
      </div>
      <Note>Les relances partent chaque matin à 8 h (heure de Dakar). Chaque étape n’est envoyée qu’une fois par échéance, jamais en double, et jamais à une élève dont les relances sont suspendues ou dont le paiement est à jour. Aucun prélèvement bancaire : le paiement est confirmé à la main avec « Payé ». L’historique des envois apparaît dans l’onglet « Relances ».</Note>
    </div>
  )
}
