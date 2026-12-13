// Accueil de l'administration : actions rapides, éléments à traiter, aperçu du calendrier.

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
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
  const items: [string, number, string, Permission | null][] = [
    ['Suivis quotidiens non renseignés', d.suivis.filter((s) => s.statut === 'non-renseigne').length, '/admin/pedagogie?statut=non-renseigne', 'pedagogie'],
    ['Suivis en attente de traitement', d.suivis.filter((s) => s.statut === 'attente').length, '/admin/pedagogie?statut=attente', 'pedagogie'],
    ['Paiements à relancer', d.paiements.filter((p) => p.statut === 'attente').length, '/admin/abonnements?onglet=paiements', 'paiements'],
    ['Abonnements à renouveler', aRenouveler, '/admin/abonnements?filtre=renouveler', 'paiements'],
    ['Inscriptions en attente', Object.values(d.eleves).filter((e) => e.statut === 'inscription').length, '/admin/eleves?statut=inscription', 'eleves'],
    ['Messages non lus', nonLus, '/admin/messages', null],
  ]
  const evenements = d.calendrier.filter((e) => (e.fin ?? e.debut) >= auj).sort((a, b) => a.debut.localeCompare(b.debut)).slice(0, 4)
  const heure = new Date().getHours()

  return (
    <CadreAdmin actif="accueil">
      <p className="discret" style={{ margin: 0, fontSize: 13 }}>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <h1 className="titre-page a-titre">{heure < 18 ? 'Bonjour' : 'Bonsoir'}{compte.role === 'administratrice' ? `, ${compte.prenom}` : ''}</h1>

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
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, borderTop: '1px solid var(--sable-fonce)' }}>
            {items.filter(([, , , p]) => !p || peut(p, d)).map(([nom, nb, lien]) => (
              <li key={nom}>
                <Link to={lien} className="a-traiter">
                  <span className="a-traiter-nb" style={{ background: nb ? 'var(--bordeaux)' : 'transparent', color: nb ? 'var(--beige)' : 'var(--discret)', border: nb ? 0 : '1px solid var(--sable-fonce)' }}>{nb}</span>
                  <span style={{ flex: 1, color: nb ? 'var(--encre)' : 'var(--discret)' }}>{nom}</span>
                  <span style={{ color: 'var(--sable-fonce)', display: 'flex' }}>{IA.fleche}</span>
                </Link>
              </li>
            ))}
          </ul>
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
