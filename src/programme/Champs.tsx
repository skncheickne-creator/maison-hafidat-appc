// Petits éléments de formulaire partagés par l'éditeur manuel et l'assistant.

import { useState } from 'react'
import { SOURATES } from '../donnees/mushaf'
import { JOURS_COURTS, PALETTE, libellePassage, nbVersets, pageDe, pagesJuz, type Passage } from './moteur'

export const ORDRE_JOURS = [1, 2, 3, 4, 5, 6, 0]

export function ChipsJours({ valeur, onChange, desactives = [], etiquette }: { valeur: number[]; onChange: (j: number[]) => void; desactives?: number[]; etiquette: string }) {
  return (
    <div role="group" aria-label={etiquette} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
      {ORDRE_JOURS.map((j) => {
        const actif = valeur.includes(j), off = desactives.includes(j)
        return (
          <button key={j} type="button" aria-pressed={actif} disabled={off} onClick={() => onChange(actif ? valeur.filter((x) => x !== j) : [...valeur, j])}
            style={{ height: 40, borderRadius: 10, fontSize: 12.5, fontWeight: 700, border: `1px solid ${actif ? 'var(--bordeaux)' : 'var(--sable-fonce)'}`,
              background: actif ? 'var(--bordeaux)' : 'transparent', color: actif ? 'var(--beige)' : off ? '#C2B09C' : 'var(--encre)', textDecoration: off ? 'line-through' : 'none' }}>
            {JOURS_COURTS[j]}
          </button>
        )
      })}
    </div>
  )
}

export function Palette({ valeur, onChange }: { valeur: string; onChange: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Couleur" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {PALETTE.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={valeur === c} aria-label={c} onClick={() => onChange(c)}
          style={{ width: 30, height: 30, borderRadius: 15, background: c, border: valeur === c ? '2px solid var(--encre)' : '2px solid transparent', boxShadow: valeur === c ? 'inset 0 0 0 2px var(--beige)' : 'none' }} />
      ))}
    </div>
  )
}

const selectStyle = { height: 44, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '16px var(--texte)', color: 'var(--encre)', minWidth: 0, width: '100%' } as const
const nombreStyle = { ...selectStyle, width: 74, flexShrink: 0, textAlign: 'center' as const }

function ChoixSourate({ s, onChange, etiquette }: { s: number; onChange: (s: number) => void; etiquette: string }) {
  return (
    <select aria-label={etiquette} value={s} onChange={(e) => onChange(Number(e.target.value))} style={selectStyle}>
      {SOURATES.map(([nom], i) => <option key={i} value={i + 1}>{i + 1} · {nom}</option>)}
    </select>
  )
}

const borne = (x: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(x) ? Math.round(x) : min))

export function EditeurPassage({ valeur, onChange, debutSeulement = false }: { valeur: Passage; onChange: (p: Passage) => void; debutSeulement?: boolean }) {
  const [mode, setMode] = useState<'sourates' | 'pages' | 'juz'>(valeur.type === 'pages' ? 'pages' : 'sourates')
  const versVersets = (): Passage => valeur.type === 'versets' ? valeur : { type: 'versets', de: { s: 67, a: 1 }, a: { s: 67, a: 30 } }
  const versPages = (): Passage => valeur.type === 'pages' ? valeur : { type: 'pages', de: pageDe(valeur.de), a: pageDe(valeur.a) }
  const lib = libellePassage(valeur)
  const onglet = (k: typeof mode, l: string) => (
    <button type="button" aria-pressed={mode === k} onClick={() => { setMode(k); if (k === 'sourates') onChange(versVersets()); else if (k === 'pages') onChange(versPages()); else { const [a, b] = pagesJuz(30); onChange({ type: 'pages', de: a, a: b }) } }}
      style={{ flex: 1, height: 34, border: 0, borderRadius: 9, fontSize: 12.5, fontWeight: 700, background: mode === k ? 'var(--beige-clair)' : 'transparent', color: mode === k ? 'var(--bordeaux)' : 'var(--encre-douce)', boxShadow: mode === k ? '0 1px 2px rgba(43,29,24,0.08)' : 'none' }}>{l}</button>
  )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', padding: 3, borderRadius: 12, background: '#F3DFC3' }}>
        {onglet('sourates', 'Sourates')}{onglet('pages', 'Pages')}{onglet('juz', 'Juz')}
      </div>
      {mode === 'sourates' && valeur.type === 'versets' && (
        <>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="discret" style={{ width: 26, fontSize: 12.5 }}>Du</span>
            <ChoixSourate etiquette="Sourate de début" s={valeur.de.s} onChange={(s) => onChange({ ...valeur, de: { s, a: 1 }, a: { s, a: nbVersets(s) } })} />
            <input aria-label="Verset de début" type="number" inputMode="numeric" min={1} max={nbVersets(valeur.de.s)} value={valeur.de.a}
              onChange={(e) => onChange({ ...valeur, de: { s: valeur.de.s, a: borne(Number(e.target.value), 1, nbVersets(valeur.de.s)) } })} style={nombreStyle} />
          </div>
          {!debutSeulement && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="discret" style={{ width: 26, fontSize: 12.5 }}>Au</span>
              <ChoixSourate etiquette="Sourate de fin" s={valeur.a.s} onChange={(s) => onChange({ ...valeur, a: { s, a: nbVersets(s) } })} />
              <input aria-label="Verset de fin" type="number" inputMode="numeric" min={1} max={nbVersets(valeur.a.s)} value={valeur.a.a}
                onChange={(e) => onChange({ ...valeur, a: { s: valeur.a.s, a: borne(Number(e.target.value), 1, nbVersets(valeur.a.s)) } })} style={nombreStyle} />
            </div>
          )}
        </>
      )}
      {mode === 'pages' && valeur.type === 'pages' && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="discret" style={{ fontSize: 12.5 }}>De la page</span>
          <input aria-label="Page de début" type="number" inputMode="numeric" min={1} max={604} value={valeur.de} onChange={(e) => onChange({ ...valeur, de: borne(Number(e.target.value), 1, 604) })} style={nombreStyle} />
          {!debutSeulement && <>
            <span className="discret" style={{ fontSize: 12.5 }}>à</span>
            <input aria-label="Page de fin" type="number" inputMode="numeric" min={1} max={604} value={valeur.a} onChange={(e) => onChange({ ...valeur, a: borne(Number(e.target.value), 1, 604) })} style={nombreStyle} />
          </>}
        </div>
      )}
      {mode === 'juz' && (
        <select aria-label="Juz" defaultValue={30} onChange={(e) => { const [a, b] = pagesJuz(Number(e.target.value)); onChange({ type: 'pages', de: a, a: b }) }} style={selectStyle}>
          {Array.from({ length: 30 }, (_, i) => <option key={i} value={i + 1}>Juz {i + 1}</option>)}
        </select>
      )}
      <p style={{ margin: 0, fontSize: 13, color: 'var(--encre-douce)' }}>
        <span style={{ fontFamily: 'var(--titre)', fontSize: 17, fontWeight: 600, color: 'var(--encre)' }}>{debutSeulement ? `À partir de ${valeur.type === 'pages' ? `la page ${valeur.de}` : `${lib.titre.split(' → ')[0]} ${valeur.de.s}:${valeur.de.a}`}` : lib.titre}</span>
        {!debutSeulement && <> · {lib.detail}</>}
      </p>
    </div>
  )
}
