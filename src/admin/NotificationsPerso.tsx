// Administration › Notifications personnalisées : créer, programmer, activer ou suspendre, prévisualiser,
// partir d'un modèle, suivre l'historique des envois.

import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MODE_REEL } from '../auth/local'
import { supabase } from '../auth/client'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import { envoyerNotif } from '../notifs/store'
import {
  COULEURS, CONDITIONS, ILLUSTRATIONS, JOURS_COURTS, MODELES, PAGES, enregistrerCampagne, imageIllustration, libelleProgrammation, noterEnvoi,
  personnaliser, supprimerCampagne, useCampagnes, type Campagne, type Condition, type Couleur, type Frequence, type Illustration, type Page,
} from '../notifs/campagnes'
import ChoixCible from './Cible'
import { destinatairesDe, libelleCible, useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, Tableau, dateHeureFr } from './ui'
import { LibelleIA } from './AssistantIA'

const nouvelId = () => `cp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const fuseau = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return 'Europe/Paris' } }
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Lance tout de suite le traitement des notifications dues (envoi « Maintenant »). */
async function traiterMaintenant(): Promise<string | null> {
  const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'campagnes' } })
  if (error) return null
  return typeof (data as { envoyees?: number })?.envoyees === 'number' ? `${(data as { envoyees: number }).envoyees} notification(s) envoyée(s).` : null
}

export default function NotificationsPerso() {
  const d = useCampagnes()
  const naviguer = useNavigate()
  const liste = Object.values(d.campagnes).filter((c) => !c.modele).sort((a, b) => b.majLe.localeCompare(a.majLe))
  const modelesPerso = Object.values(d.campagnes).filter((c) => c.modele)
  const envois = Object.values(d.envois).sort((a, b) => b.le.localeCompare(a.le))
  const dernier = (id: string) => envois.find((e) => e.campagne === id)
  return (
    <CadreAdmin actif="notifications-perso">
      <EnTeteAdmin titre="Notifications personnalisées" surtitre="Communication" actions={<Link to="/admin/notifications-perso/nouvelle" className="a-btn">{IA.plus}Nouvelle notification</Link>} />
      <Section titre="Partir d’un modèle">
        <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
          {[...MODELES.map((m, i) => ({ cle: `m${i}`, m })), ...modelesPerso.map((m) => ({ cle: m.id, m }))].map(({ cle, m }) => (
            <button key={cle} type="button" onClick={() => naviguer(`/admin/notifications-perso/nouvelle?modele=${cle}`)}
              style={{ flexShrink: 0, width: 200, padding: 0, border: '1px solid var(--sable-fonce)', borderRadius: 12, overflow: 'hidden', background: 'var(--beige-clair)', textAlign: 'left', cursor: 'pointer' }}>
              {imageIllustration(m.illustration) ? <img src={imageIllustration(m.illustration)} alt="" style={{ display: 'block', width: '100%', aspectRatio: '2 / 1', objectFit: 'cover' }} /> : <span style={{ display: 'block', aspectRatio: '2 / 1', background: COULEURS[m.couleur].valeur }} />}
              <span style={{ display: 'block', padding: '8px 10px 10px' }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 13.5, color: 'var(--encre)' }}>{m.nom}</span>
                <span className="discret" style={{ fontSize: 12 }}>{libelleProgrammation(m)}</span>
              </span>
            </button>
          ))}
        </div>
      </Section>
      <Tableau
        colonnes={[{ titre: 'Notification', largeur: '1.8fr', mobile: 'titre' }, { titre: 'Programmation', largeur: '1.5fr' }, { titre: 'Destinataires', largeur: '1fr' }, { titre: 'Dernier envoi', largeur: '1fr' }, { titre: 'État', largeur: '.7fr', mobile: 'droite' }]}
        lignes={liste.map((c) => {
          const e = dernier(c.id)
          return { cle: c.id, lien: `/admin/notifications-perso/${c.id}`, cellules: [c.nom || c.titre, libelleProgrammation(c), libelleCible(c.cible), e ? `${dateHeureFr(e.le.slice(0, 16))} · ${e.nombre}` : '—', c.actif ? <Statut fond="#E3E8D5" encre="#3F4A26">Active</Statut> : <Statut fond="#EFE3D3" encre="#5C4A3A">Suspendue</Statut>] }
        })}
        vide="Aucune notification personnalisée pour l’instant. Partez d’un modèle ci-dessus." />
      <Section titre="Historique des envois">
        <Tableau colonnes={[{ titre: 'Envoi', largeur: '1fr', mobile: 'titre' }, { titre: 'Notification', largeur: '1.6fr' }, { titre: 'Personnes', largeur: '.6fr' }, { titre: 'Statut', largeur: '.9fr', mobile: 'droite' }]}
          lignes={envois.slice(0, 60).map((e) => ({ cle: e.id, cellules: [dateHeureFr(e.le.slice(0, 16)), d.campagnes[e.campagne]?.nom ?? 'Notification supprimée', String(e.nombre), e.statut === 'envoye' ? <Statut fond="#E3E8D5" encre="#3F4A26">Envoyée</Statut> : e.statut === 'aucun-destinataire' ? <Statut fond="#EFE3D3" encre="#5C4A3A">Aucune destinataire</Statut> : <Statut fond="#F2D9D3" encre="#8A2A22">Erreur</Statut>] }))}
          vide="Aucun envoi pour l’instant." />
      </Section>
      <Note>Les notifications arrivent dans la cloche de l’application et, si la personne les a activées, sur l’écran de son téléphone. Sur iPhone, l’illustration et le bouton n’apparaissent que dans l’application : l’écran verrouillé affiche le titre et le texte.</Note>
    </CadreAdmin>
  )
}

function Apercu({ c, prenom }: { c: Campagne; prenom: string }) {
  const img = imageIllustration(c.illustration)
  const couleur = COULEURS[c.couleur].valeur
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div>
        <p className="a-etiquette" style={{ margin: '0 0 6px', fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--discret)', fontWeight: 700 }}>Écran du téléphone</p>
        <div style={{ borderRadius: 22, padding: '28px 12px 18px', background: 'linear-gradient(160deg, #3b2a2f, #6e2633)' }}>
          <div style={{ borderRadius: 16, background: 'rgba(255,248,238,0.92)', padding: '10px 12px', boxShadow: '0 6px 18px rgba(0,0,0,0.18)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <img src="/icons/icon-192.png" alt="" style={{ width: 20, height: 20, borderRadius: 5 }} />
              <span style={{ fontSize: 11.5, letterSpacing: '.04em', color: '#5c4a3f', flex: 1 }}>MAISON HAFIDAT</span>
              <span style={{ fontSize: 11, color: '#7a6456' }}>maintenant</span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 14, fontWeight: 700, color: '#2b1d18' }}>{personnaliser(c.titre || 'Titre de la notification', prenom)}</p>
            <p style={{ margin: '2px 0 0', fontSize: 13.5, color: '#2b1d18', lineHeight: 1.35 }}>{personnaliser(c.contenu || 'Texte de la notification.', prenom)}</p>
            {img && <img src={img} alt="" style={{ display: 'block', width: '100%', marginTop: 8, borderRadius: 10, aspectRatio: '2 / 1', objectFit: 'cover' }} />}
          </div>
          <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: 11, color: 'rgba(255,240,220,0.75)' }}>Image et bouton visibles sur Android ; sur iPhone, dans l’application.</p>
        </div>
      </div>
      <div>
        <p style={{ margin: '0 0 6px', fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--discret)', fontWeight: 700 }}>Dans l’application</p>
        <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid var(--sable)', background: 'var(--beige-clair)', borderLeft: `4px solid ${couleur}` }}>
          {img && <img src={img} alt="" style={{ display: 'block', width: '100%', aspectRatio: '2 / 1', objectFit: 'cover' }} />}
          <div style={{ padding: '12px 14px 14px' }}>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{personnaliser(c.titre || 'Titre de la notification', prenom)}</p>
            <p className="discret" style={{ margin: '3px 0 0', fontSize: 13.5 }}>{personnaliser(c.contenu || 'Texte de la notification.', prenom)}</p>
            <span style={{ display: 'inline-flex', marginTop: 10, height: 34, alignItems: 'center', padding: '0 14px', borderRadius: 7, background: couleur, color: '#FFF8EE', fontSize: 13, fontWeight: 700 }}>{c.bouton || 'Ouvrir'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function NotificationPerso() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const d = useCampagnes()
  const a = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const params = new URLSearchParams(window.location.search)
  const existant = id && id !== 'nouvelle' ? d.campagnes[id] : undefined
  const [c, setC] = useState<Campagne>(() => {
    if (existant) return existant
    const m = params.get('modele')
    const base = m?.startsWith('m') && MODELES[Number(m.slice(1))] ? MODELES[Number(m.slice(1))] : m && d.campagnes[m] ? d.campagnes[m] : null
    const maintenant = new Date().toISOString()
    return {
      nom: '', titre: '', contenu: '', page: 'accueil', bouton: 'Ouvrir', illustration: 'aucune', couleur: 'bordeaux', frequence: 'maintenant', heure: '09:00', condition: 'aucune',
      ...(base ? { ...base, id: undefined, modele: undefined } : {}),
      id: nouvelId(), cible: { type: 'toutes-eleves' }, destinataires: { eleves: [], enseignantes: [] }, date: aujourdhui(), fuseau: fuseau(), actif: true, creeLe: maintenant, majLe: maintenant,
    } as Campagne
  })
  const [message, setMessage] = useState<{ ton: 'ok' | 'alerte' | 'info'; texte: string } | null>(null)
  const [occupe, setOccupe] = useState(false)
  if (id && id !== 'nouvelle' && !existant) return <CadreAdmin actif="notifications-perso"><EnTeteAdmin titre="Notification introuvable" retour="/admin/notifications-perso" /></CadreAdmin>
  const set = (m: Partial<Campagne>) => setC({ ...c, ...m })
  const dest = destinatairesDe(c.cible, a)
  const prenomExemple = (dest.eleves[0] && eleves[dest.eleves[0]]?.prenom) || (dest.enseignantes[0] && enseignantes[dest.enseignantes[0]]?.prenom) || 'Maryam'
  const envois = Object.values(d.envois).filter((e) => e.campagne === c.id).sort((x, y) => y.le.localeCompare(x.le))

  const verifier = () => {
    if (!c.titre.trim()) return 'Écrivez le titre de la notification.'
    if (!c.contenu.trim()) return 'Écrivez le texte de la notification.'
    if (!dest.eleves.length && !dest.enseignantes.length) return 'Aucune personne ne correspond à ces destinataires.'
    if (c.frequence === 'une-fois' && !c.date) return 'Choisissez la date d’envoi.'
    if (c.frequence === 'hebdomadaire' && !c.jours?.length) return 'Choisissez au moins un jour de la semaine.'
    return null
  }
  const enregistrer = async (commeModele = false) => {
    const e = verifier(); if (e && !commeModele) return setMessage({ ton: 'alerte', texte: e })
    const final: Campagne = { ...c, nom: c.nom.trim() || c.titre.trim(), destinataires: dest }
    if (commeModele) {
      enregistrerCampagne({ ...final, id: nouvelId(), modele: true, actif: false })
      return setMessage({ ton: 'ok', texte: 'Modèle enregistré : il apparaît dans « Partir d’un modèle ».' })
    }
    enregistrerCampagne(final)
    if (final.frequence === 'maintenant' && final.actif) {
      setOccupe(true)
      if (MODE_REEL) {
        // Laisse le temps à l'enregistrement d'arriver au serveur, puis demande l'envoi.
        await new Promise((r) => setTimeout(r, 2500))
        const r = await traiterMaintenant()
        setOccupe(false)
        setMessage({ ton: r ? 'ok' : 'info', texte: r ?? 'Notification enregistrée : elle part dans les 15 prochaines minutes.' })
      } else {
        // Démonstration : envoi direct sur cet appareil.
        const pour = [...dest.eleves.map((x) => ({ type: 'eleve' as const, id: x, p: eleves[x]?.prenom ?? '' })), ...dest.enseignantes.map((x) => ({ type: 'enseignante' as const, id: x, p: enseignantes[x]?.prenom ?? '' }))]
        pour.forEach((q) => envoyerNotif({ pour: { type: q.type, id: q.id }, categorie: 'institut', titre: personnaliser(final.titre, q.p), detail: personnaliser(final.contenu, q.p), lien: PAGES[final.page][q.type], action: final.bouton, image: imageIllustration(final.illustration), couleur: COULEURS[final.couleur].valeur }))
        enregistrerCampagne({ ...final, actif: false })
        noterEnvoi({ id: `${final.id}:${Date.now()}`, campagne: final.id, le: new Date().toISOString(), nombre: pour.length, statut: pour.length ? 'envoye' : 'aucun-destinataire' })
        setOccupe(false)
        setMessage({ ton: 'ok', texte: `Notification envoyée à ${pour.length} personne${pour.length > 1 ? 's' : ''}.` })
      }
      return
    }
    naviguer('/admin/notifications-perso')
  }

  const champ = { display: 'grid', gap: 5 } as const
  return (
    <CadreAdmin actif="notifications-perso">
      <EnTeteAdmin titre={existant ? existant.nom || 'Notification' : 'Nouvelle notification'} surtitre="Notifications personnalisées" retour="/admin/notifications-perso" />
      <div className="np-grille">
        <div style={{ display: 'grid', gap: 18, minWidth: 0 }}>
          <Section titre="Contenu">
            <div style={{ display: 'grid', gap: 12 }}>
              <label className="a-champ">Nom interne (facultatif)<input value={c.nom} onChange={(e) => set({ nom: e.target.value })} placeholder="Ex. : Rappel du vendredi" /></label>
              <label className="a-champ"><LibelleIA libelle="Titre" court valeur={c.titre} onChange={(v) => set({ titre: v })} contexte="Titre d’une notification sur téléphone (80 caractères au plus)." /><input value={c.titre} maxLength={80} onChange={(e) => set({ titre: e.target.value })} placeholder="Ex. : Jumu‘a Mubaraka, {prenom}" /></label>
              <label className="a-champ"><LibelleIA libelle="Texte" valeur={c.contenu} onChange={(v) => set({ contenu: v.slice(0, 240) })} contexte="Texte d’une notification sur téléphone (240 caractères au plus)." /><textarea rows={3} maxLength={240} value={c.contenu} onChange={(e) => set({ contenu: e.target.value })} /></label>
              <p className="discret" style={{ margin: '-4px 0 0', fontSize: 12 }}>Écrivez <button type="button" className="pl-lien" onClick={() => set({ titre: c.titre + '{prenom}' })}>{'{prenom}'}</button> pour afficher le prénom de chaque personne.</p>
              <div className="a-form">
                <label className="a-champ">Page ouverte au toucher<select value={c.page} onChange={(e) => set({ page: e.target.value as Page })}>{(Object.keys(PAGES) as Page[]).map((k) => <option key={k} value={k}>{PAGES[k].nom}</option>)}</select></label>
                <label className="a-champ">Texte du bouton<input value={c.bouton} maxLength={28} onChange={(e) => set({ bouton: e.target.value })} /></label>
              </div>
            </div>
          </Section>
          <Section titre="Visuel">
            <div style={champ}>
              <span className="a-champ">Illustration</span>
              <div role="radiogroup" aria-label="Illustration" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(Object.keys(ILLUSTRATIONS) as Illustration[]).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={c.illustration === k} aria-label={ILLUSTRATIONS[k]} title={ILLUSTRATIONS[k]} onClick={() => set({ illustration: k })}
                    style={{ width: 92, padding: 0, borderRadius: 8, overflow: 'hidden', border: c.illustration === k ? '2px solid var(--bordeaux)' : '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', cursor: 'pointer' }}>
                    {imageIllustration(k) ? <img src={imageIllustration(k)} alt="" style={{ display: 'block', width: '100%', aspectRatio: '2 / 1', objectFit: 'cover' }} /> : <span style={{ display: 'flex', aspectRatio: '2 / 1', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--discret)' }}>Aucune</span>}
                  </button>
                ))}
              </div>
              <span className="a-champ" style={{ marginTop: 8 }}>Couleur</span>
              <div role="radiogroup" aria-label="Couleur" style={{ display: 'flex', gap: 10 }}>
                {(Object.keys(COULEURS) as Couleur[]).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={c.couleur === k} aria-label={COULEURS[k].nom} onClick={() => set({ couleur: k })}
                    style={{ width: 32, height: 32, borderRadius: 16, border: 0, background: COULEURS[k].valeur, boxShadow: c.couleur === k ? '0 0 0 2px var(--beige), 0 0 0 4px var(--encre)' : 'none', cursor: 'pointer' }} />
                ))}
              </div>
            </div>
          </Section>
          <Section titre="Destinataires">
            <ChoixCible valeur={c.cible} onChange={(x) => set({ cible: x })} />
            <label className="a-champ" style={{ marginTop: 12 }}>Condition (pour les élèves)
              <select value={c.condition} onChange={(e) => set({ condition: e.target.value as Condition })}>{(Object.keys(CONDITIONS) as Condition[]).map((k) => <option key={k} value={k}>{CONDITIONS[k]}</option>)}</select>
            </label>
          </Section>
          <Section titre="Envoi">
            <div style={{ display: 'grid', gap: 12 }}>
              <div role="radiogroup" aria-label="Fréquence" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {([['maintenant', 'Maintenant'], ['une-fois', 'Une fois'], ['quotidienne', 'Chaque jour'], ['hebdomadaire', 'Chaque semaine'], ['mensuelle', 'Chaque mois']] as [Frequence, string][]).map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={c.frequence === k} className={'a-filtre' + (c.frequence === k ? ' actif' : '')} onClick={() => set({ frequence: k, jours: k === 'hebdomadaire' ? c.jours ?? [5] : c.jours })}>{l}</button>
                ))}
              </div>
              {c.frequence !== 'maintenant' && (
                <div className="a-form">
                  {<label className="a-champ">{c.frequence === 'une-fois' ? 'Date' : 'À partir du'}<input type="date" value={c.date ?? ''} min={aujourdhui()} onChange={(e) => set({ date: e.target.value })} /></label>}
                  <label className="a-champ">Heure<input type="time" value={c.heure} onChange={(e) => set({ heure: e.target.value })} /></label>
                  {c.frequence === 'mensuelle' && <label className="a-champ">Jour du mois<input type="number" min={1} max={28} value={c.jourDuMois ?? 1} onChange={(e) => set({ jourDuMois: Math.min(28, Math.max(1, Number(e.target.value))) })} /></label>}
                  {c.frequence !== 'une-fois' && <label className="a-champ">Jusqu’au (facultatif)<input type="date" value={c.fin ?? ''} min={c.date} onChange={(e) => set({ fin: e.target.value || undefined })} /></label>}
                </div>
              )}
              {c.frequence === 'hebdomadaire' && (
                <div role="group" aria-label="Jours" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[1, 2, 3, 4, 5, 6, 7].map((j) => {
                    const on = c.jours?.includes(j)
                    return <button key={j} type="button" aria-pressed={on} className={'a-filtre' + (on ? ' actif' : '')} onClick={() => set({ jours: on ? (c.jours ?? []).filter((x) => x !== j) : [...(c.jours ?? []), j].sort() })}>{JOURS_COURTS[j]}</button>
                  })}
                </div>
              )}
              <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>{libelleProgrammation(c)}{c.frequence !== 'maintenant' ? ` (heure de cet appareil : ${c.fuseau})` : ''}.</p>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={c.actif} onChange={(e) => set({ actif: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Notification active</label>
            </div>
          </Section>
          {message && <Note ton={message.ton}>{message.texte}</Note>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="a-btn" disabled={occupe} onClick={() => void enregistrer()}>{occupe ? 'Envoi…' : c.frequence === 'maintenant' ? 'Envoyer maintenant' : 'Enregistrer'}</button>
            <button type="button" className="a-btn-contour" onClick={() => void enregistrer(true)}>Enregistrer comme modèle</button>
            {existant && <button type="button" className="a-btn-discret" onClick={() => { enregistrerCampagne({ ...existant, actif: !existant.actif }); naviguer('/admin/notifications-perso') }}>{existant.actif ? 'Suspendre' : 'Réactiver'}</button>}
            {existant && <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer cette notification ? L’historique de ses envois est conservé.')) { supprimerCampagne(existant.id); naviguer('/admin/notifications-perso') } }}>Supprimer</button>}
          </div>
          {existant && (
            <Section titre="Envois de cette notification">
              <Tableau colonnes={[{ titre: 'Envoi', largeur: '1fr', mobile: 'titre' }, { titre: 'Personnes', largeur: '.6fr' }, { titre: 'Statut', largeur: '1fr', mobile: 'droite' }]}
                lignes={envois.map((e) => ({ cle: e.id, cellules: [dateHeureFr(e.le.slice(0, 16)), String(e.nombre), e.statut === 'envoye' ? 'Envoyée' : e.statut === 'aucun-destinataire' ? 'Aucune personne concernée' : `Erreur${e.detail ? ` : ${e.detail}` : ''}`] }))} vide="Pas encore envoyée." />
            </Section>
          )}
        </div>
        <aside className="np-apercu">
          <Apercu c={c} prenom={prenomExemple} />
          <p className="discret" style={{ fontSize: 12, margin: '10px 0 0' }}>Aperçu pour {prenomExemple} · {dest.eleves.length} élève{dest.eleves.length > 1 ? 's' : ''}, {dest.enseignantes.length} enseignante{dest.enseignantes.length > 1 ? 's' : ''}.</p>
        </aside>
      </div>
    </CadreAdmin>
  )
}
