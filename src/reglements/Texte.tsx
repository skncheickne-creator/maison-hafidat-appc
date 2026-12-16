// Mise en forme simple et sûre des règles : **gras**, listes (lignes commençant par « - ») et liens [texte](adresse).
// Aucun HTML n'est interprété : le texte est découpé puis affiché en éléments React.

import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

function enLigne(t: string, cle: string): ReactNode[] {
  const out: ReactNode[] = []
  const motif = /\*\*(.+?)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/)[^)\s]+)\)/g
  let dernier = 0; let m: RegExpExecArray | null; let i = 0
  while ((m = motif.exec(t))) {
    if (m.index > dernier) out.push(t.slice(dernier, m.index))
    if (m[1] !== undefined) out.push(<strong key={`${cle}-${i++}`}>{m[1]}</strong>)
    else {
      const href = m[3]
      out.push(href.startsWith('/')
        ? <Link key={`${cle}-${i++}`} to={href} style={{ color: 'var(--bordeaux)' }}>{m[2]}</Link>
        : <a key={`${cle}-${i++}`} href={href} target="_blank" rel="noreferrer" style={{ color: 'var(--bordeaux)' }}>{m[2]}</a>)
    }
    dernier = motif.lastIndex
  }
  if (dernier < t.length) out.push(t.slice(dernier))
  return out
}

export default function TexteMis({ texte }: { texte: string }) {
  const lignes = texte.replace(/\r/g, '').split('\n')
  const blocs: { liste: boolean; lignes: string[] }[] = []
  for (const l of lignes) {
    const liste = /^\s*[-•]\s+/.test(l)
    const contenu = liste ? l.replace(/^\s*[-•]\s+/, '') : l
    const precedent = blocs[blocs.length - 1]
    if (!contenu.trim() && !liste) { blocs.push({ liste: false, lignes: [] }); continue }
    if (precedent && precedent.liste === liste && (liste || precedent.lignes.length)) precedent.lignes.push(contenu)
    else blocs.push({ liste, lignes: [contenu] })
  }
  return (
    <>
      {blocs.filter((b) => b.lignes.length).map((b, k) => b.liste
        ? <ul key={k} style={{ margin: '6px 0', paddingLeft: 20 }}>{b.lignes.map((l, j) => <li key={j} style={{ margin: '3px 0' }}>{enLigne(l, `${k}-${j}`)}</li>)}</ul>
        : <p key={k} style={{ margin: '0 0 6px' }}>{b.lignes.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{enLigne(l, `${k}-${j}`)}</Fragment>)}</p>)}
    </>
  )
}
