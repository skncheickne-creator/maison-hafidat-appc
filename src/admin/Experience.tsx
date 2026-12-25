// Administration › Abonnements › Page « L'expérience Maison Hafidat ».
// Textes des trois parties, prestations (par formule), bénéfices, projets à venir (avec statut), détail des
// applications. Tout se modifie sur une copie de travail : « Publier » l'envoie aux élèves, en une fois.
// « Masquer » retire un élément de la page sans le supprimer.

import { useMemo, useState } from 'react'
import CadreAdmin, { EnTeteAdmin, Note, Section } from './ui'
import { toutesFormules, useAdmin } from './store'
import { ContenuExperience } from '../experience/Page'
import { EXPERIENCE_DEFAUT, STATUTS, enregistrerExperience, nouvelIdExp, useExperience, type Experience, type StatutProjet } from '../experience/store'

const champ = { width: '100%', minWidth: 0, padding: '8px 10px', border: '1px solid var(--sable-fonce)', borderRadius: 8, background: '#fff8', font: '14.5px/1.45 var(--texte)', color: 'var(--encre)', boxSizing: 'border-box' } as const
const petit = { height: 30, minWidth: 30, padding: '0 8px', border: '1px solid var(--sable-fonce)', borderRadius: 7, background: 'transparent', color: 'var(--encre)', fontSize: 12.5, cursor: 'pointer' } as const
const etiquette = { display: 'block', fontSize: 12, color: 'var(--encre-douce)', marginBottom: 4 } as const

/** Boutons d'une ligne de liste : monter, descendre, masquer, supprimer. */
function Actions({ i, n, masque, nom, deplacer, basculer, supprimer }: { i: number; n: number; masque?: boolean; nom: string; deplacer: (s: -1 | 1) => void; basculer: () => void; supprimer: () => void }) {
  return (
    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <button type="button" aria-label={`Monter ${nom}`} disabled={i === 0} onClick={() => deplacer(-1)} style={petit}>↑</button>
      <button type="button" aria-label={`Descendre ${nom}`} disabled={i === n - 1} onClick={() => deplacer(1)} style={petit}>↓</button>
      <button type="button" aria-label={`${masque ? 'Afficher' : 'Masquer'} ${nom}`} onClick={basculer} style={{ ...petit, color: masque ? 'var(--bordeaux)' : 'var(--encre-douce)' }}>{masque ? 'Afficher' : 'Masquer'}</button>
      <button type="button" aria-label={`Supprimer ${nom}`} onClick={() => { if (window.confirm(`Supprimer définitivement « ${nom} » ? Pour le retirer temporairement, utilisez plutôt « Masquer ».`)) supprimer() }} style={{ ...petit, color: '#9B2C24' }}>Supprimer</button>
    </span>
  )
}
const deplace = <T,>(l: T[], i: number, s: -1 | 1) => { const c = [...l]; const j = i + s; if (j < 0 || j >= c.length) return l; [c[i], c[j]] = [c[j], c[i]]; return c }

export default function AdminExperience() {
  const publie = useExperience()
  const admin = useAdmin()
  const formules = toutesFormules(admin)
  const [e, setE] = useState<Experience>(publie)
  const [etat, setEtat] = useState<'' | 'publie' | 'erreur'>('')
  const [apercu, setApercu] = useState<string>(formules[1] ?? formules[0] ?? '')
  const modifie = useMemo(() => JSON.stringify(e) !== JSON.stringify(publie), [e, publie])
  const maj = (m: Partial<Experience>) => { setE({ ...e, ...m }); setEtat('') }
  const publier = () => {
    try { enregistrerExperience(e); setEtat('publie') } catch { setEtat('erreur') }
  }
  const texte = (valeur: string, onChange: (v: string) => void, nom: string, lignes = 1) => lignes > 1
    ? <textarea aria-label={nom} rows={lignes} value={valeur} onChange={(x) => onChange(x.target.value)} style={{ ...champ, resize: 'vertical' }} />
    : <input aria-label={nom} value={valeur} onChange={(x) => onChange(x.target.value)} style={champ} />

  return (
    <CadreAdmin actif="abonnements">
      <EnTeteAdmin titre="Page « L’expérience Maison Hafidat »" surtitre="Abonnements" retour="/admin/abonnements" etat="partiel" actions={<>
        <button type="button" className="a-btn-contour a-petit" disabled={!modifie} onClick={() => { setE(publie); setEtat('') }}>Annuler les modifications</button>
        <button type="button" className="a-btn a-petit" disabled={!modifie} onClick={publier}>Publier</button>
      </>} />
      {etat === 'publie' && !modifie && <Note ton="ok">Page publiée : les élèves la voient dans Profil › Mon abonnement › « Ce que comprend mon abonnement ».</Note>}
      {etat === 'erreur' && <Note ton="alerte">La publication n’a pas pu être enregistrée. Réessayez.</Note>}
      {modifie && <Note ton="alerte">Modifications non publiées : les élèves voient encore la version précédente.</Note>}
      <Note>Page informative pour les élèves inscrites. Les projets à venir sont présentés à part et ne font jamais partie de l’abonnement. « Masquer » retire un élément de la page sans le supprimer.</Note>

      <div className="exp-admin">
        <div>
          <Section titre="Titre de la page">{texte(e.titre, (v) => maj({ titre: v }), 'Titre de la page')}</Section>

          <Section titre="I · Ce que comprend l’accompagnement">
            <label style={etiquette}>Titre</label>{texte(e.partie1.titre, (v) => maj({ partie1: { ...e.partie1, titre: v } }), 'Titre de la partie 1')}
            <label style={{ ...etiquette, marginTop: 8 }}>Introduction (facultative)</label>{texte(e.partie1.intro, (v) => maj({ partie1: { ...e.partie1, intro: v } }), 'Introduction de la partie 1', 2)}
            <p className="discret" style={{ fontSize: 12.5, margin: '14px 0 6px' }}>Prestations. Sans formule cochée, une prestation concerne toutes les formules. La prestation « cours » affiche automatiquement le nombre de séances de la formule de l’élève.</p>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {e.prestations.map((p, i) => (
                <li key={p.id} style={{ padding: '10px 0', borderTop: '1px solid var(--sable)', display: 'grid', gap: 6, opacity: p.masque ? 0.55 : 1 }}>
                  {texte(p.texte, (v) => maj({ prestations: e.prestations.map((x) => (x.id === p.id ? { ...x, texte: v } : x)) }), `Prestation ${i + 1}`)}
                  {p.cours && <span className="discret" style={{ fontSize: 12 }}>Affiché selon la formule, par exemple : « Deux cours individuels par semaine avec une enseignante qualifiée. »</span>}
                  {p.application && <span className="discret" style={{ fontSize: 12 }}>Ouvre le détail de {e.applications[p.application].titre} (voir plus bas).</span>}
                  <span role="group" aria-label={`Formules concernées par ${p.texte}`} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 12.5 }}>
                    {formules.map((f) => (
                      <label key={f} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <input type="checkbox" checked={!!p.formules?.includes(f)} onChange={(x) => maj({ prestations: e.prestations.map((y) => (y.id === p.id ? { ...y, formules: x.target.checked ? [...(y.formules ?? []), f] : (y.formules ?? []).filter((z) => z !== f) } : y)) })} />{f}
                      </label>
                    ))}
                    <span className="discret">{p.formules?.length ? `Réservée à ${p.formules.join(', ')}` : 'Toutes les formules'}</span>
                  </span>
                  <Actions i={i} n={e.prestations.length} masque={p.masque} nom={p.texte}
                    deplacer={(s) => maj({ prestations: deplace(e.prestations, i, s) })}
                    basculer={() => maj({ prestations: e.prestations.map((x) => (x.id === p.id ? { ...x, masque: !x.masque } : x)) })}
                    supprimer={() => maj({ prestations: e.prestations.filter((x) => x.id !== p.id) })} />
                </li>
              ))}
            </ul>
            <button type="button" className="a-btn-discret a-petit" style={{ marginTop: 8 }} onClick={() => maj({ prestations: [...e.prestations, { id: nouvelIdExp('pr'), texte: 'Nouvelle prestation.' }] })}>+ Ajouter une prestation</button>
          </Section>

          <Section titre="Détail des applications">
            {(['maison-hafidat', 'mushafi'] as const).map((k) => (
              <div key={k} style={{ padding: '10px 0', borderTop: '1px solid var(--sable)', display: 'grid', gap: 6 }}>
                <label style={etiquette}>Nom</label>{texte(e.applications[k].titre, (v) => maj({ applications: { ...e.applications, [k]: { ...e.applications[k], titre: v } } }), `Nom de ${k}`)}
                <label style={etiquette}>Présentation</label>{texte(e.applications[k].intro, (v) => maj({ applications: { ...e.applications, [k]: { ...e.applications[k], intro: v } } }), `Présentation de ${k}`, 2)}
                <label style={etiquette}>Bénéfices et fonctionnalités (une par ligne)</label>
                {texte(e.applications[k].points.join('\n'), (v) => maj({ applications: { ...e.applications, [k]: { ...e.applications[k], points: v.split('\n').map((x) => x.trimEnd()).filter((x, n, t) => x.trim() || n < t.length - 1) } } }), `Fonctionnalités de ${k}`, 5)}
              </div>
            ))}
          </Section>

          <Section titre="II · Ce que l’élève va acquérir">
            <label style={etiquette}>Titre</label>{texte(e.partie2.titre, (v) => maj({ partie2: { ...e.partie2, titre: v } }), 'Titre de la partie 2')}
            <label style={{ ...etiquette, marginTop: 8 }}>Introduction</label>{texte(e.partie2.intro, (v) => maj({ partie2: { ...e.partie2, intro: v } }), 'Introduction de la partie 2', 3)}
            <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0 }}>
              {e.benefices.map((b, i) => (
                <li key={b.id} style={{ padding: '10px 0', borderTop: '1px solid var(--sable)', display: 'grid', gap: 6, opacity: b.masque ? 0.55 : 1 }}>
                  {texte(b.titre, (v) => maj({ benefices: e.benefices.map((x) => (x.id === b.id ? { ...x, titre: v } : x)) }), `Titre du bénéfice ${i + 1}`)}
                  {texte(b.texte, (v) => maj({ benefices: e.benefices.map((x) => (x.id === b.id ? { ...x, texte: v } : x)) }), `Texte du bénéfice ${i + 1}`, 2)}
                  <Actions i={i} n={e.benefices.length} masque={b.masque} nom={b.titre}
                    deplacer={(s) => maj({ benefices: deplace(e.benefices, i, s) })}
                    basculer={() => maj({ benefices: e.benefices.map((x) => (x.id === b.id ? { ...x, masque: !x.masque } : x)) })}
                    supprimer={() => maj({ benefices: e.benefices.filter((x) => x.id !== b.id) })} />
                </li>
              ))}
            </ul>
            <button type="button" className="a-btn-discret a-petit" style={{ marginTop: 8 }} onClick={() => maj({ benefices: [...e.benefices, { id: nouvelIdExp('be'), titre: 'Nouveau bénéfice', texte: '' }] })}>+ Ajouter un bénéfice</button>
            <label style={{ ...etiquette, marginTop: 12 }}>Phrase de conclusion</label>{texte(e.partie2.conclusion, (v) => maj({ partie2: { ...e.partie2, conclusion: v } }), 'Conclusion de la partie 2', 2)}
          </Section>

          <Section titre="III · Prochainement chez Maison Hafidat">
            <label style={etiquette}>Titre</label>{texte(e.partie3.titre, (v) => maj({ partie3: { ...e.partie3, titre: v } }), 'Titre de la partie 3')}
            <label style={{ ...etiquette, marginTop: 8 }}>Introduction</label>{texte(e.partie3.intro, (v) => maj({ partie3: { ...e.partie3, intro: v } }), 'Introduction de la partie 3', 3)}
            <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0 }}>
              {e.projets.map((p, i) => (
                <li key={p.id} style={{ padding: '10px 0', borderTop: '1px solid var(--sable)', display: 'grid', gap: 6, opacity: p.masque ? 0.55 : 1 }}>
                  <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ flex: '1 1 200px' }}>{texte(p.titre, (v) => maj({ projets: e.projets.map((x) => (x.id === p.id ? { ...x, titre: v } : x)) }), `Titre du projet ${i + 1}`)}</span>
                    <select aria-label={`Statut de ${p.titre}`} value={p.statut} onChange={(x) => maj({ projets: e.projets.map((y) => (y.id === p.id ? { ...y, statut: x.target.value as StatutProjet } : y)) })} style={{ ...champ, width: 'auto' }}>
                      {(Object.keys(STATUTS) as StatutProjet[]).map((s) => <option key={s} value={s}>{STATUTS[s]}</option>)}
                    </select>
                  </span>
                  {texte(p.texte, (v) => maj({ projets: e.projets.map((x) => (x.id === p.id ? { ...x, texte: v } : x)) }), `Texte du projet ${i + 1}`, 2)}
                  <Actions i={i} n={e.projets.length} masque={p.masque} nom={p.titre}
                    deplacer={(s) => maj({ projets: deplace(e.projets, i, s) })}
                    basculer={() => maj({ projets: e.projets.map((x) => (x.id === p.id ? { ...x, masque: !x.masque } : x)) })}
                    supprimer={() => maj({ projets: e.projets.filter((x) => x.id !== p.id) })} />
                </li>
              ))}
            </ul>
            <button type="button" className="a-btn-discret a-petit" style={{ marginTop: 8 }} onClick={() => maj({ projets: [...e.projets, { id: nouvelIdExp('pj'), titre: 'Nouveau projet', texte: '', statut: 'a-venir' }] })}>+ Ajouter un projet</button>
            <label style={{ ...etiquette, marginTop: 12 }}>Mention (projets non compris dans l’abonnement)</label>{texte(e.partie3.mention, (v) => maj({ partie3: { ...e.partie3, mention: v } }), 'Mention de la partie 3', 2)}
            <label style={{ ...etiquette, marginTop: 8 }}>Phrase de conclusion</label>{texte(e.partie3.conclusion, (v) => maj({ partie3: { ...e.partie3, conclusion: v } }), 'Conclusion de la partie 3', 2)}
          </Section>
          <button type="button" className="a-btn-discret a-petit" style={{ marginTop: 20 }} onClick={() => { if (window.confirm('Revenir aux textes d’origine ? Vos modifications non publiées seront remplacées (rien n’est publié tant que vous ne cliquez pas sur « Publier »).')) maj(EXPERIENCE_DEFAUT) }}>Revenir aux textes d’origine</button>
        </div>

        <aside className="exp-admin-apercu" aria-label="Aperçu">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <strong style={{ fontSize: 13 }}>Aperçu élève</strong>
            <select aria-label="Formule de l’aperçu" value={apercu} onChange={(x) => setApercu(x.target.value)} style={{ ...champ, width: 'auto', padding: '4px 8px', fontSize: 13 }}>
              {formules.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="exp-admin-cadre exp-page">
            <div className="exp-entete">
              <h1 className="titre-page">{e.titre}</h1>
              {apercu && <p className="exp-formule">Formule {apercu}</p>}
            </div>
            <ContenuExperience e={e} formule={apercu} seances={admin.formules[apercu]?.seances} />
          </div>
        </aside>
      </div>
    </CadreAdmin>
  )
}
