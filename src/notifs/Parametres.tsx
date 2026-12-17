// Paramètres des notifications (élève et enseignante) et « Mes rappels personnels » (élève).
// Trois rubriques : essentielles (gérées par Maison Hafidat, cadenas), facultatives (activables) et rappels personnels.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { moiId } from '../auth/session'
import { useProfils } from '../profil/store'
import { Interrupteur } from '../profil/Profil'
import ActiverPush from './ActiverPush'
import { calculerDestinataire, useNotifsAuto, type ElementListe } from './auto'
import {
  REPETITIONS, aujourdhuiLocal, changerPreference, enregistrerRappel, fuseauAppareil, libelleRappel, nouvelIdRappel, prochaine,
  supprimerRappel, usePersonnel, type RappelPerso, type Repetition,
} from './personnel'

const Cadenas = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
)
const titreRubrique: React.CSSProperties = { margin: '26px 0 4px', fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600 }
const ligne: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: '13px 0', borderBottom: '1px solid var(--sable)' }

/** Ma liste de notifications (calculée par l'administration ; à défaut, règles générales). */
function useMaListe(type: 'eleve' | 'enseignante'): ElementListe[] {
  const d = useNotifsAuto()
  const { abonnements } = useProfils()
  const id = moiId(type === 'eleve' ? 'maryam' : 'amina')
  return d.destinataires[`${type}:${id}`]?.liste ?? calculerDestinataire({ type, id }, type === 'eleve' ? abonnements[id]?.formule : undefined, d).liste
}

export function ParametresNotifications({ espace, enTete }: { espace: 'eleve' | 'enseignante'; enTete: ReactNode }) {
  const liste = useMaListe(espace)
  const perso = usePersonnel()
  const [erreur, setErreur] = useState('')
  const [encours, setEncours] = useState('')
  const essentielles = liste.filter((x) => x.niveau === 'obligatoire')
  const facultatives = liste.filter((x) => x.niveau === 'facultative')
  const basculer = async (id: string, v: boolean) => {
    setEncours(id); setErreur('')
    const r = await changerPreference(id, v)
    setEncours('')
    if (!r.ok) setErreur(r.erreur ?? '')
  }
  return (
    <div className="ecran ecran-etroit">
      {enTete}
      <div style={{ marginTop: 16 }}><ActiverPush /></div>

      <h2 style={titreRubrique}>Notifications essentielles</h2>
      <p className="discret" style={{ margin: 0, fontSize: 13.5 }}>{espace === 'eleve' ? 'Gérées par Maison Hafidat : elles sont nécessaires à ton accompagnement.' : 'Gérées par Maison Hafidat : elles sont nécessaires au suivi de vos élèves.'}</p>
      <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
        {essentielles.map((x) => (
          <li key={x.id} style={ligne}>
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontSize: 15.5, fontWeight: 700 }}>{x.nom}</span>{x.description && <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{x.description}</span>}</span>
            <span title="Gérée par Maison Hafidat" aria-label="Gérée par Maison Hafidat" style={{ color: 'var(--bordeaux)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12.5, flexShrink: 0 }}><Cadenas />Toujours active</span>
          </li>
        ))}
        {!essentielles.length && <li className="discret" style={{ ...ligne, fontSize: 14 }}>Aucune notification essentielle pour le moment.</li>}
      </ul>

      <h2 style={titreRubrique}>Notifications facultatives</h2>
      <p className="discret" style={{ margin: 0, fontSize: 13.5 }}>{espace === 'eleve' ? 'Tu peux les activer ou les désactiver à tout moment.' : 'Vous pouvez les activer ou les désactiver à tout moment.'}</p>
      {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13.5, color: '#8A2A22' }}>{erreur}</p>}
      <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
        {facultatives.map((x) => {
          const actif = !perso.desactivees.includes(x.id)
          return (
            <li key={x.id} style={{ ...ligne, opacity: encours === x.id ? 0.6 : 1 }}>
              <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontSize: 15.5, fontWeight: 700 }}>{x.nom}</span>{x.description && <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{x.description}</span>}</span>
              <Interrupteur actif={actif} libelle={x.nom} onChange={(v) => { if (!encours) void basculer(x.id, v) }} />
            </li>
          )
        })}
        {!facultatives.length && <li className="discret" style={{ ...ligne, fontSize: 14 }}>Aucune notification facultative.</li>}
      </ul>

      {espace === 'eleve' && (
        <>
          <h2 style={titreRubrique}>Mes rappels personnels</h2>
          <p className="discret" style={{ margin: 0, fontSize: 13.5 }}>Tes propres rappels, visibles par toi seule.</p>
          <ListeRappels compact />
        </>
      )}
    </div>
  )
}

/* ---------- Mes rappels personnels ---------- */

export function PageRappels({ enTete }: { enTete: ReactNode }) {
  return (
    <div className="ecran ecran-etroit">
      {enTete}
      <p className="discret" style={{ margin: '10px 0 0', fontSize: 13.5 }}>Crée tes propres rappels en plus de ceux de Maison Hafidat. Ils sont personnels : ni les autres élèves, ni les enseignantes, ni l’administration ne les voient.</p>
      <ListeRappels />
    </div>
  )
}

function ListeRappels({ compact }: { compact?: boolean }) {
  const { rappels } = usePersonnel()
  const [edition, setEdition] = useState<RappelPerso | null>(null)
  const [erreur, setErreur] = useState('')
  const liste = Object.values(rappels).sort((a, b) => (prochaine(a)?.getTime() ?? Infinity) - (prochaine(b)?.getTime() ?? Infinity) || a.heure.localeCompare(b.heure))
  const nouveau = (): RappelPerso => ({ id: nouvelIdRappel(), titre: '', date: aujourdhuiLocal(), heure: '20:00', repetition: 'quotidien', jours: [], actif: true, fuseau: fuseauAppareil(), creeLe: new Date().toISOString() })
  const basculer = async (r: RappelPerso, actif: boolean) => { setErreur(''); const x = await enregistrerRappel({ ...r, actif }); if (!x.ok) setErreur(x.erreur ?? '') }
  return (
    <div style={{ marginTop: 8 }}>
      {erreur && <p role="alert" style={{ margin: '6px 0', fontSize: 13.5, color: '#8A2A22' }}>{erreur}</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {liste.map((r) => {
          const p = prochaine(r)
          return (
            <li key={r.id} style={ligne}>
              <button type="button" onClick={() => setEdition(r)} style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 0, padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
                <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700, color: r.actif ? undefined : 'var(--discret)', overflowWrap: 'anywhere' }}>{r.titre}</span>
                <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{libelleRappel(r)}{!r.actif ? ' · suspendu' : !p ? ' · terminé' : ''}</span>
              </button>
              <Interrupteur actif={r.actif} libelle={`${r.actif ? 'Suspendre' : 'Réactiver'} : ${r.titre}`} onChange={(v) => void basculer(r, v)} />
            </li>
          )
        })}
      </ul>
      {!liste.length && !edition && <p className="discret" style={{ margin: '10px 0', fontSize: 14 }}>Aucun rappel pour le moment.</p>}
      {edition ? <FormulaireRappel r={edition} fermer={() => setEdition(null)} /> : (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
          <button type="button" className="bouton" style={{ borderRadius: 8 }} onClick={() => setEdition(nouveau())}>Nouveau rappel</button>
          {compact && <Link to="/eleve/rappels" style={{ alignSelf: 'center', fontSize: 14 }}>Ouvrir mes rappels</Link>}
        </div>
      )}
    </div>
  )
}

const IDEES = ['Faire ma révision', 'Revoir mon jadid', 'Appeler mon binôme', 'Remplir mon suivi', 'Régler mon abonnement']

function FormulaireRappel({ r: depart, fermer }: { r: RappelPerso; fermer: () => void }) {
  const [r, setR] = useState(depart)
  const [plus, setPlus] = useState(!!depart.description)
  const [encours, setEncours] = useState(false)
  const [erreur, setErreur] = useState('')
  const existant = !!usePersonnel().rappels[depart.id]
  const maj = (m: Partial<RappelPerso>) => setR({ ...r, ...m })
  const valide = r.titre.trim() && r.heure && r.date && (r.repetition !== 'jours' || r.jours.length)
  const sauver = async () => {
    setEncours(true); setErreur('')
    const x = await enregistrerRappel({ ...r, titre: r.titre.trim(), description: r.description?.trim() || undefined, fuseau: fuseauAppareil() })
    setEncours(false)
    if (x.ok) fermer(); else setErreur(x.erreur ?? '')
  }
  const effacer = async () => {
    if (!window.confirm(`Supprimer le rappel « ${r.titre} » ?`)) return
    setEncours(true)
    const x = await supprimerRappel(r.id)
    setEncours(false)
    if (x.ok) fermer(); else setErreur(x.erreur ?? '')
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valide) void sauver() }} className="rp-form">
      <label className="champ">Rappel<input value={r.titre} onChange={(e) => maj({ titre: e.target.value })} placeholder="Ex. : Faire ma révision" maxLength={80} autoFocus={!existant} required /></label>
      {!existant && !r.titre && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{IDEES.map((t) => <button key={t} type="button" className="rp-puce" onClick={() => maj({ titre: t })}>{t}</button>)}</div>}
      <div className="rp-ligne">
        <label className="champ">Heure<input type="time" value={r.heure} onChange={(e) => maj({ heure: e.target.value })} required /></label>
        <label className="champ">Répétition<select value={r.repetition} onChange={(e) => maj({ repetition: e.target.value as Repetition })}>{(Object.keys(REPETITIONS) as Repetition[]).map((k) => <option key={k} value={k}>{REPETITIONS[k]}</option>)}</select></label>
      </div>
      {r.repetition === 'jours' && (
        <div role="group" aria-label="Jours" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[1, 2, 3, 4, 5, 6, 7].map((j) => { const on = r.jours.includes(j); return <button key={j} type="button" aria-pressed={on} className={'rp-puce' + (on ? ' actif' : '')} onClick={() => maj({ jours: on ? r.jours.filter((x) => x !== j) : [...r.jours, j] })}>{['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][j]}</button> })}
        </div>
      )}
      {r.repetition !== 'quotidien' && r.repetition !== 'jours' && (
        <label className="champ">{r.repetition === 'une-fois' ? 'Date' : r.repetition === 'mensuel' ? 'À partir du (jour du mois répété)' : 'À partir du (jour de la semaine répété)'}<input type="date" value={r.date} onChange={(e) => maj({ date: e.target.value || aujourdhuiLocal() })} required /></label>
      )}
      {plus ? <label className="champ">Description (facultatif)<input value={r.description ?? ''} onChange={(e) => maj({ description: e.target.value })} maxLength={140} /></label>
        : <button type="button" onClick={() => setPlus(true)} style={{ justifySelf: 'start', background: 'none', border: 0, padding: 0, color: 'var(--bordeaux)', font: '14px var(--texte)', cursor: 'pointer' }}>+ Ajouter une description</button>}
      {erreur && <p role="alert" style={{ margin: 0, fontSize: 13.5, color: '#8A2A22' }}>{erreur}</p>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="submit" className="bouton" style={{ borderRadius: 8 }} disabled={!valide || encours}>{encours ? 'Enregistrement…' : 'Enregistrer'}</button>
        <button type="button" onClick={fermer} style={{ background: 'none', border: 0, color: 'var(--discret)', font: '14px var(--texte)', cursor: 'pointer' }}>Annuler</button>
        {existant && <button type="button" onClick={effacer} disabled={encours} style={{ marginLeft: 'auto', background: 'none', border: 0, color: '#8A2A22', font: '14px var(--texte)', cursor: 'pointer' }}>Supprimer</button>}
      </div>
    </form>
  )
}
