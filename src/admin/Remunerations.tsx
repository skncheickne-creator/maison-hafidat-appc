// Administration › Rémunérations des enseignantes (refonte) :
//  - Fiches du mois : récapitulatif par enseignante (prévisionnel, confirmé, en attente, versé, restant) et ses fiches,
//    une par groupe d'élèves et date de versement ; brouillons préparés automatiquement plusieurs mois à l'avance.
//  - Groupes et échéances : élèves de chaque groupe, jour de versement récurrent.
//  - Modalités : pourcentage, fixe, horaire, séance (paramètres confidentiels, jamais montrés aux enseignantes).
// Aucun virement n'est fait par l'application : « Marquer comme versé » enregistre le versement fait par vous.

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { envoyerNotif } from '../notifs/store'
import BoutonsPdf from '../documents/Boutons'
import { documentFiche } from '../remuneration/documents'
import {
  MODES, arrondi, enregistrerCopie, enregistrerModalites, euros, libelleMois, modalitesDe, useRemuneration, type Modalites, type Mode,
} from '../remuneration/store'
import {
  STATUTS_FICHE, actualiser, calculer, copiePour, elevesPrises, enregistrerFiche, enregistrerGroupe, fichesDe, genererBrouillons, nouvelId,
  supprimerFiche, supprimerGroupe, useFiches, type Calcul, type Contexte, type FicheRem, type GroupeVersement,
} from '../remuneration/fiches'
import { aujourdhui, maj, useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, dateFr } from './ui'

const journal = (t: string) => maj(() => ({}), t)
const moisCourant = () => aujourdhui().slice(0, 7)
const decaler = (mois: string, n: number) => { const [a, m] = mois.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}` }
const MOIS_PAR_PERIODE: Record<string, number> = { Mensuelle: 1, Trimestrielle: 3, Semestrielle: 6, Annuelle: 12 }
const BadgeFiche = ({ c }: { c: Calcul }) => <Statut fond={STATUTS_FICHE[c.statut].fond} encre={STATUTS_FICHE[c.statut].encre}>{STATUTS_FICHE[c.statut].nom}</Statut>

/** Contexte de calcul : noms, montant mensuel d'accompagnement (tarif de la formule ramené au mois), paiement du mois reçu. */
export function useContexteFiches(): Contexte {
  const a = useAdmin(); const { eleves, abonnements } = useProfils()
  return useMemo(() => ({
    nomEleve: (id) => (eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}`.trim() : id),
    baseEleve: (id) => {
      const ab = abonnements[id]; const f = ab ? a.formules[ab.formule] : undefined
      if (!ab || !f) return 0
      const n = MOIS_PAR_PERIODE[ab.periodicite] ?? 1
      return arrondi((f.tarifs?.[ab.periodicite] ?? f.tarif * n) / n)
    },
    paiementRecu: (id, mois) => {
      const n = MOIS_PAR_PERIODE[abonnements[id]?.periodicite ?? 'Mensuelle'] ?? 1
      return a.paiements.some((p) => p.eleve === id && p.statut === 'recu' && p.date.slice(0, 7) <= mois && decaler(p.date.slice(0, 7), n) > mois)
    },
  }), [a.formules, a.paiements, eleves, abonnements])
}

/** Garde à jour les brouillons à venir et les copies visibles par les enseignantes. */
function usePublication(ctx: Contexte) {
  const d = useFiches(); const r = useRemuneration()
  useEffect(() => {
    for (const f of Object.values(d.fiches)) {
      const a = actualiser(f, ctx)
      if (a !== f) { enregistrerFiche(a); continue }
      const m = modalitesDe(f.enseignante, r)
      const copie = copiePour(f, calculer(f, ctx, m), m)
      const avant = r.copies[copie.id]
      const { majLe: _x, ...sans } = copie; const ancienne = avant && 'type' in avant ? (({ majLe: _y, ...s }) => s)(avant) : null
      if (!ancienne || JSON.stringify(ancienne) !== JSON.stringify(sans)) enregistrerCopie(copie)
    }
  }, [d.fiches, r.modalites, ctx]) // eslint-disable-line react-hooks/exhaustive-deps
}

function Tuiles({ c }: { c: Pick<Calcul, 'prevision' | 'confirme' | 'attente' | 'verse' | 'restant'> }) {
  const t = (l: string, v: number, fort?: boolean) => <div className={'rem-tuile' + (fort ? ' fort' : '')}><span>{l}</span><strong>{euros(v)}</strong></div>
  return <div className="rem-tuiles">{t('Prévisionnel', c.prevision, true)}{t('Confirmé', c.confirme)}{t('En attente', c.attente)}{t('Déjà versé', c.verse)}{t('Restant à verser', c.restant)}</div>
}
const somme = (cs: Calcul[]) => ({ prevision: arrondi(cs.reduce((t, c) => t + c.prevision, 0)), confirme: arrondi(cs.reduce((t, c) => t + c.confirme, 0)), attente: arrondi(cs.reduce((t, c) => t + c.attente, 0)), verse: arrondi(cs.reduce((t, c) => t + c.verse, 0)), restant: arrondi(cs.reduce((t, c) => t + c.restant, 0)) })

export default function RemunerationsAdmin() {
  const d = useFiches(); const r = useRemuneration()
  const { enseignantes } = useEquipe()
  const a = useAdmin()
  const ctx = useContexteFiches()
  usePublication(ctx)
  const naviguer = useNavigate()
  const [mois, setMois] = useState(moisCourant())
  const [onglet, setOnglet] = useState<'fiches' | 'groupes' | 'modalites'>('fiches')
  const actives = Object.values(enseignantes).filter((e) => a.enseignantes[e.id]?.statut !== 'suspendue').sort((x, y) => x.prenom.localeCompare(y.prenom))
  // Brouillons préparés automatiquement pour le mois affiché et les deux suivants.
  useEffect(() => { for (const e of actives) for (let i = 0; i < 3; i++) genererBrouillons(e.id, decaler(moisCourant(), i), ctx) }, [d.groupes]) // eslint-disable-line react-hooks/exhaustive-deps
  const nouvelleFiche = (ens: string) => {
    const nb = fichesDe(ens, mois, d).length + 1
    const date = `${mois}-${String(modalitesDe(ens, r).jourVersement || 16).padStart(2, '0')}`
    const f: FicheRem = { id: nouvelId(`${ens}:${mois}`), reference: `MH-REM-${mois.replace('-', '')}-${ens.slice(0, 6).toUpperCase()}-${nb}`, enseignante: ens, mois, libelle: `Versement ${nb}`, lignes: [], dateVersement: date, datePrevue: date, inclutFixe: !fichesDe(ens, mois, d).some((x) => x.inclutFixe), ajustements: [], versements: [], creeLe: new Date().toISOString(), majLe: new Date().toISOString() }
    enregistrerFiche(f); naviguer(`/admin/remunerations/f/${encodeURIComponent(f.id)}`)
  }
  const anciens = Object.values(r.releves).length
  return (
    <CadreAdmin actif="remunerations">
      <EnTeteAdmin titre="Rémunérations des enseignantes" />
      <div className="rem-barre">
        <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([['fiches', 'Fiches du mois'], ['groupes', 'Groupes et échéances'], ['modalites', 'Modalités']] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={onglet === k} className={'a-filtre' + (onglet === k ? ' actif' : '')} onClick={() => setOnglet(k)}>{l}</button>)}
        </div>
        {onglet === 'fiches' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button type="button" className="pl-nav" aria-label="Mois précédent" onClick={() => setMois(decaler(mois, -1))}>‹</button>
            <span className="rem-mois">{libelleMois(mois)}</span>
            <button type="button" className="pl-nav" aria-label="Mois suivant" onClick={() => setMois(decaler(mois, 1))}>›</button>
          </div>
        )}
      </div>

      {onglet === 'fiches' && (
        <div style={{ display: 'grid', gap: 18 }}>
          {actives.map((e) => {
            const fiches = fichesDe(e.id, mois, d); const m = modalitesDe(e.id, r)
            const calculs = fiches.map((f) => calculer(f, ctx, m))
            return (
              <section key={e.id} className="a-carte rem-ens" aria-label={`${e.prenom} ${e.nom}`}>
                <div className="rem-ens-tete">
                  <div><h2>{e.prenom} {e.nom}</h2><p className="discret">{m.statutPro} · {fiches.length} fiche{fiches.length > 1 ? 's' : ''} ce mois-ci</p></div>
                  <button type="button" className="a-btn-contour a-petit" onClick={() => nouvelleFiche(e.id)}>{IA.plus}Nouvelle fiche</button>
                </div>
                {fiches.length > 0 && <Tuiles c={somme(calculs)} />}
                <ul className="rem-liste">
                  {fiches.map((f, i) => (
                    <li key={f.id}>
                      <Link to={`/admin/remunerations/f/${encodeURIComponent(f.id)}`}>
                        <span className="rem-date"><strong>{new Date(f.dateVersement + 'T12:00').getDate()}</strong>{new Date(f.dateVersement + 'T12:00').toLocaleDateString('fr-FR', { month: 'short' })}</span>
                        <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontWeight: 700 }}>{f.libelle}</span><span className="discret" style={{ fontSize: 12.5 }}>{f.lignes.length} élève{f.lignes.length > 1 ? 's' : ''}{f.lignes.length ? ` · ${f.lignes.map((l) => l.nom.split(' ')[0]).join(', ')}` : ''}</span></span>
                        <span className="rem-montant">{euros(calculs[i].prevision)}{calculs[i].verse > 0 && calculs[i].restant > 0 ? <span className="discret"> dont {euros(calculs[i].verse)} versés</span> : null}</span>
                        <BadgeFiche c={calculs[i]} />
                      </Link>
                    </li>
                  ))}
                </ul>
                {!fiches.length && <p className="discret" style={{ margin: '8px 0 0', fontSize: 13.5 }}>Aucune fiche pour ce mois. Créez une fiche, ou définissez des groupes de versement : les fiches seront alors préparées automatiquement chaque mois.</p>}
              </section>
            )
          })}
          <Note>Le prévisionnel est calculé dès maintenant, même si les élèves n’ont pas encore réglé. Il devient « confirmé » au fur et à mesure des paiements reçus. Une élève ne peut figurer que dans une seule fiche par mois. Les enseignantes voient leurs montants et leurs échéances, jamais les pourcentages ni la part de Maison Hafidat.</Note>
          {anciens > 0 && <p className="discret" style={{ fontSize: 12.5 }}>{anciens} ancien{anciens > 1 ? 's' : ''} relevé{anciens > 1 ? 's' : ''} mensuel{anciens > 1 ? 's' : ''} conservé{anciens > 1 ? 's' : ''} : <Link to="/admin/remunerations/anciens" style={{ color: 'var(--bordeaux)' }}>les consulter</Link>.</p>}
        </div>
      )}

      {onglet === 'groupes' && (
        <div style={{ display: 'grid', gap: 18 }}>
          {actives.map((e) => <GroupesEnseignante key={e.id} ens={e.id} nom={`${e.prenom} ${e.nom}`} />)}
          <Note>Chaque groupe crée automatiquement, chaque mois, une fiche de rémunération en brouillon à sa date de versement (préparée trois mois à l’avance). Une date peut ensuite être changée exceptionnellement sur la fiche du mois concerné.</Note>
        </div>
      )}

      {onglet === 'modalites' && (
        <>
          <Note>Paramètres confidentiels de l’administration : ils ne figurent jamais sur les fiches envoyées aux enseignantes.</Note>
          <div className="a-grille" style={{ marginTop: 12 }}>{actives.map((e) => <CarteModalites key={e.id} nom={`${e.prenom} ${e.nom}`} m={modalitesDe(e.id, r)} />)}</div>
        </>
      )}
    </CadreAdmin>
  )
}

function GroupesEnseignante({ ens, nom }: { ens: string; nom: string }) {
  const d = useFiches(); const a = useAdmin(); const ctx = useContexteFiches()
  const siennes = Object.values(a.eleves).filter((e) => e.enseignante === ens && e.statut !== 'ancienne').map((e) => e.id)
  const groupes = Object.values(d.groupes).filter((g) => g.enseignante === ens).sort((x, y) => x.jour - y.jour)
  const ailleurs = (g: GroupeVersement) => new Set(groupes.filter((x) => x.id !== g.id && x.actif).flatMap((x) => x.eleves))
  const sansGroupe = siennes.filter((e) => !groupes.some((g) => g.actif && g.eleves.includes(e)))
  return (
    <section className="a-carte" aria-label={`Groupes de ${nom}`}>
      <div className="rem-ens-tete"><h2 style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 24 }}>{nom}</h2>
        <button type="button" className="a-btn-contour a-petit" onClick={() => enregistrerGroupe({ id: nouvelId('gv'), enseignante: ens, nom: `Versement du ${groupes.length ? 16 : 5}`, eleves: [], jour: groupes.length ? 16 : 5, actif: true, creeLe: new Date().toISOString() })}>{IA.plus}Nouveau groupe</button>
      </div>
      <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
        {groupes.map((g) => (
          <div key={g.id} className="rem-groupe">
            <div className="a-form">
              <label className="a-champ">Nom du groupe<input value={g.nom} onChange={(x) => enregistrerGroupe({ ...g, nom: x.target.value })} /></label>
              <label className="a-champ">Jour de versement chaque mois<input type="number" min={1} max={31} value={g.jour} onChange={(x) => enregistrerGroupe({ ...g, jour: Math.min(31, Math.max(1, Number(x.target.value) || 1)) })} /></label>
            </div>
            <div role="group" aria-label={`Élèves du groupe ${g.nom}`} className="rem-eleves">
              {siennes.map((e) => {
                const prise = ailleurs(g).has(e)
                return (
                  <label key={e} style={{ opacity: prise ? 0.5 : 1 }} title={prise ? 'Déjà dans un autre groupe' : undefined}>
                    <input type="checkbox" disabled={prise} checked={g.eleves.includes(e)} onChange={(x) => enregistrerGroupe({ ...g, eleves: x.target.checked ? [...g.eleves, e] : g.eleves.filter((y) => y !== e) })} />
                    {ctx.nomEleve(e)}{prise ? ' (autre groupe)' : ''}
                  </label>
                )
              })}
              {!siennes.length && <span className="discret">Aucune élève attribuée.</span>}
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13.5 }}><input type="checkbox" checked={g.actif} onChange={(x) => enregistrerGroupe({ ...g, actif: x.target.checked })} />Actif (fiches préparées chaque mois)</label>
              <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer ce groupe ? Les fiches déjà créées sont conservées.')) supprimerGroupe(g.id) }}>Supprimer le groupe</button>
            </div>
          </div>
        ))}
        {!groupes.length && <p className="discret" style={{ margin: 0, fontSize: 13.5 }}>Aucun groupe : créez-en un par date de versement (par exemple le 5 et le 16).</p>}
        {groupes.length > 0 && sansGroupe.length > 0 && <p style={{ margin: 0, fontSize: 13, color: '#8A5A1C' }}>Sans groupe : {sansGroupe.map(ctx.nomEleve).join(', ')}. Elles n’apparaîtront dans aucune fiche automatique.</p>}
      </div>
    </section>
  )
}

function CarteModalites({ nom, m: m0 }: { nom: string; m: Modalites }) {
  const [m, setM] = useState(m0)
  const [ok, setOk] = useState(false)
  const num = (k: 'pourcentage' | 'montantFixe' | 'tauxHoraire' | 'tarifSeance' | 'jourVersement', l: string, max?: number) => (
    <label className="a-champ">{l}<input type="number" min={0} max={max} step={k === 'pourcentage' ? 1 : 0.5} value={m[k]} onChange={(e) => setM({ ...m, [k]: Number(e.target.value) || 0 })} /></label>
  )
  return (
    <form className="a-carte" onSubmit={(e) => { e.preventDefault(); enregistrerModalites(m); journal(`Modalités de rémunération : ${nom}`); setOk(true); window.setTimeout(() => setOk(false), 2000) }}>
      <h2 style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, color: 'var(--bordeaux)' }}>{nom}</h2>
      <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
        <label className="a-champ">Fonction<input value={m.statutPro} onChange={(e) => setM({ ...m, statutPro: e.target.value })} placeholder="Ex. : Enseignante et responsable pédagogique" /></label>
        <label className="a-champ">Mode de rémunération<select value={m.mode} onChange={(e) => setM({ ...m, mode: e.target.value as Mode })}>{(Object.keys(MODES) as Mode[]).map((k) => <option key={k} value={k}>{MODES[k]}</option>)}</select></label>
        {m.mode === 'pourcentage' && num('pourcentage', 'Part de l’enseignante (%)', 100)}
        {m.mode === 'fixe' && num('montantFixe', 'Montant mensuel (€)')}
        {m.mode === 'horaire' && num('tauxHoraire', 'Tarif horaire (€)')}
        {m.mode === 'seance' && num('tarifSeance', 'Tarif par séance (€)')}
        {num('jourVersement', 'Jour de versement par défaut', 28)}
        <label className="a-champ">Note interne<textarea rows={2} value={m.note ?? ''} onChange={(e) => setM({ ...m, note: e.target.value })} /></label>
      </div>
      <button type="submit" className="a-btn a-petit" style={{ marginTop: 12 }}>{ok ? 'Enregistré' : 'Enregistrer'}</button>
    </form>
  )
}

/* ---------- Une fiche ---------- */

export function FicheRemAdmin() {
  const { id } = useParams()
  const d = useFiches(); const r = useRemuneration()
  const { enseignantes } = useEquipe(); const a = useAdmin()
  const ctx = useContexteFiches()
  usePublication(ctx)
  const naviguer = useNavigate()
  const f = id ? d.fiches[decodeURIComponent(id)] : undefined
  const [ajout, setAjout] = useState({ libelle: '', montant: '' })
  const [partiel, setPartiel] = useState<{ montant: string; date: string } | null>(null)
  const [interne, setInterne] = useState(false)
  if (!f) return <CadreAdmin actif="remunerations"><EnTeteAdmin titre="Fiche introuvable" retour="/admin/remunerations" /></CadreAdmin>
  const e = enseignantes[f.enseignante]; const nom = e ? `${e.prenom} ${e.nom}` : f.enseignante
  const m = modalitesDe(f.enseignante, r)
  const c = calculer(f, ctx, m)
  const verrou = !!f.verseLe
  const sauver = (x: Partial<FicheRem>) => enregistrerFiche({ ...f, ...x })
  const prises = elevesPrises(f.enseignante, f.mois, f.id, d)
  const candidates = Object.values(a.eleves).filter((x) => x.enseignante === f.enseignante && x.statut !== 'ancienne' && !f.lignes.some((l) => l.eleve === x.id)).map((x) => x.id)
  const notifier = (titre: string, detail: string) => envoyerNotif({ pour: { type: 'enseignante', id: f.enseignante }, categorie: 'institut', titre, detail, lien: '/enseignante/profil/remuneration', action: 'Mes rémunérations' })
  const verser = (montant: number, date: string, complet: boolean) => {
    const versements = [...f.versements, { id: nouvelId('v'), montant: arrondi(montant), date }]
    const fini = complet || arrondi(versements.reduce((t, v) => t + v.montant, 0)) >= c.prevision
    enregistrerFiche({ ...f, versements, verseLe: fini ? date : undefined, envoyeLe: new Date().toISOString(), valideLe: f.valideLe ?? new Date().toISOString() })
    notifier(fini ? `Votre rémunération (${f.libelle.toLowerCase()}, ${libelleMois(f.mois).toLowerCase()}) a été versée.` : `Un versement de ${euros(montant)} a été effectué.`, fini ? 'Votre fiche définitive est disponible au téléchargement.' : `Il reste ${euros(arrondi(c.prevision - montant - c.verse))} à verser.`)
    journal(`Versement enregistré : ${nom}, ${f.libelle} ${libelleMois(f.mois)} (${euros(montant)})`)
  }
  const decale = f.dateVersement !== f.datePrevue

  return (
    <CadreAdmin actif="remunerations">
      <EnTeteAdmin titre={`${nom} · ${f.libelle}`} surtitre={`Rémunérations · ${libelleMois(f.mois)}`} retour="/admin/remunerations" />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <BadgeFiche c={c} /><span className="discret" style={{ fontSize: 13 }}>Réf. {f.reference}</span>
      </div>
      <Tuiles c={c} />
      <div className="rem-progression" aria-label={`${c.pourcentVerse} % versé`}><span style={{ width: `${c.pourcentVerse}%` }} /></div>

      <div className="releve-grille" style={{ marginTop: 18 }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <Section titre="Échéance">
            <div className="a-form">
              <label className="a-champ">Nom de la fiche<input value={f.libelle} disabled={verrou} onChange={(x) => sauver({ libelle: x.target.value })} /></label>
              <label className="a-champ">Date de versement<input type="date" value={f.dateVersement} disabled={verrou} onChange={(x) => x.target.value && sauver({ dateVersement: x.target.value })} /></label>
            </div>
            {decale && <p style={{ margin: '8px 0 0', fontSize: 13, color: '#8A2A22' }}>Versement décalé : initialement prévu le {dateFr(f.datePrevue)}. L’enseignante voit la nouvelle date. {!verrou && <button type="button" className="pl-lien" onClick={() => sauver({ dateVersement: f.datePrevue })}>Rétablir la date initiale</button>}</p>}
          </Section>

          <Section titre={`Élèves concernées (${f.lignes.length})`}>
            <div className="rem-table" role="table" aria-label="Élèves">
              <div role="row" className="rem-tr rem-th"><span>Élève</span><span>Accompagnement du mois</span><span>Paiement</span>{m.mode === 'pourcentage' && <span>Part</span>}<span /></div>
              {c.lignes.map((l) => (
                <div role="row" key={l.eleve} className="rem-tr">
                  <span style={{ fontWeight: 700 }}>{l.nom}</span>
                  <span><input aria-label={`Accompagnement de ${l.nom}`} inputMode="decimal" disabled={verrou} defaultValue={String(l.base).replace('.', ',')} key={`${l.eleve}-${l.base}`}
                    onBlur={(x) => { const v = Number(x.target.value.replace(',', '.')); if (!Number.isNaN(v) && v !== l.base) sauver({ lignes: f.lignes.map((y) => (y.eleve === l.eleve ? { ...y, base: arrondi(v), baseManuelle: true } : y)) }) }} /> €
                    {f.lignes.find((y) => y.eleve === l.eleve)?.baseManuelle && !verrou && <button type="button" className="pl-lien" style={{ marginLeft: 6 }} onClick={() => sauver({ lignes: f.lignes.map((y) => (y.eleve === l.eleve ? { ...y, base: ctx.baseEleve(y.eleve), baseManuelle: false } : y)) })}>tarif</button>}
                  </span>
                  <span>
                    <select aria-label={`Paiement de ${l.nom}`} disabled={verrou} value={f.lignes.find((y) => y.eleve === l.eleve)?.statutManuel ?? 'auto'} onChange={(x) => sauver({ lignes: f.lignes.map((y) => (y.eleve === l.eleve ? { ...y, statutManuel: x.target.value === 'auto' ? undefined : x.target.value as 'recu' | 'attente' } : y)) })}>
                      <option value="auto">{l.recu ? 'Reçu (automatique)' : 'En attente (automatique)'}</option><option value="recu">Reçu</option><option value="attente">En attente</option>
                    </select>
                  </span>
                  {m.mode === 'pourcentage' && <span style={{ fontWeight: 700 }}>{euros(l.part)}</span>}
                  <span>{!verrou && <button type="button" className="a-btn-discret a-petit" aria-label={`Retirer ${l.nom}`} onClick={() => sauver({ lignes: f.lignes.filter((y) => y.eleve !== l.eleve) })}>Retirer</button>}</span>
                </div>
              ))}
            </div>
            {!verrou && candidates.length > 0 && (
              <label className="a-champ" style={{ marginTop: 12, maxWidth: 360 }}>Ajouter une élève
                <select value="" onChange={(x) => { const v = x.target.value; if (!v) return; if (prises.has(v) && !window.confirm(`${ctx.nomEleve(v)} figure déjà dans une autre fiche de ce mois. Pour éviter un double comptage, elle en sera retirée. Continuer ?`)) return
                  if (prises.has(v)) for (const o of fichesDe(f.enseignante, f.mois, d)) if (o.id !== f.id && o.lignes.some((l) => l.eleve === v) && !o.verseLe) enregistrerFiche({ ...o, lignes: o.lignes.filter((l) => l.eleve !== v) })
                  sauver({ lignes: [...f.lignes, { eleve: v, nom: ctx.nomEleve(v), base: ctx.baseEleve(v) }] }) }}>
                  <option value="">Choisir…</option>
                  {candidates.map((x) => <option key={x} value={x}>{ctx.nomEleve(x)}{prises.has(x) ? ' (dans une autre fiche)' : ''}</option>)}
                </select>
              </label>
            )}
            <p className="discret" style={{ margin: '10px 0 0', fontSize: 12.5 }}>Le montant d’accompagnement reprend le tarif mensuel de la formule de l’élève ; vous pouvez le modifier. Le paiement passe à « Reçu » dès qu’un paiement couvrant ce mois est enregistré.</p>
          </Section>

          <Section titre="Ajustements et compléments">
            {f.ajustements.map((x) => (
              <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--sable)', fontSize: 14 }}>
                <span>{x.libelle}</span><span style={{ fontWeight: 700 }}>{x.montant > 0 ? '+' : ''}{euros(x.montant)}{!verrou && <button type="button" className="pl-lien" style={{ marginLeft: 8 }} onClick={() => sauver({ ajustements: f.ajustements.filter((y) => y.id !== x.id) })}>retirer</button>}</span>
              </div>
            ))}
            {!verrou && (
              <form className="rem-ajout" onSubmit={(x) => { x.preventDefault(); const mt = Number(ajout.montant.replace(',', '.')); if (!ajout.libelle.trim() || !mt) return; sauver({ ajustements: [...f.ajustements, { id: nouvelId('aj'), libelle: ajout.libelle.trim(), montant: arrondi(mt) }] }); setAjout({ libelle: '', montant: '' }) }}>
                <input aria-label="Libellé" value={ajout.libelle} onChange={(x) => setAjout({ ...ajout, libelle: x.target.value })} placeholder="Ex. : prime de coordination, séance supplémentaire" />
                <input aria-label="Montant" inputMode="decimal" value={ajout.montant} onChange={(x) => setAjout({ ...ajout, montant: x.target.value })} placeholder="+30 ou -10" />
                <button type="submit" className="a-btn-discret a-petit">Ajouter</button>
              </form>
            )}
          </Section>
        </div>

        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <Section titre="Versements">
            {f.versements.length ? (
              <ul className="rem-chrono">{f.versements.map((v) => <li key={v.id}><span>{dateFr(v.date)}</span><strong>{euros(v.montant)}</strong>{!verrou && <button type="button" className="pl-lien" onClick={() => sauver({ versements: f.versements.filter((y) => y.id !== v.id) })}>annuler</button>}</li>)}</ul>
            ) : <p className="discret" style={{ margin: 0, fontSize: 13.5 }}>Aucun versement enregistré.</p>}
            {!verrou && (
              <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                {!f.valideLe && <button type="button" className="a-btn" onClick={() => { sauver({ valideLe: new Date().toISOString() }); journal(`Fiche de rémunération validée : ${nom}, ${f.libelle} ${libelleMois(f.mois)}`) }}>Valider la fiche</button>}
                {f.valideLe && <button type="button" className="a-btn-discret a-petit" onClick={() => sauver({ valideLe: undefined })}>Revenir en brouillon</button>}
                <button type="button" className="a-btn" disabled={c.restant <= 0} onClick={() => { if (window.confirm(`Confirmer que vous avez versé ${euros(c.restant)} à ${nom} ? La fiche définitive sera envoyée et archivée dans son espace.`)) verser(c.restant, aujourdhui(), true) }}>Marquer comme versé ({euros(c.restant)})</button>
                {partiel ? (
                  <form className="rem-ajout" onSubmit={(x) => { x.preventDefault(); const mt = Number(partiel.montant.replace(',', '.')); if (!mt || mt <= 0 || mt > c.restant) return window.alert(`Indiquez un montant entre 0 et ${euros(c.restant)}.`); verser(mt, partiel.date, false); setPartiel(null) }}>
                    <input aria-label="Montant versé" inputMode="decimal" value={partiel.montant} onChange={(x) => setPartiel({ ...partiel, montant: x.target.value })} placeholder="Montant" />
                    <input aria-label="Date du versement" type="date" value={partiel.date} onChange={(x) => setPartiel({ ...partiel, date: x.target.value })} />
                    <button type="submit" className="a-btn-contour a-petit">Enregistrer</button>
                  </form>
                ) : <button type="button" className="a-btn-contour a-petit" disabled={c.restant <= 0} onClick={() => setPartiel({ montant: '', date: aujourdhui() })}>Enregistrer un versement partiel</button>}
              </div>
            )}
            {verrou && <p style={{ margin: '10px 0 0', fontSize: 13.5 }}>Versée le {dateFr(f.verseLe!)}. Fiche définitive envoyée à l’enseignante. <button type="button" className="pl-lien" onClick={() => { if (window.confirm('Rouvrir cette fiche ? Elle redeviendra modifiable.')) sauver({ verseLe: undefined }) }}>Rouvrir</button></p>}
          </Section>

          <Section titre="Document">
            <BoutonsPdf nom={`Fiche-remuneration-${f.reference}`} document={() => documentFiche(copiePour(f, c, m), nom)} />
            <p className="discret" style={{ margin: '8px 0 0', fontSize: 12.5 }}>Version destinée à l’enseignante : sans pourcentage, sans part de Maison Hafidat, sans montant par élève.</p>
          </Section>

          <Section titre="Détail interne">
            <button type="button" className="pl-lien" onClick={() => setInterne(!interne)}>{interne ? 'Masquer' : 'Afficher'} le calcul interne</button>
            {interne && (
              <dl className="releve-calcul" style={{ marginTop: 10 }}>
                <dt>Modalité</dt><dd>{m.mode === 'pourcentage' ? `${m.pourcentage} % de l’accompagnement` : MODES[m.mode]}</dd>
                {m.mode === 'pourcentage' && <><dt>Total accompagnement</dt><dd>{euros(arrondi(f.lignes.reduce((t, l) => t + l.base, 0)))}</dd><dt>Part Maison Hafidat</dt><dd>{euros(arrondi(f.lignes.reduce((t, l) => t + l.base, 0) - c.lignes.reduce((t, l) => t + l.part, 0)))}</dd></>}
                {m.mode !== 'pourcentage' && <><dt>Séances prévues / comptées</dt><dd>{c.seancesPrevues} / {c.seancesComptees}</dd></>}
                <dt>Ajustements</dt><dd>{euros(c.ajustements)}</dd>
              </dl>
            )}
          </Section>
          {!verrou && !f.versements.length && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22', justifySelf: 'start' }} onClick={() => { if (window.confirm('Supprimer cette fiche ?')) { supprimerFiche(f.id); naviguer('/admin/remunerations') } }}>Supprimer la fiche</button>}
        </div>
      </div>
    </CadreAdmin>
  )
}
