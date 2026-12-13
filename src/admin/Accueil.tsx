// Accueil de l'administration : actions rapides, éléments à traiter, aperçu du calendrier.

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import AvatarPerso from '../commun/AvatarPerso'
import { Cloche } from '../commun/Icones'
import { useMessagerie } from '../commun/messagerieStore'
import { useProfils } from '../profil/store'
import { conversationsAdmin } from './conversations'
import { TYPES_EVENEMENT_ADMIN, aujourdhui, compteActif, peut, useAdmin, type Permission } from './store'
import CadreAdmin, { IA, dateFr } from './ui'

export const ACTIONS_RAPIDES: [string, string, ReactNode, Permission | null][] = [
  ['Ajouter une élève', '/admin/eleves/nouvelle', IA.ajoutEleve, 'eleves'],
  ['Ajouter une enseignante', '/admin/enseignantes/nouvelle', IA.ajoutEns, 'enseignantes'],
  ['Envoyer un e-mail', '/admin/emails/nouveau', IA.email, 'emails'],
  ['Publier une ressource', '/admin/contenus/nouvelle', IA.ressources, 'ressources'],
  ['Publier une annonce', '/admin/annonces/nouvelle', IA.annonce, null],
  ['Ajouter un document', '/admin/documents?ajout=1', IA.documents, 'documents'],
]

export const joursAvant = (iso: string) => Math.round((new Date(iso + 'T12:00').getTime() - new Date(aujourdhui() + 'T12:00').getTime()) / 86400000)

export default function AccueilAdmin() {
  const d = useAdmin()
  const { abonnements } = useProfils()
  const { conversations } = useMessagerie('admin', conversationsAdmin)
  const compte = compteActif(d)
  const auj = aujourdhui()
  const actives = (id: string) => d.eleves[id] && d.eleves[id].statut !== 'ancienne'
  const aRenouveler = Object.entries(abonnements).filter(([id, a]) => actives(id) && joursAvant(a.renouvellement) <= 14 && joursAvant(a.renouvellement) >= -30).length
  const nonLus = conversations.reduce((t, c) => t + (c.nonLus ?? 0), 0)
  const groupes: [string, [string, number, string, Permission | null][]][] = [
    ['Côté élèves', [
      ['Suivis non renseignés par les élèves', d.suivis.filter((s) => s.statut === 'non-renseigne').length, '/admin/pedagogie?statut=non-renseigne', 'pedagogie'],
      ['Inscriptions à finaliser', Object.values(d.eleves).filter((e) => e.statut === 'inscription').length, '/admin/eleves?statut=inscription', 'eleves'],
    ]],
    ['Côté enseignantes', [
      ['Suivis à traiter par les enseignantes', d.suivis.filter((s) => s.statut === 'attente').length, '/admin/pedagogie?statut=attente', 'pedagogie'],
      ['Signalements des enseignantes', d.signalements.filter((s) => s.statut !== 'resolu').length, '/admin/signalements', 'pedagogie'],
    ]],
    ['Administration', [
      ['Paiements à relancer', d.paiements.filter((p) => p.statut === 'attente').length, '/admin/abonnements?onglet=paiements', 'paiements'],
      ['Abonnements à renouveler', aRenouveler, '/admin/abonnements?filtre=renouveler', 'paiements'],
      ['Messages non lus', nonLus, '/admin/messages', null],
    ]],
  ]
  const nonLuesNotif = d.notifications.filter((n) => !n.lu).length
  const evenements = d.calendrier.filter((e) => (e.fin ?? e.debut) >= auj).sort((a, b) => a.debut.localeCompare(b.debut)).slice(0, 4)

  return (
    <CadreAdmin actif="accueil">
      <header style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Link to="/admin/mon-compte" aria-label="Mon compte" style={{ flexShrink: 0 }}><AvatarPerso p={{ avatar: compte.avatar ?? 'ivoire', photo: compte.photo, prenom: compte.prenom || 'Fondatrice' }} taille={52} label="" /></Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="titre-page a-titre" style={{ lineHeight: 1.05 }}>As salam aleyki{compte.prenom ? ` ${compte.prenom}` : ''}</h1>
          <p className="discret" style={{ margin: '3px 0 0', fontSize: 13 }}>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <Link to="/admin/notifications" aria-label={`Notifications${nonLuesNotif ? ` : ${nonLuesNotif} non lues` : ''}`} style={{ position: 'relative', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)', flexShrink: 0 }}>
          <Cloche taille={24} />
          {nonLuesNotif > 0 && <span aria-hidden="true" style={{ position: 'absolute', top: 6, right: 5, minWidth: 17, height: 17, padding: '0 4px', borderRadius: 9, background: 'var(--bordeaux)', color: 'var(--beige)', fontSize: 10.5, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{nonLuesNotif}</span>}
        </Link>
      </header>

      <section aria-label="Actions rapides" style={{ marginTop: 22 }}>
        <div className="a-actions">
          {ACTIONS_RAPIDES.filter(([, , , p]) => !p || peut(p, d)).map(([nom, lien, ic]) => (
            <Link key={nom} to={lien} className="a-action"><span className="a-action-ic">{ic}</span><span>{nom}</span></Link>
          ))}
        </div>
      </section>

      <div className="a-deux">
        <section style={{ marginTop: 30 }}>
          <h2 className="titre-section" style={{ fontSize: 24 }}>À traiter</h2>
          {groupes.map(([g, items]) => {
            const visibles = items.filter(([, , , p]) => !p || peut(p, d))
            if (!visibles.length) return null
            return (
              <div key={g} style={{ marginTop: 14 }}>
                <p className="etiquette" style={{ margin: '0 0 2px' }}>{g}</p>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
                  {visibles.map(([nom, nb, lien]) => (
                    <li key={nom}>
                      <Link to={lien} className="a-traiter">
                        <span className="a-traiter-nb" style={{ background: nb ? 'var(--bordeaux)' : 'transparent', color: nb ? 'var(--beige)' : 'var(--discret)', border: nb ? 0 : '1px solid var(--sable-fonce)' }}>{nb}</span>
                        <span style={{ flex: 1, color: nb ? 'var(--encre)' : 'var(--discret)' }}>{nom}</span>
                        <span style={{ color: 'var(--sable-fonce)', display: 'flex' }}>{IA.fleche}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </section>

        <section style={{ marginTop: 30 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <h2 className="titre-section" style={{ fontSize: 24 }}>Calendrier</h2>
            <Link to="/admin/calendrier" style={{ fontSize: 13, color: 'var(--bordeaux)' }}>Tout voir</Link>
          </div>
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
            {evenements.map((e) => (
              <li key={e.id} style={{ display: 'flex', gap: 14, padding: '11px 0', borderBottom: '1px solid var(--sable)', alignItems: 'baseline' }}>
                <span style={{ width: 62, flexShrink: 0, fontFamily: 'var(--titre)', fontSize: 17, fontWeight: 600 }}>{dateFr(e.debut).replace(/ \d{4}$/, '')}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', fontWeight: 700, color: TYPES_EVENEMENT_ADMIN[e.type].couleur }}>{TYPES_EVENEMENT_ADMIN[e.type].nom}{e.public !== 'tous' ? ` · ${e.public === 'eleves' ? 'élèves' : 'enseignantes'}` : ''}</span>
                  <span style={{ display: 'block', fontSize: 14.5 }}>{e.titre}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </CadreAdmin>
  )
}
