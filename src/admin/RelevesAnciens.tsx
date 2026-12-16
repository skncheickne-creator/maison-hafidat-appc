// Administration › Rémunérations › anciens relevés mensuels (présentation précédente), conservés pour l'historique.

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

export default function RelevesAnciens() {
  const d = useRemuneration()
  const { enseignantes } = useEquipe()
  const liste = Object.values(d.releves).sort((a, b) => b.mois.localeCompare(a.mois))
  return (
    <CadreAdmin actif="remunerations">
      <EnTeteAdmin titre="Anciens relevés mensuels" surtitre="Rémunérations" retour="/admin/remunerations" />
      <Tableau colonnes={[{ titre: 'Enseignante', largeur: '1.3fr', mobile: 'titre' }, { titre: 'Mois', largeur: '1fr' }, { titre: 'Total', largeur: '.8fr' }, { titre: 'État', largeur: '.8fr', mobile: 'droite' }]}
        lignes={liste.map((r) => ({ cle: r.id, lien: `/admin/remunerations/${encodeURIComponent(r.id)}`, cellules: [enseignantes[r.enseignante] ? `${enseignantes[r.enseignante].prenom} ${enseignantes[r.enseignante].nom}` : r.enseignante, libelleMois(r.mois), euros(r.total), <Statut {...STATUTS[r.statut]}>{STATUTS[r.statut].nom}</Statut>] }))}
        vide="Aucun ancien relevé." />
      <Note>Relevés établis avec l’ancienne présentation, conservés pour l’historique. Les nouvelles rémunérations se gèrent dans les fiches du mois.</Note>
    </CadreAdmin>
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
      <div className="pas-imprimer"><EnTeteAdmin titre={`${nom} · ${libelleMois(r.mois)}`} surtitre="Rémunération des enseignantes" retour="/admin/remunerations/anciens" /></div>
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
