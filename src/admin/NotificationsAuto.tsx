// Administration › Notifications automatiques : toutes les notifications de l'application (rappels programmés,
// rappels avant les cours, événements), leurs textes, horaires, jours, destinataires, caractère obligatoire,
// facultatif ou non concerné (par formule, groupe, élève ou enseignante), la bibliothèque de formulations,
// les groupes d'élèves et l'insistance pour l'autorisation des notifications.

import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { MODE_REEL } from '../auth/local'
import { supabase } from '../auth/client'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import { Interrupteur } from '../profil/Profil'
import { LIBELLES_ENREGISTREMENT, useEnregistrement } from '../donnees/useEnregistrement'
import {
  CATEGORIES_VARIANTES, CONDITIONS, CONDITIONS_PAR_PUBLIC, INSISTANCES, JOURS_COURTS, NIVEAUX, PAGES,
  calculerDestinataire, enregistrerGroupe, enregistrerNotif, enregistrerReglages, enregistrerVariantes, libelleProgrammation,
  notifDe, nouvelleNotif, remplir, supprimerGroupe, supprimerNotif, toutesNotifs, useNotifsAuto, variantesDe,
  type CategorieVariantes, type GroupeEleves, type Insistance, type Niveau, type NotifAuto, type Public, type Variante,
} from '../notifs/auto'
import { toutesFormules, useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut } from './ui'

type Onglet = 'notifications' | 'formulations' | 'groupes' | 'autorisation'
const COULEUR_NIVEAU: Record<Niveau, [string, string]> = { obligatoire: ['#F1DDD9', '#6E2633'], facultative: ['#E3E8D5', '#3F4A26'], 'non-concernee': ['#EFE3D3', '#5C4A3A'] }
const Badge = ({ n, children }: { n: Niveau; children?: ReactNode }) => <Statut fond={COULEUR_NIVEAU[n][0]} encre={COULEUR_NIVEAU[n][1]}>{children ?? NIVEAUX[n]}</Statut>
const Etat = ({ etat, detail }: { etat: string; detail?: string }) => etat ? (
  <p role={etat === 'erreur' ? 'alert' : 'status'} style={{ margin: 0, fontSize: 13, color: etat === 'erreur' ? '#8A2A22' : etat === 'ok' ? '#3F4A26' : 'var(--discret)', overflowWrap: 'anywhere' }}>
    {LIBELLES_ENREGISTREMENT[etat as 'ok']}{detail && <><br />{detail}</>}
  </p>) : null
const COLLECTIONS = ['notif_auto', 'notif_variantes', 'groupe_eleves', 'notif_reglages', 'notif_destinataire']

function resumeRegle(n: NotifAuto) {
  if (!n.actif) return <Statut fond="#EFE3D3" encre="#5C4A3A">Désactivée</Statut>
  const exceptions = Object.keys(n.regle.formules).length + Object.keys(n.regle.groupes).length + Object.keys(n.regle.personnes).length
  return <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}><Badge n={n.regle.defaut} />{exceptions > 0 && <span className="discret" style={{ fontSize: 12.5 }}>+ {exceptions} règle{exceptions > 1 ? 's' : ''} particulière{exceptions > 1 ? 's' : ''}</span>}</span>
}

export default function NotificationsAuto() {
  const [params, setParams] = useSearchParams()
  const onglet = (params.get('onglet') ?? 'notifications') as Onglet
  return (
    <CadreAdmin actif="automatisations">
      <EnTeteAdmin titre="Notifications automatiques" surtitre="Communication" etat="serveur"
        actions={onglet === 'notifications' ? <Link to="/admin/automatisations/nouvelle" className="a-btn">{IA.plus}Nouvelle notification récurrente</Link> : undefined} />
      <nav className="a-onglets" aria-label="Rubriques">
        {([['notifications', 'Notifications'], ['formulations', 'Bibliothèque de formulations'], ['groupes', 'Groupes d’élèves'], ['autorisation', 'Autorisation des notifications']] as [Onglet, string][]).map(([k, l]) => (
          <button key={k} type="button" className={onglet === k ? 'actif' : ''} onClick={() => setParams({ onglet: k })}>{l}</button>
        ))}
      </nav>
      {onglet === 'notifications' && <Liste />}
      {onglet === 'formulations' && <Formulations />}
      {onglet === 'groupes' && <Groupes />}
      {onglet === 'autorisation' && <Autorisation />}
    </CadreAdmin>
  )
}

/* ---------- Liste ---------- */

function Liste() {
  const d = useNotifsAuto()
  const [publicVise, setPublic] = useState<Public>('eleves')
  const { etat, detail, enregistrer } = useEnregistrement(COLLECTIONS)
  const [lancement, setLancement] = useState('')
  const toutes = toutesNotifs(d).filter((n) => n.public === publicVise)
  const groupes: [string, NotifAuto[]][] = [
    ['Rappels programmés', toutes.filter((n) => n.declenchement === 'programmee')],
    ['Avant les cours', toutes.filter((n) => n.declenchement === 'avant-cours')],
    ['Au fil des événements', toutes.filter((n) => n.declenchement === 'evenement' || n.declenchement === 'paiement')],
  ]
  const lancer = async () => {
    setLancement('Vérification en cours…')
    const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'moteur' } })
    if (error) return setLancement('La vérification n’a pas pu être lancée. Les envois automatiques continuent toutes les 5 minutes.')
    const n = Object.values((data as { envois?: Record<string, number> })?.envois ?? {}).reduce((a, b) => a + b, 0)
    setLancement(n ? `${n} notification${n > 1 ? 's' : ''} envoyée${n > 1 ? 's' : ''}.` : 'Rien à envoyer pour le moment : chaque notification part à son heure, une seule fois par jour.')
  }
  return (
    <>
      <Note>Chaque notification part à l’heure locale de chaque destinataire, une seule fois par jour, et seulement si elle a du sens pour elle : révision déjà faite, suivi renseigné, jour de repos, devoir rendu ou abonnement réglé suspendent les rappels concernés.</Note>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '14px 0 4px' }}>
        {([['eleves', 'Élèves'], ['enseignantes', 'Enseignantes']] as [Public, string][]).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={publicVise === k} className={'a-filtre' + (publicVise === k ? ' actif' : '')} onClick={() => setPublic(k)}>{l}</button>
        ))}
        {MODE_REEL && <button type="button" className="a-btn-discret" style={{ marginLeft: 'auto' }} onClick={lancer}>Vérifier les envois maintenant</button>}
      </div>
      {lancement && <p role="status" className="discret" style={{ margin: '4px 0', fontSize: 13 }}>{lancement}</p>}
      <Etat etat={etat} detail={detail} />
      {groupes.filter(([, l]) => l.length).map(([titre, l]) => (
        <Section key={titre} titre={titre}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
            {l.map((n) => (
              <li key={n.id} className="na-ligne">
                <Link to={`/admin/automatisations/${n.id}`} style={{ flex: 1, minWidth: 0, textDecoration: 'none', color: 'inherit' }}>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: n.actif ? undefined : 'var(--discret)' }}>{n.nom || 'Sans nom'}{!n.systeme && <span className="discret" style={{ fontWeight: 400, fontSize: 12.5 }}> · ajoutée</span>}</span>
                  <span className="discret" style={{ display: 'block', fontSize: 13, marginTop: 1 }}>{libelleProgrammation(n)}{n.variantes ? ` · ${variantesDe(n.variantes, d).length} formulations` : ''}</span>
                  <span style={{ display: 'block', marginTop: 5 }}>{resumeRegle(n)}</span>
                </Link>
                <Interrupteur actif={n.actif} libelle={`Activer : ${n.nom}`} onChange={(v) => void enregistrer(() => enregistrerNotif({ ...n, actif: v }))} />
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </>
  )
}

/* ---------- Éditeur ---------- */

export function EditeurNotifAuto() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const d = useNotifsAuto()
  const origine = useMemo(() => (id === 'nouvelle' ? nouvelleNotif((params.get('public') as Public) || 'eleves') : notifDe(id ?? '', d)), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [n, setN] = useState<NotifAuto | undefined>(origine)
  const [modifie, setModifie] = useState(false)
  const { etat, detail, enregistrer } = useEnregistrement(COLLECTIONS)
  if (!n) return <CadreAdmin actif="automatisations"><EnTeteAdmin titre="Notification introuvable" retour="/admin/automatisations" surtitre="Notifications automatiques" /></CadreAdmin>
  const maj = (m: Partial<NotifAuto>) => { setN({ ...n, ...m }); setModifie(true) }
  const valide = n.nom.trim() && (!n.texteLibre || n.variantes || n.titre.trim()) && (n.declenchement !== 'programmee' || n.frequence === 'mensuelle' || n.jours.length)
  const sauver = async () => {
    const ok = await enregistrer(() => enregistrerNotif(n))
    if (ok) { setModifie(false); if (id === 'nouvelle') naviguer(`/admin/automatisations/${n.id}`, { replace: true }) }
  }
  return (
    <CadreAdmin actif="automatisations">
      <EnTeteAdmin titre={n.nom || 'Nouvelle notification'} surtitre={`Notifications automatiques · ${n.public === 'eleves' ? 'Élèves' : 'Enseignantes'}`} retour="/admin/automatisations" />
      <div className="na-editeur">
        <form onSubmit={(e) => { e.preventDefault(); if (valide) void sauver() }} style={{ display: 'grid', gap: 18, minWidth: 0 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14.5 }}><Interrupteur actif={n.actif} libelle="Activer" onChange={(v) => maj({ actif: v })} />{n.actif ? 'Activée' : 'Désactivée'}</label>
          {id === 'nouvelle' && (
            <fieldset className="na-bloc"><legend>Destinataires</legend>
              <div style={{ display: 'flex', gap: 8 }}>{([['eleves', 'Élèves'], ['enseignantes', 'Enseignantes']] as [Public, string][]).map(([k, l]) => <button key={k} type="button" aria-pressed={n.public === k} className={'a-filtre' + (n.public === k ? ' actif' : '')} onClick={() => maj({ public: k, condition: 'aucune', variantes: undefined, regle: { ...n.regle, personnes: {} } })}>{l}</button>)}</div>
            </fieldset>
          )}
          <div className="a-form">
            <label className="a-champ">Nom (pour l’administration)<input value={n.nom} onChange={(e) => maj({ nom: e.target.value })} placeholder="Ex. : Rappel du vendredi" required /></label>
            <label className="a-champ">Description montrée dans ses paramètres<input value={n.description} onChange={(e) => maj({ description: e.target.value })} placeholder="Ex. : Un rappel chaque vendredi matin." /></label>
          </div>
          <Texte n={n} maj={maj} />
          <Programmation n={n} maj={maj} />
          <RegleEditeur n={n} maj={maj} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="submit" className="a-btn" disabled={!valide || etat === 'encours'}>Enregistrer</button>
            <Link to="/admin/automatisations" className="a-btn-discret">Retour</Link>
            {!n.systeme && id !== 'nouvelle' && <button type="button" className="a-btn-discret" style={{ marginLeft: 'auto', color: '#8A2A22' }}
              onClick={async () => { if (window.confirm(`Supprimer « ${n.nom} » ? Elle ne sera plus envoyée.`)) { const ok = await enregistrer(() => supprimerNotif(n.id)); if (ok) naviguer('/admin/automatisations') } }}>Supprimer</button>}
          </div>
          {modifie && etat !== 'encours' && <p className="discret" style={{ margin: 0, fontSize: 13 }}>Modifications non enregistrées.</p>}
          <Etat etat={etat} detail={detail} />
        </form>
        <Apercu n={n} />
      </div>
    </CadreAdmin>
  )
}

function Texte({ n, maj }: { n: NotifAuto; maj: (m: Partial<NotifAuto>) => void }) {
  const variables = n.public === 'eleves' ? [['{prenom}', 'Prénom'], ['{moualima}', 'Sa Mouallima'], ...(n.declenchement === 'avant-cours' ? [['{heure}', 'Heure du cours']] : [])] : [['{prenom}', n.declenchement === 'avant-cours' ? 'Prénom de l’élève' : 'Prénom'], ...(n.declenchement === 'avant-cours' ? [['{heure}', 'Heure du cours']] : [])]
  if (!n.texteLibre) return (
    <fieldset className="na-bloc"><legend>Texte</legend>
      <p style={{ margin: 0, fontSize: 14 }}>{n.declenchement === 'paiement'
        ? <>Les textes des rappels d’échéance et des relances se règlent dans <Link to="/admin/abonnements?onglet=automatique">Abonnements › Relances automatiques</Link>.</>
        : 'Le texte est composé automatiquement selon ce qui se produit (nom de l’enseignante, date du cours, titre du devoir…).'}</p>
    </fieldset>
  )
  const cats = (Object.keys(CATEGORIES_VARIANTES) as CategorieVariantes[]).filter((c) => CATEGORIES_VARIANTES[c].public === n.public)
  return (
    <fieldset className="na-bloc"><legend>Texte</legend>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" aria-pressed={!!n.variantes} className={'a-filtre' + (n.variantes ? ' actif' : '')} onClick={() => maj({ variantes: n.variantes ?? cats[0] })}>Formulations variées</button>
        <button type="button" aria-pressed={!n.variantes} className={'a-filtre' + (!n.variantes ? ' actif' : '')} onClick={() => maj({ variantes: undefined, titre: n.titre || n.nom })}>Texte fixe</button>
      </div>
      {n.variantes ? (
        <label className="a-champ">Bibliothèque utilisée<select value={n.variantes} onChange={(e) => maj({ variantes: e.target.value as CategorieVariantes })}>
          {cats.map((c) => <option key={c} value={c}>{CATEGORIES_VARIANTES[c].nom}</option>)}</select>
          <span className="discret" style={{ fontSize: 12.5 }}>Une formulation différente est choisie à chaque envoi, sans reprendre celles reçues récemment par la même personne. <Link to="/admin/automatisations?onglet=formulations">Modifier la bibliothèque</Link></span>
        </label>
      ) : (
        <label className="a-champ">Titre de la notification<input value={n.titre} onChange={(e) => maj({ titre: e.target.value })} maxLength={120} required /></label>
      )}
      <label className="a-champ">Texte complémentaire (facultatif)<textarea rows={2} value={n.contenu} onChange={(e) => maj({ contenu: e.target.value })} maxLength={240} placeholder="Affiché sous le titre." /></label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{variables.map(([v, l]) => <button key={v} type="button" className="a-filtre" style={{ height: 28, fontSize: 12 }}
        onClick={() => (n.variantes ? maj({ contenu: `${n.contenu}${n.contenu && !n.contenu.endsWith(' ') ? ' ' : ''}${v}` }) : maj({ titre: `${n.titre}${n.titre && !n.titre.endsWith(' ') ? ' ' : ''}${v}` }))}>+ {l}</button>)}</div>
    </fieldset>
  )
}

function Programmation({ n, maj }: { n: NotifAuto; maj: (m: Partial<NotifAuto>) => void }) {
  if (n.declenchement === 'evenement' || n.declenchement === 'paiement') return (
    <fieldset className="na-bloc"><legend>Envoi</legend><p style={{ margin: 0, fontSize: 14 }}>{libelleProgrammation(n)}.</p></fieldset>
  )
  if (n.declenchement === 'avant-cours') return (
    <fieldset className="na-bloc"><legend>Envoi</legend>
      <label className="a-champ">Délai avant le cours<select value={n.minutesAvant} onChange={(e) => maj({ minutesAvant: Number(e.target.value) })}>
        {[15, 30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : m === 60 ? '1 heure' : `${m / 60} heures`.replace('.5', ' h 30')}</option>)}</select></label>
      <PageBouton n={n} maj={maj} />
    </fieldset>
  )
  const mensuelle = n.frequence === 'mensuelle'
  const conditions = CONDITIONS_PAR_PUBLIC[n.public]
  return (
    <fieldset className="na-bloc"><legend>Horaire et jours d’envoi</legend>
      <div className="a-form">
        <label className="a-champ">Heure (heure locale de chaque destinataire)<input type="time" value={n.heure} onChange={(e) => maj({ heure: e.target.value || '09:00' })} required /></label>
        <label className="a-champ">Fréquence<select value={mensuelle ? 'mensuelle' : 'jours'} onChange={(e) => maj(e.target.value === 'mensuelle' ? { frequence: 'mensuelle' } : { frequence: 'hebdomadaire' })}>
          <option value="jours">Certains jours de la semaine</option><option value="mensuelle">Une fois par mois</option></select></label>
      </div>
      {mensuelle ? (
        <label className="a-champ" style={{ maxWidth: 220 }}>Jour du mois<select value={n.jourDuMois} onChange={(e) => maj({ jourDuMois: Number(e.target.value) })}>{Array.from({ length: 28 }, (_, i) => i + 1).map((j) => <option key={j} value={j}>{j}</option>)}</select></label>
      ) : (
        <div role="group" aria-label="Jours d’envoi" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[1, 2, 3, 4, 5, 6, 7].map((j) => { const on = n.jours.includes(j); return <button key={j} type="button" aria-pressed={on} className={'a-filtre' + (on ? ' actif' : '')} style={{ minWidth: 48 }} onClick={() => maj({ frequence: 'hebdomadaire', jours: on ? n.jours.filter((x) => x !== j) : [...n.jours, j].sort() })}>{JOURS_COURTS[j]}</button> })}
          <button type="button" className="a-btn-discret" style={{ height: 34 }} onClick={() => maj({ frequence: 'quotidienne', jours: [1, 2, 3, 4, 5, 6, 7] })}>Tous les jours</button>
        </div>
      )}
      {!mensuelle && !n.jours.length && <p role="alert" style={{ margin: 0, fontSize: 13, color: '#8A2A22' }}>Choisissez au moins un jour.</p>}
      {n.systeme ? (
        <p className="discret" style={{ margin: 0, fontSize: 13 }}>Condition : {CONDITIONS[n.condition]}.</p>
      ) : (
        <label className="a-champ">Condition d’envoi<select value={n.condition} onChange={(e) => maj({ condition: e.target.value as NotifAuto['condition'] })}>{conditions.map((c) => <option key={c} value={c}>{CONDITIONS[c]}</option>)}</select></label>
      )}
      <PageBouton n={n} maj={maj} />
    </fieldset>
  )
}

function PageBouton({ n, maj }: { n: NotifAuto; maj: (m: Partial<NotifAuto>) => void }) {
  return (
    <div className="a-form">
      <label className="a-champ">Page ouverte en touchant la notification<select value={n.page} onChange={(e) => maj({ page: e.target.value as NotifAuto['page'] })}>{Object.entries(PAGES).map(([k, p]) => <option key={k} value={k}>{p.nom}</option>)}</select></label>
      <label className="a-champ">Texte du bouton<input value={n.bouton} onChange={(e) => maj({ bouton: e.target.value })} maxLength={30} /></label>
    </div>
  )
}

const OPTIONS_NIVEAU: [Niveau, string][] = [['obligatoire', 'Obligatoire'], ['facultative', 'Facultative'], ['non-concernee', 'Non concernée']]
function ChoixNiveau({ valeur, onChange, herite, libelle }: { valeur?: Niveau; onChange: (v?: Niveau) => void; herite?: string; libelle: string }) {
  return (
    <select aria-label={libelle} value={valeur ?? ''} onChange={(e) => onChange((e.target.value || undefined) as Niveau | undefined)} style={{ minWidth: 0 }}>
      {herite && <option value="">{herite}</option>}
      {OPTIONS_NIVEAU.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  )
}
const sans = <T,>(o: Record<string, T>, k: string, v?: T) => { const { [k]: _, ...r } = o; return v ? { ...r, [k]: v } : r }

function RegleEditeur({ n, maj }: { n: NotifAuto; maj: (m: Partial<NotifAuto>) => void }) {
  const admin = useAdmin()
  const { eleves, abonnements } = useProfils()
  const { enseignantes } = useEquipe()
  const d = useNotifsAuto()
  const [ajout, setAjout] = useState('')
  const r = n.regle
  const setR = (m: Partial<typeof r>) => maj({ regle: { ...r, ...m } })
  const formules = toutesFormules(admin)
  const groupes = Object.values(d.groupes)
  const personnes = n.public === 'eleves'
    ? Object.values(eleves).map((e) => [`eleve:${e.id}`, `${e.prenom} ${e.nom}`.trim()] as const)
    : Object.values(enseignantes).map((e) => [`enseignante:${e.id}`, `Moualima ${e.prenom} ${e.nom}`.trim()] as const)
  const nom = (k: string) => personnes.find(([x]) => x === k)?.[1] ?? k.split(':')[1]
  // Répartition actuelle, pour vérifier d'un coup d'œil.
  const repartition = useMemo(() => {
    const c: Record<Niveau, number> = { obligatoire: 0, facultative: 0, 'non-concernee': 0 }
    const dd = { ...d, notifs: { ...d.notifs, [n.id]: n } }
    for (const [k] of personnes) {
      const [type, id] = k.split(':') as ['eleve' | 'enseignante', string]
      c[calculerDestinataire({ type, id }, type === 'eleve' ? abonnements[id]?.formule : undefined, dd).niveaux[n.id] ?? 'non-concernee']++
    }
    return c
  }, [n, d, personnes.length, abonnements]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <fieldset className="na-bloc"><legend>Destinataires et caractère</legend>
      <p className="discret" style={{ margin: 0, fontSize: 13 }}><strong>Obligatoire</strong> : elle ne peut pas la désactiver · <strong>Facultative</strong> : elle peut la désactiver · <strong>Non concernée</strong> : elle ne la reçoit pas. Ordre appliqué : exception individuelle, puis groupe, puis formule, puis règle générale.</p>
      <label className="a-champ" style={{ maxWidth: 320 }}>Règle générale<ChoixNiveau libelle="Règle générale" valeur={r.defaut} onChange={(v) => setR({ defaut: v ?? 'facultative' })} /></label>
      {n.public === 'eleves' && formules.length > 0 && (
        <div><span className="a-champ" style={{ display: 'block', marginBottom: 6 }}>Par formule d’accompagnement</span>
          <div className="na-regles">{formules.map((f) => <label key={f} className="na-regle"><span>{f}</span><ChoixNiveau libelle={`Formule ${f}`} valeur={r.formules[f]} herite="Règle générale" onChange={(v) => setR({ formules: sans(r.formules, f, v) })} /></label>)}</div>
        </div>
      )}
      {n.public === 'eleves' && (
        <div><span className="a-champ" style={{ display: 'block', marginBottom: 6 }}>Par groupe d’élèves</span>
          {groupes.length ? <div className="na-regles">{groupes.map((g) => <label key={g.id} className="na-regle"><span>{g.nom} <span className="discret">({g.eleves.length})</span></span><ChoixNiveau libelle={`Groupe ${g.nom}`} valeur={r.groupes[g.id]} herite="Selon la formule" onChange={(v) => setR({ groupes: sans(r.groupes, g.id, v) })} /></label>)}</div>
            : <p className="discret" style={{ margin: 0, fontSize: 13 }}>Aucun groupe. <Link to="/admin/automatisations?onglet=groupes">Créer un groupe d’élèves</Link></p>}
        </div>
      )}
      <div><span className="a-champ" style={{ display: 'block', marginBottom: 6 }}>Exceptions individuelles</span>
        {Object.keys(r.personnes).length > 0 && <div className="na-regles" style={{ marginBottom: 8 }}>
          {Object.entries(r.personnes).map(([k, v]) => <div key={k} className="na-regle"><span>{nom(k)}</span><span style={{ display: 'flex', gap: 6, minWidth: 0 }}><ChoixNiveau libelle={`Exception ${nom(k)}`} valeur={v} onChange={(x) => setR({ personnes: sans(r.personnes, k, x) })} /><button type="button" className="a-btn-discret" aria-label={`Retirer l’exception de ${nom(k)}`} onClick={() => setR({ personnes: sans(r.personnes, k) })}>Retirer</button></span></div>)}
        </div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select aria-label="Ajouter une exception" value={ajout} onChange={(e) => setAjout(e.target.value)} style={{ flex: '1 1 220px', minWidth: 0 }}>
            <option value="">{n.public === 'eleves' ? 'Choisir une élève…' : 'Choisir une enseignante…'}</option>
            {personnes.filter(([k]) => !r.personnes[k]).sort((a, b) => a[1].localeCompare(b[1])).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <button type="button" className="a-btn-discret" disabled={!ajout} onClick={() => { setR({ personnes: { ...r.personnes, [ajout]: r.defaut === 'obligatoire' ? 'facultative' : 'obligatoire' } }); setAjout('') }}>Ajouter l’exception</button>
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 13.5, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="discret">Actuellement :</span>
        <Badge n="obligatoire">{repartition.obligatoire} obligatoire{repartition.obligatoire > 1 ? 's' : ''}</Badge>
        <Badge n="facultative">{repartition.facultative} facultative{repartition.facultative > 1 ? 's' : ''}</Badge>
        <Badge n="non-concernee">{repartition['non-concernee']} non concernée{repartition['non-concernee'] > 1 ? 's' : ''}</Badge>
      </p>
    </fieldset>
  )
}

function Apercu({ n }: { n: NotifAuto }) {
  const d = useNotifsAuto()
  const { eleves } = useProfils()
  const [k, setK] = useState(0)
  const [essai, setEssai] = useState('')
  const exemple = Object.values(eleves)[0]
  const v = { prenom: n.public === 'eleves' ? (exemple?.prenom ?? 'Maryam') : 'Amina', moualima: 'Moualima Amina', heure: '18 h 30' }
  const liste = n.variantes ? variantesDe(n.variantes, d) : []
  const titre = n.texteLibre ? remplir(n.variantes ? (liste[k % Math.max(1, liste.length)]?.texte ?? '') : n.titre, v) : exempleEvenement(n.id)
  const corps = n.texteLibre ? remplir(n.contenu, v) : ''
  const envoyerEssai = async () => {
    setEssai('Envoi…')
    const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'essai-notif', titre, detail: corps } })
    const nb = (data as { envoyes?: number })?.envoyes ?? 0
    setEssai(error ? 'L’aperçu n’a pas pu être envoyé (fonction serveur à mettre à jour ?).' : nb ? 'Aperçu envoyé sur votre téléphone.' : 'Aucun appareil : activez d’abord les notifications sur votre téléphone dans votre espace.')
  }
  return (
    <aside className="na-apercu" aria-label="Aperçu">
      <p className="a-champ" style={{ margin: '0 0 8px' }}>Aperçu</p>
      <div className="na-telephone">
        <div className="na-bulle">
          <img src="/icons/icon-192.png" alt="" width={34} height={34} style={{ borderRadius: 8, flexShrink: 0 }} onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden' }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11.5, color: '#6b5a4e' }}><span>MAISON HAFIDAT</span><span>maintenant</span></div>
            <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3, marginTop: 2, overflowWrap: 'anywhere' }}>{titre || 'Titre de la notification'}</div>
            {corps && <div style={{ fontSize: 13.5, lineHeight: 1.35, marginTop: 2, overflowWrap: 'anywhere' }}>{corps}</div>}
          </div>
        </div>
      </div>
      {n.variantes && liste.length > 1 && <button type="button" className="a-btn-discret" style={{ marginTop: 10 }} onClick={() => setK(k + 1)}>Autre formulation ({(k % liste.length) + 1}/{liste.length})</button>}
      {MODE_REEL && n.texteLibre && <button type="button" className="a-btn-discret" style={{ marginTop: 8 }} onClick={envoyerEssai}>Recevoir cet aperçu sur mon téléphone</button>}
      {essai && <p role="status" className="discret" style={{ margin: '6px 0 0', fontSize: 12.5 }}>{essai}</p>}
      <p className="discret" style={{ margin: '10px 0 0', fontSize: 12 }}>Exemple avec le prénom d’une élève ; l’apparence exacte dépend du téléphone.</p>
    </aside>
  )
}
const EXEMPLES: Record<string, string> = {
  'changement-cours': 'Ton cours avec Moualima Amina est déplacé.', 'communication-admin': 'Information de Maison Hafidat', 'nouveau-devoir': 'Nouveau devoir de Moualima Amina.',
  'devoir-commente': 'Moualima Amina a commenté ton devoir.', 'fiche-publiee': 'Ta fiche de suivi est disponible.', 'mot-suivi': 'Moualima Amina a commenté ton suivi du lundi 14 décembre.',
  'resultat-evaluation': 'Ton résultat d’évaluation est disponible.', 'nouveau-message': 'Nouveau message de Moualima Amina', 'relance-paiement': 'Ton abonnement arrive à échéance',
  'ens-alerte-suivis': 'Maryam n’a pas renseigné son suivi depuis 3 jours.', 'ens-changement-cours': 'Cours de Maryam déplacé au jeudi 17 décembre.', 'ens-communication-admin': 'Information de Maison Hafidat',
  'ens-nouveau-suivi': 'Maryam a renseigné son suivi du lundi 14 décembre.', 'ens-devoir-rendu': 'Maryam a rendu son devoir.', 'ens-nouveau-message': 'Nouveau message de Maryam',
}
const exempleEvenement = (id: string) => EXEMPLES[id] ?? 'Maison Hafidat'

/* ---------- Bibliothèque de formulations ---------- */

function Formulations() {
  const d = useNotifsAuto()
  const [cat, setCat] = useState<CategorieVariantes>('revision')
  return (
    <>
      <Note>À chaque envoi, une formulation est tirée au hasard parmi celles de la catégorie, en écartant les plus récentes reçues par la même personne : elle ne reçoit pas deux fois la même phrase de suite. Variables possibles : {'{prenom}'}, {'{moualima}'}, {'{heure}'} (rappel de cours).</Note>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '14px 0' }}>
        {(Object.keys(CATEGORIES_VARIANTES) as CategorieVariantes[]).map((c) => <button key={c} type="button" aria-pressed={cat === c} className={'a-filtre' + (cat === c ? ' actif' : '')} onClick={() => setCat(c)}>{CATEGORIES_VARIANTES[c].nom} <span className="discret">({variantesDe(c, d).length})</span></button>)}
      </div>
      <EditeurVariantes key={cat} cat={cat} />
    </>
  )
}

function EditeurVariantes({ cat }: { cat: CategorieVariantes }) {
  const d = useNotifsAuto()
  const [l, setL] = useState<Variante[]>(() => variantesDe(cat, d))
  const [modifie, setModifie] = useState(false)
  const { etat, detail, enregistrer } = useEnregistrement(COLLECTIONS)
  const utilisee = toutesNotifs(d).filter((n) => n.variantes === cat).map((n) => n.nom)
  const maj = (x: Variante[]) => { setL(x); setModifie(true) }
  return (
    <Section titre={`${CATEGORIES_VARIANTES[cat].nom} · ${l.length} formulation${l.length > 1 ? 's' : ''}`}>
      <p className="discret" style={{ margin: '0 0 10px', fontSize: 13 }}>{utilisee.length ? `Utilisée par : ${utilisee.join(', ')}.` : 'Utilisée par aucune notification pour le moment.'}</p>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {l.map((v, i) => (
          <li key={v.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <span className="discret" style={{ width: 22, paddingTop: 9, fontSize: 12.5, textAlign: 'right', flexShrink: 0 }}>{i + 1}</span>
            <textarea aria-label={`Formulation ${i + 1}`} rows={2} value={v.texte} maxLength={160} onChange={(e) => maj(l.map((x) => (x.id === v.id ? { ...x, texte: e.target.value } : x)))} style={{ flex: 1, minWidth: 0, resize: 'vertical' }} />
            <button type="button" className="a-btn-discret" aria-label={`Supprimer la formulation ${i + 1}`} onClick={() => maj(l.filter((x) => x.id !== v.id))}>Supprimer</button>
          </li>
        ))}
      </ol>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
        <button type="button" className="a-btn-discret" onClick={() => maj([...l, { id: `${cat}-${Date.now().toString(36)}`, texte: '' }])}>{IA.plus}Ajouter une formulation</button>
        <button type="button" className="a-btn" disabled={!modifie || etat === 'encours' || l.some((x) => !x.texte.trim())}
          onClick={async () => { const ok = await enregistrer(() => enregistrerVariantes(cat, l.map((x) => ({ ...x, texte: x.texte.trim() })))); if (ok) setModifie(false) }}>Enregistrer</button>
        {modifie && etat !== 'encours' && <span className="discret" style={{ fontSize: 13 }}>Modifications non enregistrées.</span>}
        {l.some((x) => !x.texte.trim()) && <span style={{ fontSize: 13, color: '#8A2A22' }}>Une formulation est vide.</span>}
      </div>
      <div style={{ marginTop: 8 }}><Etat etat={etat} detail={detail} /></div>
    </Section>
  )
}

/* ---------- Groupes d'élèves ---------- */

function Groupes() {
  const d = useNotifsAuto()
  const [edition, setEdition] = useState<GroupeEleves | null>(null)
  const { eleves } = useProfils()
  const { etat, detail, enregistrer } = useEnregistrement(COLLECTIONS)
  if (edition) return <EditeurGroupe g={edition} fermer={() => setEdition(null)} />
  return (
    <>
      <Note>Un groupe permet d’appliquer une même règle à plusieurs élèves, par exemple les élèves dispensées de suivi quotidien.</Note>
      <div style={{ margin: '14px 0' }}><button type="button" className="a-btn" onClick={() => setEdition({ id: `ge-${Date.now().toString(36)}`, nom: '', eleves: [] })}>{IA.plus}Nouveau groupe</button></div>
      <Etat etat={etat} detail={detail} />
      {Object.values(d.groupes).length ? (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
          {Object.values(d.groupes).sort((a, b) => a.nom.localeCompare(b.nom)).map((g) => (
            <li key={g.id} className="na-ligne">
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700 }}>{g.nom}</span>
                <span className="discret" style={{ display: 'block', fontSize: 13, overflowWrap: 'anywhere' }}>{g.eleves.map((e) => eleves[e]?.prenom ?? e).join(', ') || 'Aucune élève'}</span>
              </span>
              <span style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button type="button" className="a-btn-discret" onClick={() => setEdition(g)}>Modifier</button>
                <button type="button" className="a-btn-discret" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm(`Supprimer le groupe « ${g.nom} » ? Ses règles de notifications seront retirées.`)) void enregistrer(() => supprimerGroupe(g.id)) }}>Supprimer</button>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="discret" style={{ fontSize: 14 }}>Aucun groupe pour le moment.</p>}
    </>
  )
}

function EditeurGroupe({ g: depart, fermer }: { g: GroupeEleves; fermer: () => void }) {
  const [g, setG] = useState(depart)
  const [filtre, setFiltre] = useState('')
  const { eleves } = useProfils()
  const { etat, detail, enregistrer } = useEnregistrement(COLLECTIONS)
  const liste = Object.values(eleves).filter((e) => `${e.prenom} ${e.nom}`.toLowerCase().includes(filtre.toLowerCase())).sort((a, b) => a.prenom.localeCompare(b.prenom))
  return (
    <Section titre={depart.nom ? `Groupe « ${depart.nom} »` : 'Nouveau groupe'}>
      <div style={{ display: 'grid', gap: 12, maxWidth: 640 }}>
        <label className="a-champ">Nom du groupe<input value={g.nom} onChange={(e) => setG({ ...g, nom: e.target.value })} placeholder="Ex. : Dispensées de suivi" /></label>
        <label className="a-champ">Rechercher une élève<input value={filtre} onChange={(e) => setFiltre(e.target.value)} /></label>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 340, overflowY: 'auto', border: '1px solid var(--sable)', borderRadius: 8 }}>
          {liste.map((e) => { const on = g.eleves.includes(e.id); return (
            <li key={e.id} style={{ borderBottom: '1px solid var(--sable)' }}>
              <label style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 12px', cursor: 'pointer' }}>
                <input type="checkbox" checked={on} onChange={() => setG({ ...g, eleves: on ? g.eleves.filter((x) => x !== e.id) : [...g.eleves, e.id] })} />
                <span>{e.prenom} {e.nom}</span>
              </label>
            </li>) })}
          {!liste.length && <li className="discret" style={{ padding: 12 }}>Aucune élève.</li>}
        </ul>
        <p className="discret" style={{ margin: 0, fontSize: 13 }}>{g.eleves.length} élève{g.eleves.length > 1 ? 's' : ''} sélectionnée{g.eleves.length > 1 ? 's' : ''}.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="a-btn" disabled={!g.nom.trim() || etat === 'encours'} onClick={async () => { const ok = await enregistrer(() => enregistrerGroupe({ ...g, nom: g.nom.trim() })); if (ok) fermer() }}>Enregistrer</button>
          <button type="button" className="a-btn-discret" onClick={fermer}>Annuler</button>
        </div>
        <Etat etat={etat} detail={detail} />
      </div>
    </Section>
  )
}

/* ---------- Autorisation des notifications ---------- */

function Autorisation() {
  const d = useNotifsAuto()
  const admin = useAdmin()
  const { eleves } = useProfils()
  const [r, setR] = useState(d.reglages)
  const [ajout, setAjout] = useState('')
  const [modifie, setModifie] = useState(false)
  const { etat, detail, enregistrer } = useEnregistrement(COLLECTIONS)
  const a = r.autorisation
  const maj = (m: Partial<typeof a>) => { setR({ ...r, autorisation: { ...a, ...m } }); setModifie(true) }
  const choix = (valeur: Insistance | undefined, onChange: (v?: Insistance) => void, libelle: string, herite?: string) => (
    <select aria-label={libelle} value={valeur ?? ''} onChange={(e) => onChange((e.target.value || undefined) as Insistance | undefined)} style={{ minWidth: 0 }}>
      {herite && <option value="">{herite}</option>}
      {(Object.keys(INSISTANCES) as Insistance[]).map((k) => <option key={k} value={k}>{INSISTANCES[k].nom}</option>)}
    </select>
  )
  return (
    <>
      <Note>À la première connexion, l’application demande d’autoriser les notifications. Ici, vous choisissez à quel point elle insiste. Sur les appareils qui ne peuvent pas recevoir de notifications, l’accès n’est jamais bloqué : l’élève retrouve tout dans le centre de notifications de l’application.</Note>
      <ul style={{ margin: '12px 0', paddingLeft: 18, fontSize: 14, display: 'grid', gap: 4 }}>
        {(Object.keys(INSISTANCES) as Insistance[]).map((k) => <li key={k}><strong>{INSISTANCES[k].nom}</strong> : {INSISTANCES[k].detail}</li>)}
      </ul>
      <fieldset className="na-bloc" style={{ maxWidth: 760 }}><legend>Règles</legend>
        <label className="a-champ" style={{ maxWidth: 320 }}>Règle générale{choix(a.defaut, (v) => maj({ defaut: v ?? 'invitation' }), 'Règle générale')}</label>
        <div><span className="a-champ" style={{ display: 'block', marginBottom: 6 }}>Par formule</span>
          <div className="na-regles">{toutesFormules(admin).map((f) => <label key={f} className="na-regle"><span>{f}</span>{choix(a.formules[f], (v) => maj({ formules: sans(a.formules, f, v) }), `Formule ${f}`, 'Règle générale')}</label>)}</div>
        </div>
        {Object.values(d.groupes).length > 0 && <div><span className="a-champ" style={{ display: 'block', marginBottom: 6 }}>Par groupe</span>
          <div className="na-regles">{Object.values(d.groupes).map((g) => <label key={g.id} className="na-regle"><span>{g.nom}</span>{choix(a.groupes[g.id], (v) => maj({ groupes: sans(a.groupes, g.id, v) }), `Groupe ${g.nom}`, 'Selon la formule')}</label>)}</div>
        </div>}
        <div><span className="a-champ" style={{ display: 'block', marginBottom: 6 }}>Exceptions individuelles</span>
          {Object.keys(a.eleves).length > 0 && <div className="na-regles" style={{ marginBottom: 8 }}>{Object.entries(a.eleves).map(([id, v]) => (
            <div key={id} className="na-regle"><span>{eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}` : id}</span><span style={{ display: 'flex', gap: 6, minWidth: 0 }}>{choix(v, (x) => maj({ eleves: sans(a.eleves, id, x) }), `Exception ${eleves[id]?.prenom ?? id}`)}<button type="button" className="a-btn-discret" onClick={() => maj({ eleves: sans(a.eleves, id) })}>Retirer</button></span></div>))}</div>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select aria-label="Ajouter une exception" value={ajout} onChange={(e) => setAjout(e.target.value)} style={{ flex: '1 1 220px', minWidth: 0 }}>
              <option value="">Choisir une élève…</option>
              {Object.values(eleves).filter((e) => !a.eleves[e.id]).sort((x, y) => x.prenom.localeCompare(y.prenom)).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
            </select>
            <button type="button" className="a-btn-discret" disabled={!ajout} onClick={() => { maj({ eleves: { ...a.eleves, [ajout]: 'bloquant' } }); setAjout('') }}>Ajouter l’exception</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="a-btn" disabled={!modifie || etat === 'encours'} onClick={async () => { const ok = await enregistrer(() => enregistrerReglages(r)); if (ok) setModifie(false) }}>Enregistrer</button>
          {modifie && etat !== 'encours' && <span className="discret" style={{ fontSize: 13 }}>Modifications non enregistrées.</span>}
        </div>
        <Etat etat={etat} detail={detail} />
      </fieldset>
    </>
  )
}
