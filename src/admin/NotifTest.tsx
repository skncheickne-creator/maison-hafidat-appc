// Administration › Notifications › Envoyer une notification de test.
// Envoie une vraie notification (par le serveur) à une élève ou une enseignante, pour voir dès maintenant
// celles que l'application enverra automatiquement. Elle apparaît dans sa cloche, marquée « Test ».

import { useState } from 'react'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import { envoyerNotif, useNotifsServeur } from '../notifs/store'
import CadreAdmin, { EnTeteAdmin, Note, Section, Selecteur, Tableau, dateHeureFr } from './ui'

type Modele = { cle: string; nom: string; categorie: string; titre: (p: string) => string; detail?: string; lien: string; action: string; quand: string }

const POUR_ELEVE: Modele[] = [
  { cle: 'rappel', nom: 'Rappel du suivi du soir', categorie: 'rappels', titre: (p) => `${p}, pense à renseigner ton suivi du jour.`, detail: 'Il ne te prend qu’une minute, qu’Allah te facilite.', lien: '/eleve/suivi', action: 'Renseigner mon suivi', quand: 'Chaque soir à 20 h, si le suivi n’est pas renseigné (jamais un jour de repos)' },
  { cle: 'fiche', nom: 'Fiche de suivi disponible', categorie: 'devoirs', titre: () => 'Ta fiche de suivi est disponible.', detail: 'Appréciation et devoirs pour le prochain cours.', lien: '/eleve/coran?onglet=cours', action: 'Consulter ma fiche', quand: 'Dès que l’enseignante enregistre la fiche d’un cours' },
  { cle: 'mot', nom: 'Mot de l’enseignante', categorie: 'devoirs', titre: () => 'Ton enseignante a commenté ton suivi.', lien: '/eleve/suivi', action: 'Lire', quand: 'Quand l’enseignante laisse un mot sur un suivi' },
  { cle: 'annonce', nom: 'Annonce de l’institut', categorie: 'institut', titre: () => 'Annonce de Maison Hafidat', detail: 'Exemple : le cercle de tajwid a lieu jeudi à 10 h.', lien: '/eleve', action: 'Ouvrir', quand: 'Quand l’administration publie une annonce' },
]
const POUR_ENSEIGNANTE: Modele[] = [
  { cle: 'suivi', nom: 'Nouveau suivi d’une élève', categorie: 'suivis', titre: () => 'Une de vos élèves a renseigné son suivi du jour.', lien: '/enseignante/eleves', action: 'Consulter le suivi', quand: 'Dès qu’une de ses élèves enregistre son suivi' },
  { cle: 'alerte', nom: 'Alerte de suivi manquant', categorie: 'suivis', titre: () => 'Une de vos élèves n’a pas renseigné son suivi depuis 2 jours.', detail: 'Jours de repos non comptés.', lien: '/enseignante/eleves', action: 'Voir ses suivis', quand: 'À partir de 2 jours sans suivi, jours de repos exclus' },
  { cle: 'cours', nom: 'Rappel de cours', categorie: 'cours', titre: () => 'Rappel : vous avez un cours aujourd’hui.', lien: '/enseignante/planning', action: 'Voir le planning', quand: 'Le matin des jours de cours (avec le planning, étape D)' },
  { cle: 'annonce', nom: 'Annonce de l’institut', categorie: 'institut', titre: () => 'Annonce de Maison Hafidat', detail: 'Exemple : réunion de l’équipe jeudi à 10 h.', lien: '/enseignante', action: 'Ouvrir', quand: 'Quand l’administration publie une annonce' },
]

export default function NotifTest() {
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const envoyees = Object.values(useNotifsServeur()).filter((n) => n.test).sort((a, b) => b.creeLe.localeCompare(a.creeLe))
  const [type, setType] = useState<'eleve' | 'enseignante'>('eleve')
  const personnes = type === 'eleve' ? Object.values(eleves) : Object.values(enseignantes)
  const [qui, setQui] = useState('')
  const [modele, setModele] = useState('rappel')
  const [message, setMessage] = useState<string | null>(null)
  const modeles = type === 'eleve' ? POUR_ELEVE : POUR_ENSEIGNANTE
  const m = modeles.find((x) => x.cle === modele) ?? modeles[0]
  const personne = personnes.find((p) => p.id === qui)
  const nom = (t: 'eleve' | 'enseignante', id: string) => (t === 'eleve' ? eleves[id] : enseignantes[id]) ? `${(t === 'eleve' ? eleves[id] : enseignantes[id]).prenom} ${(t === 'eleve' ? eleves[id] : enseignantes[id]).nom}` : id

  const envoyer = () => {
    if (!personne) return setMessage('Choisissez d’abord la personne qui recevra la notification.')
    envoyerNotif({ pour: { type, id: personne.id }, categorie: m.categorie, titre: `Test · ${m.titre(personne.prenom)}`, detail: m.detail, lien: m.lien, action: m.action, test: true })
    setMessage(`Notification envoyée à ${personne.prenom}. Elle apparaîtra dans sa cloche à sa prochaine ouverture de l’application.`)
  }

  return (
    <CadreAdmin actif="accueil">
      <EnTeteAdmin titre="Notification de test" surtitre="Notifications" retour="/admin/notifications" />
      <Section titre="Envoyer">
        <div className="a-outils">
          <Selecteur label="Destinataire" valeur={type} onChange={(v) => { setType(v as 'eleve' | 'enseignante'); setQui(''); setModele(v === 'eleve' ? 'rappel' : 'suivi') }} options={[['eleve', 'Une élève'], ['enseignante', 'Une enseignante']]} />
          <Selecteur label="Personne" valeur={qui} onChange={setQui} options={[['', personnes.length ? 'Choisir…' : 'Aucune fiche'], ...personnes.sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr')).map((p) => [p.id, `${p.prenom} ${p.nom}`] as [string, string])]} />
          <Selecteur label="Notification" valeur={m.cle} onChange={setModele} options={modeles.map((x) => [x.cle, x.nom] as [string, string])} />
        </div>
        <div style={{ marginTop: 14, padding: '14px 16px', border: '1px solid var(--sable-fonce)', borderRadius: 10, background: 'rgba(255,255,255,.35)', maxWidth: 520 }}>
          <p style={{ margin: 0, fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--discret)', fontWeight: 700 }}>Aperçu</p>
          <p style={{ margin: '6px 0 0', fontSize: 15, fontWeight: 700 }}>Test · {m.titre(personne?.prenom ?? 'Prénom')}</p>
          {m.detail && <p className="discret" style={{ margin: '2px 0 0', fontSize: 13.5 }}>{m.detail}</p>}
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--bordeaux)', fontWeight: 700 }}>{m.action}</p>
          <p className="discret" style={{ margin: '10px 0 0', fontSize: 12.5 }}>Envoi automatique prévu : {m.quand}.</p>
        </div>
        <button type="button" className="a-btn" style={{ marginTop: 14 }} onClick={envoyer}>Envoyer la notification de test</button>
        {message && <Note ton={message.startsWith('Notification') ? 'ok' : 'alerte'}>{message}</Note>}
      </Section>
      <Section titre="Notifications de test envoyées">
        <Tableau colonnes={[{ titre: 'Destinataire', largeur: '1fr', mobile: 'titre' }, { titre: 'Notification', largeur: '2fr' }, { titre: 'Envoyée', largeur: '.8fr', mobile: 'droite' }]}
          lignes={envoyees.map((n) => ({ cle: n.id, cellules: [nom(n.pour.type, n.pour.id), n.titre, dateHeureFr(n.creeLe.slice(0, 16))] }))} vide="Aucune notification de test pour l’instant." />
      </Section>
      <Note>La notification apparaît dans la cloche de la personne quand elle ouvre l’application. Les notifications sur l’écran du téléphone, application fermée, arrivent à l’étape C.</Note>
    </CadreAdmin>
  )
}
