// Guides d'utilisation (élève, enseignante) et signalement d'une difficulté par l'enseignante.

import { useState } from 'react'
import { CATEGORIES_SIGNALEMENT, envoyerSignalement, useAdmin, type Signalement } from '../admin/store'
import { EnTete, boutonRect, champ } from './Profil'
import { useProfils } from './store'
import { moiId } from '../auth/session'

type Rubrique = { titre: string; points: string[] }

const GUIDE_ELEVE: Rubrique[] = [
  { titre: 'Ton accueil', points: [
    'Ton suivi du jour : renseigne chaque jour ce que tu as révisé, appris et lu. Ton enseignante le lit et peut te laisser un mot. Les jours de repos de ton programme, aucun suivi n’est demandé.',
    'Ton prochain cours apparaît juste en dessous, avec le bouton « Rejoindre » au moment du cours.',
    'Mes cours : retrouve ton dernier cours, tes fiches de suivi, tes évaluations et tes devoirs.',
  ] },
  { titre: 'Mon Coran', points: [
    'Mon programme : ton planning de travail jour par jour. Tu peux le créer toi-même ou avec l’assistant.',
    'Ma progression : les sourates et les juz que tu as mémorisés, et ce qu’il reste à consolider.',
    'Points à retravailler : les remarques de ton enseignante, à revoir jusqu’à ce qu’elles soient acquises.',
  ] },
  { titre: 'Ressources', points: [
    'Les livrets, fiches, audios et vidéos publiés par Maison Hafidat. Une notification t’avertit à chaque nouvelle ressource.',
    'Ces ressources te sont réservées : merci de ne pas les partager.',
  ] },
  { titre: 'Messages', points: [
    'Tu peux écrire à ton enseignante et à la direction, par écrit ou par message vocal.',
    'Tes échanges avec la direction ne sont pas visibles par ton enseignante.',
  ] },
  { titre: 'Mon profil', points: [
    'Mon abonnement : ta formule, ton prochain renouvellement et le statut de ton paiement.',
    'Ma vie à l’institut : ton binôme, ton contrat et le calendrier de l’institut.',
    'Modifier mon profil : choisis ton avatar ou importe une photo, et décide qui peut voir chaque information te concernant.',
  ] },
  { titre: 'Conseils', points: [
    'Installe l’application sur l’écran d’accueil de ton téléphone : depuis le navigateur, menu « Partager » puis « Sur l’écran d’accueil ».',
    'Active les notifications pour ne manquer ni tes rappels ni les messages de ton enseignante.',
    'Mot de passe oublié : utilise « Mot de passe oublié » sur la page de connexion. Personne d’autre ne connaît ton mot de passe.',
  ] },
]

const GUIDE_ENSEIGNANTE: Rubrique[] = [
  { titre: 'Aujourd’hui', points: [
    'Ma journée : vos cours du jour, les nouveaux suivis de vos élèves et celles à accompagner.',
    'Les élèves « à accompagner » sont celles qui n’ont pas renseigné leur suivi depuis deux jours ou plus (jours de repos non comptés).',
  ] },
  { titre: 'Élèves', points: [
    'Ouvrez une élève pour voir sa progression, ses suivis quotidiens (avec un mot facultatif de votre part) et ses fiches de suivi.',
    'Après chaque cours, remplissez la fiche de suivi : travail réalisé, appréciation, devoirs. L’élève la reçoit aussitôt.',
    'La note privée d’une fiche n’est jamais visible par l’élève ; elle reste réservée à l’équipe.',
  ] },
  { titre: 'Messages', points: [
    'Échangez avec vos élèves, l’équipe et la direction.',
    'Les échanges entre une élève et la direction ne vous sont pas visibles.',
  ] },
  { titre: 'Mon profil', points: [
    'Mon espace professionnel : votre contrat de travail, le règlement intérieur et le calendrier de l’institut.',
    'Modifier mon profil : choisissez votre avatar ou importez une photo.',
  ] },
  { titre: 'Signaler une difficulté', points: [
    'Pour une situation importante (absences répétées, difficulté pédagogique, situation personnelle d’une élève, paiement…), utilisez « Signaler une difficulté » dans votre profil.',
    'La direction est prévenue aussitôt. Vous suivez le traitement et la réponse dans la même page.',
    'Pour une simple question, préférez « Contacter la direction ».',
  ] },
  { titre: 'Bonnes pratiques', points: [
    'Lisez les suivis de vos élèves ; un mot d’encouragement est toujours bienvenu, mais il reste facultatif.',
    'Ne partagez jamais les coordonnées, photos ou échanges d’une élève.',
  ] },
]

function Guide({ rubriques, intro, retour }: { rubriques: Rubrique[]; intro: string; retour: string }) {
  const [ouvert, setOuvert] = useState<number | null>(0)
  return (
    <div className="ecran">
      <EnTete titre="Guide d’utilisation" retour={retour} />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>{intro}</p>
      <ul style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, borderTop: '1px solid var(--sable)' }}>
        {rubriques.map((r, i) => (
          <li key={r.titre} style={{ borderBottom: '1px solid var(--sable)' }}>
            <button type="button" aria-expanded={ouvert === i} onClick={() => setOuvert(ouvert === i ? null : i)} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '14px 0', border: 0, background: 'none', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
              <span style={{ fontFamily: 'var(--titre)', fontSize: 21, fontWeight: 600 }}>{r.titre}</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" style={{ transform: ouvert === i ? 'rotate(180deg)' : 'none', transition: 'transform 200ms', color: 'var(--discret)' }}><path d="m6 9 6 6 6-6" /></svg>
            </button>
            {ouvert === i && (
              <ul style={{ margin: '0 0 14px', paddingLeft: 20, fontSize: 15, lineHeight: 1.6 }}>
                {r.points.map((p) => <li key={p} style={{ marginBottom: 6 }}>{p}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export const GuideEleve = () => <Guide rubriques={GUIDE_ELEVE} intro="Tout ce qu’il faut savoir pour utiliser ton espace Maison Hafidat." retour="/eleve/profil" />
export const GuideEnseignante = () => <Guide rubriques={GUIDE_ENSEIGNANTE} intro="L’essentiel pour utiliser votre espace enseignante." retour="/enseignante/profil" />

/* ---------- Signaler une difficulté (enseignante) ---------- */

const moiDossier = () => moiId('amina')
const STATUTS: Record<Signalement['statut'], { nom: string; couleur: string }> = { nouveau: { nom: 'Envoyé', couleur: '#6E2633' }, 'en-cours': { nom: 'Pris en charge', couleur: '#8A5A3C' }, resolu: { nom: 'Résolu', couleur: '#4F5E2E' } }

export function PageSignaler() {
  const d = useAdmin()
  const { eleves } = useProfils()
  const [f, setF] = useState({ eleve: '', categorie: CATEGORIES_SIGNALEMENT[0], urgence: 'importante' as Signalement['urgence'], description: '' })
  const [envoye, setEnvoye] = useState(false)
  const mesEleves = Object.values(d.eleves).filter((e) => e.enseignante === moiDossier() && e.statut !== 'ancienne' && eleves[e.id])
  const mesSignalements = d.signalements.filter((s) => s.enseignante === moiDossier()).sort((a, b) => b.date.localeCompare(a.date))
  const libelle = { display: 'block', fontSize: 14, fontWeight: 700, marginBottom: 6 } as const
  return (
    <div className="ecran">
      <EnTete titre="Signaler une difficulté" retour="/enseignante/profil" />
      <p className="discret" style={{ margin: '6px 0 0', fontSize: 13.5 }}>Pour une situation importante qui demande l’intervention de la direction.</p>
      {envoye ? (
        <div style={{ marginTop: 22, padding: '16px 18px', borderRadius: 10, background: '#E9EDDF' }}>
          <p style={{ margin: 0, fontSize: 15, color: '#3F4A26' }}>Votre signalement a bien été transmis à la direction.</p>
          <button type="button" onClick={() => { setEnvoye(false); setF({ ...f, description: '', eleve: '' }) }} style={{ marginTop: 10, border: 0, background: 'none', padding: 0, color: 'var(--bordeaux)', font: '14px var(--texte)', textDecoration: 'underline', cursor: 'pointer' }}>Faire un autre signalement</button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (!f.description.trim()) return; envoyerSignalement({ enseignante: moiDossier(), eleve: f.eleve || undefined, categorie: f.categorie, urgence: f.urgence, description: f.description.trim() }); setEnvoye(true) }} style={{ marginTop: 20, display: 'grid', gap: 16 }}>
          <label><span style={libelle}>Élève concernée</span>
            <select value={f.eleve} onChange={(e) => setF({ ...f, eleve: e.target.value })} style={champ}><option value="">Aucune élève en particulier</option>{mesEleves.map((e) => <option key={e.id} value={e.id}>{eleves[e.id].prenom} {eleves[e.id].nom}</option>)}</select>
          </label>
          <label><span style={libelle}>Nature de la difficulté</span>
            <select value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value })} style={champ}>{CATEGORIES_SIGNALEMENT.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend style={libelle}>Urgence</legend>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['normale', 'importante', 'urgente'] as const).map((u) => (
                <button key={u} type="button" aria-pressed={f.urgence === u} onClick={() => setF({ ...f, urgence: u })} style={{ flex: 1, height: 40, borderRadius: 6, border: '1px solid ' + (f.urgence === u ? 'var(--bordeaux)' : 'var(--sable-fonce)'), background: f.urgence === u ? 'var(--bordeaux)' : 'transparent', color: f.urgence === u ? 'var(--beige)' : 'var(--encre)', font: '600 13.5px var(--texte)', cursor: 'pointer' }}>{u[0].toUpperCase() + u.slice(1)}</button>
              ))}
            </div>
          </fieldset>
          <label><span style={libelle}>Description</span>
            <textarea rows={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Décrivez la situation et ce que vous avez déjà tenté." style={{ ...champ, resize: 'vertical' }} />
          </label>
          <button type="submit" disabled={!f.description.trim()} style={{ ...boutonRect, width: '100%', height: 48, opacity: f.description.trim() ? 1 : 0.5 }}>Envoyer à la direction</button>
        </form>
      )}
      {mesSignalements.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <h2 style={{ fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, margin: 0 }}>Mes signalements</h2>
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, borderTop: '1px solid var(--sable)' }}>
            {mesSignalements.map((s) => (
              <li key={s.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--sable)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{s.categorie}{s.eleve && eleves[s.eleve] ? ` · ${eleves[s.eleve].prenom}` : ''}</span>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: STATUTS[s.statut].couleur, whiteSpace: 'nowrap' }}>{STATUTS[s.statut].nom}</span>
                </div>
                <p className="discret" style={{ margin: '3px 0 0', fontSize: 13 }}>{new Date(s.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p>
                {s.reponse && <p style={{ margin: '8px 0 0', padding: '8px 12px', borderRadius: 8, background: '#F3E4CC', fontSize: 14, lineHeight: 1.5 }}><strong>Réponse de la direction :</strong> {s.reponse}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
