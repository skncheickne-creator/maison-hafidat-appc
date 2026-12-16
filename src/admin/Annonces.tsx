// Administration › Annonces et Avertissements.

import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMessagerie } from '../commun/messagerieStore'
import { useEquipe } from '../profil/equipe'
import { useProfils } from '../profil/store'
import ChoixCible from './Cible'
import { conversationsAdmin } from './conversations'
import { aujourdhui, compteActif, libelleCible, maj, nouvelId, publierAnnonce, useAdmin, type Annonce, type Avertissement, type Cible } from './store'
import CadreAdmin, { EnTeteAdmin, Filtres, IA, Note, Section, Statut, Tableau, dateFr } from './ui'
import { MODE_REEL } from '../auth/local'
import { envoyerEmails } from './envoiEmail'
import { LibelleIA } from './AssistantIA'

/* ---------- Annonces ---------- */

export function AnnoncesAdmin() {
  const d = useAdmin()
  const [vue, setVue] = useState<'cours' | 'programmees' | 'terminees'>('cours')
  const auj = aujourdhui()
  const etat = (a: Annonce) => (a.debut > auj ? 'programmees' : a.fin < auj ? 'terminees' : 'cours')
  return (
    <CadreAdmin actif="annonces">
      <EnTeteAdmin titre="Annonces" actions={<Link to="/admin/annonces/nouvelle" className="a-btn">{IA.plus}Publier une annonce</Link>} />
      <Filtres label="Annonces" valeur={vue} onChange={setVue} options={[['cours', 'En cours', d.annonces.filter((a) => etat(a) === 'cours').length], ['programmees', 'Programmées', d.annonces.filter((a) => etat(a) === 'programmees').length], ['terminees', 'Terminées']]} />
      <Tableau colonnes={[{ titre: 'Annonce', largeur: '2fr', mobile: 'titre' }, { titre: 'Pour', largeur: '1.2fr' }, { titre: 'Affichage', largeur: '1.2fr' }, { titre: '', largeur: '.6fr', mobile: 'droite' }]}
        lignes={d.annonces.filter((a) => etat(a) === vue).map((a) => ({ cle: a.id, cellules: [
          <span><span style={{ display: 'block' }}>{a.titre}</span><span className="discret" style={{ display: 'block', fontWeight: 400, fontSize: 13 }}>{a.texte}</span></span>,
          libelleCible(a.cible), `Du ${dateFr(a.debut)} au ${dateFr(a.fin)}`,
          <button type="button" className="a-btn-discret a-petit" onClick={() => maj((x) => ({ annonces: x.annonces.filter((y) => y.id !== a.id) }), `Annonce retirée : ${a.titre}`)}>Retirer</button>,
        ] }))} vide="Aucune annonce." />
      <Note>Avec « Envoyer une notification », les élèves concernées reçoivent une notification dans leur espace dès la date de publication. {MODE_REEL ? 'Les enseignantes concernées la reçoivent aussi.' : 'Pour les enseignantes, la notification arrivera avec le serveur.'}</Note>
    </CadreAdmin>
  )
}

export function NouvelleAnnonce() {
  const naviguer = useNavigate()
  const d = useAdmin()
  const fin = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  const [a, setA] = useState<Annonce>({ id: nouvelId('a'), titre: '', texte: '', cible: { type: 'institut' }, debut: aujourdhui(), fin, notifier: true, creeLe: aujourdhui(), par: compteActif(d).prenom })
  return (
    <CadreAdmin actif="annonces">
      <EnTeteAdmin titre="Publier une annonce" surtitre="Annonces" retour="/admin/annonces" />
      <form onSubmit={(e) => { e.preventDefault(); if (!a.titre.trim()) return; publierAnnonce({ ...a, titre: a.titre.trim() }); naviguer('/admin/annonces') }} style={{ maxWidth: 760, display: 'grid', gap: 14 }}>
        <label className="a-champ"><LibelleIA libelle="Titre" court valeur={a.titre} onChange={(v) => setA({ ...a, titre: v })} contexte="Titre d’une annonce de l’institut." /><input value={a.titre} onChange={(e) => setA({ ...a, titre: e.target.value })} /></label>
        <label className="a-champ"><LibelleIA libelle="Texte" valeur={a.texte} onChange={(v) => setA({ ...a, texte: v })} contexte="Annonce de l’institut aux élèves et aux enseignantes." /><textarea rows={4} value={a.texte} onChange={(e) => setA({ ...a, texte: e.target.value })} /></label>
        <ChoixCible valeur={a.cible} onChange={(c: Cible) => setA({ ...a, cible: c })} types={['institut', 'toutes-eleves', 'toutes-enseignantes', 'eleves-enseignante', 'formule', 'eleves']} />
        <div className="a-form">
          <label className="a-champ">Date de publication<input type="date" value={a.debut} onChange={(e) => setA({ ...a, debut: e.target.value })} /></label>
          <label className="a-champ">Fin d’affichage<input type="date" value={a.fin} min={a.debut} onChange={(e) => setA({ ...a, fin: e.target.value })} /></label>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><input type="checkbox" checked={a.notifier} onChange={(e) => setA({ ...a, notifier: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />Envoyer une notification</label>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="submit" className="a-btn" disabled={!a.titre.trim()}>{a.debut > aujourdhui() ? 'Programmer' : 'Publier'}</button>
          <Link to="/admin/annonces" className="a-btn-discret">Annuler</Link>
        </div>
      </form>
    </CadreAdmin>
  )
}

/* ---------- Avertissements ---------- */

export function AvertissementsAdmin() {
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const [type, setType] = useState<'tous' | 'eleve' | 'enseignante'>('tous')
  const nom = (w: Avertissement) => w.personne.type === 'eleve' ? `${eleves[w.personne.id]?.prenom ?? ''} ${eleves[w.personne.id]?.nom ?? ''}` : `${enseignantes[w.personne.id]?.prenom ?? ''} ${enseignantes[w.personne.id]?.nom ?? ''}`
  return (
    <CadreAdmin actif="avertissements">
      <EnTeteAdmin titre="Avertissements" actions={<Link to="/admin/avertissements/nouveau" className="a-btn">{IA.plus}Nouvel avertissement</Link>} />
      <Filtres label="Personnes" valeur={type} onChange={setType} options={[['tous', 'Tous'], ['eleve', 'Élèves'], ['enseignante', 'Enseignantes']]} />
      <Tableau colonnes={[{ titre: 'Personne', largeur: '1.1fr', mobile: 'titre' }, { titre: 'Motif', largeur: '1.4fr' }, { titre: 'Date', largeur: '.7fr' }, { titre: 'Canal', largeur: '.8fr' }, { titre: 'État', largeur: '1fr', mobile: 'droite' }]}
        lignes={d.avertissements.filter((w) => type === 'tous' || w.personne.type === type).sort((a, b) => b.date.localeCompare(a.date)).map((w) => ({ cle: w.id, cellules: [
          nom(w), w.motif, dateFr(w.date), w.canal === 'email' ? 'E-mail' : 'Messagerie',
          w.etat === 'envoye' ? <Statut fond="#E1E7D3" encre="#3F4A26">Envoyé</Statut> : <Statut fond="#E3E6EA" encre="#3F5A6B">En attente du service</Statut>,
        ] }))} vide="Aucun avertissement." />
    </CadreAdmin>
  )
}

export function NouvelAvertissement() {
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const { creer, conversations } = useMessagerie('admin', conversationsAdmin)
  const [w, setW] = useState<Avertissement>({
    id: nouvelId('w'), personne: { type: (params.get('type') as 'eleve' | 'enseignante') ?? 'eleve', id: params.get('id') ?? '' }, motif: '', message: '',
    canal: 'messagerie', noteInterne: '', date: aujourdhui(), par: compteActif(d).prenom, etat: 'envoye',
  })
  const personnes = w.personne.type === 'eleve'
    ? Object.values(d.eleves).filter((x) => x.statut !== 'ancienne' && eleves[x.id]).map((x) => [x.id, `${eleves[x.id].prenom} ${eleves[x.id].nom}`])
    : Object.values(enseignantes).map((e) => [e.id, `${e.prenom} ${e.nom}`])
  const prenom = w.personne.type === 'eleve' ? eleves[w.personne.id]?.prenom : enseignantes[w.personne.id]?.prenom
  const [envoiEmail, setEnvoiEmail] = useState<{ cours: boolean; erreur?: string }>({ cours: false })
  const envoyer = async () => {
    if (!w.personne.id || !w.motif.trim() || !w.message.trim()) return
    let etatEmail: 'envoye' | 'en-attente-service' = 'en-attente-service'
    if (w.canal === 'email' && MODE_REEL) {
      // Envoi réel par Brevo ; en cas d'échec, l'avertissement n'est pas enregistré et le message d'erreur s'affiche.
      const email = w.personne.type === 'eleve' ? d.eleves[w.personne.id]?.email : d.enseignantes[w.personne.id]?.email
      setEnvoiEmail({ cours: true })
      const html = `<p>${w.message.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!)).replace(/\n/g, '<br>')}</p>`
      const r = await envoyerEmails([{ email: email ?? '', nom: prenom }], `Maison Hafidat · ${w.motif}`, html)
      if (!r.ok) return setEnvoiEmail({ cours: false, erreur: r.message })
      etatEmail = 'envoye'
    }
    const fin = { ...w, etat: w.canal === 'email' ? etatEmail : 'envoye' as const }
    if (w.canal === 'messagerie') {
      const groupe = w.personne.type === 'eleve' ? 'eleves' : 'enseignantes'
      const base = conversations.find((c) => c.id === w.personne.id) ?? { id: w.personne.id, groupe, nom: w.personne.type === 'eleve' ? `${eleves[w.personne.id]?.prenom} ${eleves[w.personne.id]?.nom}` : `Moualima ${prenom}`, initiales: (prenom ?? '?').slice(0, 1), apercu: '', messages: [] }
      creer({ ...base, messages: conversationsAdmin.find((c) => c.id === base.id)?.messages ?? [] }, { de: 'moi', texte: `Avertissement : ${w.motif}\n\n${w.message}`, heure: new Date().toTimeString().slice(0, 5) })
    }
    maj((x) => ({ avertissements: [fin, ...x.avertissements] }), `Avertissement (${w.motif}) pour ${prenom}`)
    naviguer('/admin/avertissements')
  }
  return (
    <CadreAdmin actif="avertissements">
      <EnTeteAdmin titre="Nouvel avertissement" surtitre="Avertissements" retour="/admin/avertissements" />
      <form onSubmit={(e) => { e.preventDefault(); void envoyer() }} style={{ maxWidth: 760, display: 'grid', gap: 14 }}>
        <div className="a-form">
          <label className="a-champ">Concerne<select value={w.personne.type} onChange={(e) => setW({ ...w, personne: { type: e.target.value as 'eleve' | 'enseignante', id: '' } })}><option value="eleve">Une élève</option><option value="enseignante">Une enseignante</option></select></label>
          <label className="a-champ">{w.personne.type === 'eleve' ? 'Élève' : 'Enseignante'}<select value={w.personne.id} onChange={(e) => setW({ ...w, personne: { ...w.personne, id: e.target.value } })}><option value="">Choisir…</option>{personnes.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
          <label className="a-champ">Modèle<select value="" onChange={(e) => { const m = d.modelesAvertissement.find((x) => x.id === e.target.value); if (m) setW({ ...w, motif: m.objet, message: m.corps.replaceAll('{prenom}', prenom ?? '') }) }}><option value="">Sans modèle</option>{d.modelesAvertissement.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>
        </div>
        <label className="a-champ">Motif<input value={w.motif} onChange={(e) => setW({ ...w, motif: e.target.value })} /></label>
        <label className="a-champ"><LibelleIA libelle="Message" valeur={w.message} onChange={(v) => setW({ ...w, message: v })} contexte="Avertissement adressé à une élève ou une enseignante : clair, ferme et respectueux." /><textarea rows={5} value={w.message} onChange={(e) => setW({ ...w, message: e.target.value })} /></label>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className="a-champ" style={{ marginBottom: 6 }}>Canal d’envoi</legend>
          <div style={{ display: 'flex', gap: 6 }}>
            {([['messagerie', 'Messagerie interne'], ['email', 'E-mail']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={w.canal === k} className={'a-filtre' + (w.canal === k ? ' actif' : '')} onClick={() => setW({ ...w, canal: k })}>{l}</button>)}
          </div>
          {w.canal === 'email' && <p className="discret" style={{ fontSize: 12.5, margin: '6px 0 0' }}>{MODE_REEL ? 'L’e-mail part de contact@maisonhafidat.com vers l’adresse de son dossier.' : 'L’avertissement sera enregistré et partira dès que le service d’e-mails sera configuré.'}</p>}
        </fieldset>
        <Section titre="Note interne" style={{ marginTop: 4 }}>
          <label className="a-champ"><span className="sr">Note interne</span><textarea rows={2} value={w.noteInterne} onChange={(e) => setW({ ...w, noteInterne: e.target.value })} placeholder="Jamais visible par la personne concernée" /></label>
        </Section>
        <div style={{ display: 'flex', gap: 10 }}>
          {envoiEmail.erreur && <Note ton="alerte">{envoiEmail.erreur}</Note>}
          <button type="submit" className="a-btn" disabled={!w.personne.id || !w.motif.trim() || !w.message.trim() || envoiEmail.cours}>{envoiEmail.cours ? 'Envoi…' : w.canal === 'email' && !MODE_REEL ? 'Enregistrer' : 'Envoyer'}</button>
          <Link to="/admin/avertissements" className="a-btn-discret">Annuler</Link>
        </div>
      </form>
    </CadreAdmin>
  )
}
