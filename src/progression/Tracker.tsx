// Tracker coranique (Mon Coran › Progression) : total de pages, vues « Par juz » et « Par sourate », objectifs.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SOURATES } from '../donnees/mushaf'
import { JUZ_NOMS, SOURATES_FR } from '../donnees/noms'
import { dateCourte, nomSourate } from '../programme/moteur'
import { arrondiPages, etatSourate, memorise, pourcent, statistiques, type Compte } from './calcul'
import { enregistrerObjectif, useProgression, type Objectif } from './store'
import SaisieLibre from './SaisieLibre'

export const COULEURS = { maitrise: '#6E2633', consolider: '#B9707A', apprentissage: '#DDBF97', fond: '#EAD5B7' }
export const BEIGE_SOUTENU = '#F3DFC3'
const EASE = 'cubic-bezier(.22,.8,.3,1)'

export function BarreEmpilee({ c, hauteur = 8, fond = COULEURS.fond }: { c: Compte; hauteur?: number; fond?: string }) {
  const pc = (x: number) => (c.total ? `${(x / c.total) * 100}%` : '0%')
  return (
    <div role="img" aria-label={`${Math.round(pourcent(c))} % mémorisé`} style={{ height: hauteur, borderRadius: hauteur / 2, background: fond, overflow: 'hidden', display: 'flex' }}>
      <span style={{ width: pc(c.maitrise), background: COULEURS.maitrise, transition: `width 700ms ${EASE}` }} />
      <span style={{ width: pc(c.consolider), background: COULEURS.consolider, transition: `width 700ms ${EASE}` }} />
      <span style={{ width: pc(c.apprentissage), background: COULEURS.apprentissage, transition: `width 700ms ${EASE}` }} />
    </div>
  )
}

export function Legende({ style }: { style?: React.CSSProperties }) {
  const item = (c: string, l: string) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: c }} />{l}</span>
  )
  return (
    <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 11.5, color: 'var(--encre-douce)', ...style }}>
      {item(COULEURS.maitrise, 'Maîtrisé')}{item(COULEURS.consolider, 'À consolider')}{item(COULEURS.apprentissage, 'En apprentissage')}
    </p>
  )
}

/** Nombre qui glisse doucement vers sa nouvelle valeur. */
function useValeurAnimee(cible: number, duree = 900) {
  const [v, setV] = useState(cible)
  const depuis = useRef(cible)
  useEffect(() => {
    const debut = performance.now(), de = depuis.current
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(cible); depuis.current = cible; return }
    let id = 0
    const pas = (t: number) => {
      const k = Math.min(1, (t - debut) / duree), e = 1 - Math.pow(1 - k, 3)
      const x = de + (cible - de) * e
      setV(x); depuis.current = x
      if (k < 1) id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(id)
  }, [cible, duree])
  return v
}

function CaseJuz({ j, c, base }: { j: number; c: Compte; base: string }) {
  const h = (x: number) => (c.total ? `${(x / c.total) * 100}%` : '0%')
  const p = pourcent(c)
  const plein = (c.maitrise + c.consolider + c.apprentissage) / (c.total || 1) > 0.8
  return (
    <Link to={`${base}/juz/${j}`} aria-label={`Juz ${j}, ${JUZ_NOMS[j - 1]}, ${Math.round(p)} % mémorisé`}
      style={{ position: 'relative', aspectRatio: '1 / 1.08', borderRadius: 9, background: '#FBEEDC', overflow: 'hidden', textDecoration: 'none', display: 'block', boxShadow: 'inset 0 0 0 1px rgba(110,38,51,0.08)' }}>
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column-reverse', height: '100%' }}>
        <span style={{ height: h(c.maitrise), background: COULEURS.maitrise, transition: `height 800ms ${EASE}` }} />
        <span style={{ height: h(c.consolider), background: COULEURS.consolider, transition: `height 800ms ${EASE}` }} />
        <span style={{ height: h(c.apprentissage), background: COULEURS.apprentissage, transition: `height 800ms ${EASE}` }} />
      </span>
      <span style={{ position: 'absolute', left: 7, top: 4, fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600, color: plein ? '#FFF3E4' : 'var(--encre)', transition: 'color 400ms' }}>{j}</span>
      {p > 0 && <span style={{ position: 'absolute', right: 6, bottom: 4, fontSize: 9.5, fontWeight: 700, color: plein || (c.maitrise + c.consolider) / (c.total || 1) > 0.12 ? '#FFF3E4' : 'var(--encre-douce)' }}>{p >= 99.5 ? '✓' : `${Math.round(p)}%`}</span>}
    </Link>
  )
}

function ParJuz({ juz, base }: { juz: Compte[]; base: string }) {
  return (
    <div className="grille-juz" style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 7 }}>
      {Array.from({ length: 30 }, (_, i) => <CaseJuz key={i} j={i + 1} c={juz[i + 1]} base={base} />)}
    </div>
  )
}

const FILTRES = [['toutes', 'Toutes'], ['complete', 'Mémorisées'], ['consolider', 'À consolider'], ['partielle', 'En cours'], ['non', 'Pas commencées']] as const
const sansAccents = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘'ʿ\-\s]/g, '')

function ParSourate({ st, base }: { st: ReturnType<typeof statistiques>; base: string }) {
  const [q, setQ] = useState('')
  const [f, setF] = useState<(typeof FILTRES)[number][0]>('toutes')
  const liste = useMemo(() => {
    const k = sansAccents(q)
    return Array.from({ length: 114 }, (_, i) => i + 1).filter((s) => {
      const v = st.versets[s]
      if (k && !(sansAccents(nomSourate(s)).includes(k) || sansAccents(SOURATES_FR[s - 1]).includes(k) || String(s) === q.trim() || SOURATES[s - 1][2].includes(q.trim()))) return false
      if (f === 'toutes') return true
      if (f === 'consolider') return v.consolider > 0
      return etatSourate(v) === f
    })
  }, [q, f, st])
  return (
    <div style={{ marginTop: 14 }}>
      <label style={{ position: 'relative', display: 'block' }}>
        <span className="visuellement-cache" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Rechercher une sourate</span>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--discret)" strokeWidth="1.8" strokeLinecap="round" style={{ position: 'absolute', left: 13, top: 14 }}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, sens ou numéro"
          style={{ width: '100%', height: 46, borderRadius: 23, border: '1px solid rgba(110,38,51,0.15)', background: '#FBEEDC', padding: '0 16px 0 38px', font: '16px var(--texte)', color: 'var(--encre)' }} />
      </label>
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '10px -2px 0', padding: '0 2px 2px', scrollbarWidth: 'none' }}>
        {FILTRES.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}
            style={{ flexShrink: 0, height: 32, padding: '0 12px', borderRadius: 16, fontSize: 12.5, fontWeight: 700, border: `1px solid ${f === k ? 'var(--bordeaux)' : 'rgba(110,38,51,0.18)'}`, background: f === k ? 'var(--bordeaux)' : 'transparent', color: f === k ? 'var(--beige)' : 'var(--encre-douce)' }}>{l}</button>
        ))}
      </div>
      <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
        {liste.length === 0 && <li className="discret" style={{ padding: '18px 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17 }}>Aucune sourate ne correspond.</li>}
        {liste.map((s) => {
          const v = st.versets[s], e = etatSourate(v), p = pourcent(v)
          return (
            <li key={s} style={{ borderTop: '1px solid rgba(110,38,51,0.1)' }}>
              <Link to={`${base}/sourate/${s}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 2px', textDecoration: 'none', color: 'var(--encre)' }}>
                <span style={{ width: 30, height: 30, borderRadius: 15, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11.5, fontWeight: 700,
                  background: e === 'complete' ? (v.consolider > 0 ? COULEURS.consolider : COULEURS.maitrise) : 'transparent', color: e === 'complete' ? '#FFF3E4' : 'var(--encre-douce)',
                  border: e === 'complete' ? 'none' : `1px solid ${e === 'partielle' ? COULEURS.consolider : 'rgba(110,38,51,0.2)'}`, transition: 'background 400ms' }}>{s}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontFamily: 'var(--titre)', fontSize: 18, fontWeight: 600, lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nomSourate(s)}</span>
                    <span lang="ar" dir="rtl" style={{ marginLeft: 'auto', fontFamily: 'var(--arabe)', fontSize: 18, color: 'var(--bordeaux)', flexShrink: 0 }}>{SOURATES[s - 1][2]}</span>
                  </span>
                  <span className="discret" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11.5, marginTop: 1 }}>
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{SOURATES_FR[s - 1]} · {SOURATES[s - 1][1]} versets</span>
                    <span style={{ flexShrink: 0, fontWeight: 700, color: p > 0 ? 'var(--bordeaux)' : undefined }}>{e === 'complete' ? 'Mémorisée' : p > 0 ? `${Math.round(p)} %` : v.apprentissage ? 'En cours' : ''}</span>
                  </span>
                  {(p > 0 || v.apprentissage > 0) && <span style={{ display: 'block', marginTop: 6 }}><BarreEmpilee c={v} hauteur={4} /></span>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function progressionCible(o: Objectif, st: ReturnType<typeof statistiques>) {
  if (!o.cible) return null
  const c = o.cible.type === 'juz' ? st.juz[o.cible.n] : st.versets[o.cible.n]
  const nom = o.cible.type === 'juz' ? `Juz ${o.cible.n} · ${JUZ_NOMS[o.cible.n - 1]}` : nomSourate(o.cible.n)
  return { c, nom }
}

function CarteObjectif({ cle, titre, o, st, peutModifier }: { cle: 'mois' | 'longTerme'; titre: string; o: Objectif; st: ReturnType<typeof statistiques>; peutModifier: boolean }) {
  const [edition, setEdition] = useState(false)
  const [brouillon, setBrouillon] = useState<Objectif>(o)
  useEffect(() => setBrouillon(o), [o])
  const cible = progressionCible(o, st)
  const champ = { height: 42, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '16px var(--texte)', color: 'var(--encre)', minWidth: 0 } as const
  return (
    <section style={{ padding: '18px 18px 16px', borderRadius: 14, background: 'var(--beige-clair)', border: '1px solid var(--sable)', position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <p className="etiquette" style={{ margin: 0, color: 'var(--bordeaux)' }}>{titre}</p>
        {peutModifier && !edition && (
          <button type="button" onClick={() => setEdition(true)} aria-label={`Modifier : ${titre}`}
            style={{ height: 32, padding: '0 10px', border: 0, borderRadius: 16, background: 'transparent', color: 'var(--encre-douce)', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>Modifier
          </button>
        )}
      </div>
      {!edition ? (
        <>
          <p style={{ margin: '8px 0 0', fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, lineHeight: 1.15 }}>{o.texte || 'Aucun objectif pour l’instant'}</p>
          {o.echeance && <p className="discret" style={{ margin: '6px 0 0', fontSize: 12.5 }}>D’ici le {dateCourte(o.echeance)}</p>}
          {cible && (
            <div style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                <span style={{ color: 'var(--encre-douce)' }}>{cible.nom}</span>
                <span style={{ fontWeight: 700, color: 'var(--bordeaux)' }}>{Math.round(pourcent(cible.c))} %</span>
              </div>
              <BarreEmpilee c={cible.c} hauteur={6} />
            </div>
          )}
        </>
      ) : (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <textarea rows={2} value={brouillon.texte} maxLength={120} aria-label="Objectif" onChange={(e) => setBrouillon({ ...brouillon, texte: e.target.value })}
            style={{ borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige)', padding: '10px 12px', font: '18px/1.3 var(--titre)', fontWeight: 600, color: 'var(--encre)', resize: 'none' }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <select aria-label="Suivre la progression de" value={brouillon.cible ? `${brouillon.cible.type}-${brouillon.cible.n}` : ''} style={champ}
              onChange={(e) => { const v = e.target.value; setBrouillon({ ...brouillon, cible: v ? { type: v.split('-')[0] as 'juz' | 'sourate', n: Number(v.split('-')[1]) } : undefined }) }}>
              <option value="">Sans suivi chiffré</option>
              <optgroup label="Juz">{Array.from({ length: 30 }, (_, i) => <option key={i} value={`juz-${i + 1}`}>Juz {i + 1} · {JUZ_NOMS[i]}</option>)}</optgroup>
              <optgroup label="Sourates">{Array.from({ length: 114 }, (_, i) => <option key={i} value={`sourate-${i + 1}`}>{i + 1} · {nomSourate(i + 1)}</option>)}</optgroup>
            </select>
            <input aria-label="Échéance" type="date" value={brouillon.echeance ?? ''} onChange={(e) => setBrouillon({ ...brouillon, echeance: e.target.value || undefined })} style={champ} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="bouton" style={{ height: 40 }} onClick={() => { enregistrerObjectif(cle, brouillon); setEdition(false) }}>Enregistrer</button>
            <button type="button" className="bouton-contour" style={{ height: 40 }} onClick={() => { setBrouillon(o); setEdition(false) }}>Annuler</button>
          </div>
        </div>
      )}
    </section>
  )
}

export default function Tracker({ base, peutModifierObjectifs = true, auteur }: { base: string; peutModifierObjectifs?: boolean; auteur?: string }) {
  const prog = useProgression()
  const st = useMemo(() => statistiques(prog.memo), [prog.memo])
  const [params, setParams] = useSearchParams()
  const vue = params.get('vue') === 'sourate' ? 'sourate' : 'juz'
  const pages = useValeurAnimee(memorise(st.global))
  const pc = useValeurAnimee(pourcent(st.global))
  const juzComplets = st.juz.slice(1).filter((c) => pourcent(c) >= 99.5).length
  const souratesCompletes = st.versets.slice(1).filter((c) => etatSourate(c) === 'complete').length

  const onglet = (k: 'juz' | 'sourate', l: string) => (
    <button type="button" role="tab" aria-selected={vue === k} onClick={() => { const p = new URLSearchParams(params); p.set('vue', k); setParams(p, { replace: true }) }}
      style={{ flex: 1, height: 34, border: 0, borderRadius: 17, fontSize: 13, fontWeight: 700, background: vue === k ? 'var(--bordeaux)' : 'transparent', color: vue === k ? 'var(--beige)' : 'var(--encre-douce)', transition: 'background 200ms' }}>{l}</button>
  )

  return (
    <>
      <section aria-label="Tracker coranique" style={{ marginTop: 18, padding: '20px 16px 18px', borderRadius: 18, background: BEIGE_SOUTENU }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 62, fontWeight: 600, lineHeight: 0.85, color: 'var(--bordeaux)', fontVariantNumeric: 'tabular-nums' }}>{arrondiPages(pages)}</p>
          <p style={{ margin: '0 0 2px', fontSize: 13.5, lineHeight: 1.35 }}>pages mémorisées<br /><span className="discret">sur 604 · mushaf de Médine</span></p>
          <p style={{ margin: '0 0 2px auto', fontFamily: 'var(--titre)', fontSize: 26, fontWeight: 600, color: 'var(--bordeaux)', whiteSpace: 'nowrap' }}>{Math.round(pc * 10) / 10 >= 10 ? Math.round(pc) : (Math.round(pc * 10) / 10).toString().replace('.', ',')}<span style={{ fontSize: 16 }}> %</span></p>
        </div>
        <div style={{ marginTop: 14 }}><BarreEmpilee c={st.global} hauteur={10} /></div>
        <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--encre-douce)' }}>
          <span>dont <b style={{ color: COULEURS.consolider }}>{arrondiPages(st.global.consolider)}</b> à consolider</span>
          <span><b style={{ color: '#9C7A4C' }}>{arrondiPages(st.global.apprentissage)}</b> en apprentissage</span>
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 18, fontSize: 12, color: 'var(--encre-douce)' }}>
          <span><b style={{ fontFamily: 'var(--titre)', fontSize: 20, color: 'var(--encre)' }}>{souratesCompletes}</b> sourates complètes</span>
          <span><b style={{ fontFamily: 'var(--titre)', fontSize: 20, color: 'var(--encre)' }}>{juzComplets}</b> juz complet{juzComplets > 1 ? 's' : ''}</span>
        </div>

        <div role="tablist" aria-label="Mode de consultation" style={{ marginTop: 18, display: 'flex', padding: 3, borderRadius: 20, background: '#EBD3B1' }}>
          {onglet('juz', 'Par juz')}{onglet('sourate', 'Par sourate')}
        </div>
        {vue === 'juz' ? <ParJuz juz={st.juz} base={base} /> : <ParSourate st={st} base={base} />}
        <Legende style={{ marginTop: 14 }} />
      </section>
      {auteur && <SaisieLibre auteur={auteur} />}

      <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <CarteObjectif cle="mois" titre="Objectif du mois" o={prog.objectifs.mois} st={st} peutModifier={peutModifierObjectifs} />
        <CarteObjectif cle="longTerme" titre="À long terme" o={prog.objectifs.longTerme} st={st} peutModifier={peutModifierObjectifs} />
      </div>
    </>
  )
}
