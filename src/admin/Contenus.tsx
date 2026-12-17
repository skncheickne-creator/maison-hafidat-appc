// Administration › Contenus : liste des ressources publiées, publication et modification.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { dateCourte } from '../programme/moteur'
import { Couverture } from '../ressources/Bibliotheque'
import { enregistrerFichier, proportionsImage, supprimerFichier, tailleLisible, LIMITE_SERVEUR } from '../ressources/fichiers'
import { ELEVES, LIBELLES_TYPE, enregistrerRessource, supprimerRessource, triees, useBibliotheque, type Fichier, type Ressource, type TypeContenu } from '../ressources/store'
import CadreAdmin from './Cadre'
import { MODE_REEL } from '../auth/local'
import GenerateurCouverture, { MODELES, chargerPolices, couvertureAuto, dessiner, modeleDeCategorie, type Modele } from './GenerateurCouverture'
import { LibelleIA } from './AssistantIA'

const petit = { height: 34, padding: '0 12px', borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'transparent', color: 'var(--encre)', fontSize: 12.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' } as const
const destinatairesTexte = (d: Ressource['destinataires']) => d === 'toutes' ? 'Toutes les élèves' : d.length === 1 ? ELEVES.find((e) => e.id === d[0])?.prenom ?? '1 élève' : `${d.length} élèves`

export function ListeContenus() {
  const { ressources } = useBibliotheque()
  const location = useLocation()
  const [message, setMessage] = useState<string | null>((location.state as { message?: string } | null)?.message ?? null)
  const [aSupprimer, setASupprimer] = useState<string | null>(null)
  const [harmoniser, setHarmoniser] = useState(false)
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(null), 5000); return () => clearTimeout(t) }, [message])
  return (
    <CadreAdmin actif="Contenus">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div>
          <p className="discret" style={{ margin: 0, fontSize: 13 }}>Contenus</p>
          <h1 className="titre-page" style={{ fontSize: 38 }}>Bibliothèque des élèves</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {ressources.length > 0 && <button type="button" className="a-btn-contour" onClick={() => setHarmoniser(!harmoniser)}>Harmoniser les couvertures</button>}
          <Link to="/admin/contenus/nouvelle" className="a-btn">Publier une ressource</Link>
        </div>
      </div>
      {harmoniser && <Harmonisation fermer={(m) => { setHarmoniser(false); if (m) setMessage(m) }} />}
      {message && <p role="status" style={{ margin: '18px 0 0', padding: '10px 14px', borderRadius: 10, background: '#E9EDDF', color: '#3F4A26', fontSize: 14 }}>{message}</p>}
      <ul style={{ listStyle: 'none', margin: '24px 0 0', padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
        {triees(ressources).map((r) => (
          <li key={r.id} style={{ display: 'flex', gap: 16, alignItems: 'center', padding: '14px 0', borderBottom: '1px solid var(--sable)', flexWrap: 'wrap' }}>
            <Couverture f={r.couverture} style={{ height: 76, aspectRatio: 'auto', width: Math.round(76 * (r.couverture.ratio ?? 0.75)), flexShrink: 0 }} rayon={5} />
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{r.titre}</p>
              <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>
                {r.categorie} · {LIBELLES_TYPE[r.contenu.type]}{r.contenu.type === 'carrousel' ? ` · ${r.contenu.fichiers.length} images` : ''} · {destinatairesTexte(r.destinataires)} · publiée le {dateCourte(r.publieLe.slice(0, 10))}{r.majLe ? `, modifiée le ${dateCourte(r.majLe.slice(0, 10))}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Link to={`/admin/contenus/${r.id}`} style={petit}>Modifier</Link>
              <Link to={`/eleve/ressources/${r.id}`} style={petit}>Voir côté élève</Link>
              {aSupprimer === r.id
                ? <><button type="button" style={{ ...petit, background: '#B3261E', borderColor: '#B3261E', color: '#fff' }} onClick={() => { supprimerRessource(r.id); setASupprimer(null); setMessage('Ressource supprimée.') }}>Confirmer la suppression</button>
                  <button type="button" style={petit} onClick={() => setASupprimer(null)}>Annuler</button></>
                : <button type="button" style={{ ...petit, color: '#B3261E' }} onClick={() => setASupprimer(r.id)}>Supprimer</button>}
            </div>
          </li>
        ))}
      </ul>
      {ressources.length === 0 && <p className="discret" style={{ marginTop: 20, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Aucune ressource publiée.</p>}
      <p className="discret" style={{ marginTop: 18, fontSize: 12 }}>Opérationnel : couverture, PDF, carrousel d’images, audio, vidéo, titre, description, catégorie, destinataires et notification. À venir : programmation de la publication, archivage et gestion des catégories. {MODE_REEL ? 'Les fichiers sont stockés de façon privée (50 Mo au maximum chacun) ; seules les personnes connectées peuvent les ouvrir.' : 'Démonstration : les fichiers importés restent sur cet appareil. En production, ils seront stockés de façon privée et seules les élèves destinataires pourront les ouvrir.'}</p>
    </CadreAdmin>
  )
}

const ACCEPTE: Record<TypeContenu, string> = { pdf: 'application/pdf', carrousel: 'image/*', video: 'video/*', audio: 'audio/*' }
const LIMITE = MODE_REEL ? LIMITE_SERVEUR : 200 * 1024 * 1024

function ChampFichier({ libelle, accepte, multiple, onFichiers }: { libelle: string; accepte: string; multiple?: boolean; onFichiers: (f: File[]) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className="a-btn-contour" onClick={() => ref.current?.click()}>{libelle}</button>
      <input ref={ref} type="file" accept={accepte} multiple={multiple} hidden onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ''; if (l.length) onFichiers(l) }} />
    </>
  )
}

export function FormulaireContenu() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const { ressources, categories } = useBibliotheque()
  const existante = useMemo(() => ressources.find((r) => r.id === id), [ressources, id])
  const nouvelle = !existante

  const [titre, setTitre] = useState(existante?.titre ?? '')
  const [description, setDescription] = useState(existante?.description ?? '')
  const [categorie, setCategorie] = useState(existante?.categorie ?? categories[0] ?? '')
  const [nouvelleCat, setNouvelleCat] = useState('')
  const [modeCat, setModeCat] = useState<'liste' | 'nouvelle'>(categories.length ? 'liste' : 'nouvelle')
  const [couverture, setCouverture] = useState<Fichier | null>(existante?.couverture ?? null)
  const [originale, setOriginale] = useState<Fichier | undefined>(existante?.couvertureOriginale)
  const [type, setType] = useState<TypeContenu>(existante?.contenu.type ?? 'pdf')
  const [fichiers, setFichiers] = useState<Fichier[]>(existante?.contenu.fichiers ?? [])
  const [toutes, setToutes] = useState(existante ? existante.destinataires === 'toutes' : true)
  const [choisies, setChoisies] = useState<string[]>(existante && existante.destinataires !== 'toutes' ? existante.destinataires : [])
  const [notifier, setNotifier] = useState(nouvelle)
  const [erreurs, setErreurs] = useState<string[]>([])
  const [occupe, setOccupe] = useState(false)
  const [generateur, setGenerateur] = useState(false)
  const crees = useRef<Set<string>>(new Set())

  const importer = async (f: File, image: boolean): Promise<Fichier | null> => {
    if (f.size > LIMITE) { setErreurs([`« ${f.name} » dépasse ${MODE_REEL ? 50 : 200} Mo.`]); return null }
    let ref: string
    try { ref = await enregistrerFichier(f, 'institut') } catch (e) { setErreurs([(e as Error).message]); return null }
    crees.current.add(ref)
    return { ref, nom: f.name, type: f.type, taille: f.size, ...(image ? { ratio: await proportionsImage(f) } : {}) }
  }
  const ajouterContenu = async (liste: File[]) => {
    setOccupe(true)
    const ok = (await Promise.all(liste.map((f) => importer(f, type === 'carrousel')))).filter((x): x is Fichier => !!x)
    setFichiers(type === 'carrousel' ? [...fichiers, ...ok] : ok.slice(0, 1))
    setOccupe(false)
  }
  const deplacer = (k: number, d: number) => { const l = [...fichiers]; const j = k + d; if (j < 0 || j >= l.length) return; [l[k], l[j]] = [l[j], l[k]]; setFichiers(l) }
  const annuler = () => { crees.current.forEach((r) => supprimerFichier(r)); naviguer('/admin/contenus') }

  const publier = async () => {
    const cat = (modeCat === 'nouvelle' ? nouvelleCat : categorie).trim()
    const e: string[] = []
    if (!titre.trim()) e.push('Indiquez un titre.')
    if (!cat) e.push('Choisissez ou créez une catégorie.')
    if (fichiers.length === 0) e.push(type === 'carrousel' ? 'Ajoutez au moins une image au carrousel.' : `Importez le fichier ${LIBELLES_TYPE[type].toLowerCase()}.`)
    if (!toutes && choisies.length === 0) e.push('Choisissez au moins une élève, ou publiez pour toutes.')
    setErreurs(e)
    if (e.length) return
    // Sans couverture importée : couverture aux couleurs de Maison Hafidat, créée automatiquement.
    let couv = couverture
    if (!couv) {
      setOccupe(true)
      try { couv = await importer(await couvertureAuto(titre.trim(), cat), true) } catch { couv = null }
      setOccupe(false)
      if (!couv) { setErreurs(['La couverture n’a pas pu être créée. Réessayez ou importez une image.']); return }
    }
    const maintenant = new Date().toISOString().slice(0, 19)
    const r: Ressource = {
      id: existante?.id ?? titre.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '-' + Date.now().toString(36),
      titre: titre.trim(), description: description.trim(), categorie: cat, couverture: couv, ...(originale && originale.ref !== couv.ref ? { couvertureOriginale: originale } : {}), contenu: { type, fichiers },
      destinataires: toutes ? 'toutes' : choisies, publieLe: existante?.publieLe ?? maintenant, ...(existante ? { majLe: maintenant } : {}),
    }
    enregistrerRessource(r, notifier, nouvelle)
    crees.current.clear()
    naviguer('/admin/contenus', { state: { message: `${nouvelle ? 'Ressource publiée' : 'Modifications enregistrées'}${notifier ? ', notification envoyée aux destinataires' : ''}.` } })
  }

  const bloc = (titreBloc: string, enfants: React.ReactNode, aide?: string) => (
    <section style={{ padding: '18px 0', borderTop: '1px solid var(--sable)' }}>
      <h2 className="titre-section" style={{ fontSize: 21 }}>{titreBloc}</h2>
      {aide && <p className="discret" style={{ margin: '2px 0 0', fontSize: 12.5 }}>{aide}</p>}
      <div style={{ marginTop: 12 }}>{enfants}</div>
    </section>
  )
  const champ = { height: 46, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 12px', font: '16px var(--texte)', color: 'var(--encre)', width: '100%' } as const

  return (
    <CadreAdmin actif="Contenus">
      <Link to="/admin/contenus" style={{ fontSize: 13, color: 'var(--encre-douce)' }}>‹ Contenus</Link>
      <h1 className="titre-page" style={{ fontSize: 36, marginTop: 6 }}>{nouvelle ? 'Publier une ressource' : 'Modifier la ressource'}</h1>

      <div style={{ marginTop: 18, display: 'flex', flexWrap: 'wrap', gap: 36, alignItems: 'flex-start' }}>
        <div style={{ flex: '3 1 420px', minWidth: 0 }}>
          {bloc('Titre et description', <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label className="champ">Titre<input value={titre} maxLength={90} onChange={(e) => setTitre(e.target.value)} placeholder="Les règles du noun sakin" /></label>
            <label className="champ"><LibelleIA libelle="Description" valeur={description} onChange={(v) => setDescription(v.slice(0, 400))} contexte="Description d’une ressource pédagogique (400 caractères au plus)." /><textarea rows={3} value={description} maxLength={400} onChange={(e) => setDescription(e.target.value)} placeholder="Ce que l’élève va trouver dans cette ressource" /></label>
          </div>)}

          {bloc('Couverture', generateur ? (
            <GenerateurCouverture titre={titre} categorie={(modeCat === 'nouvelle' ? nouvelleCat : categorie) || 'Ressource'} fermer={() => setGenerateur(false)}
              utiliser={async (f) => { const x = await importer(f, true); if (x) { setCouverture(x); setGenerateur(false) } }} />
          ) : <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            {couverture && <Couverture f={couverture} style={{ width: 150 }} />}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <ChampFichier libelle={couverture ? 'Remplacer la couverture' : 'Importer une couverture'} accepte="image/*" onFichiers={async ([f]) => { const x = await importer(f, true); if (x) setCouverture(x) }} />
              <button type="button" className="a-btn-contour a-petit" onClick={() => setGenerateur(true)}>{couverture ? 'Créer une nouvelle couverture' : 'Créer une couverture'}</button>
              {originale && couverture?.ref !== originale.ref && <button type="button" className="a-btn-discret a-petit" onClick={() => { setCouverture(originale); setOriginale(undefined) }}>Revenir à l’image d’origine</button>}
              {!couverture && <span className="discret" style={{ fontSize: 12 }}>Sans image importée, une couverture aux couleurs de Maison Hafidat sera créée automatiquement.</span>}
              {couverture && <span className="discret" style={{ fontSize: 12 }}>{couverture.nom}{couverture.ratio ? ` · format ${couverture.ratio > 1.05 ? 'paysage' : couverture.ratio < 0.95 ? 'portrait' : 'carré'}` : ''}</span>}
            </div>
          </div>, 'Elle est affichée entière, dans ses proportions d’origine, sans être recadrée.')}

          {bloc('Catégorie', <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {categories.map((c) => <button key={c} type="button" aria-pressed={modeCat === 'liste' && categorie === c} onClick={() => { setModeCat('liste'); setCategorie(c) }} className={'puce' + (modeCat === 'liste' && categorie === c ? ' active' : '')}>{c}</button>)}
              <button type="button" aria-pressed={modeCat === 'nouvelle'} onClick={() => setModeCat('nouvelle')} className={'puce' + (modeCat === 'nouvelle' ? ' active' : '')} style={{ borderStyle: modeCat === 'nouvelle' ? 'solid' : 'dashed' }}>+ Nouvelle catégorie</button>
            </div>
            {modeCat === 'nouvelle' && <input aria-label="Nom de la nouvelle catégorie" value={nouvelleCat} maxLength={30} onChange={(e) => setNouvelleCat(e.target.value)} placeholder="Par exemple : Sira, Tafsir…" style={{ ...champ, maxWidth: 320 }} />}
          </div>)}

          {bloc('Contenu', <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div role="radiogroup" aria-label="Type de contenu" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(['pdf', 'carrousel', 'video', 'audio'] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={type === t} className={'puce' + (type === t ? ' active' : '')}
                  onClick={() => { if (t === type) return; setType(t); setFichiers([]) }}>{t === 'carrousel' ? 'Carrousel d’images' : LIBELLES_TYPE[t]}</button>
              ))}
            </div>
            {fichiers.length > 0 && type !== 'carrousel' && (
              <p style={{ margin: 0, fontSize: 14 }}>{fichiers[0].nom} <span className="discret">· {tailleLisible(fichiers[0].taille)}</span></p>
            )}
            {type === 'carrousel' && fichiers.length > 0 && (
              <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
                {fichiers.map((f, k) => (
                  <li key={f.ref + k} style={{ flex: '0 0 auto', width: 112 }}>
                    <Couverture f={f} style={{ height: 130, aspectRatio: 'auto', width: 112 }} rayon={6} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: 12 }}>
                      <span className="discret">{k + 1}</span>
                      <span style={{ display: 'flex', gap: 2 }}>
                        <button type="button" aria-label="Avancer" onClick={() => deplacer(k, -1)} disabled={k === 0} style={{ border: 0, background: 'none', padding: 4, opacity: k === 0 ? 0.3 : 1 }}>‹</button>
                        <button type="button" aria-label="Reculer" onClick={() => deplacer(k, 1)} disabled={k === fichiers.length - 1} style={{ border: 0, background: 'none', padding: 4, opacity: k === fichiers.length - 1 ? 0.3 : 1 }}>›</button>
                        <button type="button" aria-label="Retirer l’image" onClick={() => setFichiers(fichiers.filter((_, i) => i !== k))} style={{ border: 0, background: 'none', padding: 4, color: '#B3261E' }}>✕</button>
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <div>
              <ChampFichier accepte={ACCEPTE[type]} multiple={type === 'carrousel'} onFichiers={ajouterContenu}
                libelle={type === 'carrousel' ? (fichiers.length ? 'Ajouter des images' : 'Importer les images') : fichiers.length ? `Remplacer le ${LIBELLES_TYPE[type].toLowerCase()}` : `Importer le ${LIBELLES_TYPE[type].toLowerCase()}`} />
              {occupe && <span className="discret" style={{ marginLeft: 10, fontSize: 12.5 }}>Import en cours…</span>}
            </div>
          </div>, type === 'carrousel' ? 'Les élèves feront défiler les images dans cet ordre, comme sur Instagram.' : type === 'pdf' ? 'Les élèves pourront le lire dans l’application et le télécharger.' : undefined)}

          {bloc('Destinataires', <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14.5 }}><input type="radio" name="dest" checked={toutes} onChange={() => setToutes(true)} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Toutes les élèves</label>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14.5 }}><input type="radio" name="dest" checked={!toutes} onChange={() => setToutes(false)} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Choisir les élèves</label>
            {!toutes && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingLeft: 28 }}>
                {ELEVES.map((e) => {
                  const actif = choisies.includes(e.id)
                  return <button key={e.id} type="button" aria-pressed={actif} onClick={() => setChoisies(actif ? choisies.filter((x) => x !== e.id) : [...choisies, e.id])} className={'puce' + (actif ? ' active' : '')}>{e.prenom}</button>
                })}
              </div>
            )}
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14.5, marginTop: 6 }}>
              <input type="checkbox" checked={notifier} onChange={(e) => setNotifier(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />
              {nouvelle ? 'Envoyer une notification aux destinataires' : 'Prévenir les destinataires de la mise à jour'}
            </label>
          </div>)}

          {erreurs.length > 0 && <div role="alert" style={{ padding: '10px 14px', borderRadius: 10, background: '#F6E1DC', color: '#7A1F17', fontSize: 13.5 }}>{erreurs.map((e) => <p key={e} style={{ margin: '2px 0' }}>{e}</p>)}</div>}
          <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <button type="button" className="a-btn" onClick={publier} disabled={occupe}>{nouvelle ? 'Publier' : 'Enregistrer les modifications'}</button>
            <button type="button" className="a-btn-contour" onClick={annuler}>Annuler</button>
          </div>
        </div>

        <div role="complementary" style={{ flex: '1 1 220px', maxWidth: 280, position: 'sticky', top: 24 }} aria-label="Aperçu côté élève">
          <p className="etiquette">Aperçu dans la bibliothèque</p>
          {couverture ? <Couverture f={couverture} /> : <div style={{ aspectRatio: '3 / 4', borderRadius: 8, border: '1px dashed var(--sable-fonce)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--discret)', fontSize: 12.5 }}>Couverture</div>}
          <p style={{ margin: '8px 0 0', fontFamily: 'var(--titre)', fontSize: 18, fontWeight: 600, lineHeight: 1.12 }}>{titre || 'Titre de la ressource'}</p>
          <p className="discret" style={{ margin: '3px 0 0', fontSize: 11.5 }}>{(modeCat === 'nouvelle' ? nouvelleCat : categorie) || 'Catégorie'} · {type === 'carrousel' ? `Carrousel · ${fichiers.length} image${fichiers.length > 1 ? 's' : ''}` : LIBELLES_TYPE[type]}</p>
        </div>
      </div>
    </CadreAdmin>
  )
}

/* ---------- Harmonisation des couvertures ---------- */

function Apercu({ titre, categorie, modele }: { titre: string; categorie: string; modele: Modele }) {
  const toile = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let fini = false
    chargerPolices().finally(() => {
      const ctx = toile.current?.getContext('2d'); if (!fini && ctx) dessiner(ctx, { modele, titre, sousTitre: categorie, aligne: modele === 'epure' ? 'gauche' : 'centre', taille: 96 })
    })
    return () => { fini = true }
  }, [titre, categorie, modele])
  return <canvas ref={toile} width={900} height={1200} aria-label={`Couverture de ${titre}`} style={{ width: '100%', aspectRatio: '3 / 4', borderRadius: 5, boxShadow: '0 3px 10px rgba(43,26,20,.14)' }} />
}

/** Remplace la couverture de toutes les ressources par une couverture aux couleurs de Maison Hafidat.
 *  Aperçu avant validation ; l'image d'origine est gardée (retour possible ressource par ressource) ; aucune notification. */
function Harmonisation({ fermer }: { fermer: (message?: string) => void }) {
  const { ressources } = useBibliotheque()
  const [choix, setChoix] = useState<'categorie' | Modele>('categorie')
  const [encours, setEncours] = useState('')
  const [erreur, setErreur] = useState('')
  const liste = triees(ressources)
  const modeleDe = (cat: string) => (choix === 'categorie' ? modeleDeCategorie(cat) : choix)
  const appliquer = async () => {
    setErreur('')
    let n = 0
    for (const r of liste) {
      setEncours(`Couverture ${n + 1} sur ${liste.length}…`)
      try {
        const f = await couvertureAuto(r.titre, r.categorie, modeleDe(r.categorie))
        const ref = await enregistrerFichier(f, 'institut')
        // L'image d'origine est gardée ; une couverture harmonisée précédente, devenue inutile, est libérée par l'enregistrement.
        enregistrerRessource({ ...r, couverture: { ref, nom: f.name, type: f.type, taille: f.size, ratio: 0.75 }, couvertureOriginale: r.couvertureOriginale ?? r.couverture }, false, false)
        n++
      } catch (e) { setErreur(`« ${r.titre} » : ${(e as Error).message || 'échec'}. Les autres couvertures sont conservées.`); break }
    }
    setEncours('')
    if (n === liste.length) fermer(`${n} couverture${n > 1 ? 's' : ''} harmonisée${n > 1 ? 's' : ''}. Les images d’origine sont gardées : « Modifier » permet d’y revenir.`)
  }
  return (
    <section aria-label="Harmoniser les couvertures" style={{ marginTop: 18, padding: 16, border: '1px solid var(--sable-fonce)', borderRadius: 12, background: 'var(--beige-clair, #FDF2EA)', display: 'grid', gap: 14 }}>
      <div>
        <h2 className="titre-section" style={{ fontSize: 21, margin: 0 }}>Harmoniser les couvertures</h2>
        <p className="discret" style={{ margin: '4px 0 0', fontSize: 13.5 }}>Chaque ressource reçoit une couverture aux couleurs de Maison Hafidat, avec son titre et sa catégorie. Les images actuelles sont gardées, et aucune notification n’est envoyée.</p>
      </div>
      <div role="radiogroup" aria-label="Modèle" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {([['categorie', 'Un modèle par catégorie'], ...MODELES] as [typeof choix, string][]).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={choix === k} className={'a-filtre' + (choix === k ? ' actif' : '')} onClick={() => setChoix(k)}>{l}</button>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 12 }}>
        {liste.map((r) => <Apercu key={r.id} titre={r.titre} categorie={r.categorie} modele={modeleDe(r.categorie)} />)}
      </div>
      {erreur && <p role="alert" style={{ margin: 0, fontSize: 13.5, color: '#8A2A22' }}>{erreur}</p>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="a-btn" disabled={!!encours} onClick={appliquer}>{encours || `Appliquer aux ${liste.length} ressources`}</button>
        <button type="button" className="a-btn-discret" disabled={!!encours} onClick={() => fermer()}>Annuler</button>
      </div>
    </section>
  )
}
