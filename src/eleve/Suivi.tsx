import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { moiId } from '../auth/session'
import { commentaireDe, enregistrerSuivi, etatDuJour, suiviDe, useSuivis, type DetailSuivi } from '../suivi/store'
import { BoutonSupport } from '../programme/supports'
import type { Tache } from '../programme/moteur'
import { type Etat } from '../donnees/demo'
import { ajouterJours, aujourdhuiIso, dateLongue, lundiDe } from '../programme/moteur'
import { categorieDe, dateDeReprise, estJourDeRepos, tachesDu, useProgramme, type ProgrammeEleve } from '../programme/store'
import { alternatifActif, useAlternatifs } from '../programme/alternatifs'

// Le suivi du jour est enregistré dans le magasin partagé (Supabase) : l'enseignante le voit aussitôt.
export function lireSuivi() { return suiviDe(moiId('maryam'), aujourdhuiIso()) ?? null }

type Choix = 'fait' | 'partiel' | 'non-fait'
type SuiviDuJour = { revision: Choix | null; apprentissage: Choix | null; commentaire: string; taches?: Record<string, Choix>; details?: Record<string, DetailSuivi> }

const pastille = (e: Etat | 'aujourdhui' | 'a-venir' | 'hors') => {
  const base = { width: 14, height: 14, borderRadius: 7, boxSizing: 'border-box' as const }
  switch (e) {
    case 'fait': return { ...base, background: 'var(--bordeaux)' }
    case 'partiel': return { ...base, background: 'var(--rose)' }
    case 'non-fait': return { ...base, border: '2px solid var(--bordeaux)' }
    case 'repos': return { width: 12, height: 2, margin: '6px 0', background: '#A08A78' }
    case 'aujourdhui': return { ...base, border: '2px solid var(--bordeaux)', background: '#F3DDD3' }
    case 'a-venir': case 'hors': return { ...base, border: '1px solid var(--sable-fonce)' }
    default: return { ...base, border: '2px dashed #A08A78' }
  }
}

const libelles: Record<string, string> = { fait: 'fait', partiel: 'en partie', 'non-fait': 'non fait', 'non-renseigne': 'non renseigné', repos: 'repos', aujourdhui: 'aujourd’hui', 'a-venir': 'à venir', hors: 'avant le programme' }
const INITIALES = ['D', 'L', 'M', 'M', 'J', 'V', 'S']

/** Semaine en cours (lundi → dimanche), calculée à partir des suivis et du programme. */
function useSemaine(eleve: string) {
  const d = useSuivis()
  useProgramme()
  const lundi = lundiDe(aujourdhuiIso())
  return Array.from({ length: 7 }, (_, k) => {
    const date = ajouterJours(lundi, k)
    const e = etatDuJour(eleve, date, d)
    const etat: Etat | 'aujourdhui' | 'a-venir' | 'hors' = date === aujourdhuiIso() && (e === 'a-venir') ? 'aujourdhui' : e
    return { date, jour: INITIALES[new Date(date + 'T12:00:00').getDay()], num: Number(date.slice(8)), etat }
  })
}

export default function Suivi() {
  const eleve = moiId('maryam')
  const aujourdhui = aujourdhuiIso()
  const existant = suiviDe(eleve, aujourdhui)
  const [s, setS] = useState<SuiviDuJour>(existant ? { revision: existant.revision, apprentissage: existant.apprentissage, commentaire: existant.commentaire, taches: existant.taches, details: existant.details } : { revision: null, apprentissage: null, commentaire: '' })
  const [enregistre, setEnregistre] = useState(false)
  const semaine = useSemaine(eleve)
  const repos = estJourDeRepos(eleve, aujourdhui)
  const reprise = repos ? dateDeReprise(eleve, aujourdhui) : null
  const retour = commentaireDe(eleve, aujourdhui, useSuivis())

  const enregistrer = () => {
    enregistrerSuivi({ eleve, date: aujourdhui, ...s, revision: s.revision ?? null, apprentissage: s.apprentissage ?? null })
    setEnregistre(true)
  }

  // Les tâches du jour viennent du programme (Mon Coran › Programme). Sans programme ce jour-là, on garde les deux lignes habituelles.
  useAlternatifs()
  const programmeHabituel = useProgramme()
  const progJour = alternatifActif(moiId('maryam'))?.programme as ProgrammeEleve | undefined // programme actif (alternatif) ou habituel
  const duJour = tachesDu(aujourdhuiIso(), progJour)
  const choisir = (id: string, cat: string, v: Choix) => {
    const taches = { ...(s.taches ?? {}), [id]: v }
    const premier = (c: string) => { const t = duJour.find((x) => x.cat === c && taches[x.id]); return t ? taches[t.id] : null }
    setS({ ...s, taches, revision: cat === 'revision' ? premier('revision') : s.revision ?? premier('revision'), apprentissage: cat === 'apprentissage' ? premier('apprentissage') : s.apprentissage ?? premier('apprentissage') })
    setEnregistre(false)
  }
  const setDetail = (id: string, m: DetailSuivi) => { setS({ ...s, details: { ...s.details, [id]: { ...s.details?.[id], ...m } } }); setEnregistre(false) }
  const ligneTache = (id: string, cat: string, nom: string, couleur: string, detail: string, t?: Tache) => (
    <section key={id} style={{ borderTop: '1px solid var(--sable)', paddingTop: 14 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <h2 className="titre-section" style={{ color: couleur }}>{nom}</h2>
        <span className="discret" style={{ fontSize: 12.5, textAlign: 'right' }}>{detail}</span>
      </div>
      <div role="group" aria-label={nom} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 10 }}>
        {([['fait', 'Fait'], ['partiel', 'En partie'], ['non-fait', 'Pas fait']] as const).map(([v, l]) => {
          const actif = s.taches?.[id] === v
          return (
            <button key={v} type="button" aria-pressed={actif} onClick={() => choisir(id, cat, v)}
              style={{ height: 46, borderRadius: 12, fontWeight: 700, fontSize: 13.5, background: actif ? couleur : 'transparent', color: actif ? 'var(--beige)' : 'var(--encre)', border: `1px solid ${actif ? couleur : 'var(--sable-fonce)'}`, transition: 'background 150ms' }}>
              {l}
            </button>
          )
        })}
      </div>
      {t?.libre?.support && <div style={{ marginTop: 10 }}><BoutonSupport s={t.libre.support} /></div>}
      {t?.libre && s.taches?.[id] === 'partiel' && (
        <div className="detail-partiel">
          <label><span>Page atteinte</span>
            <input type="text" inputMode="numeric" maxLength={12} value={s.details?.[id]?.page ?? ''} onChange={(e) => setDetail(id, { page: e.target.value })} placeholder="Facultatif" />
          </label>
          <label><span>Commentaire</span>
            <input type="text" maxLength={200} value={s.details?.[id]?.note ?? ''} onChange={(e) => setDetail(id, { note: e.target.value })} placeholder="Facultatif" />
          </label>
        </div>
      )}
    </section>
  )

  const ligne = (cle: 'revision' | 'apprentissage', nom: string, couleur: string, detail: string) => (
    <section style={{ borderTop: '1px solid var(--sable)', paddingTop: 14 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h2 className="titre-section" style={{ color: couleur }}>{nom}</h2>
        <span className="discret" style={{ fontSize: 12.5 }}>{detail}</span>
      </div>
      <div role="group" aria-label={nom} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 10 }}>
        {([['fait', 'Fait'], ['partiel', 'En partie'], ['non-fait', 'Pas fait']] as const).map(([v, l]) => {
          const actif = s[cle] === v
          return (
            <button key={v} type="button" aria-pressed={actif}
              onClick={() => { setS({ ...s, [cle]: v }); setEnregistre(false) }}
              style={{ height: 46, borderRadius: 12, fontWeight: 700, fontSize: 13.5, background: actif ? couleur : 'transparent', color: actif ? 'var(--beige)' : 'var(--encre)', border: `1px solid ${actif ? couleur : 'var(--sable-fonce)'}`, transition: 'background 150ms' }}>
              {l}
            </button>
          )
        })}
      </div>
    </section>
  )

  return (
    <div className="ecran" style={{ display: 'flex', flexDirection: 'column' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to="/eleve" aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <div style={{ flex: 1 }}>
          <p className="etiquette" style={{ margin: 0 }}>Mon suivi</p>
          <h1 className="titre-page" style={{ fontSize: 28 }}>Aujourd’hui</h1>
        </div>
      </header>

      <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, textAlign: 'center' }}>
        {semaine.map((j) => (
          <div key={j.num} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }} title={libelles[j.etat]}>
            <span className="discret" style={{ fontSize: 11 }}>{j.jour}</span>
            <span style={pastille(j.etat)} />
            <span style={{ fontSize: 12, fontWeight: j.etat === 'aujourdhui' ? 700 : 400 }}>{j.num}</span>
          </div>
        ))}
      </div>
      <p className="discret" style={{ margin: '10px 0 0', fontSize: 11, display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
        <span>● fait</span><span style={{ color: 'var(--rose)' }}>● en partie</span><span>○ non fait</span><span>◌ non renseigné</span><span>— repos</span>
      </p>

      {repos && !existant ? (
        <section style={{ marginTop: 26, padding: '20px 18px', borderRadius: 14, background: '#EFE3D2', textAlign: 'center' }}>
          <h2 className="titre-section" style={{ margin: 0 }}>Jour de repos</h2>
          <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.55 }}>Aujourd’hui est un jour de repos dans ton programme : aucun suivi n’est attendu. Repose-toi bien, in shaa Allah.{reprise ? ` Reprise ${dateLongue(reprise).toLowerCase()}.` : ''}</p>
        </section>
      ) : <div className="suivi-grille">
      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {duJour.length > 0
          ? duJour.map((t) => { const c = categorieDe(t.cat, progJour); return ligneTache(t.id, t.cat, c.nom, c.couleur, [t.titre, t.detail].filter(Boolean).join(' · '), t) })
          : (progJour ?? programmeHabituel).consignes?.length
            ? <p style={{ margin: 0, padding: '22px 18px', borderRadius: 14, border: '1px dashed var(--sable-fonce)', textAlign: 'center', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Rien de prévu dans ton programme aujourd’hui.</p>
          : <>
            {ligne('revision', 'Révision', '#6E2633', '')}
            {ligne('apprentissage', 'Apprentissage', '#8A5A3C', '')}
          </>}
      </div>

      <div className="suivi-cote">
      <label className="champ" style={{ marginTop: 20 }}>
        <span className="etiquette" style={{ margin: 0 }}>Mon commentaire</span>
        <textarea rows={4} value={s.commentaire} placeholder="Comment s’est passé ton travail ? Tes difficultés, ton ressenti…"
          onChange={(e) => { setS({ ...s, commentaire: e.target.value }); setEnregistre(false) }} />
      </label>

      <div style={{ marginTop: 24 }}>
        <button type="button" className="bouton large" onClick={enregistrer} disabled={!s.revision && !s.apprentissage && !Object.keys(s.taches ?? {}).length}
          style={{ opacity: !s.revision && !s.apprentissage && !Object.keys(s.taches ?? {}).length ? 0.5 : 1 }}>
          {enregistre ? 'Suivi enregistré, qu’Allah te facilite' : 'Enregistrer mon suivi'}
        </button>
        <p className="discret" style={{ margin: '10px 0 0', textAlign: 'center', fontSize: 12 }}>Tu peux revenir le modifier jusqu’à demain midi.</p>
      </div>
      </div>
      </div>}

      {retour && (
        <section style={{ marginTop: 22, padding: '14px 16px', borderLeft: '3px solid var(--bordeaux)', background: 'rgba(255,255,255,.35)', borderRadius: 8 }}>
          <p className="etiquette" style={{ margin: 0 }}>Le mot de ton enseignante</p>
          <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.55 }}>{retour.texte}</p>
          <p className="discret" style={{ margin: '4px 0 0', fontSize: 12 }}>{retour.par}</p>
        </section>
      )}
    </div>
  )
}
