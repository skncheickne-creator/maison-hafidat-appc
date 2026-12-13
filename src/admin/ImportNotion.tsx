// Administration › Import depuis Notion : méthode, analyse de l'export, correspondance des élèves et des
// enseignantes, aperçu puis import des fiches de suivi, des révisions du jour et des liens de programme.

import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { importerFiches, type Fiche } from '../cours/store'
import { useEquipe } from '../profil/equipe'
import { majProfil, useProfils } from '../profil/store'
import { analyserExport, categorieDevoir, type AnalyseNotion, type EleveNotion } from './notion'
import { aujourdhui, maj, nouvelId, useAdmin, type Suivi } from './store'
import CadreAdmin, { EnTeteAdmin, Note, Section, Tableau, dateFr } from './ui'
import { MODE_REEL } from '../auth/local'

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const vide = (s: string) => !s.trim() || /^x\.?$/i.test(s.trim())

export default function ImportNotion() {
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const entree = useRef<HTMLInputElement>(null)
  const [etat, setEtat] = useState<'attente' | 'analyse' | 'apercu' | 'fini'>('attente')
  const [analyse, setAnalyse] = useState<AnalyseNotion | null>(null)
  const [corresp, setCorresp] = useState<Record<string, { eleve: string; enseignante: string; inclure: boolean }>>({})
  const [historique, setHistorique] = useState(true)
  const [erreur, setErreur] = useState<string | null>(null)
  const [bilan, setBilan] = useState<string | null>(null)

  const analyser = async (fs: File[]) => {
    setErreur(null); setEtat('analyse')
    try {
      const a = await analyserExport(fs)
      if (!a.eleves.length) { setErreur('Aucune fiche de suivi ni révision trouvée. Vérifiez que l’export contient bien les sous-pages, au format « Markdown et CSV ».'); setEtat('attente'); return }
      const c: typeof corresp = {}
      for (const x of a.eleves) {
        const prenom = sansAccents(x.nom.split(/[\s.]/)[0])
        const eleve = Object.values(eleves).find((e) => sansAccents(e.prenom) === prenom)?.id ?? 'creer'
        const ens = Object.values(enseignantes).find((e) => sansAccents(x.enseignante).includes(sansAccents(e.prenom)))?.id ?? ''
        c[x.cle] = { eleve, enseignante: ens, inclure: true }
      }
      setAnalyse(a); setCorresp(c); setEtat('apercu')
    } catch { setErreur('Ce fichier n’a pas pu être lu. Importez le fichier .zip téléchargé depuis Notion.'); setEtat('attente') }
  }

  const importer = () => {
    if (!analyse) return
    let nbFiches = 0, nbSuivis = 0, nbDossiers = 0, nbProgrammes = 0
    const suivis: Suivi[] = []
    const fiches: Fiche[] = []
    const dossiers: Record<string, typeof d.eleves[string]> = {}
    const notes: Record<string, { id: string; texte: string; le: string; par: string }[]> = {}
    for (const x of analyse.eleves) {
      const c = corresp[x.cle]; if (!c?.inclure) continue
      let id = c.eleve
      const titreEns = c.enseignante ? `Moualima ${enseignantes[c.enseignante]?.prenom}` : x.enseignante
      if (id === 'creer') {
        const [prenom, ...reste] = x.nom.replace(/\./g, ' ').split(/\s+/).filter(Boolean)
        id = sansAccents(x.nom).replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36).slice(-3)
        majProfil(id, { id, prenom, nom: reste.join(' '), enseignante: titreEns, avatar: 'sable', ville: '', fuseau: '', disponibilites: '', presentation: '', visibilite: { presentation: 'prive', ville: 'prive', fuseau: 'prive', disponibilites: 'prive' }, binome: null })
        dossiers[id] = { id, email: '', telephone: '', pays: '', statut: 'active', enseignante: c.enseignante || null, inscritLe: x.fiches[0]?.date ?? aujourdhui(), debutAbonnement: x.fiches[0]?.date ?? aujourdhui(), invitation: { etat: 'a-envoyer' }, notes: [] }
        nbDossiers++
      }
      for (const f of x.fiches) {
        const travail = [['Révision', f.revision], ['Apprentissage', f.apprentissage], ['Lecture', f.lecture]].filter(([, v]) => !vide(v)).map(([k, v]) => `${k} : ${v.replace(/\n/g, ', ')}`).join('. ')
        fiches.push({ id: nouvelId('notion'), eleve: id, enseignante: titreEns, date: f.date, travail: travail || '—', appreciation: vide(f.appreciation) ? '' : f.appreciation,
          devoirs: vide(f.devoir) ? [] : f.devoir.split('\n').map((t) => t.trim()).filter(Boolean).map((t) => ({ cat: categorieDevoir(t), texte: t })) })
      }
      for (const r of x.revisions) {
        const traite = !!r.commentaireEnseignante || (historique && r.date < aujourdhui())
        suivis.push({ id: nouvelId('s'), eleve: id, enseignante: c.enseignante || '', date: r.date,
          statut: !r.faite && !r.commentaireEleve ? (historique ? 'traite' : 'non-renseigne') : traite ? 'traite' : 'attente',
          resume: [r.faite ? 'Révision faite' : 'Révision non cochée', r.commentaireEleve].filter(Boolean).join(' · '), traiteLe: traite ? r.date : undefined,
          interventions: r.commentaireEnseignante ? [{ id: nouvelId('i'), texte: `Commentaire de l’enseignante : ${r.commentaireEnseignante}`, le: r.date, par: titreEns }] : [] })
      }
      if (x.programme) { (notes[id] ??= []).push({ id: nouvelId('n'), texte: `Programme de révision (Notion / Canva) : ${x.programme}`, le: aujourdhui(), par: 'Import Notion' }); nbProgrammes++ }
      nbSuivis += x.revisions.length
    }
    nbFiches = importerFiches(fiches)
    maj((x) => {
      const tous = { ...x.eleves, ...dossiers }
      for (const [id, ns] of Object.entries(notes)) if (tous[id]) tous[id] = { ...tous[id], notes: [...ns, ...tous[id].notes] }
      return { eleves: tous, suivis: [...x.suivis, ...suivis] }
    }, `Import Notion : ${nbFiches} fiches, ${nbSuivis} révisions du jour, ${nbDossiers} dossiers créés, ${nbProgrammes} programmes`)
    setBilan(`${nbFiches} fiche${nbFiches > 1 ? 's' : ''} de suivi, ${nbSuivis} révision${nbSuivis > 1 ? 's' : ''} du jour et ${nbProgrammes} lien${nbProgrammes > 1 ? 's' : ''} de programme importés. ${nbDossiers} dossier${nbDossiers > 1 ? 's' : ''} créé${nbDossiers > 1 ? 's' : ''}.`)
    setEtat('fini')
  }

  const totaux = analyse ? analyse.eleves.reduce((t, x) => ({ fiches: t.fiches + x.fiches.length, rev: t.rev + x.revisions.length, prog: t.prog + (x.programme ? 1 : 0), ill: t.ill + x.datesIllisibles }), { fiches: 0, rev: 0, prog: 0, ill: 0 }) : null
  const ligneEleve = (x: EleveNotion) => {
    const c = corresp[x.cle]
    const set = (m: Partial<typeof c>) => setCorresp({ ...corresp, [x.cle]: { ...c, ...m } })
    return {
      cle: x.cle,
      cellules: [
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={c.inclure} onChange={(e) => set({ inclure: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />{x.nom}</label>,
        <span className="discret">{x.enseignante}</span>,
        <select aria-label={`Élève correspondante pour ${x.nom}`} className="a-select-inline" value={c.eleve} onChange={(e) => set({ eleve: e.target.value })}><option value="creer">Créer un nouveau dossier</option>{Object.values(eleves).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}</select>,
        <select aria-label={`Enseignante correspondante pour ${x.nom}`} className="a-select-inline" value={c.enseignante} onChange={(e) => set({ enseignante: e.target.value })}><option value="">Garder « {x.enseignante} »</option>{Object.values(enseignantes).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}</select>,
        `${x.fiches.length} fiches · ${x.revisions.length} révisions${x.programme ? ' · programme' : ''}`,
      ],
    }
  }

  return (
    <CadreAdmin actif="import">
      <EnTeteAdmin titre="Import depuis Notion" etat="partiel" />
      <Note>L’import lit uniquement le fichier exporté : votre espace Notion n’est jamais modifié. {MODE_REEL ? 'Les données importées sont enregistrées sur le serveur, avec les mêmes règles d’accès que le reste de l’application. Vérifiez la prévisualisation avant de confirmer.' : 'En démonstration, les données importées restent sur cet appareil. Pour les vraies données des élèves, faites l’import définitif une fois le serveur sécurisé en place ; d’ici là, testez avec l’export d’une page d’essai.'}</Note>

      <Section titre="Méthode">
        <ol style={{ margin: 0, paddingLeft: 22, fontSize: 14.5, lineHeight: 1.7, maxWidth: 760 }}>
          <li>Dans Notion, ouvrez la page <strong>« Suivi élèves »</strong>.</li>
          <li>Menu « ••• » en haut à droite, puis <strong>Exporter</strong>.</li>
          <li>Format : <strong>Markdown et CSV</strong>, avec <strong>« Inclure les sous-pages »</strong> activé. Notion prépare un fichier .zip (parfois envoyé par e-mail).</li>
          <li>Importez ce fichier .zip ci-dessous, sans le décompresser.</li>
          <li>Vérifiez la correspondance de chaque élève et de chaque enseignante, puis lancez l’import.</li>
        </ol>
        <p className="discret" style={{ fontSize: 13, margin: '10px 0 0', maxWidth: 760 }}>Repris automatiquement : les <strong>fiches de suivi</strong> (date, révision, apprentissage, lecture, devoir, appréciation), les <strong>révisions du jour</strong> (date, révision faite, commentaires de l’élève et de l’enseignante) et le <strong>lien du programme</strong> (Canva). Les contrats et les ressources se déposent ensuite dans Documents et Ressources. Les fiches déjà importées ne sont pas dupliquées.</p>
      </Section>

      {(etat === 'attente' || etat === 'analyse') && (
        <Section titre="Fichier d’export">
          <button type="button" className="a-btn" onClick={() => entree.current?.click()} disabled={etat === 'analyse'}>{etat === 'analyse' ? 'Analyse en cours…' : 'Choisir le fichier .zip'}</button>
          <input ref={entree} type="file" accept=".zip,.md,.csv" multiple hidden onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ''; if (fs.length) analyser(fs) }} />
          {erreur && <Note ton="alerte">{erreur}</Note>}
        </Section>
      )}

      {etat === 'apercu' && analyse && totaux && (
        <Section titre="Aperçu avant import">
          <p style={{ margin: '0 0 6px', fontSize: 14.5 }}>{analyse.eleves.length} élève{analyse.eleves.length > 1 ? 's' : ''} · {totaux.fiches} fiche{totaux.fiches > 1 ? 's' : ''} de suivi · {totaux.rev} révision{totaux.rev > 1 ? 's' : ''} du jour · {totaux.prog} programme{totaux.prog > 1 ? 's' : ''}{totaux.ill ? ` · ${totaux.ill} ligne${totaux.ill > 1 ? 's' : ''} sans date lisible (ignorée${totaux.ill > 1 ? 's' : ''})` : ''}</p>
          <Tableau colonnes={[{ titre: 'Élève dans Notion', largeur: '1.1fr', mobile: 'titre' }, { titre: 'Enseignante dans Notion', largeur: '1fr' }, { titre: 'Dossier dans l’application', largeur: '1.3fr', mobile: 'bloc' }, { titre: 'Enseignante dans l’application', largeur: '1.3fr', mobile: 'bloc' }, { titre: 'Contenu', largeur: '1.2fr' }]}
            lignes={analyse.eleves.map(ligneEleve)} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, marginTop: 14 }}><input type="checkbox" checked={historique} onChange={(e) => setHistorique(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Classer les révisions passées dans l’historique (déjà traitées)</label>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button type="button" className="a-btn" onClick={importer} disabled={!Object.values(corresp).some((c) => c.inclure)}>Importer</button>
            <button type="button" className="a-btn-discret" onClick={() => { setAnalyse(null); setEtat('attente') }}>Changer de fichier</button>
          </div>
        </Section>
      )}

      {etat === 'fini' && bilan && (
        <Section titre="Import terminé">
          <Note ton="ok">{bilan}</Note>
          <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
            <Link to="/admin/eleves" className="a-btn">Voir les élèves</Link>
            <Link to="/admin/pedagogie?vue=fiches" className="a-btn-discret">Voir les fiches de cours</Link>
            <button type="button" className="a-btn-discret" onClick={() => { setAnalyse(null); setBilan(null); setEtat('attente') }}>Importer un autre fichier</button>
          </div>
          <p className="discret" style={{ fontSize: 12.5, marginTop: 10 }}>Le {dateFr(aujourdhui())}. Les dossiers créés n’ont pas encore d’adresse e-mail : complétez-la avant d’envoyer l’invitation.</p>
        </Section>
      )}
    </CadreAdmin>
  )
}
