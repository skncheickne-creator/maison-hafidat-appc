// Espace enseignante › Mes rémunérations : par mois, rémunération prévisionnelle, confirmée, versée, restante,
// barre de progression, chronologie des échéances (décalages compris), fiches téléchargeables en PDF.
// Jamais de pourcentage, de part de Maison Hafidat ni de montant payé par une élève.

import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { moiId } from '../auth/session'
import { useEquipe } from '../profil/equipe'
import { EnTete } from '../profil/Profil'
import BoutonsPdf from '../documents/Boutons'
import { documentFiche } from './documents'
import { STATUTS_FICHE, type CopieFiche } from './fiches'
import { arrondi, euros, libelleMois, useRemuneration, type ReleveEnseignante } from './store'

const BASE = '/enseignante/profil'
const dateFr = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const dateCourte = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
const estFiche = (c: ReleveEnseignante | CopieFiche): c is CopieFiche => 'type' in c && c.type === 'fiche'
const Badge = ({ c }: { c: CopieFiche }) => <span className="a-badge" style={{ background: STATUTS_FICHE[c.statut].fond, color: STATUTS_FICHE[c.statut].encre, whiteSpace: 'nowrap' }}>{STATUTS_FICHE[c.statut].nom}</span>

function useMesCopies() {
  const moi = moiId('amina')
  const toutes = Object.values(useRemuneration().copies).filter((c) => c.enseignante === moi)
  return { fiches: toutes.filter(estFiche), anciens: toutes.filter((c): c is ReleveEnseignante => !estFiche(c)).sort((a, b) => b.mois.localeCompare(a.mois)) }
}

function Mois({ mois, fiches, ouvert }: { mois: string; fiches: CopieFiche[]; ouvert: boolean }) {
  const t = (k: 'prevision' | 'confirme' | 'verse' | 'restant') => arrondi(fiches.reduce((s, f) => s + f[k], 0))
  const prevision = t('prevision'); const verse = t('verse')
  const pct = prevision > 0 ? Math.min(100, Math.round((verse / prevision) * 100)) : 0
  const nb = new Set(fiches.flatMap((f) => f.prenoms)).size || fiches.reduce((s, f) => s + f.nbEleves, 0)
  return (
    <section className="rem-mois-carte" aria-label={libelleMois(mois)}>
      <h2 className="titre-rubrique" style={{ fontSize: 21 }}>{libelleMois(mois)}</h2>
      <p className="rem-gros"><strong>{euros(prevision)}</strong> <span>Rémunération prévisionnelle</span></p>
      <div className="rem-progression" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Part versée"><span style={{ width: `${pct}%` }} /></div>
      <ul className="rem-chiffres">
        <li><strong>{euros(verse)}</strong> déjà versés</li>
        <li><strong>{euros(t('restant'))}</strong> restants</li>
        <li><strong>{pct} %</strong> de la rémunération versée</li>
        <li><strong>{euros(t('confirme'))}</strong> confirmés</li>
        <li><strong>{nb}</strong> élève{nb > 1 ? 's' : ''} accompagnée{nb > 1 ? 's' : ''}</li>
      </ul>
      {ouvert && (
        <>
          <h3 className="rem-sous">Mes échéances</h3>
          <ol className="rem-timeline">
            {fiches.map((f) => (
              <li key={f.id} className={f.statut === 'verse' ? 'fait' : f.statut === 'decale' ? 'decale' : ''}>
                <Link to={`${BASE}/remuneration/${encodeURIComponent(f.id)}`}>
                  <span className="rem-tl-date">{dateCourte(f.dateVersement)}</span>
                  <span className="rem-tl-montant">{euros(f.statut === 'verse' ? f.verse : f.prevision)}</span>
                  <Badge c={f} />
                </Link>
                {f.dateVersement !== f.datePrevue && f.statut !== 'verse' && <p className="rem-tl-note">Initialement prévu le {dateCourte(f.datePrevue)} · nouvelle date prévisionnelle le {dateCourte(f.dateVersement)}</p>}
                {f.statut === 'partiel' && <p className="rem-tl-note">{euros(f.verse)} versés · {euros(f.restant)} restants</p>}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

export function MesReleves() {
  const { fiches, anciens } = useMesCopies()
  const [tout, setTout] = useState(false)
  const parMois = Object.entries(fiches.reduce<Record<string, CopieFiche[]>>((m, f) => { (m[f.mois] ??= []).push(f); return m }, {}))
    .map(([mois, l]) => [mois, l.sort((a, b) => a.dateVersement.localeCompare(b.dateVersement))] as const).sort((a, b) => b[0].localeCompare(a[0]))
  const courant = new Date().toISOString().slice(0, 7)
  const aVenir = parMois.filter(([m]) => m >= courant).reverse()
  const passes = parMois.filter(([m]) => m < courant)
  const prochaines = fiches.filter((f) => f.statut !== 'verse').sort((a, b) => a.dateVersement.localeCompare(b.dateVersement)).slice(0, 3)
  return (
    <div className="ecran ecran-etroit">
      <EnTete titre="Mes rémunérations" retour={BASE} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Ce que vous devriez recevoir, à quelle date, et ce qui vous a déjà été versé.</p>
      {prochaines.length > 0 && (
        <section className="rem-prochaines" aria-label="Prochaines échéances">
          <h2 className="rem-sous" style={{ marginTop: 0 }}>Prochaines échéances</h2>
          <ul>{prochaines.map((f) => <li key={f.id}><span>{dateCourte(f.dateVersement)}</span><strong>{euros(f.restant || f.prevision)}</strong><Badge c={f} /></li>)}</ul>
        </section>
      )}
      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        {aVenir.map(([m, l], i) => <Mois key={m} mois={m} fiches={l} ouvert={i < 2} />)}
      </div>
      {passes.length > 0 && (
        <section style={{ marginTop: 22 }} aria-label="Historique">
          <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Historique</h2>
          <div style={{ display: 'grid', gap: 14, marginTop: 10 }}>{(tout ? passes : passes.slice(0, 3)).map(([m, l]) => <Mois key={m} mois={m} fiches={l} ouvert />)}</div>
          {passes.length > 3 && <button type="button" className="lien-texte" onClick={() => setTout(!tout)}>{tout ? 'Afficher moins' : `Afficher tout l’historique (${passes.length} mois)`}</button>}
        </section>
      )}
      {anciens.length > 0 && (
        <section style={{ marginTop: 22 }} aria-label="Anciens relevés">
          <h2 className="titre-rubrique" style={{ fontSize: 19 }}>Anciens relevés mensuels</h2>
          <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
            {anciens.map((c) => (
              <li key={c.id} style={{ borderBottom: '1px solid var(--sable)' }}>
                <Link to={`${BASE}/remuneration/${encodeURIComponent(c.id)}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', color: 'var(--encre)', textDecoration: 'none' }}>
                  <span style={{ flex: 1 }}><span style={{ display: 'block', fontWeight: 700 }}>{libelleMois(c.mois)}</span><span className="discret" style={{ fontSize: 12.5 }}>{c.statut === 'verse' ? `Versé le ${dateFr(c.verseLe ?? c.dateVersement)}` : `Versement prévu le ${dateFr(c.dateVersement)}`}</span></span>
                  <strong style={{ fontFamily: 'var(--titre)', fontSize: 20, color: 'var(--bordeaux)' }}>{euros(c.total)}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!fiches.length && !anciens.length && <p className="discret" style={{ marginTop: 20, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Aucune rémunération enregistrée pour le moment.</p>}
    </div>
  )
}

export function MonReleve() {
  const { id } = useParams()
  const moi = moiId('amina')
  const copies = useRemuneration().copies
  const c = id ? copies[decodeURIComponent(id)] : undefined
  const e = useEquipe().enseignantes[moi]
  const nom = e ? `${e.prenom} ${e.nom}` : ''
  if (!c || c.enseignante !== moi) return <div className="ecran"><EnTete titre="Rémunération" retour={`${BASE}/remuneration`} /><p className="discret">Ce document n’est pas disponible.</p></div>
  if (estFiche(c)) return (
    <div className="ecran ecran-etroit">
      <EnTete titre={`${c.libelle} · ${libelleMois(c.mois)}`} retour={`${BASE}/remuneration`} />
      <article className="rem-mois-carte" style={{ marginTop: 16 }}>
        <p style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><Badge c={c} /><span className="discret" style={{ fontSize: 12.5 }}>Réf. {c.reference}</span></p>
        <p className="rem-gros" style={{ marginTop: 12 }}><strong>{euros(c.prevision)}</strong> <span>{c.statut === 'verse' ? 'Rémunération versée' : 'Rémunération prévisionnelle'}</span></p>
        <div className="rem-progression"><span style={{ width: `${c.prevision > 0 ? Math.min(100, Math.round((c.verse / c.prevision) * 100)) : 0}%` }} /></div>
        <dl className="releve-calcul" style={{ marginTop: 14 }}>
          <dt>Fonction</dt><dd>{c.statutPro}</dd>
          <dt>Élèves accompagnées</dt><dd>{c.nbEleves}{c.prenoms.length ? ` · ${c.prenoms.join(', ')}` : ''}</dd>
          {c.prestations.map((p) => <span key={p} style={{ display: 'contents' }}><dt>Prestation</dt><dd style={{ fontWeight: 400 }}>{p}</dd></span>)}
          {c.ajustements.map((a) => <span key={a.id} style={{ display: 'contents' }}><dt>{a.libelle}</dt><dd>{a.montant > 0 ? '+' : ''}{euros(a.montant)}</dd></span>)}
          <dt>Confirmé</dt><dd>{euros(c.confirme)}</dd>
          <dt>Déjà versé</dt><dd>{euros(c.verse)}</dd>
          <dt>Restant</dt><dd>{euros(c.restant)}</dd>
          <dt>{c.statut === 'verse' ? 'Versée le' : 'Versement prévu le'}</dt><dd>{dateFr(c.statut === 'verse' ? c.versements[c.versements.length - 1]?.date ?? c.dateVersement : c.dateVersement)}</dd>
          {c.dateVersement !== c.datePrevue && c.statut !== 'verse' && <><dt>Date initiale</dt><dd>{dateFr(c.datePrevue)}</dd></>}
        </dl>
        {c.versements.length > 0 && (<><h3 className="rem-sous">Versements reçus</h3><ul className="rem-chrono">{c.versements.map((v) => <li key={v.id}><span>{dateFr(v.date)}</span><strong>{euros(v.montant)}</strong></li>)}</ul></>)}
      </article>
      <div style={{ marginTop: 16 }}><BoutonsPdf nom={`Fiche-remuneration-${c.reference}`} document={() => documentFiche(c, nom)} classe="bouton-contour" classeSecondaire="lien-texte" /></div>
    </div>
  )
  return (
    <div className="ecran releve">
      <div className="pas-imprimer"><EnTete titre={libelleMois(c.mois)} retour={`${BASE}/remuneration`} /></div>
      <article style={{ marginTop: 18, padding: '22px 22px 24px', borderRadius: 14, background: 'var(--beige-clair)', border: '1px solid var(--sable)' }}>
        <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600 }}>Maison Hafidat</p>
        <p className="etiquette" style={{ margin: '4px 0 0', color: 'var(--bordeaux)' }}>Relevé mensuel de rémunération</p>
        <dl className="releve-calcul" style={{ marginTop: 16 }}>
          <dt>Enseignante</dt><dd>{nom}</dd>
          <dt>Fonction</dt><dd>{c.statutPro}</dd>
          <dt>Période</dt><dd>du {dateFr(c.du)} au {dateFr(c.au)}</dd>
          <dt>Modalité</dt><dd>{c.modalite}</dd>
          {c.detail.length > 0 && <><dt>Élèves concernées</dt><dd>{c.detail.join(', ')}</dd></>}
          <dt>Rémunération</dt><dd>{euros(c.remuneration)}</dd>
          {c.ajustements.map((a) => <span key={a.id} style={{ display: 'contents' }}><dt>{a.libelle}</dt><dd>{a.montant > 0 ? '+' : ''}{euros(a.montant)}</dd></span>)}
          <dt style={{ fontWeight: 700, color: 'var(--encre)' }}>Total</dt><dd style={{ fontFamily: 'var(--titre)', fontSize: 28, fontWeight: 600, color: 'var(--bordeaux)' }}>{euros(c.total)}</dd>
          <dt>{c.statut === 'verse' ? 'Versé le' : 'Versement prévu le'}</dt><dd>{dateFr(c.statut === 'verse' ? c.verseLe ?? c.dateVersement : c.dateVersement)}</dd>
        </dl>
      </article>
      <button type="button" className="bouton-contour pas-imprimer" style={{ marginTop: 18 }} onClick={() => window.print()}>Imprimer</button>
    </div>
  )
}
