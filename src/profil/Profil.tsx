// Espace personnel de l'élève : profil, abonnement (consultation), vie à l'institut, paramètres.

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AvatarFemme, { avatars } from '../commun/AvatarFemme'
import AvatarPerso, { preparerPhoto } from '../commun/AvatarPerso'
import { Retour } from '../commun/Icones'
import { useMessagerie } from '../commun/messagerieStore'
import { annuaireEleve, contactsDeDepartEleve } from '../donnees/annuaire'
import { conversationsEleve } from '../donnees/messagerie'
import { aujourdhuiIso, dateCourte, MOIS } from '../programme/moteur'
import { enregistrerFichier, supprimerFichier, tailleLisible, useUrl } from '../ressources/fichiers'
import { useCalendrierPour } from '../admin/store'
import { documentsEleve, useEquipe } from './equipe'
import { CALENDRIER, TYPES_EVENEMENT, majNotifications, carteDe, majProfil, useCartes, useProfils, VISIBILITES, type Champ, type CleAvatar, type ProfilEleve, type Visibilite } from './store'
import { moiId } from '../auth/session'

const LecteurPdf = lazy(() => import('../ressources/LecteurPdf'))
const moiDossier = () => moiId('maryam')
const FOND_DOUX = '#F6E3C8'
export const boutonRect = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, padding: '0 18px', borderRadius: 8, border: 0, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 14, fontWeight: 700, textDecoration: 'none' } as const
export const boutonContour = { ...boutonRect, background: 'transparent', color: 'var(--bordeaux)', border: '1px solid var(--bordeaux)' } as const
export const titreRubrique = { fontFamily: 'var(--titre)', fontWeight: 600, fontSize: 22, lineHeight: 1.15, margin: 0, color: 'var(--encre)' } as const
export const libelle = { margin: 0, fontSize: 12.5, color: 'var(--discret)' } as const

/* ---------- Icônes fines ---------- */
const t = { width: 21, height: 21, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
export const Ic = {
  contrat: <svg {...t}><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5M10 15.5h5" /></svg>,
  calendrier: <svg {...t}><rect x="4" y="5.5" width="16" height="15" rx="2" /><path d="M8 3.5v4M16 3.5v4M4 10h16" /></svg>,
  cloche: <svg {...t}><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>,
  avatar: <svg {...t}><circle cx="12" cy="9" r="3.5" /><path d="M5 20c1.2-3.6 3.9-5.5 7-5.5s5.8 1.9 7 5.5" /></svg>,
  cadenas: <svg {...t}><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>,
  message: <svg {...t}><path d="M4 6h16v11H9l-4 3.5V6z" /></svg>,
  fleche: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>,
}

export function Ligne({ vers, onClick, icone, titre, detail }: { vers?: string; onClick?: () => void; icone: React.ReactNode; titre: string; detail?: React.ReactNode }) {
  const contenu = (
    <>
      <span style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bordeaux)', flexShrink: 0 }}>{icone}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700, color: 'var(--encre)' }}>{titre}</span>
        {detail && <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{detail}</span>}
      </span>
      <span style={{ color: 'var(--discret)' }}>{Ic.fleche}</span>
    </>
  )
  const style = { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', width: '100%', textDecoration: 'none', border: 0, background: 'none', textAlign: 'left' as const }
  return <li style={{ borderBottom: '1px solid var(--sable)' }}>{vers ? <Link to={vers} style={style}>{contenu}</Link> : <button type="button" onClick={onClick} style={style}>{contenu}</button>}</li>
}

export const Rubrique = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <section style={{ marginTop: 36 }}>
    <h2 style={titreRubrique}>{titre}</h2>
    <div style={{ marginTop: 10 }}>{children}</div>
  </section>
)

function useContacter() {
  const naviguer = useNavigate()
  const { discussionAvec } = useMessagerie('eleve', conversationsEleve, contactsDeDepartEleve)
  return {
    administration: () => naviguer(`/eleve/messages/${discussionAvec(annuaireEleve.find((c) => c.id === 'direction')!)}`),
    eleve: (p: { id: string; prenom: string; avatar: CleAvatar }) => naviguer(`/eleve/messages/${discussionAvec({ id: p.id, prenom: p.prenom, nom: p.prenom, role: 'Mon binôme', avatar: avatars[p.avatar] })}`),
  }
}

/* ---------- Page principale ---------- */

export function Profil() {
  const { eleves, abonnements } = useProfils()
  const [params] = useSearchParams()
  const moi = eleves[moiDossier()]
  const ab = abonnements[moiDossier()]
  const cartesBinome = useCartes()
  const binome = params.get('binome') === 'aucun' ? null : carteDe(moi.binome, eleves, cartesBinome)
  const contacter = useContacter()
  const calendrier = useCalendrierPour('eleves')
  const { documents } = useEquipe()
  const nbDocs = documentsEleve(documents, moiDossier()).length
  const prochain = calendrier.find((e) => (e.fin ?? e.debut) >= aujourdhuiIso())
  const statutCouleur = ab?.statut === 'À jour' ? '#4F5E2E' : ab?.statut === 'En attente' ? '#8A5A3C' : '#B3261E'

  return (
    <div className="ecran profil-grille">
      <header style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <AvatarPerso p={moi} taille={72} />
        <div style={{ minWidth: 0 }}>
          <h1 className="titre-page" style={{ fontSize: 30 }}>{moi.prenom} {moi.nom}</h1>
          <p className="discret" style={{ margin: '3px 0 0', fontSize: 13.5 }}>Élève de {moi.enseignante}</p>
          <Link to="/eleve/profil/modifier" style={{ display: 'inline-block', marginTop: 6, fontSize: 13, color: 'var(--bordeaux)' }}>Modifier mon profil</Link>
        </div>
      </header>

      {ab && (
        <section aria-label="Mon abonnement" style={{ marginTop: 30, padding: '18px 20px 20px', borderRadius: 14, background: FOND_DOUX }}>
          <h2 style={titreRubrique}>Mon abonnement</h2>
          <div style={{ marginTop: 14, display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: 'var(--titre)', fontSize: 32, fontWeight: 600, lineHeight: 1, color: 'var(--bordeaux)' }}>{ab.formule}</span>
            <span style={{ fontSize: 14 }}>{ab.seances} séance{ab.seances > 1 ? 's' : ''} par semaine</span>
          </div>
          <dl style={{ margin: '16px 0 0', display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 10, columnGap: 12, fontSize: 14 }}>
            <dt className="discret">Paiement</dt><dd style={{ margin: 0, textAlign: 'right' }}>{ab.periodicite}</dd>
            <dt className="discret">Prochain renouvellement</dt><dd style={{ margin: 0, textAlign: 'right' }}>{dateCourte(ab.renouvellement)} {ab.renouvellement.slice(0, 4)}</dd>
            <dt className="discret">Statut du paiement</dt><dd style={{ margin: 0, textAlign: 'right', fontWeight: 700, color: statutCouleur }}>{ab.statut}</dd>
          </dl>
          <p className="discret" style={{ margin: '14px 0 0', fontSize: 12 }}>Ces informations sont tenues à jour par l’administration de Maison Hafidat.</p>
        </section>
      )}

      <Rubrique titre="Ma vie à l’institut">
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {binome ? (
            <Ligne vers="/eleve/profil/binome" icone={<AvatarFemme style={avatars[binome.avatar]} taille={36} label="" />} titre="Mon binôme" detail={binome.prenom} />
          ) : (
            <li style={{ borderBottom: '1px solid var(--sable)', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0' }}>
              <span style={{ width: 36, height: 36, borderRadius: 18, border: '1px dashed var(--sable-fonce)', flexShrink: 0 }} />
              <span><span style={{ display: 'block', fontSize: 15.5, fontWeight: 700 }}>Mon binôme</span><span className="discret" style={{ fontSize: 13 }}>Aucun binôme attribué</span></span>
            </li>
          )}
          <Ligne vers="/eleve/profil/reglement" icone={Ic.contrat} titre="Règlement intérieur" detail="Les engagements des élèves de Maison Hafidat" />
          <Ligne vers="/eleve/profil/documents" icone={Ic.contrat} titre="Contrat et engagement" detail={`${nbDocs} document${nbDocs > 1 ? 's' : ''} à consulter`} />
          <Ligne vers="/eleve/profil/calendrier" icone={Ic.calendrier} titre="Calendrier de l’institut" detail={prochain ? `Prochain : ${prochain.titre}, ${dateCourte(prochain.debut)}` : undefined} />
        </ul>
      </Rubrique>

      <Rubrique titre="Mes paramètres">
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          <Ligne vers="/eleve/profil/notifications" icone={Ic.cloche} titre="Notifications" />
          <Ligne vers="/eleve/profil/mot-de-passe" icone={Ic.cadenas} titre="Modifier mon mot de passe" />
          <Ligne onClick={contacter.administration} icone={Ic.message} titre="Contacter l’administration" />
          <Ligne vers="/eleve/profil/guide" icone={IcGuide} titre="Guide d’utilisation" />
        </ul>
      </Rubrique>

      <p style={{ marginTop: 34, textAlign: 'center' }}>
        <Link to="/?deconnexion=1" style={{ fontSize: 13.5, color: 'var(--discret)' }}>Se déconnecter</Link>
      </p>
    </div>
  )
}

const IcGuide = <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6z" /><path d="M12 6v14.5" /></svg>

/* ---------- Sous-pages ---------- */

export { IcGuide }
export const EnTete = ({ titre, retour = '/eleve/profil', rubrique }: { titre: string; retour?: string; rubrique?: string }) => (
  <>
    <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <Link to={retour} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
      <p className="discret" style={{ margin: 0, fontSize: 13 }}>{rubrique ?? (retour.includes('/profil') ? 'Profil' : 'Retour')}</p>
    </header>
    <h1 className="titre-page" style={{ fontSize: 30 }}>{titre}</h1>
  </>
)

export function Interrupteur({ actif, onChange, libelle: l }: { actif: boolean; onChange: (v: boolean) => void; libelle: string }) {
  return (
    <button type="button" role="switch" aria-checked={actif} aria-label={l} onClick={() => onChange(!actif)} style={{ border: 0, background: 'none', padding: 4, flexShrink: 0 }}>
      <span aria-hidden="true" style={{ display: 'block', width: 42, height: 24, borderRadius: 12, background: actif ? 'var(--bordeaux)' : '#E2CDB0', position: 'relative', transition: 'background 200ms' }}>
        <span style={{ position: 'absolute', top: 3, left: actif ? 21 : 3, width: 18, height: 18, borderRadius: 9, background: '#FFF8EE', transition: 'left 200ms' }} />
      </span>
    </button>
  )
}

export const champ = { width: '100%', borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '11px 12px', font: '16px/1.45 var(--texte)', color: 'var(--encre)' } as const
export const FUSEAUX = ['Europe/Paris (UTC+1)', 'Europe/Brussels (UTC+1)', 'Europe/London (UTC+0)', 'Africa/Dakar (UTC+0)', 'Africa/Casablanca (UTC+1)', 'Africa/Algiers (UTC+1)', 'America/Montreal (UTC−5)', 'Asia/Dubai (UTC+4)']

const IcVisibilite = ({ prive }: { prive: boolean }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {prive ? <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></> : <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.6" /></>}
  </svg>
)

function ChoixVisibilite({ valeur, libelle: l, onChange }: { valeur: Visibilite; libelle: string; onChange: (v: Visibilite) => void }) {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 0', fontSize: 12.5, color: valeur === 'prive' ? 'var(--discret)' : 'var(--bordeaux)', flexShrink: 0 }}>
      <IcVisibilite prive={valeur === 'prive'} />
      <span aria-hidden="true">{VISIBILITES[valeur]}</span>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      <select aria-label={`Visibilité : ${l}`} value={valeur} onChange={(e) => onChange(e.target.value as Visibilite)}
        style={{ position: 'absolute', inset: 0, width: '100%', opacity: 0, cursor: 'pointer', font: '16px var(--texte)' }}>
        {(Object.keys(VISIBILITES) as Visibilite[]).map((v) => <option key={v} value={v}>{VISIBILITES[v]}</option>)}
      </select>
    </span>
  )
}

export function ModifierProfil() {
  const { eleves } = useProfils()
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const moi = eleves[moiDossier()]
  const [p, setP] = useState<ProfilEleve>(moi)
  const [photo, setPhoto] = useState<string | undefined>(moi.photo) // photo disponible, même si un avatar est choisi
  const [erreur, setErreur] = useState<string | null>(null)
  const importees = useRef<string[]>([])
  const fichier = useRef<HTMLInputElement>(null)
  useEffect(() => { if (params.get('section') === 'avatar') document.getElementById('avatar')?.scrollIntoView({ block: 'start' }) }, [params])
  const champs: [Champ, string][] = [['presentation', 'Courte présentation'], ['objectifs', 'Mes objectifs'], ['ville', 'Lieu de résidence'], ['fuseau', 'Fuseau horaire'], ['disponibilites', 'Disponibilités']]

  const importer = async (f: File) => {
    if (!f.type.startsWith('image/')) return setErreur('Choisis une image.')
    if (f.size > 15 * 1024 * 1024) return setErreur('La photo dépasse 15 Mo.')
    try {
      const ref = await enregistrerFichier(await preparerPhoto(f), `photo-eleve/${moiDossier()}`)
      importees.current.push(ref)
      setErreur(null); setPhoto(ref); setP((x) => ({ ...x, photo: ref }))
    } catch (e) { setErreur((e as Error).message?.startsWith('L’envoi') ? (e as Error).message : 'Cette image n’a pas pu être ouverte.') }
  }
  const enregistrer = () => {
    const garder = p.photo
    // Fichiers qui ne servent plus : ancienne photo remplacée ou supprimée, essais non retenus.
    ;[moi.photo, ...importees.current].forEach((r) => { if (r && r !== garder) supprimerFichier(r) })
    majProfil(moiDossier(), { avatar: p.avatar, photo: garder, ville: p.ville, fuseau: p.fuseau, disponibilites: p.disponibilites, presentation: p.presentation, objectifs: p.objectifs, visibilite: p.visibilite })
    naviguer('/eleve/profil')
  }
  const rond = (actif: boolean) => ({ border: 0, background: 'none', padding: 3, borderRadius: '50%', boxShadow: actif ? '0 0 0 2px var(--bordeaux)' : 'none', transition: 'box-shadow 160ms' }) as const
  const lienDiscret = { border: 0, background: 'none', padding: '6px 0', font: '13px var(--texte)', color: 'var(--bordeaux)', cursor: 'pointer' } as const

  return (
    <div className="ecran ecran-etroit modifier-profil">
      <EnTete titre="Mon profil" />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Ton prénom, ton nom et ton enseignante sont gérés par l’administration.</p>

      <section id="avatar" style={{ marginTop: 26, scrollMarginTop: 20 }}>
        <h2 style={titreRubrique}>Mon avatar</h2>
        <div role="radiogroup" aria-label="Avatar" style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', gap: 6 }}>
          {photo ? (
            <button type="button" role="radio" aria-checked={p.photo === photo} aria-label="Ma photo" onClick={() => setP({ ...p, photo })} style={rond(p.photo === photo)}>
              <AvatarPerso p={{ avatar: p.avatar, photo, prenom: p.prenom }} taille={54} label="" />
            </button>
          ) : (
            <button type="button" aria-label="Importer une photo" onClick={() => fichier.current?.click()} style={{ ...rond(false), padding: 3 }}>
              <span style={{ width: 54, height: 54, borderRadius: '50%', border: '1px dashed var(--sable-fonce)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bordeaux)' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3V19H4z" /><circle cx="12" cy="13.2" r="3.3" /></svg>
              </span>
            </button>
          )}
          {(Object.keys(avatars) as CleAvatar[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={!p.photo && p.avatar === k} aria-label={`Avatar ${k}`} onClick={() => setP({ ...p, avatar: k, photo: undefined })} style={rond(!p.photo && p.avatar === k)}>
              <AvatarFemme style={avatars[k]} taille={54} label="" />
            </button>
          ))}
        </div>
        <div style={{ marginTop: 6, display: 'flex', gap: 16 }}>
          <button type="button" style={lienDiscret} onClick={() => fichier.current?.click()}>{photo ? 'Changer la photo' : 'Importer une photo'}</button>
          {photo && <button type="button" style={{ ...lienDiscret, color: 'var(--discret)' }} onClick={() => { setPhoto(undefined); setP({ ...p, photo: undefined }) }}>Supprimer la photo</button>}
        </div>
        <input ref={fichier} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importer(f) }} />
        {erreur && <p role="alert" style={{ margin: '4px 0 0', fontSize: 13, color: '#B3261E' }}>{erreur}</p>}
      </section>

      <section style={{ marginTop: 30 }}>
        <h2 style={titreRubrique}>À propos de moi</h2>
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {champs.map(([c, l]) => (
            <div key={c}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <label htmlFor={'champ-' + c} style={{ fontSize: 14, fontWeight: 700 }}>{l}</label>
                <ChoixVisibilite valeur={p.visibilite[c] ?? 'prive'} libelle={l} onChange={(v) => setP({ ...p, visibilite: { ...p.visibilite, [c]: v } })} />
              </div>
              {c === 'fuseau' ? (
                <select id={'champ-' + c} value={p.fuseau} onChange={(e) => setP({ ...p, fuseau: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                  {[...new Set([p.fuseau, ...FUSEAUX])].filter(Boolean).map((f) => <option key={f}>{f}</option>)}
                </select>
              ) : c === 'presentation' || c === 'disponibilites' || c === 'objectifs' ? (
                <textarea id={'champ-' + c} rows={c === 'disponibilites' ? 2 : 3} maxLength={280} value={p[c] ?? ''} placeholder={c === 'objectifs' ? 'Par exemple : terminer le juz Amma avant l’été, consolider la révision…' : c === 'disponibilites' ? 'Par exemple : le mardi soir et le samedi matin' : undefined} onChange={(e) => setP({ ...p, [c]: e.target.value })} style={{ ...champ, marginTop: 4, resize: 'vertical' }} />
              ) : (
                <input id={'champ-' + c} value={p[c] ?? ''} maxLength={60} onChange={(e) => setP({ ...p, [c]: e.target.value })} style={{ ...champ, marginTop: 4 }} />
              )}
            </div>
          ))}
        </div>
      </section>

      <button type="button" style={{ ...boutonRect, width: '100%', height: 48, marginTop: 28 }} onClick={enregistrer}>Enregistrer</button>
    </div>
  )
}

export function PageBinome() {
  const { eleves } = useProfils()
  const contacter = useContacter()
  const cartes = useCartes()
  const id = eleves[moiDossier()]?.binome
  const b = carteDe(id, eleves, cartes)
  if (!b) return <div className="ecran ecran-etroit"><EnTete titre="Mon binôme" /><p className="discret" style={{ marginTop: 16, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>{id ? 'Ton binôme n’a pas encore ouvert son application : sa présentation apparaîtra ici dès sa première connexion.' : 'Aucun binôme attribué.'}</p></div>
  const infos: [string, string | undefined][] = [['Ses objectifs', b.objectifs], ['Disponibilités', b.disponibilites], ['Lieu de résidence', b.ville], ['Fuseau horaire', b.fuseau]]
  return (
    <div className="ecran ecran-etroit">
      <EnTete titre="Mon binôme" />
      <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
        <AvatarFemme style={avatars[b.avatar]} taille={80} label={`Avatar de ${b.prenom}`} />
        <div>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, lineHeight: 1.1 }}>{b.prenom}</p>
          <p className="discret" style={{ margin: '3px 0 0', fontSize: 13 }}>Ton binôme à Maison Hafidat</p>
        </div>
      </div>
      {b.presentation && <p style={{ margin: '22px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18, lineHeight: 1.5, color: 'var(--encre-douce)' }}>«{' '}{b.presentation}{' '}»</p>}
      <dl style={{ margin: '22px 0 0' }}>
        {infos.filter(([, v]) => v).map(([l, v]) => (
          <div key={l} style={{ padding: '12px 0', borderBottom: '1px solid var(--sable)' }}>
            <dt style={libelle}>{l}</dt><dd style={{ margin: '2px 0 0', fontSize: 15.5 }}>{v}</dd>
          </div>
        ))}
      </dl>
      <button type="button" style={{ ...boutonRect, marginTop: 24 }} onClick={() => contacter.eleve(b)}>{Ic.message} Envoyer un message</button>
      <p className="discret" style={{ margin: '16px 0 0', fontSize: 12 }}>{infos.some(([, v]) => v) || b.presentation ? `${b.prenom} a choisi de partager ces informations avec toi.` : `${b.prenom} n’a encore rien partagé avec toi.`} Tu peux régler ce que tu partages dans « Modifier mon profil ».</p>
    </div>
  )
}

/** Lien de téléchargement d'un fichier (adresse publique ou fichier importé sur l'appareil). */
function LienTelechargement({ ref_, nom, style, children }: { ref_: string; nom: string; style: React.CSSProperties; children: React.ReactNode }) {
  const url = useUrl(ref_)
  return url ? <a href={url} download={nom} style={style}>{children}</a> : null
}

export function PageDocuments() {
  const [ouvert, setOuvert] = useState<string | null>(null)
  const { documents } = useEquipe()
  const docs = documentsEleve(documents, moiDossier()).map((d) => ({ id: d.id, titre: d.titre, detail: `Mis à jour le ${dateCourte(d.majLe)} ${d.majLe.slice(0, 4)}`, fichier: d.ref, nom: d.nom, taille: d.taille ?? 0 }))
  return (
    <div className="ecran ecran-etroit">
      <EnTete titre="Contrat et engagement" />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Tes documents d’inscription à Maison Hafidat.</p>
      <ul style={{ listStyle: 'none', margin: '18px 0 0', padding: 0 }}>
        {docs.map((d) => (
          <li key={d.id} style={{ padding: '16px 0', borderBottom: '1px solid var(--sable)' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ color: 'var(--bordeaux)', marginTop: 2 }}>{Ic.contrat}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 15.5, fontWeight: 700 }}>{d.titre}</p>
                <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>{d.detail} · PDF · {tailleLisible(d.taille)}</p>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" style={{ ...boutonContour, height: 38, fontSize: 13 }} aria-expanded={ouvert === d.id} onClick={() => setOuvert(ouvert === d.id ? null : d.id)}>{ouvert === d.id ? 'Fermer' : 'Consulter'}</button>
                  <LienTelechargement ref_={d.fichier} nom={d.nom} style={{ ...boutonRect, height: 38, fontSize: 13 }}>Télécharger</LienTelechargement>
                </div>
              </div>
            </div>
            {ouvert === d.id && (
              <div style={{ marginTop: 14 }}>
                <Suspense fallback={<p className="discret" style={{ fontSize: 13 }}>Ouverture du document…</p>}>
                  <LecteurPdf fichier={{ ref: d.fichier, nom: d.nom, type: 'application/pdf', taille: d.taille }} />
                </Suspense>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PageCalendrier({ evenements, types = TYPES_EVENEMENT, retour = '/eleve/profil', intro = 'Vacances, séminaires, évaluations et grands rendez-vous de l’année.' }: { evenements?: typeof CALENDRIER; types?: Record<string, { nom: string; couleur: string }>; retour?: string; intro?: string } = {}) {
  const calendrierEleves = useCalendrierPour('eleves')
  evenements = evenements ?? calendrierEleves
  const auj = aujourdhuiIso()
  const mois = [...new Set(evenements.map((e) => e.debut.slice(0, 7)))]
  const periode = (e: (typeof evenements)[number]) => {
    const a = new Date(e.debut + 'T12:00'), b = e.fin ? new Date(e.fin + 'T12:00') : null
    if (!b) return { haut: String(a.getDate()), bas: MOIS[a.getMonth()].slice(0, 4) + '.' }
    return { haut: `${a.getDate()}–${b.getDate()}`, bas: a.getMonth() === b.getMonth() ? MOIS[a.getMonth()].slice(0, 4) + '.' : `${MOIS[a.getMonth()].slice(0, 3)}.–${MOIS[b.getMonth()].slice(0, 3)}.` }
  }
  return (
    <div className="ecran ecran-etroit">
      <EnTete titre="Calendrier de l’institut" retour={retour} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>{intro}</p>
      {mois.map((m) => {
        const d = new Date(m + '-01T12:00')
        return (
          <section key={m} style={{ marginTop: 28 }}>
            <h2 style={{ ...titreRubrique, fontSize: 20 }}>{MOIS[d.getMonth()].charAt(0).toUpperCase() + MOIS[d.getMonth()].slice(1)} {d.getFullYear()}</h2>
            <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
              {evenements.filter((e) => e.debut.startsWith(m)).map((e) => {
                const passe = (e.fin ?? e.debut) < auj
                const p = periode(e)
                const ty = types[e.type]
                return (
                  <li key={e.debut + e.titre} style={{ display: 'flex', gap: 14, padding: '12px 0', borderBottom: '1px solid var(--sable)', opacity: passe ? 0.5 : 1 }}>
                    <span style={{ width: 54, flexShrink: 0, textAlign: 'center' }}>
                      <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: p.haut.length > 3 ? 19 : 24, fontWeight: 600, lineHeight: 1.1 }}>{p.haut}</span>
                      <span className="discret" style={{ display: 'block', fontSize: 11 }}>{p.bas}</span>
                    </span>
                    <span style={{ flex: 1, minWidth: 0, borderLeft: `2px solid ${ty.couleur}`, paddingLeft: 12 }}>
                      <span style={{ display: 'block', fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700, color: ty.couleur }}>{ty.nom}</span>
                      <span style={{ display: 'block', marginTop: 2, fontSize: 15, fontWeight: 700 }}>{e.titre}</span>
                      {e.detail && <span className="discret" style={{ display: 'block', marginTop: 2, fontSize: 13 }}>{e.detail}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export function PageNotifications() {
  const { notifications } = useProfils()
  const lignes: [string, string, string][] = [
    ['fiches', 'Fiches de suivi', 'Quand ton enseignante publie ta fiche après un cours'],
    ['messages', 'Messages', 'Quand tu reçois un nouveau message'],
    ['ressources', 'Nouvelles ressources', 'Quand une ressource est publiée pour toi'],
    ['rappels', 'Rappel du suivi quotidien', 'Un rappel le soir si ton suivi n’est pas renseigné'],
    ['institut', 'Annonces de l’institut', 'Vacances, séminaires et événements'],
  ]
  return (
    <div className="ecran ecran-etroit">
      <EnTete titre="Notifications" />
      <ul style={{ listStyle: 'none', margin: '18px 0 0', padding: 0 }}>
        {lignes.map(([k, l, d]) => (
          <li key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: '1px solid var(--sable)' }}>
            <span style={{ flex: 1 }}><span style={{ display: 'block', fontSize: 15.5, fontWeight: 700 }}>{l}</span><span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{d}</span></span>
            <Interrupteur actif={notifications[k] !== false} libelle={l} onChange={(v) => majNotifications({ ...notifications, [k]: v })} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PageMotDePasse({ retour = '/eleve/profil' }: { retour?: string } = {}) {
  const [a, setA] = useState(''), [n, setN] = useState(''), [c, setC] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null)
  const valider = () => {
    if (!a || !n) return setMsg({ ok: false, texte: 'Renseigne ton mot de passe actuel et le nouveau.' })
    if (n.length < 8) return setMsg({ ok: false, texte: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' })
    if (n !== c) return setMsg({ ok: false, texte: 'Les deux nouveaux mots de passe ne correspondent pas.' })
    setA(''); setN(''); setC('')
    setMsg({ ok: true, texte: 'Démonstration : le mot de passe sera réellement modifié lorsque les comptes seront en service.' })
  }
  return (
    <div className="ecran ecran-etroit">
      <EnTete titre="Mot de passe" retour={retour} />
      <form onSubmit={(e) => { e.preventDefault(); valider() }} style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <label className="champ">Mot de passe actuel<input type="password" autoComplete="current-password" value={a} onChange={(e) => setA(e.target.value)} /></label>
        <label className="champ">Nouveau mot de passe<input type="password" autoComplete="new-password" value={n} onChange={(e) => setN(e.target.value)} /></label>
        <label className="champ">Confirmer le nouveau mot de passe<input type="password" autoComplete="new-password" value={c} onChange={(e) => setC(e.target.value)} /></label>
        {msg && <p role="status" style={{ margin: 0, fontSize: 13.5, color: msg.ok ? '#3F4A26' : '#B3261E' }}>{msg.texte}</p>}
        <button type="submit" style={{ ...boutonRect, width: '100%', height: 48, marginTop: 6 }}>Enregistrer</button>
      </form>
    </div>
  )
}
