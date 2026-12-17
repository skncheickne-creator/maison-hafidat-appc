import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Retour } from './Icones'
import LigneGlissable, { IconeArchive, IconeCorbeille, IconeRemettre } from './LigneGlissable'
import { eleveConnectee, lireNotifsPubliees } from '../ressources/store'
import { cleLocale } from '../auth/local'
import { useNotifsEleve, useNotifsEnseignante } from '../suivi/notifs'
import { useNotifsServeur } from '../notifs/store'
import { moiId } from '../auth/session'
import ActiverPush from '../notifs/ActiverPush'
import { rappelsPassesAujourdhui, usePersonnel } from '../notifs/personnel'

export type Notif = {
  id: string
  categorie: string
  titre: string
  detail?: string
  ilYaMin: number // ancienneté (démonstration) ; en base, la date de création réelle
  lien?: string
  action?: string
  libelleLu?: string // texte du bouton qui marque comme traitée (par défaut « Marquer comme lue »)
  lue?: boolean
  /** Notification illustrée (notifications personnalisées de l'administration). */
  image?: string
  couleur?: string
}
export type NotifVue = Notif & { creeLe: number; lue: boolean; archivee: boolean; expireDans: number }
export type Categorie = { cle: string; nom: string; couleur: string }

// Règle de conservation : une notification ni archivée ni supprimée disparaît seule après 2 jours.
export const DUREE_VIE_MS = 2 * 24 * 60 * 60 * 1000

type Etat = { lues: string[]; archivees: string[]; supprimees: string[]; vues: Record<string, number> }

// En démonstration, l’état est gardé sur l’appareil. En phase 1, il sera enregistré en base,
// et une tâche planifiée supprimera côté serveur les notifications de plus de 2 jours.
export function useNotifications(espace: string, initialesFixes: Notif[]) {
  const cle = cleLocale('notifs-' + espace)
  // Côté élève : on ajoute les notifications envoyées depuis l'administration lors d'une publication de ressource.
  // Notifications calculées à partir des données partagées (suivis, fiches, commentaires).
  const dynEns = useNotifsEnseignante(), dynEleve = useNotifsEleve()
  // Notifications envoyées à cette personne par l'administration ou le serveur.
  const moi = moiId(espace === 'enseignante' ? 'amina' : 'maryam')
  const serveur: Notif[] = Object.values(useNotifsServeur()).filter((n) => n.pour.type === espace && n.pour.id === moi)
    .map((n) => ({ id: n.id, categorie: n.categorie, titre: n.titre, detail: n.detail, lien: n.lien, action: n.action, image: n.image, couleur: n.couleur, ilYaMin: Math.max(0, Math.round((Date.now() - new Date(n.creeLe).getTime()) / 60_000)) }))
  // Rappels personnels de l'élève déjà passés aujourd'hui : aussi visibles ici (appareils sans notifications).
  const perso = usePersonnel()
  const rappelsPerso: Notif[] = espace === 'eleve' ? rappelsPassesAujourdhui(perso).map(({ r, quand }) => ({
    id: `perso-${r.id}-${quand.toISOString().slice(0, 16)}`, categorie: 'rappels', titre: r.titre, detail: r.description || 'Mon rappel personnel',
    lien: '/eleve/rappels', action: 'Mes rappels', ilYaMin: Math.max(0, Math.round((Date.now() - quand.getTime()) / 60_000)),
  })) : []
  // Une même notification peut venir du serveur et du calcul local (même identifiant) : on n'en garde qu'une.
  initialesFixes = [...rappelsPerso, ...serveur, ...initialesFixes].filter((n, i, t) => t.findIndex((x) => x.id === n.id) === i)
  initialesFixes = [...(espace === 'enseignante' ? dynEns : espace === 'eleve' ? dynEleve : []), ...initialesFixes]
  const initiales: Notif[] = espace === 'eleve'
    ? [...lireNotifsPubliees().filter((n) => n.destinataires === 'toutes' || n.destinataires.includes(eleveConnectee()))
        .map((n) => ({ id: n.id, categorie: 'institut', titre: n.titre, ilYaMin: Math.max(0, Math.round((Date.now() - n.creeLe) / 60_000)), lien: n.lien, action: 'Ouvrir' })), ...initialesFixes]
    : initialesFixes
  const lire = (): Etat => {
    try { return { lues: [], archivees: [], supprimees: [], vues: {}, ...JSON.parse(localStorage.getItem(cle) ?? '{}') } }
    catch { return { lues: [], archivees: [], supprimees: [], vues: {} } }
  }
  const [etat, setEtat] = useState<Etat>(() => {
    const e = lire()
    const maintenant = Date.now()
    initiales.forEach((x) => { if (!e.vues[x.id]) e.vues[x.id] = maintenant - x.ilYaMin * 60_000 })
    try { localStorage.setItem(cle, JSON.stringify(e)) } catch { /* stockage indisponible */ }
    return e
  })
  const enregistrer = (e: Etat) => { setEtat(e); try { localStorage.setItem(cle, JSON.stringify(e)) } catch { /* stockage indisponible */ } }
  const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]))

  const maintenant = Date.now()
  const toutes: NotifVue[] = initiales
    .filter((x) => !etat.supprimees.includes(x.id))
    .map((x) => {
      const creeLe = etat.vues[x.id] ?? maintenant
      return { ...x, creeLe, lue: !!x.lue || etat.lues.includes(x.id), archivee: etat.archivees.includes(x.id), expireDans: creeLe + DUREE_VIE_MS - maintenant }
    })
    .filter((x) => x.archivee || x.expireDans > 0)
    .sort((a, b) => b.creeLe - a.creeLe)

  const notifs = toutes.filter((x) => !x.archivee)
  return {
    notifs,
    archivees: toutes.filter((x) => x.archivee),
    nonLues: notifs.filter((x) => !x.lue).length,
    marquer: (ids: string[]) => enregistrer({ ...etat, lues: union(etat.lues, ids) }),
    archiver: (ids: string[]) => enregistrer({ ...etat, archivees: union(etat.archivees, ids) }),
    desarchiver: (ids: string[]) => enregistrer({ ...etat, archivees: etat.archivees.filter((i) => !ids.includes(i)) }),
    supprimer: (ids: string[]) => enregistrer({ ...etat, supprimees: union(etat.supprimees, ids) })
  }
}

const heure = (d: Date) => `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`
export function quand(creeLe: number) {
  const d = new Date(creeLe)
  const min = Math.round((Date.now() - creeLe) / 60_000)
  if (min < 1) return 'À l’instant'
  if (min < 60) return `Il y a ${min} min`
  const auj = new Date(); const hier = new Date(); hier.setDate(auj.getDate() - 1)
  if (d.toDateString() === auj.toDateString()) return `Aujourd’hui, ${heure(d)}`
  if (d.toDateString() === hier.toDateString()) return `Hier, ${heure(d)}`
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}
const restant = (ms: number) => {
  const h = Math.max(1, Math.round(ms / 3_600_000))
  return h >= 24 ? `${Math.round(h / 24)} j` : `${h} h`
}

export default function Notifications({ espace, categories, initiales, retour }: { espace: string; categories: Categorie[]; initiales: Notif[]; retour: string }) {
  const [params, setParams] = useSearchParams()
  const naviguer = useNavigate()
  const filtre = params.get('categorie') ?? 'toutes'
  const { notifs, archivees, marquer, archiver, desarchiver, supprimer } = useNotifications(espace, initiales)

  const enArchives = filtre === 'archives'
  const liste = enArchives ? archivees : notifs
  const visibles = categories.filter((c) => enArchives || filtre === 'toutes' || c.cle === filtre)
  const nonLuesDe = (c: string) => notifs.filter((x) => x.categorie === c && !x.lue).length
  const filtres = [
    { cle: 'toutes', nom: 'Toutes', n: notifs.filter((x) => !x.lue).length },
    ...categories.map((c) => ({ cle: c.cle, nom: c.nom, n: nonLuesDe(c.cle) })),
    { cle: 'archives', nom: 'Archivées', n: archivees.length }
  ]
  const lues = notifs.filter((x) => x.lue)

  return (
    <div className="ecran ecran-etroit">
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to={retour} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
        <h1 className="titre-page" style={{ flex: 1, fontSize: 30 }}>Notifications</h1>
        {!enArchives && notifs.some((x) => !x.lue) && (
          <button type="button" onClick={() => marquer(notifs.map((x) => x.id))} style={{ background: 'none', border: 0, color: 'var(--bordeaux)', fontSize: 13, padding: 8, whiteSpace: 'nowrap' }}>Tout lire</button>
        )}
      </header>

      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', margin: '14px -24px 0', padding: '0 24px 4px' }}>
        {filtres.map((f) => (
          <button key={f.cle} type="button" className={'puce' + (filtre === f.cle ? ' active' : '')} style={{ flexShrink: 0 }}
            onClick={() => setParams(f.cle === 'toutes' ? {} : { categorie: f.cle }, { replace: true })}>
            {f.nom}{f.n > 0 ? ` · ${f.n}` : ''}
          </button>
        ))}
      </div>

      {!enArchives && <ActiverPush />}
      <p className="discret" style={{ margin: '12px 0 0', fontSize: 12.5, lineHeight: 1.45 }}>
        {enArchives
          ? 'Les notifications archivées sont gardées ici jusqu’à ce que vous les supprimiez. Glissez vers la gauche pour les remettre ou les supprimer.'
          : 'Glissez une notification vers la gauche pour l’archiver ou la supprimer. Sans action de votre part, elle s’efface automatiquement au bout de 2 jours.'}
      </p>

      {liste.length === 0 && (
        <p className="discret" style={{ marginTop: 24, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>
          {enArchives ? 'Aucune notification archivée.' : 'Aucune notification pour le moment.'}
        </p>
      )}

      {visibles.map((c) => {
        const items = liste.filter((x) => x.categorie === c.cle)
        if (!items.length) return null
        return (
          <section key={c.cle} className="section">
            <h2 className="etiquette" style={{ display: 'flex', alignItems: 'center', gap: 8, color: c.couleur }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: c.couleur }} />{c.nom}
            </h2>
            <ul className="liste">
              {items.map((x) => (
                <LigneGlissable key={x.id} actions={x.archivee
                  ? [{ libelle: 'Remettre', couleur: '#5E6B3A', icone: <IconeRemettre />, faire: () => desarchiver([x.id]) }, { libelle: 'Supprimer', couleur: '#B3261E', icone: <IconeCorbeille />, faire: () => supprimer([x.id]) }]
                  : [{ libelle: 'Archiver', couleur: '#8A5A3C', icone: <IconeArchive />, faire: () => archiver([x.id]) }, { libelle: 'Supprimer', couleur: '#B3261E', icone: <IconeCorbeille />, faire: () => supprimer([x.id]) }]}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <span aria-label={x.lue ? 'Lue' : 'Non lue'} style={{ marginTop: 7, width: 8, height: 8, borderRadius: 4, flexShrink: 0, background: x.lue ? 'transparent' : 'var(--bordeaux)', border: x.lue ? '1px solid var(--sable-fonce)' : 'none' }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {x.image && <img src={x.image} alt="" style={{ display: 'block', width: '100%', maxWidth: 420, aspectRatio: '2 / 1', objectFit: 'cover', borderRadius: 10, marginBottom: 8, borderLeft: x.couleur ? `4px solid ${x.couleur}` : undefined, opacity: x.lue ? 0.8 : 1 }} />}
                    <p style={{ margin: 0, fontSize: 15, fontWeight: x.lue ? 400 : 700, opacity: x.lue ? 0.75 : 1 }}>{x.titre}</p>
                    {x.detail && <p className="discret" style={{ margin: '2px 0 0', fontSize: 13 }}>{x.detail}</p>}
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 14px', marginTop: 6, whiteSpace: 'nowrap' }}>
                      <span className="discret" style={{ fontSize: 12 }}>{quand(x.creeLe)}</span>
                      {x.lien && (
                        <button type="button" onClick={() => { marquer([x.id]); naviguer(x.lien!) }} style={x.couleur ? { height: 32, padding: '0 12px', border: 0, borderRadius: 7, background: x.couleur, color: '#FFF8EE', fontWeight: 700, fontSize: 13 } : { background: 'none', border: 0, padding: 0, color: 'var(--bordeaux)', fontWeight: 700, fontSize: 13 }}>{x.action ?? 'Ouvrir'}</button>
                      )}
                      {!x.lue && (
                        <button type="button" onClick={() => marquer([x.id])} style={{ background: 'none', border: 0, padding: 0, color: x.libelleLu ? 'var(--encre)' : 'var(--discret)', fontWeight: x.libelleLu ? 700 : 400, fontSize: 12.5 }}>{x.libelleLu ?? 'Marquer comme lue'}</button>
                      )}
                    </div>
                    {!x.archivee && <p className="discret" style={{ margin: '4px 0 0', fontSize: 11.5 }}>S’efface dans {restant(x.expireDans)}</p>}
                  </div>
                  </div>
                </LigneGlissable>
              ))}
            </ul>
          </section>
        )
      })}

      {(enArchives ? archivees.length > 0 : lues.length > 0) && (
        <div style={{ marginTop: 24, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {!enArchives && <button type="button" className="bouton-contour" onClick={() => archiver(lues.map((x) => x.id))}>Archiver les lues</button>}
          <button type="button" className="bouton-contour" onClick={() => supprimer((enArchives ? archivees : lues).map((x) => x.id))}>
            {enArchives ? 'Vider les archives' : 'Supprimer les lues'}
          </button>
        </div>
      )}
    </div>
  )
}
