// Encart « Sondage » sur l'accueil de l'élève : visible seulement quand un sondage la concerne et qu'il est en cours.

import { useEffect, useState } from 'react'
import { moiId } from '../auth/session'
import { cleReponse, repondre, resultatsPourEleve, sondagesActifsPour, useSondages, type Resultats, type Sondage } from './store'

function UnSondage({ s, eleve }: { s: Sondage; eleve: string }) {
  const d = useSondages()
  const deja = d.reponses[cleReponse(s.id, eleve)]
  const [choix, setChoix] = useState<string[]>(deja?.choix ?? [])
  const [modifier, setModifier] = useState(!deja)
  const [res, setRes] = useState<Resultats | null>(null)
  useEffect(() => {
    if (!deja || modifier || !s.resultatsVisibles) return
    // La réponse part au serveur quelques instants après le clic : on relit les résultats jusqu'à ce qu'elle y figure.
    let fini = false; let essais = 0
    const lire = () => void resultatsPourEleve(s).then((r) => {
      if (fini) return
      if (r && r.total > 0) setRes(r)
      else if (++essais < 6) setTimeout(lire, 1200)
    })
    lire()
    return () => { fini = true }
  }, [deja, modifier, s])
  const basculer = (id: string) => setChoix((c) => (s.multiple ? (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]) : [id]))
  const valider = () => { if (!choix.length) return; repondre(s.id, eleve, choix); setModifier(false) }

  return (
    <section aria-label="Sondage" style={{ marginTop: 18, padding: '16px 18px 18px', borderRadius: 16, background: '#EFE3D2', border: '1px solid #E2CFBC' }}>
      <p className="etiquette" style={{ margin: 0, color: 'var(--bordeaux)' }}>Sondage de Maison Hafidat</p>
      <h2 style={{ margin: '6px 0 0', fontFamily: 'var(--titre)', fontWeight: 600, fontSize: 22, lineHeight: 1.2 }}>{s.question}</h2>
      {modifier ? (
        <>
          {s.multiple && <p className="discret" style={{ margin: '4px 0 0', fontSize: 12.5 }}>Plusieurs réponses possibles.</p>}
          <div role={s.multiple ? 'group' : 'radiogroup'} aria-label={s.question} style={{ marginTop: 12, display: 'grid', gap: 8 }}>
            {s.options.map((o) => {
              const coche = choix.includes(o.id)
              return (
                <button key={o.id} type="button" role={s.multiple ? 'checkbox' : 'radio'} aria-checked={coche} onClick={() => basculer(o.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 46, padding: '10px 12px', borderRadius: 10, border: `1px solid ${coche ? 'var(--bordeaux)' : 'var(--sable-fonce)'}`, background: coche ? '#F7E9DC' : 'var(--beige-clair)', color: 'var(--encre)', textAlign: 'left', fontSize: 15 }}>
                  <span aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0, borderRadius: s.multiple ? 4 : 9, border: '1.5px solid var(--bordeaux)', background: coche ? 'var(--bordeaux)' : 'transparent', boxShadow: coche ? 'inset 0 0 0 3px #F7E9DC' : 'none' }} />
                  {o.texte}
                </button>
              )
            })}
          </div>
          <button type="button" className="bouton" disabled={!choix.length} onClick={valider} style={{ marginTop: 12, width: '100%', borderRadius: 8, opacity: choix.length ? 1 : 0.55 }}>{deja ? 'Enregistrer ma réponse' : 'Répondre'}</button>
        </>
      ) : (
        <>
          <p style={{ margin: '8px 0 0', fontSize: 14 }}>Merci, ta réponse est enregistrée.</p>
          {res && res.total > 0 && (
            <div style={{ marginTop: 12, display: 'grid', gap: 9 }}>
              {s.options.map((o) => {
                const pct = Math.round(((res.parOption[o.id] ?? 0) / res.total) * 100)
                return (
                  <div key={o.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5 }}><span style={{ fontWeight: choix.includes(o.id) ? 700 : 400 }}>{o.texte}</span><span>{pct} %</span></div>
                    <div style={{ marginTop: 4, height: 6, borderRadius: 3, background: 'rgba(110,38,51,.12)' }}><div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: 'var(--bordeaux)' }} /></div>
                  </div>
                )
              })}
            </div>
          )}
          <button type="button" onClick={() => setModifier(true)} style={{ marginTop: 10, border: 0, background: 'none', padding: 0, color: 'var(--bordeaux)', fontSize: 13, fontWeight: 700 }}>Modifier ma réponse</button>
        </>
      )}
    </section>
  )
}

export default function EncartSondages() {
  const d = useSondages()
  const eleve = moiId('maryam')
  const actifs = sondagesActifsPour(eleve, d)
  if (!actifs.length) return null
  return <>{actifs.map((s) => <UnSondage key={s.id} s={s} eleve={eleve} />)}</>
}
