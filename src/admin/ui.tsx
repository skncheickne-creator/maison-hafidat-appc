// Éléments d'interface de l'administration : cadre adaptatif, en-têtes, recherche, filtres, listes et badges.

import type { CSSProperties, ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { compteActif, maj, peut, useAdmin, type Permission } from './store'
import { useGroupePedagogique } from '../messagerie/groupePedagogique'

/* ---------- Icônes fines ---------- */

const t = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
export const IA = {
  accueil: <svg {...t}><path d="M4 11l8-6 8 6v8h-5v-5H9v5H4z" /></svg>,
  eleves: <svg {...t}><circle cx="9" cy="9" r="3.5" /><path d="M3 19c1-3.5 3.3-5 6-5s5 1.5 6 5" /><path d="M16 6.5a3 3 0 0 1 0 5.5M18 14.5c1.4.7 2.4 2.2 3 4.5" /></svg>,
  enseignantes: <svg {...t}><path d="M12 4c-3.3 0-5.5 2.5-5.5 5.8 0 2.3 1 4.1 2.4 5.2L6 20h12l-2.9-5c1.4-1.1 2.4-2.9 2.4-5.2C17.5 6.5 15.3 4 12 4z" /><path d="M9.5 9.5c.6-1.2 1.4-1.8 2.5-1.8s1.9.6 2.5 1.8" /></svg>,
  messages: <svg {...t}><path d="M4 6h16v10H9l-5 4z" /></svg>,
  menu: <svg {...t}><path d="M4 7h16M4 12h16M4 17h10" /></svg>,
  suivi: <svg {...t}><path d="M5 4h14v16H5z" /><path d="M8.5 9l1.8 1.8L14 7.2M8.5 15h7" /></svg>,
  abonnements: <svg {...t}><rect x="3.5" y="6" width="17" height="12" rx="2" /><path d="M3.5 10h17M7 14.5h3.5" /></svg>,
  contacts: <svg {...t}><rect x="5" y="3.5" width="14" height="17" rx="2" /><circle cx="12" cy="10" r="2.6" /><path d="M8.5 16.5c.8-1.8 2-2.7 3.5-2.7s2.7.9 3.5 2.7M3 8h2M3 12h2M3 16h2" /></svg>,
  email: <svg {...t}><rect x="3.5" y="5.5" width="17" height="13" rx="1.5" /><path d="M4 7l8 6 8-6" /></svg>,
  annonce: <svg {...t}><path d="M4 10v4h3l7 4V6L7 10z" /><path d="M17.5 9.5a3.5 3.5 0 0 1 0 5" /></svg>,
  avertissement: <svg {...t}><path d="M12 4l9 16H3z" /><path d="M12 10v4.5M12 17.2v.1" /></svg>,
  auto: <svg {...t}><circle cx="12" cy="12" r="7.5" /><path d="M12 7.5V12l3 2" /><path d="M19.5 4.5v3h-3" /></svg>,
  ressources: <svg {...t}><rect x="4" y="4" width="6" height="16" rx="1" /><rect x="12" y="4" width="4" height="16" rx="1" /><path d="M18 5l3 .8-3.6 14-3-.8" /></svg>,
  documents: <svg {...t}><path d="M7 3.5h7l4 4V20.5H7z" /><path d="M14 3.5v4h4M9.5 12h6M9.5 15.5h6" /></svg>,
  calendrier: <svg {...t}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>,
  comptes: <svg {...t}><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14v2.5" /></svg>,
  journal: <svg {...t}><path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z" /><path d="M9 9h6M9 12.5h6M9 16h4" /></svg>,
  drapeau: <svg {...t}><path d="M6 21V4M6 4h11l-2 4 2 4H6" /></svg>,
  historique: <svg {...t}><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" /><path d="M3.5 4.5V8H7M12 8v4.5l3 1.8" /></svg>,
  profil: <svg {...t}><circle cx="12" cy="9" r="3.6" /><path d="M5 20c1.3-3.7 3.9-5.5 7-5.5s5.7 1.8 7 5.5" /></svg>,
  reglages: <svg {...t}><circle cx="12" cy="12" r="2.8" /><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" /></svg>,
  deconnexion: <svg {...t}><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" /></svg>,
  plus: <svg {...t}><path d="M12 5v14M5 12h14" /></svg>,
  ajoutEleve: <svg {...t}><circle cx="10" cy="9" r="3.5" /><path d="M4 19c1-3.5 3.3-5 6-5 1.3 0 2.5.3 3.5 1M18 13v6M15 16h6" /></svg>,
  ajoutEns: <svg {...t}><path d="M10 4c-3 0-5 2.3-5 5.3 0 2 .9 3.7 2.2 4.7L4.5 19H13" /><path d="M14.4 11.5c.7-1 1.1-2.3 1.1-3.6" /><path d="M18 13v6M15 16h6" /></svg>,
  loupe: <svg {...t} width={19} height={19}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>,
  fleche: <svg {...t} width={16} height={16}><path d="M9 6l6 6-6 6" /></svg>,
  retour: <svg {...t} width={20} height={20}><path d="M15 5l-7 7 7 7" /></svg>,
}

/* ---------- Rubriques et état de chaque fonctionnalité ---------- */

export type EtatFonction = 'demo' | 'partiel' | 'service' | 'serveur'
export const ETATS: Record<EtatFonction, { nom: string; fond: string; encre: string }> = {
  demo: { nom: 'Opérationnel en démonstration', fond: '#E1E7D3', encre: '#3F4A26' },
  partiel: { nom: 'Partiellement opérationnel', fond: '#EFE0C6', encre: '#6B4A1F' },
  service: { nom: 'Service externe à connecter', fond: '#E3E6EA', encre: '#3F5A6B' },
  serveur: { nom: 'Nécessite le serveur', fond: '#EEE3EA', encre: '#6B3F5C' },
}
export interface Rubrique { cle: string; nom: string; lien: string; icone: ReactNode; groupe: string; permission?: Permission | 'fondatrice'; etat: EtatFonction; detail: string; cache?: boolean; parent?: string }
/** Groupe présent seulement dans la barre latérale (sur téléphone, ces rubriques sont dans la barre du bas). */
export const GROUPE_QUOTIDIEN = 'Au quotidien'
export const RUBRIQUES: Rubrique[] = [
  { cle: 'accueil', nom: 'Accueil', lien: '/admin', icone: IA.accueil, groupe: GROUPE_QUOTIDIEN, etat: 'demo', detail: 'Actions rapides et éléments à traiter' },
  { cle: 'eleves', nom: 'Élèves', lien: '/admin/eleves', icone: IA.eleves, groupe: GROUPE_QUOTIDIEN, permission: 'eleves', etat: 'demo', detail: 'Dossiers, inscriptions, attributions et accès' },
  { cle: 'enseignantes', nom: 'Enseignantes', lien: '/admin/enseignantes', icone: IA.enseignantes, groupe: GROUPE_QUOTIDIEN, permission: 'enseignantes', etat: 'demo', detail: 'Dossiers, élèves attribuées et supervision' },
  { cle: 'messages', nom: 'Messages', lien: '/admin/messages', icone: IA.messages, groupe: GROUPE_QUOTIDIEN, etat: 'partiel', detail: 'Messagerie interne, messages collectifs et groupes' },

  { cle: 'contacts', nom: 'Contacts', lien: '/admin/contacts', icone: IA.contacts, groupe: 'Gestion de l’institut', permission: 'eleves', etat: 'demo', detail: 'Annuaire interne des élèves et des enseignantes' },
  { cle: 'abonnements', nom: 'Abonnements et paiements', lien: '/admin/abonnements', icone: IA.abonnements, groupe: 'Gestion de l’institut', permission: 'paiements', etat: 'demo', detail: 'Formules, échéances, paiements et relances' },
  { cle: 'documents', nom: 'Documents', lien: '/admin/documents', icone: IA.documents, groupe: 'Gestion de l’institut', permission: 'documents', etat: 'demo', detail: 'Contrats, règlements et documents individuels' },
  { cle: 'avertissements', nom: 'Avertissements', lien: '/admin/avertissements', icone: IA.avertissement, groupe: 'Gestion de l’institut', permission: 'eleves', etat: 'partiel', detail: 'Avertissements administratifs et pédagogiques' },

  { cle: 'pedagogie', nom: 'Suivi pédagogique', lien: '/admin/pedagogie', icone: IA.suivi, groupe: 'Pédagogie', permission: 'pedagogie', etat: 'partiel', detail: 'Suivis, fiches, évaluations et présences' },
  { cle: 'evaluations', nom: 'Évaluations', lien: '/admin/evaluations', icone: IA.suivi, groupe: 'Pédagogie', permission: 'pedagogie', etat: 'partiel', detail: 'Évaluations, rattrapages, résultats et import Google Forms' },
  { cle: 'signalements', nom: 'Signalements des enseignantes', lien: '/admin/signalements', icone: IA.drapeau, groupe: 'Pédagogie', permission: 'pedagogie', etat: 'demo', detail: 'Difficultés signalées par les enseignantes' },
  { cle: 'formations', nom: 'Formations et séminaires', lien: '/admin/formations', icone: IA.calendrier, groupe: 'Pédagogie', etat: 'partiel', detail: 'Séminaires, chapitres, replays et supports' },
  { cle: 'planning', nom: 'Planning des cours', lien: '/admin/planning', icone: IA.calendrier, groupe: 'Pédagogie', etat: 'partiel', detail: 'Créneaux, reports, absences et rattrapages' },
  { cle: 'calendrier', nom: 'Calendrier de l’institut', lien: '/admin/calendrier', icone: IA.calendrier, groupe: 'Pédagogie', etat: 'demo', detail: 'Vacances, séminaires, réunions et fermetures' },
  { cle: 'categories', nom: 'Catégories pédagogiques', lien: '/admin/categories', icone: IA.suivi, groupe: 'Pédagogie', permission: 'pedagogie', etat: 'partiel', detail: 'Révision, Tajwid, Nourania… : noms, couleurs, ordre, archives' },
  { cle: 'ressources', nom: 'Ressources', lien: '/admin/contenus', icone: IA.ressources, groupe: 'Pédagogie', permission: 'ressources', etat: 'partiel', detail: 'Bibliothèque des élèves' },

  { cle: 'emails', nom: 'E-mails', lien: '/admin/emails', icone: IA.email, groupe: 'Communication', permission: 'emails', etat: 'service', detail: 'Rédaction, modèles, brouillons et programmation' },
  { cle: 'sondages', nom: 'Sondages', lien: '/admin/sondages', icone: IA.annonce, groupe: 'Communication', etat: 'partiel', detail: 'Questions aux élèves, résultats et participation' },
  { cle: 'annonces', nom: 'Annonces', lien: '/admin/annonces', icone: IA.annonce, groupe: 'Communication', etat: 'demo', detail: 'Annonces pour l’institut ou certains groupes' },
  { cle: 'reglements', nom: 'Règlements intérieurs', lien: '/admin/reglements', icone: IA.documents, groupe: 'Gestion de l’institut', etat: 'partiel', detail: 'Règlements des élèves et des enseignantes' },
  { cle: 'remunerations', nom: 'Rémunérations', lien: '/admin/remunerations', icone: IA.abonnements, groupe: 'Gestion de l’institut', permission: 'paiements', etat: 'partiel', detail: 'Modalités et relevés mensuels des enseignantes' },
  { cle: 'automatisations', nom: 'Notifications automatiques', lien: '/admin/automatisations', icone: IA.auto, groupe: 'Communication', permission: 'automatisations', etat: 'serveur', detail: 'Rappels quotidiens, formulations, obligatoires ou facultatives' },
  { cle: 'notifications-perso', nom: 'Notifications ponctuelles', lien: '/admin/notifications-perso', icone: IA.annonce, groupe: 'Communication', etat: 'serveur', detail: 'Annonces illustrées, envoyées maintenant ou programmées' },

  { cle: 'guide', nom: 'Guide administratif', lien: '/admin/guide', icone: IA.journal, groupe: 'Administration', etat: 'demo', detail: 'Procédures internes pour les administratrices' },
  { cle: 'comptes', nom: 'Comptes et autorisations', lien: '/admin/comptes', icone: IA.comptes, groupe: 'Administration', permission: 'fondatrice', etat: 'serveur', detail: 'Comptes administratifs et droits d’accès' },
  { cle: 'journal', nom: 'Journal des actions', lien: '/admin/journal', icone: IA.historique, groupe: 'Administration', permission: 'fondatrice', etat: 'demo', detail: 'Historique des actions importantes' },
  { cle: 'moncompte', nom: 'Mon profil', lien: '/admin/mon-compte', icone: IA.profil, groupe: 'Administration', etat: 'demo', detail: 'Prénom et avatar' },
  { cle: 'parametres', nom: 'Paramètres', lien: '/admin/parametres', icone: IA.reglages, groupe: 'Administration', etat: 'demo', detail: 'Formules et tarifs, import, services' },

  // Accessibles depuis « Paramètres »
  { cle: 'formules', nom: 'Formules et tarifs', lien: '/admin/abonnements?onglet=formules', icone: IA.abonnements, groupe: 'Administration', permission: 'paiements', etat: 'demo', detail: 'Séances, tarifs et modalités de chaque formule', cache: true, parent: 'parametres' },
  { cle: 'diagnostic', nom: 'Diagnostic de l’installation', lien: '/admin/diagnostic', icone: IA.reglages, groupe: 'Administration', permission: 'fondatrice', etat: 'serveur', detail: 'Scripts, fonction serveur, e-mails, notifications', cache: true, parent: 'parametres' },
  { cle: 'import', nom: 'Import depuis Notion', lien: '/admin/import', icone: IA.documents, groupe: 'Administration', permission: 'fondatrice', etat: 'partiel', detail: 'Reprendre les fiches et les suivis existants', cache: true, parent: 'parametres' },
]
const GROUPES = [...new Set(RUBRIQUES.map((r) => r.groupe))]
const actifDe = (r?: Rubrique) => r?.parent ?? r?.cle
const parCle = (cle: string) => RUBRIQUES.find((r) => r.cle === cle)

export function BadgeEtat({ etat, court }: { etat: EtatFonction; court?: boolean }) {
  const e = ETATS[etat]
  return <span className="a-badge" style={{ background: e.fond, color: e.encre }}>{court ? { demo: 'Démo', partiel: 'Partiel', service: 'Service à connecter', serveur: 'Serveur requis' }[etat] : e.nom}</span>
}
export const Statut = ({ fond, encre, children }: { fond: string; encre: string; children: ReactNode }) => <span className="a-badge" style={{ background: fond, color: encre }}>{children}</span>

/* ---------- Cadre ---------- */

/** `actif` : clé de la rubrique (les anciennes pages passent encore leur nom affiché). */
export default function CadreAdmin({ actif, children }: { actif: string; children: ReactNode }) {
  useGroupePedagogique()
  const d = useAdmin()
  const compte = compteActif(d)
  const rub = parCle(actif) ?? RUBRIQUES.find((r) => r.nom === actif || (actif === 'Contenus' && r.cle === 'ressources') || (actif === 'Abonnements' && r.cle === 'abonnements'))
  const autorise = !rub?.permission || peut(rub.permission, d)
  const visibles = RUBRIQUES.filter((r) => !r.cache && (!r.permission || peut(r.permission, d)))
  return (
    <div className="admin">
      <aside className="admin-cote" aria-label="Administration">
        <Link to="/admin" style={{ textDecoration: 'none', color: 'inherit', padding: '0 12px' }}>
          <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, color: 'var(--beige)', lineHeight: 1 }}>Maison Hafidat</span>
          <span style={{ display: 'block', marginTop: 5, fontSize: 10.5, letterSpacing: '.16em', textTransform: 'uppercase', color: '#C9AE93' }}>Administration</span>
        </Link>
        <nav style={{ marginTop: 22, flex: 1, overflowY: 'auto' }}>
          {GROUPES.map((g) => {
            const items = visibles.filter((r) => r.groupe === g)
            if (!items.length) return null
            return (
              <div key={g} style={{ marginTop: 14 }}>
                <p style={{ margin: '0 12px 4px', fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase', color: '#A88E78' }}>{g}</p>
                {items.map((r) => (
                  <NavLink key={r.cle} to={r.lien} end={r.lien === '/admin'} className={() => 'admin-lien' + (actifDe(rub) === r.cle ? ' actif' : '')}>
                    {r.icone}<span>{r.nom}</span>
                  </NavLink>
                ))}
              </div>
            )
          })}
        </nav>
        <div style={{ borderTop: '1px solid rgba(255,240,220,.12)', padding: '14px 12px 0', fontSize: 12.5, color: '#E6D2BA' }}>
          <p style={{ margin: 0, fontWeight: 700 }}>{compte.role === 'fondatrice' ? 'Fondatrice' : `${compte.prenom} ${compte.nom}`}</p>
          <p style={{ margin: '2px 0 8px', color: '#A88E78' }}>{compte.role === 'fondatrice' ? compte.email : 'Administratrice'}</p>
          {compte.role !== 'fondatrice' && <button type="button" onClick={() => maj(() => ({ session: 'fondatrice' }))} style={{ display: 'block', margin: '0 0 6px', padding: 0, border: 0, background: 'none', color: '#E6D2BA', font: '12px var(--texte)', textDecoration: 'underline', cursor: 'pointer' }}>Revenir au compte fondatrice (démo)</button>}
          <Link to="/?deconnexion=1" style={{ color: '#C9AE93', fontSize: 12 }}>Se déconnecter</Link>
        </div>
      </aside>

      <main className="admin-principal">
        {compte.role !== 'fondatrice' && <p className="a-apercu">Aperçu du compte de {compte.prenom} (administratrice) · <button type="button" onClick={() => maj(() => ({ session: 'fondatrice' }))}>revenir au compte fondatrice</button></p>}
        {autorise ? children : (
          <div style={{ paddingTop: 30 }}>
            <h1 className="titre-page">Accès réservé</h1>
            <p className="discret" style={{ fontSize: 14.5, maxWidth: 460 }}>Votre compte n’a pas l’autorisation « {rub?.permission === 'fondatrice' ? 'Fondatrice' : rub?.permission} ». Demandez-la à la fondatrice.</p>
            <Link to="/admin" className="a-btn" style={{ marginTop: 10 }}>Retour à l’accueil</Link>
          </div>
        )}
      </main>

      <nav className="barre admin-barre" aria-label="Navigation administration">
        {([['/admin', 'Accueil', IA.accueil, true], ['/admin/eleves', 'Élèves', IA.eleves], ['/admin/enseignantes', 'Enseignantes', IA.enseignantes], ['/admin/messages', 'Messages', IA.messages], ['/admin/menu', 'Menu', IA.menu]] as [string, string, ReactNode, boolean?][]).map(([lien, nom, ic, fin]) => {
          const dansMenu = lien === '/admin/menu' && (actif === 'menu' || (rub && rub.groupe !== GROUPE_QUOTIDIEN))
          return (
            <NavLink key={lien} to={lien} end={fin} className={() => (dansMenu || (rub?.groupe === GROUPE_QUOTIDIEN && rub.lien === lien) ? 'active' : '')}>{ic}{nom}</NavLink>
          )
        })}
      </nav>
    </div>
  )
}

/* ---------- En-tête de page ---------- */

export function EnTeteAdmin({ titre, surtitre, retour, actions, etat, children }: { titre: string; surtitre?: string; retour?: string; actions?: ReactNode; etat?: EtatFonction; children?: ReactNode }) {
  return (
    <header style={{ marginBottom: 18 }}>
      {retour && <Link to={retour} className="a-retour">{IA.retour}<span>{surtitre ?? 'Retour'}</span></Link>}
      {!retour && <Link to="/admin/menu" className="a-retour a-retour-menu">{IA.retour}<span>{surtitre ?? 'Retour'}</span></Link>}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <h1 className="titre-page a-titre">{titre}</h1>
        {actions && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{actions}</div>}
      </div>
      {(etat || children) && <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontSize: 13 }}>{etat && <BadgeEtat etat={etat} />}{children}</div>}
    </header>
  )
}

/* ---------- Recherche et filtres ---------- */

export function Recherche({ valeur, onChange, placeholder }: { valeur: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="a-recherche">
      {IA.loupe}
      <span className="sr">{placeholder}</span>
      <input type="search" value={valeur} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  )
}
export function Filtres<T extends string>({ options, valeur, onChange, label }: { options: [T, string, number?][]; valeur: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="a-filtres" role="group" aria-label={label}>
      {options.map(([v, nom, nb]) => (
        <button key={v} type="button" aria-pressed={valeur === v} className={'a-filtre' + (valeur === v ? ' actif' : '')} onClick={() => onChange(v)}>
          {nom}{nb !== undefined && <span className="a-nb">{nb}</span>}
        </button>
      ))}
    </div>
  )
}
export function Selecteur({ label, valeur, onChange, options }: { label: string; valeur: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="a-select">
      <span className="sr">{label}</span>
      <select value={valeur} onChange={(e) => onChange(e.target.value)} aria-label={label}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
    </label>
  )
}

/* ---------- Listes : compactes sur téléphone, tableau sur ordinateur ---------- */

export type Colonne = { titre: string; largeur?: string; mobile?: 'titre' | 'detail' | 'droite' | 'cache' | 'bloc' }
export function Tableau({ colonnes, lignes, vide = 'Aucun résultat.' }: { colonnes: Colonne[]; lignes: { cle: string; lien?: string; cellules: ReactNode[] }[]; vide?: string }) {
  const grille = { '--cols': colonnes.map((c) => c.largeur ?? '1fr').join(' ') } as CSSProperties
  if (!lignes.length) return <Vide>{vide}</Vide>
  return (
    <div className="a-tableau" role="table" style={grille}>
      <div className="a-tete" role="row">{colonnes.map((c) => <span key={c.titre} role="columnheader">{c.titre}</span>)}</div>
      {lignes.map((l) => {
        const cellules = l.cellules.map((x, i) => <span key={i} role="cell" className={'c-' + (colonnes[i].mobile ?? 'detail')}>{x}</span>)
        return l.lien
          ? <Link key={l.cle} to={l.lien} role="row" className="a-rangee">{cellules}<span className="a-chevron" aria-hidden="true">{IA.fleche}</span></Link>
          : <div key={l.cle} role="row" className="a-rangee">{cellules}</div>
      })}
    </div>
  )
}

export const Vide = ({ children }: { children: ReactNode }) => <p className="discret" style={{ margin: '16px 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>{children}</p>

export function Section({ titre, action, children, style }: { titre: string; action?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <section style={{ marginTop: 28, ...style }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
        <h2 className="titre-section" style={{ fontSize: 22 }}>{titre}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Encadré d'information sur ce qui n'est pas encore branché. */
export function Note({ children, ton = 'info' }: { children: ReactNode; ton?: 'info' | 'ok' | 'alerte' }) {
  const c = { info: ['#F3E4CC', '#5C4A3F'], ok: ['#E1E7D3', '#3F4A26'], alerte: ['#F2D9D3', '#8A2A22'] }[ton]
  return <p role={ton === 'info' ? undefined : 'status'} style={{ margin: '12px 0 0', padding: '10px 14px', borderRadius: 6, background: c[0], color: c[1], fontSize: 13.5, lineHeight: 1.5 }}>{children}</p>
}

export const dateFr = (iso: string) => new Date(iso.length <= 10 ? iso + 'T12:00' : iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
export const dateHeureFr = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const euros = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
