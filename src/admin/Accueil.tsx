// Accueil de l'administration : en-tête, actions rapides, à traiter, calendrier (deux prochains événements), mes outils.

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import AvatarPerso from '../commun/AvatarPerso'
import { Cloche } from '../commun/Icones'
import { useMessagerie } from '../commun/messagerieStore'
import { useProfils } from '../profil/store'
import { conversationsAdmin } from './conversations'
import { TYPES_EVENEMENT_ADMIN, aujourdhui, compteActif, peut, useAdmin, type Permission } from './store'
import CadreAdmin, { IA, dateFr } from './ui'
import { joursManquants, useSuivis } from '../suivi/store'
import { SEUIL_ALERTE } from '../suivi/notifs'
import { useProgrammes } from '../programme/store'

export const ACTIONS_RAPIDES: [string, string, ReactNode, Permission | null][] = [
  ['Ajouter une élève', '/admin/eleves/nouvelle', IA.ajoutEleve, 'eleves'],
  ['Ajouter une enseignante', '/admin/enseignantes/nouvelle', IA.ajoutEns, 'enseignantes'],
  ['Envoyer un e-mail', '/admin/emails/nouveau', IA.email, 'emails'],
  ['Publier une ressource', '/admin/contenus/nouvelle', IA.ressources, 'ressources'],
  ['Publier une annonce', '/admin/annonces/nouvelle', IA.annonce, null],
  ['Ajouter un document', '/admin/documents?ajout=1', IA.documents, 'documents'],
]

export const joursAvant = (iso: string) => Math.round((new Date(iso + 'T12:00').getTime() - new Date(aujourdhui() + 'T12:00').getTime()) / 86400000)

const TitreSection = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
    <h2 className="titre-section" style={{ fontSize: 22 }}>{children}</h2>
    {action}
  </div>
)

export default function AccueilAdmin() {
  const d = useAdmin()
  const { abonnements } = useProfils()
  const { conversations } = useMessagerie('admin', conversationsAdmin)
  const compte = compteActif(d)
  const auj = aujourdhui()
  const suivi = (id: string) => d.eleves[id] && d.eleves[id].statut !== 'ancienne'
  const aRenouveler = Object.entries(abonnements).filter(([id, a]) => suivi(id) && joursAvant(a.renouvellement) >= 0 && joursAvant(a.renouvellement) <= 14).length
  const nonLus = conversations.reduce((t, c) => t + (c.nonLus ?? 0), 0)
  const notifs = d.notifications.filter((n) => !n.lu).length
  const ds = useSuivis(); useProgrammes()

  const aTraiter: { icone: ReactNode; titre: string; sous?: string; nb: number; lien: string; permission: Permission | null }[] = [
    { icone: IA.suivi, titre: 'Suivis non renseignés', sous: `Élèves sans suivi depuis ${SEUIL_ALERTE} jours ou plus`, nb: Object.values(d.eleves).filter((x) => (x.statut === 'active' || x.statut === 'inscription') && joursManquants(x.id, 7, ds).length >= SEUIL_ALERTE).length, lien: '/admin/pedagogie?statut=non-renseigne', permission: 'pedagogie' },
    { icone: IA.ajoutEleve, titre: 'Inscriptions en cours', sous: 'Dossiers à finaliser', nb: Object.values(d.eleves).filter((e) => e.statut === 'inscription').length, lien: '/admin/eleves?statut=inscription', permission: 'eleves' },
    { icone: IA.abonnements, titre: 'Paiements à relancer', sous: 'Échéances dépassées', nb: d.paiements.filter((p) => p.statut === 'attente').length, lien: '/admin/abonnements?onglet=paiements', permission: 'paiements' },
    { icone: IA.calendrier, titre: 'Abonnements à renouveler', sous: 'Prochaines échéances', nb: aRenouveler, lien: '/admin/abonnements?filtre=renouveler', permission: 'paiements' },
    { icone: IA.messages, titre: 'Messages non lus', nb: nonLus, lien: '/admin/messages', permission: null },
  ]
  const signalements = d.signalements.filter((s) => s.statut !== 'resolu').length
  if (signalements) aTraiter.splice(2, 0, { icone: IA.drapeau, titre: 'Signalements des enseignantes', sous: 'Difficultés à examiner', nb: signalements, lien: '/admin/signalements', permission: 'pedagogie' })

  const evenements = d.calendrier.filter((e) => (e.fin ?? e.debut) >= auj).sort((a, b) => a.debut.localeCompare(b.debut)).slice(0, 2)
  const outils: [string, string, ReactNode, Permission | null][] = [
    ['Annuaire des contacts', '/admin/contacts', IA.contacts, 'eleves'],
    ['Messages automatiques', '/admin/automatisations', IA.auto, 'automatisations'],
    ['Guide administratif', '/admin/guide', IA.journal, null],
  ]

  return (
    <CadreAdmin actif="accueil">
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Link to="/admin/mon-compte" aria-label="Mon profil" style={{ flexShrink: 0, display: 'flex' }}>
          <AvatarPerso p={{ avatar: compte.avatar ?? 'ivoire', photo: compte.photo, prenom: compte.prenom || 'Fondatrice' }} taille={46} label="" />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600, lineHeight: 1.1 }}>As salam aleyki{compte.prenom ? ` ${compte.prenom}` : ''}</p>
          <p className="discret" style={{ margin: '2px 0 0', fontSize: 12 }}>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}</p>
        </div>
        <Link to="/admin/notifications" aria-label={`Notifications${notifs ? ` : ${notifs} non lues` : ''}`} className="a-cloche">
          <Cloche taille={22} />
          {notifs > 0 && <span aria-hidden="true" className="a-cloche-nb">{notifs}</span>}
        </Link>
      </header>
      <h1 className="sr">Accueil de l’administration</h1>

      <section style={{ marginTop: 26 }} aria-labelledby="t-actions">
        <TitreSection><span id="t-actions">Actions rapides</span></TitreSection>
        <div className="a-actions">
          {ACTIONS_RAPIDES.filter(([, , , p]) => !p || peut(p, d)).map(([nom, lien, ic]) => (
            <Link key={nom} to={lien} className="a-action"><span className="a-action-ic">{ic}</span><span>{nom}</span></Link>
          ))}
        </div>
      </section>

      <div className="a-deux">
        <section style={{ marginTop: 28 }}>
          <TitreSection>À traiter</TitreSection>
          <ul className="a-liste-traiter">
            {aTraiter.filter((x) => !x.permission || peut(x.permission, d)).map((x) => (
              <li key={x.titre}>
                <Link to={x.lien} className="a-traiter">
                  <span className="a-traiter-ic">{x.icone}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700 }}>{x.titre}</span>
                    {x.sous && <span className="discret" style={{ display: 'block', fontSize: 12.5, marginTop: 1 }}>{x.sous}</span>}
                  </span>
                  <span className="a-traiter-nb" data-zero={x.nb === 0 || undefined}>{x.nb}</span>
                  <span className="a-traiter-fleche">{IA.fleche}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div>
          <section style={{ marginTop: 28 }}>
            <TitreSection action={<Link to="/admin/calendrier" style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Calendrier complet</Link>}>Calendrier de l’institut</TitreSection>
            <ul className="a-liste-traiter">
              {evenements.map((e) => (
                <li key={e.id} style={{ display: 'flex', gap: 14, padding: '11px 0', borderBottom: '1px solid var(--sable)', alignItems: 'baseline' }}>
                  <span style={{ width: 58, flexShrink: 0, fontFamily: 'var(--titre)', fontSize: 17, fontWeight: 600 }}>{dateFr(e.debut).replace(/ \d{4}$/, '')}</span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', fontWeight: 700, color: TYPES_EVENEMENT_ADMIN[e.type].couleur }}>{TYPES_EVENEMENT_ADMIN[e.type].nom}{e.public !== 'tous' ? ` · ${e.public === 'eleves' ? 'élèves' : 'enseignantes'}` : ''}</span>
                    <span style={{ display: 'block', fontSize: 14.5 }}>{e.titre}</span>
                  </span>
                </li>
              ))}
              {!evenements.length && <li className="discret" style={{ padding: '11px 0', fontSize: 14 }}>Aucun événement à venir.</li>}
            </ul>
          </section>

          <section style={{ marginTop: 28 }}>
            <TitreSection>Mes outils</TitreSection>
            <div className="a-outils-liens">
              {outils.filter(([, , , p]) => !p || peut(p, d)).map(([nom, lien, ic]) => (
                <Link key={nom} to={lien} className="a-outil">{ic}<span>{nom}</span></Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </CadreAdmin>
  )
}
