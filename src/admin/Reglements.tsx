// Administration › Règlements intérieurs : rubriques, règles, mise en forme, aperçu, publication, information.

import { useRef, useState } from 'react'
import { envoyerNotif } from '../notifs/store'
import { CorpsReglement } from '../reglements/Pages'
import { PUBLICS, enregistrerBrouillon, modificationsEnAttente, nouvelIdRegle, publier, useReglements, vide, type Public, type Reglement } from '../reglements/store'
import { BoutonIA } from './AssistantIA'
import { destinatairesDe, maj, useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section } from './ui'

/** Zone de texte d'une règle avec une petite barre : gras, liste, lien. */
function ChampRegle({ valeur, onChange, libelle }: { valeur: string; onChange: (v: string) => void; libelle: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const entourer = (avant: string, apres = avant, defaut = 'texte') => {
    const t = ref.current; if (!t) return
    const [a, b] = [t.selectionStart, t.selectionEnd]
    const choisi = valeur.slice(a, b) || defaut
    onChange(valeur.slice(0, a) + avant + choisi + apres + valeur.slice(b))
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(a + avant.length, a + avant.length + choisi.length) })
  }
  const liste = () => {
    const t = ref.current; if (!t) return
    const a = valeur.lastIndexOf('\n', t.selectionStart - 1) + 1
    onChange(valeur.slice(0, a) + '- ' + valeur.slice(a))
  }
  const lien = () => {
    const url = window.prompt('Adresse du lien (https://… ou une page de l’application, par exemple /eleve/profil) :')
    if (url && /^(https?:\/\/|mailto:|\/)/.test(url.trim())) entourer('[', `](${url.trim()})`, 'texte du lien')
  }
  const btn = { height: 28, minWidth: 30, padding: '0 8px', border: '1px solid var(--sable-fonce)', borderRadius: 5, background: 'var(--beige-clair)', color: 'var(--encre)', font: '13px var(--texte)', cursor: 'pointer' } as const
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div role="toolbar" aria-label={`Mise en forme : ${libelle}`} style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" style={{ ...btn, fontWeight: 700 }} aria-label="Gras" onClick={() => entourer('**')}>G</button>
        <button type="button" style={btn} aria-label="Liste" onClick={liste}>• Liste</button>
        <button type="button" style={btn} aria-label="Lien" onClick={lien}>Lien</button>
        <span style={{ flex: 1 }} />
        <BoutonIA valeur={valeur} onChange={onChange} contexte="Une règle du règlement intérieur de Maison Hafidat." />
      </div>
      <textarea ref={ref} aria-label={libelle} rows={Math.min(8, Math.max(2, valeur.split('\n').length + 1))} value={valeur} onChange={(e) => onChange(e.target.value)}
        style={{ borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '8px 10px', font: '14.5px/1.5 var(--texte)', resize: 'vertical' }} />
    </div>
  )
}

export default function ReglementsAdmin() {
  const d = useReglements()
  const a = useAdmin()
  const [pour, setPour] = useState<Public>('eleves')
  const [apercu, setApercu] = useState(false)
  const [informer, setInformer] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const b: Reglement = d.brouillons[pour] ?? d.publies[pour] ?? vide(pour)
  const set = (m: Partial<Reglement>) => enregistrerBrouillon({ ...b, ...m })
  const setRub = (id: string, m: Partial<Reglement['rubriques'][number]>) => set({ rubriques: b.rubriques.map((x) => (x.id === id ? { ...x, ...m } : x)) })
  const deplacer = <T,>(l: T[], i: number, s: number) => { const c = [...l]; const j = i + s; if (j < 0 || j >= c.length) return l; [c[i], c[j]] = [c[j], c[i]]; return c }
  const enAttente = modificationsEnAttente(d, pour)
  const pub = d.publies[pour]

  const publierMaintenant = () => {
    const p = publier(b)
    let n = 0
    if (informer) {
      const dest = destinatairesDe({ type: pour === 'eleves' ? 'toutes-eleves' : 'toutes-enseignantes' }, a)
      const ids = pour === 'eleves' ? dest.eleves : dest.enseignantes
      ids.forEach((id) => envoyerNotif({ pour: { type: pour === 'eleves' ? 'eleve' : 'enseignante', id }, categorie: 'institut', titre: 'Le règlement intérieur a été mis à jour.', detail: 'Prenez un moment pour le relire.', lien: pour === 'eleves' ? '/eleve/profil/reglement' : '/enseignante/profil/reglement', action: 'Lire le règlement' }))
      n = ids.length
    }
    maj(() => ({}), `Règlement intérieur (${PUBLICS[pour].toLowerCase()}) publié, version ${p.version}${n ? `, ${n} personnes informées` : ''}`)
    setInformer(false); setApercu(false)
    setMessage(`Règlement publié (version ${p.version}).${n ? ` ${n} personne${n > 1 ? 's ont' : ' a'} été informée${n > 1 ? 's' : ''}.` : ''}`)
  }

  return (
    <CadreAdmin actif="reglements">
      <EnTeteAdmin titre="Règlements intérieurs" />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {(Object.keys(PUBLICS) as Public[]).map((k) => <button key={k} type="button" className={'a-filtre' + (pour === k ? ' actif' : '')} onClick={() => { setPour(k); setApercu(false); setMessage(null) }}>{PUBLICS[k]}</button>)}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className={'a-filtre' + (!apercu ? ' actif' : '')} onClick={() => setApercu(false)}>Modifier</button>
          <button type="button" className={'a-filtre' + (apercu ? ' actif' : '')} onClick={() => setApercu(true)}>Aperçu</button>
        </div>
      </div>
      <p className="discret" style={{ margin: '0 0 14px', fontSize: 13 }}>
        {pub ? `Version ${pub.version} publiée le ${new Date(pub.publieLe!).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Pas encore publié.'}
        {enAttente ? ' Des modifications ne sont pas encore publiées.' : pub ? ' Le brouillon est identique à la version publiée.' : ''}
      </p>

      {apercu ? (
        <div style={{ padding: '24px 28px', borderRadius: 14, background: 'var(--beige-clair)', border: '1px solid var(--sable)' }}>
          <h1 style={{ margin: '0 0 16px', fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600 }}>{b.titre}</h1>
          <CorpsReglement r={b} />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16, maxWidth: 900 }}>
          <Section titre="En-tête">
            <div style={{ display: 'grid', gap: 10 }}>
              <label className="a-champ">Titre<input value={b.titre} onChange={(e) => set({ titre: e.target.value })} /></label>
              <span className="a-champ">Introduction</span>
              <ChampRegle libelle="Introduction" valeur={b.intro} onChange={(v) => set({ intro: v })} />
            </div>
          </Section>
          {b.rubriques.map((x, i) => (
            <Section key={x.id} titre={`Rubrique ${i + 1}`} action={
              <span style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="pl-nav" aria-label="Monter la rubrique" disabled={i === 0} onClick={() => set({ rubriques: deplacer(b.rubriques, i, -1) })}>↑</button>
                <button type="button" className="pl-nav" aria-label="Descendre la rubrique" disabled={i === b.rubriques.length - 1} onClick={() => set({ rubriques: deplacer(b.rubriques, i, 1) })}>↓</button>
                <button type="button" className="pl-nav" aria-label="Supprimer la rubrique" onClick={() => { if (window.confirm(`Supprimer la rubrique « ${x.titre} » et ses règles ?`)) set({ rubriques: b.rubriques.filter((y) => y.id !== x.id) }) }}>×</button>
              </span>}>
              <div style={{ display: 'grid', gap: 12 }}>
                <label className="a-champ">Titre de la rubrique<input value={x.titre} onChange={(e) => setRub(x.id, { titre: e.target.value })} /></label>
                {x.regles.map((g, j) => (
                  <div key={g.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'start' }}>
                    <ChampRegle libelle={`Règle ${j + 1} de « ${x.titre} »`} valeur={g.texte} onChange={(v) => setRub(x.id, { regles: x.regles.map((y) => (y.id === g.id ? { ...y, texte: v } : y)) })} />
                    <span style={{ display: 'grid', gap: 4, paddingTop: 32 }}>
                      <button type="button" className="pl-nav" aria-label="Monter la règle" disabled={j === 0} onClick={() => setRub(x.id, { regles: deplacer(x.regles, j, -1) })}>↑</button>
                      <button type="button" className="pl-nav" aria-label="Descendre la règle" disabled={j === x.regles.length - 1} onClick={() => setRub(x.id, { regles: deplacer(x.regles, j, 1) })}>↓</button>
                      <button type="button" className="pl-nav" aria-label="Supprimer la règle" onClick={() => setRub(x.id, { regles: x.regles.filter((y) => y.id !== g.id) })}>×</button>
                    </span>
                  </div>
                ))}
                <button type="button" className="a-btn-discret a-petit" style={{ justifySelf: 'start' }} onClick={() => setRub(x.id, { regles: [...x.regles, { id: nouvelIdRegle(), texte: '' }] })}>{IA.plus}Ajouter une règle</button>
              </div>
            </Section>
          ))}
          <button type="button" className="a-btn-contour" style={{ justifySelf: 'start' }} onClick={() => set({ rubriques: [...b.rubriques, { id: nouvelIdRegle('ru'), titre: 'Nouvelle rubrique', regles: [{ id: nouvelIdRegle(), texte: '' }] }] })}>{IA.plus}Ajouter une rubrique</button>
          <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Mise en forme : **texte en gras**, une ligne commençant par « - » pour une liste, [texte](adresse) pour un lien. Le brouillon est enregistré à chaque modification ; il n’est visible par les {PUBLICS[pour].toLowerCase()} qu’après publication.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginTop: 18 }}>
        <button type="button" className="a-btn" disabled={!enAttente} onClick={() => { if (window.confirm(`Publier ce règlement pour les ${PUBLICS[pour].toLowerCase()} ?`)) publierMaintenant() }}>Publier</button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={informer} onChange={(e) => setInformer(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Modification importante : prévenir les {PUBLICS[pour].toLowerCase()} par une notification</label>
        {enAttente && pub && <button type="button" className="a-btn-discret" onClick={() => { if (window.confirm('Abandonner les modifications non publiées ?')) enregistrerBrouillon(pub) }}>Annuler les modifications</button>}
      </div>
      {message && <Note ton="ok">{message}</Note>}
    </CadreAdmin>
  )
}
