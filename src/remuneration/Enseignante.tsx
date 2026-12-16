// Espace enseignante › Profil › Ma rémunération : relevés mensuels envoyés par l'administration.
// Seule sa propre rémunération apparaît (aucune information sur la part de Maison Hafidat).

import { Link, useParams } from 'react-router-dom'
import { moiId } from '../auth/session'
import { useEquipe } from '../profil/equipe'
import { EnTete } from '../profil/Profil'
import { euros, libelleMois, useRemuneration } from './store'

const BASE = '/enseignante/profil'
const dateFr = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function MesReleves() {
  const moi = moiId('amina')
  const copies = Object.values(useRemuneration().copies).filter((c) => c.enseignante === moi).sort((a, b) => b.mois.localeCompare(a.mois))
  return (
    <div className="ecran">
      <EnTete titre="Ma rémunération" retour={BASE} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Vos relevés mensuels de rémunération, envoyés par l’administration après validation.</p>
      <ul style={{ listStyle: 'none', margin: '18px 0 0', padding: 0 }}>
        {copies.map((c) => (
          <li key={c.id} style={{ borderBottom: '1px solid var(--sable)' }}>
            <Link to={`${BASE}/remuneration/${encodeURIComponent(c.id)}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', color: 'var(--encre)', textDecoration: 'none' }}>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 15.5 }}>{libelleMois(c.mois)}</span>
                <span className="discret" style={{ fontSize: 13 }}>{c.statut === 'verse' ? `Versé le ${dateFr(c.verseLe ?? c.dateVersement)}` : `Versement prévu le ${dateFr(c.dateVersement)}`}</span>
              </span>
              <span style={{ fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, color: 'var(--bordeaux)' }}>{euros(c.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!copies.length && <p className="discret" style={{ marginTop: 20, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Aucun relevé pour le moment.</p>}
    </div>
  )
}

export function MonReleve() {
  const { id } = useParams()
  const moi = moiId('amina')
  const copies = useRemuneration().copies
  const c = id ? copies[decodeURIComponent(id)] : undefined
  const e = useEquipe().enseignantes[moi]
  if (!c || c.enseignante !== moi) return <div className="ecran"><EnTete titre="Relevé" retour={`${BASE}/remuneration`} /><p className="discret">Ce relevé n’est pas disponible.</p></div>
  return (
    <div className="ecran releve">
      <div className="pas-imprimer"><EnTete titre={libelleMois(c.mois)} retour={`${BASE}/remuneration`} /></div>
      <article style={{ marginTop: 18, padding: '22px 22px 24px', borderRadius: 14, background: 'var(--beige-clair)', border: '1px solid var(--sable)' }}>
        <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600 }}>Maison Hafidat</p>
        <p className="etiquette" style={{ margin: '4px 0 0', color: 'var(--bordeaux)' }}>Relevé mensuel de rémunération</p>
        <dl className="releve-calcul" style={{ marginTop: 16 }}>
          <dt>Enseignante</dt><dd>{e ? `${e.prenom} ${e.nom}` : ''}</dd>
          <dt>Statut</dt><dd>{c.statutPro}</dd>
          <dt>Mois</dt><dd>{libelleMois(c.mois)}</dd>
          <dt>Période</dt><dd>du {dateFr(c.du)} au {dateFr(c.au)}</dd>
          <dt>Modalité</dt><dd>{c.modalite}</dd>
          {c.detail.length > 0 && <><dt>Élèves concernées</dt><dd>{c.detail.join(', ')}</dd></>}
          <dt>Rémunération</dt><dd>{euros(c.remuneration)}</dd>
          {c.ajustements.map((a) => <span key={a.id} style={{ display: 'contents' }}><dt>{a.libelle}</dt><dd>{a.montant > 0 ? '+' : ''}{euros(a.montant)}</dd></span>)}
          <dt style={{ fontWeight: 700, color: 'var(--encre)' }}>Total</dt><dd style={{ fontFamily: 'var(--titre)', fontSize: 28, fontWeight: 600, color: 'var(--bordeaux)' }}>{euros(c.total)}</dd>
          <dt>{c.statut === 'verse' ? 'Versé le' : 'Versement prévu le'}</dt><dd>{dateFr(c.statut === 'verse' ? c.verseLe ?? c.dateVersement : c.dateVersement)}</dd>
        </dl>
      </article>
      <button type="button" className="bouton-contour pas-imprimer" style={{ marginTop: 18 }} onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
    </div>
  )
}
