// Administration › Abonnements : formule, séances, périodicité, renouvellement et statut de chaque élève.
// L'élève les consulte dans son profil, sans pouvoir les modifier.

import { useState } from 'react'
import { dateCourte } from '../programme/moteur'
import { SEANCES_PAR_FORMULE, majAbonnement, useProfils, type Abonnement, type Formule } from '../profil/store'
import CadreAdmin from './Cadre'

const champ = { height: 38, borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 8px', font: '14px var(--texte)', color: 'var(--encre)' } as const

export default function Abonnements() {
  const { eleves, abonnements } = useProfils()
  const [enregistre, setEnregistre] = useState<string | null>(null)
  const maj = (id: string, m: Partial<Abonnement>) => {
    const a = { ...abonnements[id], ...m }
    if (m.formule) a.seances = SEANCES_PAR_FORMULE[m.formule]
    majAbonnement(id, a); setEnregistre(id); window.setTimeout(() => setEnregistre(null), 1500)
  }
  return (
    <CadreAdmin actif="Abonnements">
      <p className="discret" style={{ margin: 0, fontSize: 13 }}>Abonnements</p>
      <h1 className="titre-page" style={{ fontSize: 38 }}>Formules des élèves</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Chaque modification est enregistrée aussitôt et visible dans le profil de l’élève.</p>
      <div style={{ overflowX: 'auto', marginTop: 20 }}>
        <table className="tableau">
          <thead><tr><th scope="col">Élève</th><th scope="col">Formule</th><th scope="col">Séances / sem.</th><th scope="col">Paiement</th><th scope="col">Renouvellement</th><th scope="col">Statut</th></tr></thead>
          <tbody>
            {Object.keys(abonnements).map((id) => {
              const a = abonnements[id], e = eleves[id]
              return (
                <tr key={id}>
                  <th scope="row">{e ? `${e.prenom} ${e.nom}` : id}{enregistre === id && <span style={{ marginLeft: 8, fontSize: 12, color: '#4F5E2E', fontWeight: 400 }}>Enregistré</span>}</th>
                  <td><select aria-label="Formule" value={a.formule} onChange={(x) => maj(id, { formule: x.target.value as Formule })} style={champ}>{(['Bidaya', 'Thabat', 'Itqan'] as Formule[]).map((f) => <option key={f}>{f}</option>)}</select></td>
                  <td><input aria-label="Séances par semaine" type="number" min={1} max={7} value={a.seances} onChange={(x) => maj(id, { seances: Math.max(1, Math.min(7, Number(x.target.value) || 1)) })} style={{ ...champ, width: 64 }} /></td>
                  <td><select aria-label="Périodicité" value={a.periodicite} onChange={(x) => maj(id, { periodicite: x.target.value as Abonnement['periodicite'] })} style={champ}>{['Mensuelle', 'Trimestrielle', 'Semestrielle', 'Annuelle'].map((p) => <option key={p}>{p}</option>)}</select></td>
                  <td><input aria-label="Renouvellement" type="date" value={a.renouvellement} onChange={(x) => x.target.value && maj(id, { renouvellement: x.target.value })} style={champ} title={dateCourte(a.renouvellement)} /></td>
                  <td><select aria-label="Statut" value={a.statut} onChange={(x) => maj(id, { statut: x.target.value as Abonnement['statut'] })} style={champ}>{['À jour', 'En attente', 'En retard'].map((s) => <option key={s}>{s}</option>)}</select></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="discret" style={{ marginTop: 14, fontSize: 12 }}>Séances par défaut : Bidaya 1, Thabat 2, Itqan 3 par semaine (modifiables pour chaque élève).</p>
    </CadreAdmin>
  )
}
