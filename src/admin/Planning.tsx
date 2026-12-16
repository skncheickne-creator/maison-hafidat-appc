// Administration › Planning des cours : calendrier de tous les cours, créneaux récurrents de chaque élève, historique.

import { useCallback, useMemo, useState } from 'react'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import Calendrier from '../planning/Calendrier'
import { JOURS, STATUTS_SEANCE, ajouterJoursA, arreterCreneau, aujourdhui, enregistrerCreneau, fuseauLocal, heureLocale, jourLocal, seancesEntre, supprimerCreneau, usePlanning, type Creneau } from '../planning/store'
import { useAdmin } from './store'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, Tableau } from './ui'

type Onglet = 'calendrier' | 'creneaux' | 'historique'

export default function PlanningAdmin() {
  const a = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const d = usePlanning()
  const [onglet, setOnglet] = useState<Onglet>('calendrier')
  const [ens, setEns] = useState('toutes')
  const [edition, setEdition] = useState<Partial<Creneau> | null>(null)

  const nomEleve = useCallback((id: string) => (eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}` : id), [eleves])
  const ensDe = useCallback((id: string) => a.eleves[id]?.enseignante ?? eleves[id]?.enseignanteId ?? '', [a.eleves, eleves])
  const nomEns = (id: string) => (enseignantes[id] ? `${enseignantes[id].prenom} ${enseignantes[id].nom ?? ''}`.trim() : 'Enseignante à attribuer')
  const garder = useCallback((e: string) => ens === 'toutes' || ensDe(e) === ens, [ens, ensDe])
  const listeEleves = Object.values(eleves).filter((e) => !a.eleves[e.id] || ['active', 'inscription'].includes(a.eleves[e.id].statut)).sort((x, y) => x.prenom.localeCompare(y.prenom))
  const historique = useMemo(() => seancesEntre(ajouterJoursA(aujourdhui(), -365), aujourdhui(), d, garder).filter((s) => s.statut !== 'prevu' || s.historique.length).reverse(), [d, garder])

  return (
    <CadreAdmin actif="planning">
      <EnTeteAdmin titre="Planning des cours" actions={<button type="button" className="a-btn" onClick={() => { setOnglet('creneaux'); setEdition({ jour: 1, heure: '18:00', duree: 45, debut: aujourdhui(), actif: true }) }}>{IA.plus}Nouveau créneau</button>} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', marginBottom: 16 }}>
        <div role="tablist" style={{ display: 'flex', gap: 6 }}>
          {([['calendrier', 'Calendrier'], ['creneaux', 'Créneaux'], ['historique', 'Historique']] as [Onglet, string][]).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={onglet === k} className={'a-filtre' + (onglet === k ? ' actif' : '')} onClick={() => setOnglet(k)}>{l}</button>
          ))}
        </div>
        <label className="a-champ" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>Enseignante
          <select value={ens} onChange={(e) => setEns(e.target.value)} style={{ height: 34 }}>
            <option value="toutes">Toutes</option>
            {Object.values(enseignantes).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
          </select>
        </label>
      </div>

      {onglet === 'calendrier' && <Calendrier garder={garder} nomEleve={nomEleve} detailEleve={(e) => `Avec ${nomEns(ensDe(e))}`} par="Administration" admin />}

      {onglet === 'creneaux' && (
        <>
          {edition && (
            <Section titre={edition.id ? 'Modifier le créneau' : 'Nouveau créneau'}>
              <form onSubmit={(e) => {
                e.preventDefault()
                if (!edition.eleve) return
                enregistrerCreneau({ ...(edition as Creneau), lien: edition.lien?.trim() || undefined, fin: edition.fin || undefined })
                setEdition(null)
              }} style={{ display: 'grid', gap: 12, maxWidth: 680 }}>
                <label className="a-champ">Élève
                  <select required value={edition.eleve ?? ''} onChange={(e) => setEdition({ ...edition, eleve: e.target.value })}>
                    <option value="" disabled>Choisir une élève</option>
                    {listeEleves.map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom} · {nomEns(ensDe(e.id))}</option>)}
                  </select>
                </label>
                <div className="a-form">
                  <label className="a-champ">Jour<select value={edition.jour} onChange={(e) => setEdition({ ...edition, jour: Number(e.target.value) })}>{JOURS.slice(1).map((j, i) => <option key={j} value={i + 1}>{j}</option>)}</select></label>
                  <label className="a-champ">Heure<input type="time" required value={edition.heure} onChange={(e) => setEdition({ ...edition, heure: e.target.value })} /></label>
                  <label className="a-champ">Durée (minutes)<input type="number" min={15} max={180} step={5} required value={edition.duree} onChange={(e) => setEdition({ ...edition, duree: Number(e.target.value) })} /></label>
                </div>
                <label className="a-champ">Lien de connexion (Google Meet, Zoom…)<input type="url" value={edition.lien ?? ''} placeholder="https://meet.google.com/…" onChange={(e) => setEdition({ ...edition, lien: e.target.value })} /></label>
                <div className="a-form">
                  <label className="a-champ">À partir du<input type="date" required value={edition.debut} onChange={(e) => setEdition({ ...edition, debut: e.target.value })} /></label>
                  <label className="a-champ">Jusqu’au (facultatif)<input type="date" value={edition.fin ?? ''} min={edition.debut} onChange={(e) => setEdition({ ...edition, fin: e.target.value })} /></label>
                </div>
                <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Heure de votre appareil ({edition.fuseau ?? Intl.DateTimeFormat().resolvedOptions().timeZone}). L’élève et l’enseignante voient le cours à leur heure locale.</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="a-btn">Enregistrer</button>
                  <button type="button" className="a-btn-discret" onClick={() => setEdition(null)}>Annuler</button>
                </div>
              </form>
            </Section>
          )}
          <Tableau
            colonnes={[{ titre: 'Élève', largeur: '1.3fr', mobile: 'titre' }, { titre: 'Cours', largeur: '1.4fr' }, { titre: 'Enseignante', largeur: '1fr' }, { titre: 'Période', largeur: '1fr' }, { titre: '', largeur: '.9fr', mobile: 'droite' }]}
            lignes={Object.values(d.creneaux).filter((c) => garder(c.eleve)).sort((x, y) => nomEleve(x.eleve).localeCompare(nomEleve(y.eleve)) || x.jour - y.jour).map((c) => {
              const termine = !!c.fin && c.fin < aujourdhui()
              return {
                cle: c.id,
                cellules: [
                  nomEleve(c.eleve),
                  `${JOURS[c.jour]} · ${c.heure.replace(':', ' h ')}${c.fuseau !== fuseauLocal() ? ` (${c.fuseau.split('/').pop()?.replace('_', ' ')})` : ''} · ${c.duree} min${c.lien ? ' · lien' : ''}`,
                  nomEns(ensDe(c.eleve)),
                  termine ? <Statut fond="#EADCDC" encre="#6E2633">Terminé</Statut> : `Depuis le ${new Date(c.debut + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}${c.fin ? ` jusqu’au ${new Date(c.fin + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : ''}`,
                  <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button type="button" className="a-btn-discret a-petit" onClick={() => setEdition(c)}>Modifier</button>
                    {!termine && <button type="button" className="a-btn-discret a-petit" onClick={() => { if (window.confirm('Arrêter ce créneau à partir d’aujourd’hui ? Les cours passés et leur historique sont conservés.')) arreterCreneau(c.id, ajouterJoursA(aujourdhui(), -1)) }}>Arrêter</button>}
                    {termine && <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer définitivement ce créneau ? Les cours qui ont un statut restent dans l’historique.')) supprimerCreneau(c.id) }}>Supprimer</button>}
                  </span>,
                ],
              }
            })}
            vide="Aucun créneau. Ajoutez le cours récurrent de chaque élève avec « Nouveau créneau »." />
          <Note>Un créneau crée automatiquement les cours de chaque semaine. Un report, une absence ou un rattrapage se gèrent ensuite cours par cours, dans le calendrier.</Note>
        </>
      )}

      {onglet === 'historique' && (
        <Tableau
          colonnes={[{ titre: 'Cours', largeur: '1fr', mobile: 'titre' }, { titre: 'Élève', largeur: '1.2fr' }, { titre: 'Statut', largeur: '1fr', mobile: 'droite' }, { titre: 'Dernière action', largeur: '1.6fr' }]}
          lignes={historique.map((s) => {
            const h = s.historique[s.historique.length - 1]
            return { cle: s.id, cellules: [`${new Date(jourLocal(s.debut) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · ${heureLocale(s.debut)}`, nomEleve(s.eleve), <Statut fond={STATUTS_SEANCE[s.statut].fond} encre={STATUTS_SEANCE[s.statut].encre}>{STATUTS_SEANCE[s.statut].nom}</Statut>, h ? `${h.action} (${h.par})` : '—'] }
          })}
          vide="Aucun cours renseigné sur les douze derniers mois." />
      )}
    </CadreAdmin>
  )
}
