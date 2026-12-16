// Administration › Formations et séminaires : créer, organiser en parties, donner l'accès, publier, archiver.

import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useProfils } from '../profil/store'
import { enregistrerFichier, supprimerFichier, tailleLisible, useUrl } from '../ressources/fichiers'
import type { Fichier } from '../ressources/store'
import { enregistrerFormation, libelleDate, nouvelIdFormation, prochainePartie, supprimerFormation, useFormations, type Formation, type Partie } from '../formations/store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, Tableau } from './ui'
import { LibelleIA } from './AssistantIA'

const fuseau = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return 'Europe/Paris' } }

export default function FormationsAdmin() {
  const d = useFormations()
  const [archives, setArchives] = useState(false)
  const liste = Object.values(d).filter((f) => f.archivee === archives).sort((a, b) => b.majLe.localeCompare(a.majLe))
  return (
    <CadreAdmin actif="formations">
      <EnTeteAdmin titre="Formations et séminaires" actions={<Link to="/admin/formations/nouvelle" className="a-btn">{IA.plus}Nouvelle formation</Link>} />
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        <button type="button" className={'a-filtre' + (!archives ? ' actif' : '')} onClick={() => setArchives(false)}>En cours</button>
        <button type="button" className={'a-filtre' + (archives ? ' actif' : '')} onClick={() => setArchives(true)}>Archivées</button>
      </div>
      <Tableau
        colonnes={[{ titre: 'Formation', largeur: '2fr', mobile: 'titre' }, { titre: 'Parties', largeur: '.6fr' }, { titre: 'Prochaine séance', largeur: '1.4fr' }, { titre: 'Accès', largeur: '1fr' }, { titre: 'État', largeur: '.8fr', mobile: 'droite' }]}
        lignes={liste.map((f) => {
          const pr = prochainePartie(f)
          return { cle: f.id, lien: `/admin/formations/${f.id}`, cellules: [f.titre, String(f.parties.length), pr ? libelleDate(pr.p, f.fuseau) : '—', f.acces.eleves === 'toutes' ? 'Toutes les élèves' : `${f.acces.eleves.length} élève${f.acces.eleves.length > 1 ? 's' : ''}`, f.archivee ? <Statut fond="#EFE3D3" encre="#5C4A3A">Archivée</Statut> : f.publiee ? <Statut fond="#E3E8D5" encre="#3F4A26">Publiée</Statut> : <Statut fond="#F5E1C8" encre="#8A5A1C">Brouillon</Statut>] }
        })}
        vide={archives ? 'Aucune formation archivée.' : 'Aucune formation pour l’instant.'} />
      <Note>Les formations ont leur propre espace chez les élèves, à côté des ressources. Les vidéos lourdes se partagent de préférence par un lien (YouTube non répertorié, Vimeo, Google Drive) : l’offre gratuite de Supabase limite chaque fichier à 50 Mo et l’ensemble à 1 Go.</Note>
    </CadreAdmin>
  )
}

function BoutonFichier({ libelle, accepte, onFichier, occupe }: { libelle: string; accepte: string; onFichier: (f: File) => void; occupe?: boolean }) {
  return (
    <label className="a-btn-discret a-petit" style={{ cursor: occupe ? 'wait' : 'pointer' }}>
      {occupe ? 'Envoi…' : libelle}
      <input type="file" accept={accepte} hidden disabled={occupe} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFichier(f) }} />
    </label>
  )
}
function Vignette({ f }: { f?: Fichier }) {
  const url = useUrl(f?.ref)
  return url ? <img src={url} alt="" style={{ width: 160, aspectRatio: '3 / 2', objectFit: 'cover', borderRadius: 8, border: '1px solid var(--sable)' }} /> : <span style={{ display: 'flex', width: 160, aspectRatio: '3 / 2', borderRadius: 8, border: '1px dashed var(--sable-fonce)', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: 'var(--discret)' }}>Pas de couverture</span>
}

export function FormationAdmin() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const d = useFormations()
  const { eleves } = useProfils()
  const existante = id && id !== 'nouvelle' ? d[id] : undefined
  const [f, setF] = useState<Formation>(() => existante ?? {
    id: nouvelIdFormation(), type: 'seminaire', titre: '', description: '', parties: [], acces: { eleves: 'toutes', enseignantes: false }, fuseau: fuseau(), archivee: false, publiee: false, creeLe: new Date().toISOString(), majLe: new Date().toISOString(),
  })
  const [envoi, setEnvoi] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  if (id && id !== 'nouvelle' && !existante) return <CadreAdmin actif="formations"><EnTeteAdmin titre="Formation introuvable" retour="/admin/formations" /></CadreAdmin>
  const set = (m: Partial<Formation>) => setF((x) => ({ ...x, ...m }))
  const setPartie = (pid: string, m: Partial<Partie>) => setF((x) => ({ ...x, parties: x.parties.map((p) => (p.id === pid ? { ...p, ...m } : p)) }))
  const deplacer = (i: number, sens: -1 | 1) => setF((x) => { const l = [...x.parties]; const j = i + sens; if (j < 0 || j >= l.length) return x; [l[i], l[j]] = [l[j], l[i]]; return { ...x, parties: l } })
  const importer = async (fichier: File, cle: string): Promise<Fichier | null> => {
    setErreur(null); setEnvoi(cle)
    try {
      const ref = await enregistrerFichier(fichier, `formation/${f.id}`)
      return { ref, nom: fichier.name, type: fichier.type, taille: fichier.size }
    } catch (e) { setErreur((e as Error).message); return null } finally { setEnvoi(null) }
  }
  const enregistrer = (publiee: boolean) => {
    if (!f.titre.trim()) return setErreur('Donnez un titre à la formation.')
    enregistrerFormation({ ...f, publiee })
    naviguer('/admin/formations')
  }
  const listeEleves = Object.values(eleves).sort((a, b) => a.prenom.localeCompare(b.prenom))
  const choisies = f.acces.eleves === 'toutes' ? [] : f.acces.eleves

  return (
    <CadreAdmin actif="formations">
      <EnTeteAdmin titre={existante ? existante.titre : 'Nouvelle formation'} surtitre="Formations et séminaires" retour="/admin/formations" />
      <div style={{ display: 'grid', gap: 18, maxWidth: 860 }}>
        <Section titre="Présentation">
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {([['seminaire', 'Séminaire'], ['formation', 'Formation']] as const).map(([k, l]) => <button key={k} type="button" className={'a-filtre' + (f.type === k ? ' actif' : '')} onClick={() => set({ type: k })}>{l}</button>)}
            </div>
            <label className="a-champ">Titre<input value={f.titre} onChange={(e) => set({ titre: e.target.value })} placeholder="Ex. : Les bases du tajwid" /></label>
            <label className="a-champ"><LibelleIA libelle="Description" valeur={f.description} onChange={(v) => set({ description: v })} contexte="Présentation d’une formation ou d’un séminaire." /><textarea rows={4} value={f.description} onChange={(e) => set({ description: e.target.value })} /></label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <Vignette f={f.couverture} />
              <div style={{ display: 'grid', gap: 6 }}>
                <BoutonFichier libelle={f.couverture ? 'Remplacer la couverture' : 'Importer une couverture'} accepte="image/*" occupe={envoi === 'couverture'} onFichier={async (x) => { const r = await importer(x, 'couverture'); if (r) { if (f.couverture?.ref.startsWith('sb:') || f.couverture?.ref.startsWith('idb:')) void supprimerFichier(f.couverture.ref); set({ couverture: r }) } }} />
                <span className="discret" style={{ fontSize: 12 }}>Format paysage conseillé (3 × 2).</span>
              </div>
            </div>
          </div>
        </Section>

        <Section titre="Parties" action={<button type="button" className="a-btn-discret a-petit" onClick={() => set({ parties: [...f.parties, { id: nouvelIdFormation('p'), titre: `Partie ${f.parties.length + 1}`, supports: [] }] })}>{IA.plus}Ajouter une partie</button>}>
          <div style={{ display: 'grid', gap: 12 }}>
            {f.parties.map((p, i) => (
              <div key={p.id} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--sable)', background: 'var(--beige-clair)', display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                  <label className="a-champ" style={{ flex: 1 }}>Titre de la partie {i + 1}<input value={p.titre} onChange={(e) => setPartie(p.id, { titre: e.target.value })} /></label>
                  <button type="button" className="pl-nav" aria-label="Monter" onClick={() => deplacer(i, -1)} disabled={i === 0}>↑</button>
                  <button type="button" className="pl-nav" aria-label="Descendre" onClick={() => deplacer(i, 1)} disabled={i === f.parties.length - 1}>↓</button>
                  <button type="button" className="pl-nav" aria-label={`Retirer la partie ${i + 1}`} onClick={() => { if (window.confirm('Retirer cette partie ?')) set({ parties: f.parties.filter((x) => x.id !== p.id) }) }}>×</button>
                </div>
                <label className="a-champ"><LibelleIA libelle="Description (facultative)" valeur={p.description ?? ''} onChange={(v) => setPartie(p.id, { description: v })} contexte="Présentation d’une séance ou d’un chapitre de formation." /><textarea rows={2} value={p.description ?? ''} onChange={(e) => setPartie(p.id, { description: e.target.value })} /></label>
                <div className="a-form">
                  <label className="a-champ">Date<input type="date" value={p.date ?? ''} onChange={(e) => setPartie(p.id, { date: e.target.value || undefined })} /></label>
                  <label className="a-champ">Heure<input type="time" value={p.heure ?? ''} onChange={(e) => setPartie(p.id, { heure: e.target.value || undefined })} /></label>
                  <label className="a-champ">Durée (min)<input type="number" min={15} step={15} value={p.duree ?? ''} onChange={(e) => setPartie(p.id, { duree: Number(e.target.value) || undefined })} /></label>
                </div>
                <label className="a-champ">Lien de connexion en direct (Zoom, Meet…)<input type="url" value={p.lienDirect ?? ''} placeholder="https://zoom.us/j/…" onChange={(e) => setPartie(p.id, { lienDirect: e.target.value || undefined })} /></label>
                <div style={{ display: 'grid', gap: 6 }}>
                  <span className="a-champ">Vidéo ou replay</span>
                  <input aria-label="Lien de la vidéo" type="url" value={p.lienVideo ?? ''} placeholder="Lien YouTube, Vimeo, Google Drive…" onChange={(e) => setPartie(p.id, { lienVideo: e.target.value || undefined })} style={{ height: 40, borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'var(--beige)', padding: '0 10px', font: '15px var(--texte)' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {p.video && <span style={{ fontSize: 13 }}>{p.video.nom} · {tailleLisible(p.video.taille ?? 0)}</span>}
                    <BoutonFichier libelle={p.video ? 'Remplacer la vidéo' : 'Ou importer une vidéo (50 Mo max.)'} accepte="video/*" occupe={envoi === 'video-' + p.id} onFichier={async (x) => { const r = await importer(x, 'video-' + p.id); if (r) { if (p.video) void supprimerFichier(p.video.ref); setPartie(p.id, { video: r }) } }} />
                    {p.video && <button type="button" className="a-btn-discret a-petit" onClick={() => { void supprimerFichier(p.video!.ref); setPartie(p.id, { video: undefined }) }}>Retirer</button>}
                  </div>
                </div>
                <div style={{ display: 'grid', gap: 6 }}>
                  <span className="a-champ">Supports (PDF, images, audios…)</span>
                  {p.supports.map((s) => (
                    <div key={s.ref} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.nom}</span>
                      <button type="button" className="a-btn-discret a-petit" onClick={() => { void supprimerFichier(s.ref); setPartie(p.id, { supports: p.supports.filter((x) => x.ref !== s.ref) }) }}>Retirer</button>
                    </div>
                  ))}
                  <BoutonFichier libelle="Ajouter un support" accepte="application/pdf,image/*,audio/*,.doc,.docx,.ppt,.pptx" occupe={envoi === 'support-' + p.id} onFichier={async (x) => { const r = await importer(x, 'support-' + p.id); if (r) setPartie(p.id, { supports: [...p.supports, r] }) }} />
                </div>
              </div>
            ))}
            {!f.parties.length && <p className="discret" style={{ margin: 0, fontSize: 13.5 }}>Ajoutez les séances ou chapitres de la formation.</p>}
          </div>
        </Section>

        <Section titre="Accès">
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className={'a-filtre' + (f.acces.eleves === 'toutes' ? ' actif' : '')} onClick={() => set({ acces: { ...f.acces, eleves: 'toutes' } })}>Toutes les élèves</button>
              <button type="button" className={'a-filtre' + (f.acces.eleves !== 'toutes' ? ' actif' : '')} onClick={() => set({ acces: { ...f.acces, eleves: [] } })}>Certaines élèves</button>
            </div>
            {f.acces.eleves !== 'toutes' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {listeEleves.map((e) => {
                  const on = choisies.includes(e.id)
                  return <button key={e.id} type="button" aria-pressed={on} className={'a-filtre' + (on ? ' actif' : '')} onClick={() => set({ acces: { ...f.acces, eleves: on ? choisies.filter((x) => x !== e.id) : [...choisies, e.id] } })}>{e.prenom} {e.nom}</button>
                })}
              </div>
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={f.acces.enseignantes} onChange={(e) => set({ acces: { ...f.acces, enseignantes: e.target.checked } })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Ouvrir aussi aux enseignantes</label>
          </div>
        </Section>

        {erreur && <Note ton="alerte">{erreur}</Note>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="a-btn" onClick={() => enregistrer(true)}>{existante?.publiee ? 'Enregistrer' : 'Publier'}</button>
          <button type="button" className="a-btn-contour" onClick={() => enregistrer(false)}>Enregistrer en brouillon</button>
          {existante && <button type="button" className="a-btn-discret" onClick={() => { enregistrerFormation({ ...f, archivee: !f.archivee }); naviguer('/admin/formations') }}>{f.archivee ? 'Désarchiver' : 'Archiver'}</button>}
          {existante && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => {
            if (!window.confirm('Supprimer définitivement cette formation et ses fichiers ?')) return
            ;[f.couverture, ...f.parties.flatMap((p) => [p.video, ...p.supports])].forEach((x) => { if (x && (x.ref.startsWith('sb:') || x.ref.startsWith('idb:'))) void supprimerFichier(x.ref) })
            supprimerFormation(f.id); naviguer('/admin/formations')
          }}>Supprimer</button>}
        </div>
      </div>
    </CadreAdmin>
  )
}
