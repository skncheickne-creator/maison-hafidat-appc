// Administration › Rémunération des enseignantes : modalités de chacune, relevés mensuels préparés automatiquement,
// validation, envoi à l'enseignante (sa rémunération seulement), versement.

import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { envoyerNotif } from '../notifs/store'
import {
  MODES, arrondi, copiePourEnseignante, enregistrerCopie, enregistrerModalites, enregistrerReleve, euros, libelleMois, modalitesDe, periodeParDefaut,
  preparerReleve, recalculerTotal, supprimerReleve, useRemuneration, type Modalites, type Mode, type Releve,
} from '../remuneration/store'
import { aujourdhui, maj, nouvelId, useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, Note, Section, Statut, Tableau, dateFr } from './ui'

const STATUTS = {
  brouillon: { nom: 'À valider', fond: '#F5E1C8', encre: '#8A5A1C' }, valide: { nom: 'Validé', fond: '#E1E5EA', encre: '#3F5A6B' },
  envoye: { nom: 'Envoyé', fond: '#EFE3D3', encre: '#5C4A3A' }, verse: { nom: 'Versé', fond: '#E3E8D5', encre: '#3F4A26' },
} as const
const moisCourant = () => aujourdhui().slice(0, 7)
const decaler = (mois: string, n: number) => { const [a, m] = mois.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}` }

/** Données nécessaires au calcul : élèves de l'enseignante, paiements, montants en attente. */
function useContexte() {
  const a = useAdmin(); const { eleves, abonnements } = useProfils()
  return (ens: string) => {
    const siennes = Object.values(a.eleves).filter((e) => e.enseignante === ens && e.statut !== 'ancienne').map((e) => ({ id: e.id, nom: eleves[e.id] ? `${eleves[e.id].prenom} ${eleves[e.id].nom}` : e.id }))
    const enAttente: Record<string, number> = {}
    for (const e of siennes) {
      const p = a.paiements.filter((x) => x.eleve === e.id && x.statut === 'attente').reduce((t, x) => t + x.montant, 0)
      const ab = abonnements[e.id]; const f = ab ? a.formules[ab.formule] : undefined
      const ab$ = ab && ab.statut !== 'À jour' && !p ? (f?.tarifs?.[ab.periodicite] ?? f?.tarif ?? 0) : 0
      enAttente[e.id] = arrondi(p + ab$)
    }
    return { eleves: siennes, paiements: a.paiements, enAttente }
  }
}

export default function RemunerationsAdmin() {
  const d = useRemuneration()
  const { enseignantes } = useEquipe()
  const a = useAdmin()
  const contexte = useContexte()
  const naviguer = useNavigate()
  const [mois, setMois] = useState(moisCourant())
  const [onglet, setOnglet] = useState<'releves' | 'modalites'>('releves')
  const actives = Object.values(enseignantes).filter((e) => a.enseignantes[e.id]?.statut !== 'suspendue').sort((x, y) => x.prenom.localeCompare(y.prenom))
  const preparer = (ens: string) => {
    const m = modalitesDe(ens, d); const per = periodeParDefaut(mois, m.jourVersement)
    const r = preparerReleve({ enseignante: ens, mois, du: per.du, au: per.au, dateVersement: per.versement, ...contexte(ens), existant: d.releves[`${ens}:${mois}`] })
    enregistrerReleve(r)
    naviguer(`/admin/remunerations/${encodeURIComponent(r.id)}`)
  }
  return (
    <CadreAdmin actif="remunerations">
      <EnTeteAdmin titre="Rémunération des enseignantes" />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className={'a-filtre' + (onglet === 'releves' ? ' actif' : '')} onClick={() => setOnglet('releves')}>Relevés mensuels</button>
          <button type="button" className={'a-filtre' + (onglet === 'modalites' ? ' actif' : '')} onClick={() => setOnglet('modalites')}>Modalités</button>
        </div>
        {onglet === 'releves' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button type="button" className="pl-nav" aria-label="Mois précédent" onClick={() => setMois(decaler(mois, -1))}>‹</button>
            <span style={{ minWidth: 150, textAlign: 'center', fontFamily: 'var(--titre)', fontSize: 21, fontWeight: 600 }}>{libelleMois(mois)}</span>
            <button type="button" className="pl-nav" aria-label="Mois suivant" onClick={() => setMois(decaler(mois, 1))}>›</button>
          </div>
        )}
      </div>

      {onglet === 'releves' ? (
        <>
          <Tableau
            colonnes={[{ titre: 'Enseignante', largeur: '1.3fr', mobile: 'titre' }, { titre: 'Modalité', largeur: '1.3fr' }, { titre: 'Rémunération', largeur: '.9fr' }, { titre: 'Part Maison Hafidat', largeur: '.9fr' }, { titre: 'Total à verser', largeur: '.9fr' }, { titre: 'État', largeur: '.8fr', mobile: 'droite' }, { titre: '', largeur: '.9fr' }]}
            lignes={actives.map((e) => {
              const r = d.releves[`${e.id}:${mois}`]; const m = modalitesDe(e.id, d)
              return {
                cle: e.id, lien: r ? `/admin/remunerations/${encodeURIComponent(r.id)}` : undefined,
                cellules: [`${e.prenom} ${e.nom}`, m.mode === 'pourcentage' ? `${m.pourcentage} % des paiements` : MODES[m.mode], r ? euros(r.remuneration) : '—', r && r.mode === 'pourcentage' ? euros(r.partInstitut) : '—', r ? <strong>{euros(r.total)}</strong> : '—',
                  r ? <Statut {...STATUTS[r.statut]}>{STATUTS[r.statut].nom}</Statut> : <span className="discret">Non préparé</span>,
                  !r || r.statut === 'brouillon' ? <button type="button" className="a-btn-discret a-petit" onClick={(x) => { x.stopPropagation(); x.preventDefault(); preparer(e.id) }}>{r ? 'Recalculer' : 'Préparer'}</button> : null],
              }
            })}
            vide="Aucune enseignante active." />
          <Note>Le relevé reprend les paiements reçus des élèves de chaque enseignante jusqu’à la fin de la période. Un paiement arrivé en retard est pris dans le relevé suivant ; un paiement déjà compté dans un relevé validé ne l’est jamais une deuxième fois. Absences et rattrapages ne changent pas la rémunération.</Note>
        </>
      ) : (
        <div className="a-grille">
          {actives.map((e) => <CarteModalites key={e.id} nom={`${e.prenom} ${e.nom}`} m={modalitesDe(e.id, d)} />)}
        </div>
      )}
    </CadreAdmin>
  )
}

function CarteModalites({ nom, m: m0 }: { nom: string; m: Modalites }) {
  const [m, setM] = useState(m0)
  const [ok, setOk] = useState(false)
  const num = (k: 'pourcentage' | 'montantFixe' | 'tauxHoraire' | 'tarifSeance' | 'jourVersement', l: string, max?: number) => (
    <label className="a-champ">{l}<input type="number" min={0} max={max} step={k === 'pourcentage' ? 1 : 0.5} value={m[k]} onChange={(e) => setM({ ...m, [k]: Number(e.target.value) || 0 })} /></label>
  )
  return (
    <form className="a-carte" onSubmit={(e) => { e.preventDefault(); enregistrerModalites(m); maj(() => ({}), `Modalités de rémunération : ${nom}`); setOk(true); window.setTimeout(() => setOk(false), 2000) }}>
      <h2 style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, color: 'var(--bordeaux)' }}>{nom}</h2>
      <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
        <label className="a-champ">Statut professionnel<input value={m.statutPro} onChange={(e) => setM({ ...m, statutPro: e.target.value })} placeholder="Ex. : Enseignante et responsable pédagogique" /></label>
        <label className="a-champ">Mode de rémunération<select value={m.mode} onChange={(e) => setM({ ...m, mode: e.target.value as Mode })}>{(Object.keys(MODES) as Mode[]).map((k) => <option key={k} value={k}>{MODES[k]}</option>)}</select></label>
        {m.mode === 'pourcentage' && (
          <>
            {num('pourcentage', 'Part de l’enseignante (%)', 100)}
            <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Maison Hafidat conserve {100 - m.pourcentage} %.</p>
          </>
        )}
        {m.mode === 'fixe' && num('montantFixe', 'Montant mensuel (€)')}
        {m.mode === 'horaire' && num('tauxHoraire', 'Tarif horaire (€)')}
        {m.mode === 'seance' && num('tarifSeance', 'Tarif par séance (€)')}
        {num('jourVersement', 'Jour habituel de versement', 28)}
        <label className="a-champ">Note interne<textarea rows={2} value={m.note ?? ''} onChange={(e) => setM({ ...m, note: e.target.value })} /></label>
      </div>
      <button type="submit" className="a-btn a-petit" style={{ marginTop: 12 }}>{ok ? 'Enregistré' : 'Enregistrer'}</button>
    </form>
  )
}

export function ReleveAdmin() {
  const { id } = useParams()
  const d = useRemuneration()
  const { enseignantes } = useEquipe()
  const contexte = useContexte()
  const naviguer = useNavigate()
  const r = id ? d.releves[decodeURIComponent(id)] : undefined
  const [periode, setPeriode] = useState(r ? { du: r.du, au: r.au, versement: r.dateVersement } : { du: '', au: '', versement: '' })
  const [nouvelAj, setNouvelAj] = useState({ libelle: '', montant: '' })
  if (!r) return <CadreAdmin actif="remunerations"><EnTeteAdmin titre="Relevé introuvable" retour="/admin/remunerations" /></CadreAdmin>
  const e = enseignantes[r.enseignante]
  const nom = e ? `${e.prenom} ${e.nom}` : r.enseignante
  const m = modalitesDe(r.enseignante, d)
  const modifiable = r.statut === 'brouillon'
  const sauver = (x: Releve) => enregistrerReleve(recalculerTotal(x))
  const recalculer = () => sauver(preparerReleve({ enseignante: r.enseignante, mois: r.mois, du: periode.du, au: periode.au, dateVersement: periode.versement, ...contexte(r.enseignante), existant: r }))
  const encaisse = arrondi(r.lignes.reduce((t, l) => t + l.encaisse, 0))
  const attente = arrondi(r.lignes.reduce((t, l) => t + l.enAttente, 0))
  const envoyer = () => {
    const maintenant = new Date().toISOString()
    const x: Releve = { ...r, statut: 'envoye', envoyeLe: maintenant }
    enregistrerReleve(x)
    enregistrerCopie(copiePourEnseignante(x, m))
    envoyerNotif({ pour: { type: 'enseignante', id: r.enseignante }, categorie: 'institut', titre: `Votre relevé de rémunération de ${libelleMois(r.mois).toLowerCase()} est disponible.`, detail: `Montant : ${euros(r.total)}, versement prévu le ${dateFr(r.dateVersement)}.`, lien: '/enseignante/profil/remuneration', action: 'Voir mon relevé' })
    maj(() => ({}), `Relevé de rémunération envoyé : ${nom}, ${libelleMois(r.mois)}`)
  }
  const verser = () => {
    const x: Releve = { ...r, statut: 'verse', verseLe: aujourdhui(), envoyeLe: r.envoyeLe ?? new Date().toISOString() }
    enregistrerReleve(x); enregistrerCopie(copiePourEnseignante(x, m))
    maj(() => ({}), `Rémunération versée : ${nom}, ${libelleMois(r.mois)} (${euros(r.total)})`)
  }

  return (
    <CadreAdmin actif="remunerations">
      <div className="pas-imprimer"><EnTeteAdmin titre={`${nom} · ${libelleMois(r.mois)}`} surtitre="Rémunération des enseignantes" retour="/admin/remunerations" /></div>
      <div className="releve">
        <div className="seulement-imprimer" style={{ marginBottom: 18 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600 }}>Maison Hafidat</p>
          <p style={{ margin: '2px 0 0', fontSize: 13 }}>Relevé mensuel de rémunération · document interne</p>
          <p style={{ margin: '10px 0 0', fontSize: 15, fontWeight: 700 }}>{nom} · {libelleMois(r.mois)}</p>
        </div>
        <div className="releve-grille">
          <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
            <Section titre="Période et versement">
              <div className="a-form">
                <label className="a-champ">Du<input type="date" disabled={!modifiable} value={periode.du} onChange={(x) => setPeriode({ ...periode, du: x.target.value })} /></label>
                <label className="a-champ">Au<input type="date" disabled={!modifiable} value={periode.au} onChange={(x) => setPeriode({ ...periode, au: x.target.value })} /></label>
                <label className="a-champ">Date de versement<input type="date" disabled={!modifiable} value={periode.versement} onChange={(x) => setPeriode({ ...periode, versement: x.target.value })} /></label>
              </div>
              {modifiable && <button type="button" className="a-btn-contour a-petit pas-imprimer" style={{ marginTop: 10 }} onClick={recalculer}>Recalculer avec cette période</button>}
            </Section>
            <Section titre="Élèves et paiements">
              <Tableau colonnes={[{ titre: 'Élève', largeur: '1.2fr', mobile: 'titre' }, { titre: 'Paiements reçus', largeur: '1.6fr' }, { titre: 'Encaissé', largeur: '.8fr', mobile: 'droite' }, { titre: 'En attente', largeur: '.8fr' }]}
                lignes={r.lignes.map((l) => ({ cle: l.eleve, cellules: [l.nom, l.paiements.length ? l.paiements.map((p) => `${euros(p.montant)} le ${dateFr(p.date)}${p.tardif ? ' (reçu en retard)' : ''}`).join(' · ') : '—', <strong>{euros(l.encaisse)}</strong>, l.enAttente ? euros(l.enAttente) : '—'] }))}
                vide="Aucune élève concernée." />
              <p className="discret" style={{ fontSize: 12.5, margin: '8px 0 0' }}>{r.seances} séance{r.seances > 1 ? 's' : ''} comptée{r.seances > 1 ? 's' : ''} sur la période ({r.heures} h), rattrapages non comptés en plus.</p>
            </Section>
          </div>
          <Section titre="Calcul">
            <dl className="releve-calcul">
              {r.mode === 'pourcentage' ? <>
                <dt>Total encaissé</dt><dd>{euros(encaisse)}</dd>
                <dt>Paiements en attente</dt><dd>{euros(attente)}</dd>
                <dt>Part de l’enseignante</dt><dd>{r.pourcentage} %</dd>
                <dt>Rémunération</dt><dd>{euros(r.remuneration)}</dd>
                <dt>Part Maison Hafidat ({100 - r.pourcentage} %)</dt><dd>{euros(r.partInstitut)}</dd>
              </> : <>
                <dt>Modalité</dt><dd>{MODES[r.mode]}</dd>
                <dt>Base</dt><dd>{r.mode === 'horaire' ? `${r.heures} h` : r.mode === 'seance' ? `${r.seances} séances` : 'Mensuelle'}</dd>
                <dt>Rémunération</dt><dd>{euros(r.remuneration)}</dd>
              </>}
              {r.ajustements.map((a) => (
                <span key={a.id} style={{ display: 'contents' }}>
                  <dt>{a.libelle}{modifiable && <button type="button" className="pl-lien pas-imprimer" style={{ marginLeft: 6 }} onClick={() => sauver({ ...r, ajustements: r.ajustements.filter((x) => x.id !== a.id) })}>retirer</button>}</dt>
                  <dd>{a.montant > 0 ? '+' : ''}{euros(a.montant)}</dd>
                </span>
              ))}
              <dt style={{ fontWeight: 700, color: 'var(--encre)' }}>Total à verser</dt><dd style={{ fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, color: 'var(--bordeaux)' }}>{euros(r.total)}</dd>
            </dl>
            {modifiable && (
              <form className="pas-imprimer" onSubmit={(x) => { x.preventDefault(); const mt = Number(nouvelAj.montant.replace(',', '.')); if (!nouvelAj.libelle.trim() || !mt) return; sauver({ ...r, ajustements: [...r.ajustements, { id: nouvelId('aj'), libelle: nouvelAj.libelle.trim(), montant: mt }] }); setNouvelAj({ libelle: '', montant: '' }) }} style={{ display: 'grid', gap: 6, marginTop: 12 }}>
                <span className="a-champ">Ajustement manuel</span>
                <input aria-label="Libellé de l’ajustement" value={nouvelAj.libelle} onChange={(x) => setNouvelAj({ ...nouvelAj, libelle: x.target.value })} placeholder="Ex. : prime de coordination" style={{ height: 38, borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '14.5px var(--texte)' }} />
                <div style={{ display: 'flex', gap: 6 }}>
                  <input aria-label="Montant de l’ajustement" inputMode="decimal" value={nouvelAj.montant} onChange={(x) => setNouvelAj({ ...nouvelAj, montant: x.target.value })} placeholder="+50 ou -20" style={{ flex: 1, height: 38, borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '14.5px var(--texte)' }} />
                  <button type="submit" className="a-btn-discret a-petit">Ajouter</button>
                </div>
              </form>
            )}
            <p style={{ margin: '14px 0 0' }}><Statut {...STATUTS[r.statut]}>{STATUTS[r.statut].nom}</Statut>{r.verseLe ? <span className="discret" style={{ fontSize: 12.5 }}> le {dateFr(r.verseLe)}</span> : null}</p>
          </Section>
        </div>
        <div className="pas-imprimer" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
          {r.statut === 'brouillon' && <button type="button" className="a-btn" onClick={() => { enregistrerReleve({ ...r, statut: 'valide', valideLe: new Date().toISOString() }); maj(() => ({}), `Relevé validé : ${nom}, ${libelleMois(r.mois)}`) }}>Valider le relevé</button>}
          {r.statut === 'valide' && <button type="button" className="a-btn" onClick={() => { if (window.confirm(`Envoyer le relevé à ${nom} ? Elle verra sa rémunération, les ajustements et le total, jamais la part de Maison Hafidat.`)) envoyer() }}>Envoyer à l’enseignante</button>}
          {r.statut === 'valide' && <button type="button" className="a-btn-discret" onClick={() => enregistrerReleve({ ...r, statut: 'brouillon' })}>Revenir en brouillon</button>}
          {(r.statut === 'envoye' || r.statut === 'valide') && <button type="button" className="a-btn-contour" onClick={() => { if (window.confirm(`Confirmer le versement de ${euros(r.total)} à ${nom} ?`)) verser() }}>Marquer comme versé</button>}
          <button type="button" className="a-btn-discret" onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
          {r.statut === 'brouillon' && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => { supprimerReleve(r.id); naviguer('/admin/remunerations') }}>Supprimer le brouillon</button>}
        </div>
        <p className="discret pas-imprimer" style={{ fontSize: 12.5, marginTop: 10 }}>Document : « Relevé mensuel de rémunération ». Il ne remplace pas une fiche de paie. <Link to="/admin/remunerations" style={{ color: 'var(--bordeaux)' }}>Tous les relevés</Link></p>
      </div>
    </CadreAdmin>
  )
}
