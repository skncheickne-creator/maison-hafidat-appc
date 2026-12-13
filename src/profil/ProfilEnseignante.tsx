// Profil de l'enseignante : même présentation que le profil élève.
// Mon profil · Mon espace professionnel (contrat, règlement, calendrier) · Mes paramètres.

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AvatarFemme, { avatars } from '../commun/AvatarFemme'
import { useMessagerie } from '../commun/messagerieStore'
import { annuaireEquipe, contactsDeDepart } from '../donnees/annuaire'
import { conversationsEnseignante } from '../donnees/messagerie'
import { aujourdhuiIso, dateCourte } from '../programme/moteur'
import { enregistrerFichier, proportionsImage, tailleLisible, useUrl } from '../ressources/fichiers'
import { CALENDRIER_EQUIPE, documentsPour, majEnseignante, majNotificationsEquipe, useEquipe, type DocumentPro, type ProfilEnseignante, type TypeDocument } from './equipe'
import { EnTete, Ic, Interrupteur, Ligne, PageCalendrier, PageMotDePasse, Rubrique, boutonContour, boutonRect, champ } from './Profil'
import type { CleAvatar } from './store'

const LecteurPdf = lazy(() => import('../ressources/LecteurPdf'))
const MOI = 'amina'
const BASE = '/enseignante/profil'
const titreRubrique = { fontFamily: 'var(--titre)', fontWeight: 600, fontSize: 22, lineHeight: 1.15, margin: 0, color: 'var(--encre)' } as const
const t = { width: 21, height: 21, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const IcRegle = <svg {...t}><path d="M6 4h12v16H6z" /><path d="M9 8h6M9 11.5h6M9 15h4" /></svg>
const IcCrayon = <svg {...t}><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>

/** Avatar illustré ou photo importée. */
export function AvatarPerso({ p, taille }: { p: Pick<ProfilEnseignante, 'avatar' | 'photo' | 'prenom'>; taille: number }) {
  const url = useUrl(p.photo)
  if (p.photo && url) return <img src={url} alt={`Photo de ${p.prenom}`} width={taille} height={taille} style={{ width: taille, height: taille, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
  return <AvatarFemme style={avatars[p.avatar]} taille={taille} label={`Avatar de ${p.prenom}`} />
}

function useContacterDirection() {
  const naviguer = useNavigate()
  const { discussionAvec } = useMessagerie('enseignante', conversationsEnseignante, contactsDeDepart)
  return () => naviguer(`/enseignante/messages/${discussionAvec(annuaireEquipe.find((c) => c.id === 'direction')!)}`)
}

export function ProfilEnseignantePage() {
  const { enseignantes, documents } = useEquipe()
  const moi = enseignantes[MOI]
  const contacter = useContacterDirection()
  const contrats = documentsPour(documents, MOI, 'contrat').length + documentsPour(documents, MOI, 'document').length
  const prochain = CALENDRIER_EQUIPE.find((e) => (e.fin ?? e.debut) >= aujourdhuiIso())
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <AvatarPerso p={moi} taille={72} />
        <div style={{ minWidth: 0 }}>
          <h1 className="titre-page" style={{ fontSize: 30 }}>{moi.prenom} {moi.nom}</h1>
          <p className="discret" style={{ margin: '3px 0 0', fontSize: 13.5 }}>{moi.fonction} · Maison Hafidat</p>
          <Link to={`${BASE}/modifier`} style={{ display: 'inline-block', marginTop: 6, fontSize: 13, color: 'var(--bordeaux)' }}>Modifier mon profil</Link>
        </div>
      </header>

      <Rubrique titre="Mon espace professionnel">
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          <Ligne vers={`${BASE}/contrat`} icone={Ic.contrat} titre="Mon contrat de travail" detail={`${contrats} document${contrats > 1 ? 's' : ''} confidentiel${contrats > 1 ? 's' : ''}`} />
          <Ligne vers={`${BASE}/reglement`} icone={IcRegle} titre="Règlement intérieur" detail="Règles, obligations et engagements" />
          <Ligne vers={`${BASE}/calendrier`} icone={Ic.calendrier} titre="Calendrier de l’institut" detail={prochain ? `Prochain : ${prochain.titre}, ${dateCourte(prochain.debut)}` : undefined} />
        </ul>
      </Rubrique>

      <Rubrique titre="Mes paramètres">
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          <Ligne vers={`${BASE}/notifications`} icone={Ic.cloche} titre="Notifications" />
          <Ligne vers={`${BASE}/modifier`} icone={IcCrayon} titre="Modifier mon profil" />
          <Ligne vers={`${BASE}/modifier?section=avatar`} icone={Ic.avatar} titre="Choisir mon avatar" />
          <Ligne vers={`${BASE}/mot-de-passe`} icone={Ic.cadenas} titre="Modifier mon mot de passe" />
          <Ligne onClick={contacter} icone={Ic.message} titre="Contacter la direction" />
        </ul>
      </Rubrique>

      <p style={{ marginTop: 34, textAlign: 'center' }}><Link to="/" style={{ fontSize: 13.5, color: 'var(--discret)' }}>Se déconnecter</Link></p>
    </div>
  )
}

export function ModifierProfilEnseignante() {
  const { enseignantes } = useEquipe()
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const [p, setP] = useState<ProfilEnseignante>(enseignantes[MOI])
  const [erreur, setErreur] = useState<string | null>(null)
  const fichier = useRef<HTMLInputElement>(null)
  useEffect(() => { if (params.get('section') === 'avatar') document.getElementById('avatar')?.scrollIntoView({ block: 'start' }) }, [params])
  const importer = async (f: File) => {
    if (!f.type.startsWith('image/')) return setErreur('Choisissez une image.')
    if (f.size > 8 * 1024 * 1024) return setErreur('La photo dépasse 8 Mo.')
    await proportionsImage(f)
    setErreur(null); setP({ ...p, photo: await enregistrerFichier(f) })
  }
  return (
    <div className="ecran">
      <EnTete titre="Mon profil" retour={BASE} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Votre prénom, votre nom et votre fonction sont gérés par la direction.</p>

      <section id="avatar" style={{ marginTop: 26, scrollMarginTop: 20 }}>
        <h2 style={titreRubrique}>Mon avatar</h2>
        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 16 }}>
          <AvatarPerso p={p} taille={72} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button type="button" style={{ ...boutonContour, height: 38, fontSize: 13 }} onClick={() => fichier.current?.click()}>{p.photo ? 'Changer de photo' : 'Importer une photo'}</button>
            {p.photo && <button type="button" onClick={() => setP({ ...p, photo: undefined })} style={{ border: 0, background: 'none', padding: 0, fontSize: 12.5, color: 'var(--discret)', textAlign: 'left' }}>Revenir à un avatar illustré</button>}
            <input ref={fichier} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importer(f) }} />
          </div>
        </div>
        {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: '#B3261E' }}>{erreur}</p>}
        <div role="radiogroup" aria-label="Avatar illustré" style={{ marginTop: 16, display: 'flex', gap: 16 }}>
          {(Object.keys(avatars) as CleAvatar[]).map((k) => {
            const actif = !p.photo && p.avatar === k
            return (
              <button key={k} type="button" role="radio" aria-checked={actif} aria-label={`Avatar ${k}`} onClick={() => setP({ ...p, avatar: k, photo: undefined })}
                style={{ border: 0, background: 'none', padding: 3, borderRadius: '50%', boxShadow: actif ? '0 0 0 2px var(--bordeaux)' : 'none' }}>
                <AvatarFemme style={avatars[k]} taille={56} label="" />
              </button>
            )
          })}
        </div>
      </section>

      <section style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={titreRubrique}>Mes informations</h2>
        <label className="champ">Téléphone<input type="tel" value={p.telephone} maxLength={30} onChange={(e) => setP({ ...p, telephone: e.target.value })} /></label>
        <label className="champ">Ville<input value={p.ville} maxLength={60} onChange={(e) => setP({ ...p, ville: e.target.value })} /></label>
        <label className="champ">Courte présentation<textarea rows={3} value={p.presentation} maxLength={300} onChange={(e) => setP({ ...p, presentation: e.target.value })} style={{ ...champ, resize: 'vertical' }} /></label>
      </section>

      <button type="button" style={{ ...boutonRect, width: '100%', height: 48, marginTop: 28 }}
        onClick={() => { majEnseignante(MOI, { avatar: p.avatar, photo: p.photo, telephone: p.telephone, ville: p.ville, presentation: p.presentation }); naviguer(BASE) }}>Enregistrer</button>
    </div>
  )
}

function ListeDocuments({ docs }: { docs: DocumentPro[] }) {
  const [ouvert, setOuvert] = useState<string | null>(null)
  if (docs.length === 0) return <p className="discret" style={{ marginTop: 18, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Aucun document pour le moment.</p>
  return (
    <ul style={{ listStyle: 'none', margin: '18px 0 0', padding: 0 }}>
      {docs.map((d) => <DocumentLigne key={d.id} d={d} ouvert={ouvert === d.id} basculer={() => setOuvert(ouvert === d.id ? null : d.id)} />)}
    </ul>
  )
}
function DocumentLigne({ d, ouvert, basculer }: { d: DocumentPro; ouvert: boolean; basculer: () => void }) {
  const url = useUrl(d.ref)
  return (
    <li style={{ padding: '16px 0', borderBottom: '1px solid var(--sable)' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span style={{ color: 'var(--bordeaux)', marginTop: 2 }}>{Ic.contrat}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 15.5, fontWeight: 700 }}>{d.titre}</p>
          <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>Mis à jour le {dateCourte(d.majLe)} · PDF{d.taille ? ` · ${tailleLisible(d.taille)}` : ''}{d.destinataire !== 'toutes' ? ' · confidentiel' : ''}</p>
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button type="button" style={{ ...boutonContour, height: 38, fontSize: 13 }} aria-expanded={ouvert} onClick={basculer}>{ouvert ? 'Fermer' : 'Consulter'}</button>
            {url && <a href={url} download={d.nom} style={{ ...boutonRect, height: 38, fontSize: 13 }}>Télécharger</a>}
          </div>
        </div>
      </div>
      {ouvert && <div style={{ marginTop: 14 }}><Suspense fallback={<p className="discret" style={{ fontSize: 13 }}>Ouverture du document…</p>}><LecteurPdf fichier={{ ref: d.ref, nom: d.nom, type: 'application/pdf', taille: d.taille }} /></Suspense></div>}
    </li>
  )
}

function PageDocumentsPro({ titre, intro, types }: { titre: string; intro: string; types: TypeDocument[] }) {
  const { documents } = useEquipe()
  const docs = documentsPour(documents, MOI).filter((d) => types.includes(d.type))
  return (
    <div className="ecran">
      <EnTete titre={titre} retour={BASE} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>{intro}</p>
      <ListeDocuments docs={docs} />
    </div>
  )
}
export const PageContratEnseignante = () => <PageDocumentsPro titre="Mon contrat de travail" intro="Vos documents professionnels, visibles uniquement par vous et la direction." types={['contrat', 'document']} />
export const PageReglementEnseignante = () => <PageDocumentsPro titre="Règlement intérieur" intro="Les règles, obligations et engagements des enseignantes de Maison Hafidat." types={['reglement']} />
export const PageCalendrierEnseignante = () => <PageCalendrier evenements={CALENDRIER_EQUIPE} retour={BASE} intro="Vacances, réunions, séminaires et grands rendez-vous de l’année." />
export const PageMotDePasseEnseignante = () => <PageMotDePasse retour={BASE} />

export function PageNotificationsEnseignante() {
  const { notifications } = useEquipe()
  const lignes: [string, string, string][] = [
    ['messages', 'Messages', 'Quand une élève ou la direction vous écrit'],
    ['suivis', 'Suivis des élèves', 'Quand un suivi quotidien demande votre attention'],
    ['cours', 'Rappels de cours', 'Avant chacune de vos séances'],
    ['equipe', 'Vie de l’équipe', 'Réunions et rendez-vous pédagogiques'],
    ['institut', 'Annonces de l’institut', 'Vacances, séminaires et événements'],
  ]
  return (
    <div className="ecran">
      <EnTete titre="Notifications" retour={BASE} />
      <ul style={{ listStyle: 'none', margin: '18px 0 0', padding: 0 }}>
        {lignes.map(([k, l, d]) => (
          <li key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: '1px solid var(--sable)' }}>
            <span style={{ flex: 1 }}><span style={{ display: 'block', fontSize: 15.5, fontWeight: 700 }}>{l}</span><span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{d}</span></span>
            <Interrupteur actif={notifications[k] !== false} libelle={l} onChange={(v) => majNotificationsEquipe({ ...notifications, [k]: v })} />
          </li>
        ))}
      </ul>
    </div>
  )
}
