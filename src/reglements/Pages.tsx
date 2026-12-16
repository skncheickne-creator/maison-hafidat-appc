// Lecture d'un règlement intérieur (élève ou enseignante), et aperçu dans l'administration.

import { EnTete } from '../profil/Profil'
import TexteMis from './Texte'
import { useReglements, type Public, type Reglement } from './store'

const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Le règlement mis en page : sommaire (colonne de gauche sur grand écran) et rubriques numérotées. */
export function CorpsReglement({ r }: { r: Reglement }) {
  let n = 0
  return (
    <div className="rg-corps">
      {r.rubriques.length > 1 && (
        <nav className="rg-sommaire" aria-label="Sommaire">
          <p className="etiquette" style={{ margin: '0 0 8px', color: 'var(--bordeaux)' }}>Sommaire</p>
          <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
            {r.rubriques.map((x) => <li key={x.id}><a href={`#rub-${x.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`rub-${x.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} style={{ color: 'var(--encre)', textDecoration: 'none', fontSize: 14 }}>{x.titre}</a></li>)}
          </ol>
        </nav>
      )}
      <div style={{ minWidth: 0 }}>
        {r.intro && <div style={{ fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19, lineHeight: 1.5, color: 'var(--encre-douce)' }}><TexteMis texte={r.intro} /></div>}
        {r.rubriques.map((x, i) => (
          <section key={x.id} id={`rub-${x.id}`} style={{ marginTop: 26, scrollMarginTop: 20 }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 10, fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600, color: 'var(--bordeaux)' }}>
              <span style={{ fontSize: 15, fontFamily: 'var(--texte)', fontWeight: 700, color: 'var(--discret)' }}>{i + 1}.</span>{x.titre}
            </h2>
            <ol style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
              {x.regles.map((g) => { n++; return (
                <li key={g.id} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--sable)', fontSize: 15.5, lineHeight: 1.6 }}>
                  <span aria-hidden="true" style={{ minWidth: 26, color: 'var(--discret)', fontSize: 13, paddingTop: 2 }}>{n}</span>
                  <div style={{ flex: 1, minWidth: 0 }}><TexteMis texte={g.texte} /></div>
                </li>
              ) })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  )
}

export default function PageReglement({ pour, retour, suite }: { pour: Public; retour: string; suite?: React.ReactNode }) {
  const r = useReglements().publies[pour]
  return (
    <div className="ecran ecran-large">
      <EnTete titre="Règlement intérieur" retour={retour} />
      {r ? (
        <>
          <h1 style={{ margin: '14px 0 0', fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, lineHeight: 1.15 }}>{r.titre}</h1>
          {r.publieLe && <p className="discret" style={{ margin: '4px 0 18px', fontSize: 12.5 }}>Mis à jour le {dateFr(r.publieLe)}</p>}
          <CorpsReglement r={r} />
        </>
      ) : !suite && <p className="discret" style={{ marginTop: 18, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Le règlement intérieur sera bientôt disponible ici.</p>}
      {suite}
    </div>
  )
}
