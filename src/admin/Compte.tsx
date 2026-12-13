// Compte utilisateur d'une élève ou d'une enseignante : statut, invitation, suspension ; étapes d'inscription ;
// page de création du mot de passe (démonstration).

import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import {
  COULEURS_INVITATION, ETATS_INVITATION, SERVICE_INVITATIONS_ACTIF, activerCompteDemo, envoyerInvitation, etapesInscription, majDossierEleve, majDossierEnseignante, useAdmin,
} from './store'
import { Note, Section, Statut, dateFr } from './ui'

export function BlocCompte({ type, id }: { type: 'eleve' | 'enseignante'; id: string }) {
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const [message, setMessage] = useState<string | null>(null)
  const dos = type === 'eleve' ? d.eleves[id] : d.enseignantes[id]
  if (!dos) return null
  const p = type === 'eleve' ? eleves[id] : enseignantes[id]
  const nom = `${p?.prenom} ${p?.nom}`
  const suspendu = dos.statut === 'suspendue'
  const inv = dos.invitation
  const flash = (m: string) => { setMessage(m); window.setTimeout(() => setMessage(null), 5000) }
  const envoyer = (renvoi: boolean) => {
    if (!dos.email) return flash('Ajoutez d’abord une adresse e-mail : elle sert d’identifiant.')
    envoyerInvitation(type, id, renvoi)
    flash(SERVICE_INVITATIONS_ACTIF ? 'Invitation envoyée.' : 'Invitation mise en file d’attente : elle partira dès que le service d’e-mails sera configuré.')
  }
  const majStatut = (statut: 'active' | 'suspendue') => type === 'eleve'
    ? majDossierEleve(id, { statut }, `Accès de ${nom} ${statut === 'suspendue' ? 'suspendu' : 'réactivé'}`)
    : majDossierEnseignante(id, { statut }, `Accès de ${nom} ${statut === 'suspendue' ? 'suspendu' : 'réactivé'}`)
  const c = suspendu ? { fond: '#F2D9D3', encre: '#8A2A22' } : COULEURS_INVITATION[inv.etat]
  return (
    <Section titre="Compte et accès">
      <dl className="a-dl">
        <dt>Identifiant</dt><dd>{dos.email || <span style={{ color: '#8A2A22' }}>Adresse e-mail manquante</span>}</dd>
        <dt>Statut du compte</dt><dd><Statut {...c}>{suspendu ? 'Accès suspendu' : ETATS_INVITATION[inv.etat]}</Statut>{inv.le && <span className="discret" style={{ fontSize: 12.5, marginLeft: 8 }}>{dateFr(inv.le)}</span>}</dd>
        <dt>Mot de passe</dt><dd>{inv.etat === 'acceptee' ? 'Créé par la personne elle-même' : 'Créé par la personne grâce au lien d’invitation'}</dd>
      </dl>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {inv.etat !== 'acceptee' && <button type="button" className="a-btn-contour a-petit" onClick={() => envoyer(inv.etat !== 'a-envoyer')}>{inv.etat === 'a-envoyer' ? 'Envoyer l’invitation' : 'Renvoyer l’invitation'}</button>}
        {suspendu
          ? <button type="button" className="a-btn a-petit" onClick={() => { majStatut('active'); flash('Accès réactivé.') }}>Réactiver l’accès</button>
          : dos.statut !== 'ancienne' && <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { majStatut('suspendue'); flash('Accès suspendu : la personne ne peut plus se connecter. Ses données sont conservées.') }}>Suspendre l’accès</button>}
        {inv.etat !== 'acceptee' && inv.etat !== 'a-envoyer' && <Link to={`/activer?type=${type}&id=${id}`} className="a-btn-discret a-petit">Voir la page d’activation (démo)</Link>}
      </div>
      {message && <Note ton="ok">{message}</Note>}
      {!SERVICE_INVITATIONS_ACTIF && inv.etat !== 'acceptee' && <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>Démonstration : aucun compte réel n’est créé et aucun e-mail n’est envoyé tant que le serveur et le service d’e-mails ne sont pas configurés.</p>}
    </Section>
  )
}

export function EtapesInscription({ id }: { id: string }) {
  const d = useAdmin()
  const { documents } = useEquipe()
  useProfils()
  const [creneaux, setCreneaux] = useState(d.eleves[id]?.creneaux ?? '')
  const etapes = etapesInscription(id, d, documents)
  const faites = etapes.filter((e) => e.fait).length
  const pretes = etapes.slice(0, 5).every((e) => e.fait)
  const lien: Record<string, string | undefined> = { paiement: `/admin/abonnements?eleve=${id}`, contrat: `/admin/documents?pour=${id}` }
  return (
    <section className="a-carte" style={{ marginTop: 18 }} aria-label="Étapes à finaliser">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <h2 className="titre-section" style={{ fontSize: 21 }}>Étapes à finaliser</h2>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--bordeaux)' }}>{faites} sur {etapes.length}</span>
      </div>
      <div style={{ height: 4, borderRadius: 2, background: 'var(--sable)', marginTop: 8 }}><div style={{ height: 4, borderRadius: 2, background: 'var(--bordeaux)', width: `${(faites / etapes.length) * 100}%`, transition: 'width 300ms' }} /></div>
      <ol style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
        {etapes.map((e) => (
          <li key={e.cle} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 0', borderBottom: '1px solid rgba(217,194,163,.6)' }}>
            <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: 10, flexShrink: 0, marginTop: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: e.fait ? '#5E6B3A' : 'transparent', border: e.fait ? 0 : '1.5px solid var(--sable-fonce)', color: '#fff', fontSize: 12 }}>{e.fait ? '✓' : ''}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, color: e.fait ? 'var(--discret)' : 'var(--encre)' }}>{e.nom}<span className="sr">{e.fait ? ' : terminé' : ' : à faire'}</span></span>
              {e.cle === 'creneaux' && !e.fait ? (
                <form onSubmit={(x) => { x.preventDefault(); if (creneaux.trim()) majDossierEleve(id, { creneaux: creneaux.trim() }) }} style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  <input aria-label="Créneaux de cours" value={creneaux} onChange={(x) => setCreneaux(x.target.value)} placeholder="Ex. : lundi et jeudi à 18 h" style={{ flex: 1, minWidth: 0, height: 36, borderRadius: 6, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '15px var(--texte)' }} />
                  <button type="submit" className="a-btn a-petit" disabled={!creneaux.trim()}>Enregistrer</button>
                </form>
              ) : <span className="discret" style={{ display: 'block', fontSize: 13 }}>{e.detail}</span>}
            </span>
            {!e.fait && lien[e.cle] && <Link to={lien[e.cle]!} style={{ fontSize: 13, color: 'var(--bordeaux)', whiteSpace: 'nowrap' }}>{e.cle === 'paiement' ? 'Enregistrer' : 'Déposer'}</Link>}
            {!e.fait && e.cle === 'invitation' && d.eleves[id]?.invitation.etat === 'a-envoyer' && <button type="button" onClick={() => envoyerInvitation('eleve', id)} style={{ border: 0, background: 'none', padding: 0, fontSize: 13, color: 'var(--bordeaux)', cursor: 'pointer', whiteSpace: 'nowrap', textDecoration: 'underline' }}>Envoyer</button>}
          </li>
        ))}
      </ol>
      <p className="discret" style={{ fontSize: 12, margin: '8px 0 0' }}>Les étapes se cochent automatiquement dès que l’information est enregistrée.</p>
      <button type="button" className="a-btn a-petit" style={{ marginTop: 10 }} disabled={!pretes} onClick={() => majDossierEleve(id, { statut: 'active' }, `Inscription finalisée : ${id}`)}>Passer l’élève en active</button>
    </section>
  )
}

/** Page ouverte par le lien d'invitation : la personne crée son mot de passe (démonstration). */
export function PageActivation() {
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const d = useAdmin()
  const type = params.get('type') === 'enseignante' ? 'enseignante' : 'eleve'
  const id = params.get('id') ?? ''
  const dos = type === 'eleve' ? d.eleves[id] : d.enseignantes[id]
  const [mdp, setMdp] = useState(''), [conf, setConf] = useState('')
  const [fini, setFini] = useState(false)
  const regles = [[mdp.length >= 10, '10 caractères au moins'], [/[A-Za-z]/.test(mdp) && /\d/.test(mdp), 'des lettres et au moins un chiffre'], [!!mdp && mdp === conf, 'les deux saisies identiques']] as const
  const valide = regles.every(([ok]) => ok)
  return (
    <div className="ecran" style={{ paddingBottom: 40 }}>
      <p className="demo" aria-hidden="true">Démo</p>
      <p style={{ margin: '10px 0 0', fontFamily: 'var(--titre)', fontSize: 22, color: 'var(--bordeaux)' }}>Maison Hafidat</p>
      {!dos ? <p className="discret">Ce lien d’invitation n’est pas valable.</p> : fini ? (
        <>
          <h1 className="titre-page" style={{ marginTop: 18 }}>Ton compte est prêt</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6 }}>Tu peux désormais te connecter avec ton adresse e-mail et le mot de passe que tu viens de créer.</p>
          <button type="button" className="a-btn" onClick={() => naviguer(-1)}>Retour à l’administration (démo)</button>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (valide) { activerCompteDemo(type, id); setFini(true) } }}>
          <h1 className="titre-page" style={{ marginTop: 18 }}>As salam aleyki,<br />crée ton mot de passe</h1>
          <p className="discret" style={{ fontSize: 14.5, lineHeight: 1.55 }}>Ce lien est personnel et valable 7 jours. Ton mot de passe reste connu de toi seule.</p>
          <div style={{ display: 'grid', gap: 14, marginTop: 18 }}>
            <label className="a-champ">Identifiant<input value={dos.email} readOnly style={{ background: '#F3E6D2' }} /></label>
            <label className="a-champ">Mot de passe<input type="password" autoComplete="new-password" value={mdp} onChange={(e) => setMdp(e.target.value)} /></label>
            <label className="a-champ">Confirmer le mot de passe<input type="password" autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} /></label>
          </div>
          <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, fontSize: 13.5 }}>
            {regles.map(([ok, t]) => <li key={t} style={{ color: ok ? '#3F4A26' : 'var(--discret)', padding: '2px 0' }}>{ok ? '✓' : '·'} {t}</li>)}
          </ul>
          <button type="submit" className="a-btn" disabled={!valide} style={{ width: '100%', height: 48, marginTop: 18 }}>Créer mon mot de passe</button>
          <Note>Démonstration : aucun compte réel n’est créé et le mot de passe n’est pas enregistré.</Note>
        </form>
      )}
    </div>
  )
}
