import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { cleLocale, MODE_REEL } from '../auth/local'
import { semaine, type Etat } from '../donnees/demo'
import { aujourdhuiIso } from '../programme/moteur'
import { categorieDe, tachesDu } from '../programme/store'

type Choix = 'fait' | 'partiel' | 'non-fait'
type SuiviDuJour = { revision: Choix | null; apprentissage: Choix | null; commentaire: string; taches?: Record<string, Choix> }

// Démonstration : le suivi est gardé sur l’appareil. En phase 1, il sera enregistré dans Supabase.
const cle = () => cleLocale('suivi-' + new Date().toISOString().slice(0, 10))
export function lireSuivi(): SuiviDuJour | null {
  try { const s = localStorage.getItem(cle()); return s ? JSON.parse(s) : null } catch { return null }
}

const pastille = (e: Etat | 'aujourdhui') => {
  const base = { width: 14, height: 14, borderRadius: 7, boxSizing: 'border-box' as const }
  switch (e) {
    case 'fait': return { ...base, background: 'var(--bordeaux)' }
    case 'partiel': return { ...base, background: 'var(--rose)' }
    case 'non-fait': return { ...base, border: '2px solid var(--bordeaux)' }
    case 'repos': return { width: 12, height: 2, margin: '6px 0', background: '#A08A78' }
    case 'aujourdhui': return { ...base, border: '2px solid var(--bordeaux)', background: '#F3DDD3' }
    default: return { ...base, border: '2px dashed #A08A78' }
  }
}

const libelles: Record<string, string> = { fait: 'fait', partiel: 'en partie', 'non-fait': 'non fait', 'non-renseigne': 'non renseigné', repos: 'repos', aujourdhui: 'aujourd’hui' }

export default function Suivi() {
  const initial = lireSuivi() ?? { revision: null, apprentissage: null, commentaire: '' }
  const [s, setS] = useState<SuiviDuJour>(initial)
  const [enregistre, setEnregistre] = useState(false)

  const enregistrer = () => {
    try { localStorage.setItem(cle(), JSON.stringify(s)) } catch { /* stockage indisponible */ }
    setEnregistre(true)
  }

  // Les tâches du jour viennent du programme (Mon Coran › Programme). Sans programme ce jour-là, on garde les deux lignes habituelles.
  const duJour = tachesDu(aujourdhuiIso())
  const choisir = (id: string, cat: string, v: Choix) => {
    const taches = { ...(s.taches ?? {}), [id]: v }
    const premier = (c: string) => { const t = duJour.find((x) => x.cat === c && taches[x.id]); return t ? taches[t.id] : null }
    setS({ ...s, taches, revision: cat === 'revision' ? premier('revision') : s.revision ?? premier('revision'), apprentissage: cat === 'apprentissage' ? premier('apprentissage') : s.apprentissage ?? premier('apprentissage') })
    setEnregistre(false)
  }
  const ligneTache = (id: string, cat: string, nom: string, couleur: string, detail: string) => (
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

      {!MODE_REEL && <>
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
      </>}

      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {duJour.length > 0
          ? duJour.map((t) => { const c = categorieDe(t.cat); return ligneTache(t.id, t.cat, c.nom, c.couleur, [t.titre, t.detail].filter(Boolean).join(' · ')) })
          : <>
            {ligne('revision', 'Révision', '#6E2633', MODE_REEL ? '' : 'Al-Mulk · p. 562–564')}
            {ligne('apprentissage', 'Apprentissage', '#8A5A3C', MODE_REEL ? '' : 'Al-Qalam · v. 1–15')}
          </>}
      </div>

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
  )
}
