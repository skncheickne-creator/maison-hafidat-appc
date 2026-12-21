// Côté enseignante : les suivis quotidiens d'une élève, jour par jour, avec un mot facultatif.
// Aucune validation n'est demandée : l'enseignante lit, et commente seulement si elle le souhaite.

import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { moiId } from '../auth/session'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { ajouterJours, aujourdhuiIso, dateLongue } from '../programme/moteur'
import { categorieDe, programmeActif, programmeDe, tachesDu, useProgrammes } from '../programme/store'
import { BILANS, commentaireDe, commenterSuivi, etatDuJour, joursManquants, phraseDetail, suiviDe, useSuivis, type Choix } from './store'
import { BoutonSupport } from '../programme/supports'

const CHOIX: Record<Choix, string> = { fait: 'Fait', partiel: 'En partie', 'non-fait': 'Pas fait' }
const AUTRES = {
  repos: { nom: 'Jour de repos', fond: '#E8E1D8', encre: '#5C4A3F' },
  'non-renseigne': { nom: 'Non renseigné', fond: '#F2D9D3', encre: '#8A2A22' },
  'a-venir': { nom: 'Pas encore renseigné', fond: '#EFE6DA', encre: '#6B5A4E' },
  hors: { nom: 'Avant le programme', fond: 'transparent', encre: '#8A7A6E' },
}

function MotEnseignante({ eleve, date, auteur }: { eleve: string; date: string; auteur: string }) {
  const c = commentaireDe(eleve, date, useSuivis())
  const [ouvert, setOuvert] = useState(false)
  const [texte, setTexte] = useState(c?.texte ?? '')
  if (!ouvert) return (
    <div style={{ marginTop: 10 }}>
      {c && <p style={{ margin: 0, padding: '8px 12px', borderLeft: '3px solid var(--bordeaux)', background: 'rgba(255,255,255,.4)', fontSize: 14, lineHeight: 1.5 }}>{c.texte}</p>}
      <button type="button" onClick={() => { setTexte(c?.texte ?? ''); setOuvert(true) }} style={{ border: 0, background: 'none', padding: '8px 0 0', color: 'var(--bordeaux)', fontSize: 13.5, fontWeight: 700, cursor: 'pointer' }}>
        {c ? 'Modifier mon mot' : 'Laisser un mot (facultatif)'}
      </button>
    </div>
  )
  return (
    <form onSubmit={(e) => { e.preventDefault(); commenterSuivi(eleve, date, texte, auteur); setOuvert(false) }} style={{ marginTop: 10 }}>
      <textarea rows={3} value={texte} onChange={(e) => setTexte(e.target.value)} autoFocus placeholder="Un encouragement, un conseil…"
        style={{ width: '100%', borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '10px 12px', font: '16px/1.45 var(--texte)', color: 'var(--encre)', resize: 'vertical' }} />
      <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
        <button type="submit" className="bouton" style={{ height: 38, borderRadius: 7, padding: '0 16px', fontSize: 14 }}>Enregistrer</button>
        <button type="button" onClick={() => setOuvert(false)} style={{ border: 0, background: 'none', color: 'var(--discret)', fontSize: 14, cursor: 'pointer' }}>Annuler</button>
      </div>
    </form>
  )
}

export function SuivisEleve() {
  const { eleve = '' } = useParams()
  const p = useProfils().eleves[eleve]
  const moi = useEquipe().enseignantes[moiId('amina')]
  const auteur = moi ? `Moualima ${moi.prenom}` : 'Votre enseignante'
  const d = useSuivis(); useProgrammes()
  const prog = programmeDe(eleve)
  const manquants = joursManquants(eleve, 7, d)
  const jours = Array.from({ length: 14 }, (_, k) => ajouterJours(aujourdhuiIso(), -k))
  const prenom = p?.prenom ?? ''
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to="/enseignante/eleves" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <p className="etiquette" style={{ margin: 0 }}>Mes élèves</p>
      </header>
      <h1 className="titre-page">Suivis de {prenom}</h1>
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Les quatorze derniers jours. Votre mot est facultatif : {prenom} le voit dans son suivi.</p>
      {manquants.length > 0 && (
        <p role="status" style={{ margin: '14px 0 0', padding: '10px 12px', borderRadius: 8, background: '#F2D9D3', color: '#8A2A22', fontSize: 14 }}>
          {manquants.length} jour{manquants.length > 1 ? 's' : ''} sans suivi sur les sept derniers (jours de repos exclus).
        </p>
      )}
      {prog && !prog.adapte && prog.parametres.repos.length > 0 && <p className="discret" style={{ margin: '10px 0 0', fontSize: 13 }}>Jours de repos : {prog.parametres.repos.map((j) => ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][j]).join(', ')}.</p>}
      <ul style={{ listStyle: 'none', margin: '16px 0 0', padding: 0 }}>
        {jours.map((date) => {
          const s = suiviDe(eleve, date, d)
          const e = etatDuJour(eleve, date, d)
          const b = e === 'fait' || e === 'partiel' || e === 'non-fait' ? BILANS[e] : AUTRES[e]
          const progJour = programmeActif(eleve, date) // programme actif ce jour-là (adapté ou habituel)
          const taches = progJour ? tachesDu(date, progJour) : []
          return (
            <li key={date} style={{ padding: '14px 0', borderBottom: '1px solid var(--sable)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                <span style={{ fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600 }}>{dateLongue(date)}</span>
                <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 8px', borderRadius: 5, background: b.fond, color: b.encre, whiteSpace: 'nowrap' }}>{b.nom}</span>
              </div>
              {s && (
                <>
                  <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, fontSize: 14, lineHeight: 1.6 }}>
                    {taches.filter((t) => s.taches?.[t.id]).map((t) => <li key={t.id}><span style={{ color: categorieDe(t.cat, progJour).couleur, fontWeight: 700 }}>{categorieDe(t.cat, progJour).nom}</span> · {[t.titre, t.detail].filter(Boolean).join(' · ')} : <strong>{CHOIX[s.taches![t.id]]}</strong>
                      {phraseDetail(s.details?.[t.id]) && <span className="discret" style={{ display: 'block', fontSize: 13, lineHeight: 1.45 }}>{phraseDetail(s.details?.[t.id])}</span>}
                      {t.libre?.support && <span style={{ display: 'block', margin: '4px 0 2px' }}><BoutonSupport s={t.libre.support} /></span>}</li>)}
                    {!taches.some((t) => s.taches?.[t.id]) && <>
                      {s.revision && <li><strong>Révision</strong> : {CHOIX[s.revision]}</li>}
                      {s.apprentissage && <li><strong>Apprentissage</strong> : {CHOIX[s.apprentissage]}</li>}
                    </>}
                  </ul>
                  {s.commentaire && <p style={{ margin: '6px 0 0', fontSize: 14, fontStyle: 'italic', lineHeight: 1.5 }}>« {s.commentaire} »</p>}
                  <MotEnseignante eleve={eleve} date={date} auteur={auteur} />
                </>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
