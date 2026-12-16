// « Décrire ma mémorisation » : saisie en langage courant, aperçu, confirmation. La saisie sourate par sourate reste disponible.

import { useState } from 'react'
import { enregistrerSourate, progressionActuelle } from './store'
import { analyser, appliquer, libellePortion, type Analyse } from './saisieLibre'
import type { Qualite } from './calcul'
import { COULEURS } from './Tracker'

const NOMS_Q: [Qualite, string][] = [['maitrise', 'Maîtrisé'], ['consolider', 'À consolider'], ['apprentissage', 'En apprentissage']]

export default function SaisieLibre({ auteur }: { auteur: string }) {
  const [ouvert, setOuvert] = useState(false)
  const [texte, setTexte] = useState('')
  const [a, setA] = useState<Analyse | null>(null)
  const [q, setQ] = useState<Qualite>('maitrise')
  const [detail, setDetail] = useState(false)
  const [fait, setFait] = useState<string | null>(null)
  const lancer = () => { const r = analyser(texte); setA(r); setQ(r.qualite ?? 'maitrise'); setDetail(r.portions.length <= 6); setFait(null) }
  const enregistrer = () => {
    if (!a?.portions.length) return
    const memo = progressionActuelle().memo
    const parSourate = new Map<number, typeof memo[number]['passages']>()
    for (const p of a.portions) parSourate.set(p.s, appliquer(parSourate.get(p.s) ?? memo[p.s]?.passages, p, p.q ?? q))
    parSourate.forEach((passages, s) => enregistrerSourate(s, { passages }, auteur))
    setFait(`C’est enregistré : ${a.portions.length} passage${a.portions.length > 1 ? 's' : ''} mis à jour.`)
    setA(null); setTexte(''); setOuvert(false)
  }
  const champ = { width: '100%', boxSizing: 'border-box', border: '1px solid var(--sable-fonce)', borderRadius: 10, padding: '10px 12px', font: '15px var(--texte)', background: 'var(--beige-clair, #FDF2EA)', color: 'var(--encre)', resize: 'vertical' } as const
  if (!ouvert) return (
    <div style={{ marginTop: 14 }}>
      <button type="button" className="bouton-contour" onClick={() => setOuvert(true)} style={{ width: "100%", justifyContent: "center" }}>Décrire ma mémorisation avec mes mots</button>
      {fait && <p role="status" style={{ margin: '8px 0 0', fontSize: 13.5, color: '#3F4A26' }}>{fait}</p>}
    </div>
  )
  return (
    <section aria-label="Décrire ma mémorisation" style={{ marginTop: 14, padding: 16, borderRadius: 14, border: '1px solid var(--sable)', display: 'grid', gap: 10 }}>
      <h2 className="titre-rubrique" style={{ fontSize: 19, margin: 0 }}>Décrire ma mémorisation</h2>
      <p className="discret" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>Par exemple : « Juz ‘Amma en entier », « de la sourate Al-Baqara jusqu’à An-Nisa », « les 45 premiers versets d’Al-Ma’ida », « réviser les deux premiers hizb d’Al-Baqara ».</p>
      <textarea aria-label="Ce que je connais" rows={3} value={texte} onChange={(e) => setTexte(e.target.value)} style={champ} placeholder="Écrivez ici, comme vous le diriez" />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="bouton" disabled={!texte.trim()} onClick={lancer}>Analyser</button>
        <button type="button" className="lien-texte" onClick={() => { setOuvert(false); setA(null) }}>Fermer</button>
      </div>
      {a && (
        <div style={{ display: 'grid', gap: 10, borderTop: '1px solid var(--sable)', paddingTop: 10 }}>
          {a.questions.map((x) => <p key={x} role="alert" style={{ margin: 0, fontSize: 14, color: '#8A5A1C' }}>{x}</p>)}
          {a.portions.length > 0 ? (
            <>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 14 }}>J’ai compris :</p>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14.5, lineHeight: 1.55 }}>{a.compris.map((c, i) => <li key={i}>{c.texte}{c.q ? <span className="discret" style={{ fontSize: 12.5 }}> · {NOMS_Q.find(([k]) => k === c.q)![1].toLowerCase()}</span> : null}</li>)}</ul>
              {a.portions.length > 6 && <button type="button" className="lien-texte" style={{ justifySelf: 'start' }} onClick={() => setDetail(!detail)}>{detail ? 'Masquer le détail' : `Voir le détail (${a.portions.length} passages)`}</button>}
              {detail && <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5, color: 'var(--encre-douce)', maxHeight: 220, overflowY: 'auto' }}>{a.portions.map((p) => <li key={`${p.s}-${p.de}-${p.q}`}>{libellePortion(p)}</li>)}</ul>}
              {a.compris.some((c) => !c.q) && <p style={{ margin: 0, fontSize: 13.5 }}>{a.compris.some((c) => c.q) ? 'Niveau des autres passages :' : 'Niveau :'}</p>}
              {a.compris.some((c) => !c.q) && <div role="radiogroup" aria-label="Niveau" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {NOMS_Q.map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={q === k} onClick={() => setQ(k)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 12px', borderRadius: 8, border: `1px solid ${q === k ? 'var(--bordeaux)' : 'var(--sable-fonce)'}`, background: q === k ? 'var(--bordeaux)' : 'transparent', color: q === k ? 'var(--beige)' : 'var(--encre)', font: '600 13px var(--texte)', cursor: 'pointer' }}>
                    <span style={{ width: 9, height: 9, borderRadius: 3, background: COULEURS[k] }} />{l}
                  </button>
                ))}
              </div>}
              <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Ces passages remplaceront ce qui était indiqué pour les mêmes versets ; le reste ne change pas.</p>
              <button type="button" className="bouton" style={{ justifySelf: 'start' }} onClick={enregistrer}>{a.questions.length ? 'Enregistrer ce qui a été compris' : 'Enregistrer'}</button>
            </>
          ) : !a.questions.length && <p style={{ margin: 0, fontSize: 14 }}>Je n’ai rien reconnu. Essayez avec le nom d’une sourate, un juz ou des numéros de versets.</p>}
        </div>
      )}
    </section>
  )
}
