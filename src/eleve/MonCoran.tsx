import { useState } from 'react'
import { categories, programme, sourates, type EtatPassage } from '../donnees/demo'

const styleEtat: Record<EtatPassage, { background: string; color: string }> = {
  'Mémorisée': { background: '#6E2633', color: '#FFF0DC' },
  'À consolider': { background: '#F0D4CB', color: '#5A1E29' },
  'En apprentissage': { background: '#EBD7BC', color: '#4A3527' }
}

function Programme() {
  const aujourdhui = 11
  return (
    <>
      <div style={{ paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Semaine du 7 au 13 décembre</p>
          <p className="discret" style={{ margin: '2px 0 0', fontSize: 12 }}>Version du 1er décembre</p>
        </div>
        <button type="button" className="bouton-contour">Modifier</button>
      </div>
      <div style={{ paddingTop: 12, display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: 12 }}>
        {Object.values(categories).map((c) => (
          <span key={c.nom} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: c.couleur }} />{c.nom}
          </span>
        ))}
      </div>
      <ol className="liste" style={{ marginTop: 14 }}>
        {programme.map((j) => (
          <li key={j.num} style={{ display: 'flex', gap: 14, background: j.num === aujourdhui ? '#F7E2CC' : 'transparent', marginInline: j.num === aujourdhui ? -8 : 0, paddingInline: j.num === aujourdhui ? 8 : 0, borderRadius: 6 }}>
            <div style={{ width: 40, flexShrink: 0 }}>
              <p className="discret" style={{ margin: 0, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{j.court}</p>
              <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600, lineHeight: 1 }}>{j.num}</p>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
              {j.repos && <p className="discret" style={{ margin: '6px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17 }}>Jour de repos</p>}
              {j.taches.map((t, k) => (
                <p key={k} style={{ margin: 0, fontSize: 13.5, display: 'flex', gap: 8, alignItems: 'baseline' }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, flexShrink: 0, background: categories[t.cat].couleur }} />
                  <span style={{ color: 'var(--encre-douce)', width: 104, flexShrink: 0 }}>{categories[t.cat].nom}</span>
                  <span>{t.quoi}</span>
                </p>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}

function Progression() {
  const [filtre, setFiltre] = useState<'Toutes' | EtatPassage>('Toutes')
  const juz = Array.from({ length: 30 }, (_, i) => (i === 29 ? 'm' : i === 28 ? 'a' : i === 0 ? 'c' : ''))
  const fond: Record<string, string> = { m: '#6E2633', c: '#C48A7A', a: '#E2C9A6' }
  const liste = filtre === 'Toutes' ? sourates : sourates.filter((s) => s.etat === filtre)
  return (
    <>
      <section style={{ paddingTop: 22 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 64, fontWeight: 600, lineHeight: 0.9, color: 'var(--bordeaux)' }}>46</p>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.4 }}>pages mémorisées<br /><span className="discret">sur 604 · Mushaf de Médine, Hafs</span></p>
        </div>
        <div role="img" aria-label="État des 30 juz" style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gap: 4 }}>
          {juz.map((e, k) => <div key={k} style={{ height: 30, borderRadius: 4, background: fond[e] ?? 'transparent', border: e ? 'none' : '1px solid var(--sable-fonce)' }} />)}
        </div>
        <div className="discret" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginTop: 6 }}><span>Juz 1</span><span>Juz 30</span></div>
      </section>
      <section style={{ marginTop: 22, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', borderTop: '1px solid var(--sable)', borderBottom: '1px solid var(--sable)' }}>
        <div style={{ padding: '14px 14px 14px 0', borderRight: '1px solid var(--sable)' }}>
          <p className="etiquette" style={{ margin: 0 }}>Objectif du mois</p>
          <p style={{ margin: '6px 0 0', fontFamily: 'var(--titre)', fontSize: 18, lineHeight: 1.2 }}>Terminer Al-Qalam et consolider Al-Mulk</p>
        </div>
        <div style={{ padding: '14px 0 14px 14px' }}>
          <p className="etiquette" style={{ margin: 0 }}>À long terme</p>
          <p style={{ margin: '6px 0 0', fontFamily: 'var(--titre)', fontSize: 18, lineHeight: 1.2 }}>Juz Tabarak complet d’ici l’été</p>
        </div>
      </section>
      <section style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['Toutes', 'En apprentissage', 'À consolider', 'Mémorisée'] as const).map((f) => (
            <button key={f} type="button" className={'puce' + (filtre === f ? ' active' : '')} onClick={() => setFiltre(f)}>{f}</button>
          ))}
        </div>
        <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0 }}>
          {liste.map((s) => (
            <li key={s.n} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--sable)' }}>
              <span className="discret" style={{ width: 26, fontSize: 12 }}>{s.n}</span>
              <span style={{ flex: 1, fontSize: 15 }}>{s.nom}<span className="discret" style={{ display: 'block', fontSize: 12 }}>{s.detail}</span></span>
              <span className="etat" style={styleEtat[s.etat]}>{s.etat}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

export default function MonCoran() {
  const [onglet, setOnglet] = useState<'programme' | 'progression' | 'historique' | 'cours'>('programme')
  return (
    <div className="ecran">
      <h1 className="titre-page">Mon Coran</h1>
      <div className="sous-onglets" role="tablist">
        {([['programme', 'Programme'], ['progression', 'Progression'], ['historique', 'Historique'], ['cours', 'Cours']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={onglet === k} className={onglet === k ? 'active' : ''} onClick={() => setOnglet(k)}>{l}</button>
        ))}
      </div>
      {onglet === 'programme' && <Programme />}
      {onglet === 'progression' && <Progression />}
      {(onglet === 'historique' || onglet === 'cours') && (
        <p className="discret" style={{ marginTop: 24, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>
          {onglet === 'historique' ? 'Le calendrier de tes suivis arrive en phase 1.' : 'Tes fiches de cours, points à travailler et évaluations arrivent en phase 2.'}
        </p>
      )}
    </div>
  )
}
