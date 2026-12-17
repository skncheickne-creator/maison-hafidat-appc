// Administration › Planning des cours : calendrier de tous les cours, créneaux récurrents de chaque élève, historique.

import { useCallback, useMemo, useState } from 'react'
import { useProfils } from '../profil/store'
import { useEquipe } from '../profil/equipe'
import Calendrier from '../planning/Calendrier'
import { FUSEAUX_REFERENCE, JOURS, STATUTS_SEANCE, ajouterJoursA, arreterCreneau, aujourdhui, confirmerFuseau, conflits, finCreneau, enregistrerCreneau, heureDans, heureLocale, jourLocal, nomFuseau, reinterpreterCreneau, seancesEntre, supprimerCreneau, usePlanning, type Creneau } from '../planning/store'
import { useAdmin } from './store'
import { LIBELLES_ENREGISTREMENT, useEnregistrement } from '../donnees/useEnregistrement'
import CadreAdmin, { EnTeteAdmin, IA, Note, Section, Statut, Tableau } from './ui'

type Onglet = 'calendrier' | 'creneaux' | 'verifier' | 'historique'

export default function PlanningAdmin() {
  const a = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const d = usePlanning()
  const [onglet, setOnglet] = useState<Onglet>('calendrier')
  const [ens, setEns] = useState('toutes')
  const [edition, setEdition] = useState<Partial<Creneau> | null>(null)
  const { etat, detail, enregistrer: confirmer } = useEnregistrement(['creneau'])

  const nomEleve = useCallback((id: string) => (eleves[id] ? `${eleves[id].prenom} ${eleves[id].nom}` : id), [eleves])
  const ensDe = useCallback((id: string) => a.eleves[id]?.enseignante ?? eleves[id]?.enseignanteId ?? '', [a.eleves, eleves])
  const fuseauEns = (eleve: string) => enseignantes[ensDe(eleve)]?.fuseau ?? 'Europe/Paris'
  const nomEns = (id: string) => (enseignantes[id] ? `${enseignantes[id].prenom} ${enseignantes[id].nom ?? ''}`.trim() : 'Enseignante à attribuer')
  const garder = useCallback((e: string) => ens === 'toutes' || ensDe(e) === ens, [ens, ensDe])
  const listeEleves = Object.values(eleves).filter((e) => !a.eleves[e.id] || ['active', 'inscription'].includes(a.eleves[e.id].statut)).sort((x, y) => x.prenom.localeCompare(y.prenom))
  const aVerifier = Object.values(d.creneaux).filter((c) => !c.fuseauConfirme && c.fuseau !== fuseauEns(c.eleve) && !(c.fin && c.fin < aujourdhui()))
  const h = (x: string) => x.replace(':', ' h ')
  const dans = (c: Creneau, f: string) => `${h(heureDans(aujourdhui(), c.heure, c.fuseau, f))} – ${h(heureDans(aujourdhui(), finCreneau(c), c.fuseau, f))}`
  const lieu = (f: string) => (nomFuseau(f) === 'France' ? 'en France' : `au ${nomFuseau(f)}`)
  const historique = useMemo(() => seancesEntre(ajouterJoursA(aujourdhui(), -365), aujourdhui(), d, garder).filter((s) => s.statut !== 'prevu' || s.historique.length).reverse(), [d, garder])

  return (
    <CadreAdmin actif="planning">
      <EnTeteAdmin titre="Planning des cours" actions={<button type="button" className="a-btn" onClick={() => { setOnglet('creneaux'); setEdition({ jour: 1, heure: '18:00', duree: 45, debut: aujourdhui(), actif: true }) }}>{IA.plus}Nouveau créneau</button>} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', marginBottom: 16 }}>
        <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([['calendrier', 'Calendrier'], ['creneaux', 'Créneaux'], ...(aVerifier.length ? [['verifier', `Horaires à vérifier (${aVerifier.length})`]] : []), ['historique', 'Historique']] as [Onglet, string][]).map(([k, l]) => (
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
              <form onSubmit={async (e) => {
                e.preventDefault()
                if (!edition.eleve) return
                const ok = await confirmer(() => enregistrerCreneau({ ...(edition as Creneau), fuseau: edition.fuseau ?? fuseauEns(edition.eleve!), fuseauConfirme: true, lien: edition.lien?.trim() || undefined, fin: edition.fin || undefined }))
                if (ok) setEdition(null)
              }} style={{ display: 'grid', gap: 12, maxWidth: 680 }}>
                <label className="a-champ">Élève
                  <select required value={edition.eleve ?? ''} onChange={(e) => setEdition({ ...edition, eleve: e.target.value, fuseau: edition.id ? edition.fuseau : fuseauEns(e.target.value), lien: edition.lien })}>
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
                <label className="a-champ">Heure indiquée selon l’heure de<select value={edition.fuseau ?? (edition.eleve ? fuseauEns(edition.eleve) : 'Europe/Paris')} onChange={(e) => setEdition({ ...edition, fuseau: e.target.value })}>{FUSEAUX_REFERENCE.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
                <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Par défaut, l’heure du pays de l’enseignante : le cours garde cette heure toute l’année, changements d’heure compris. L’élève et l’enseignante le voient à leur heure locale. Sans lien, le lien Meet par défaut de l’enseignante est utilisé.</p>
                {edition.eleve && edition.heure && (() => {
                  const f = edition.fuseau ?? fuseauEns(edition.eleve)
                  const c = conflits({ id: edition.id, eleve: edition.eleve, jour: edition.jour ?? 1, heure: edition.heure, duree: edition.duree ?? 45, fuseau: f }, (x) => ensDe(x) === ensDe(edition.eleve!))
                  return c.length ? <Note ton="alerte">Attention : ce créneau chevauche {c.map((x) => `${nomEleve(x.eleve)} (${JOURS[x.jour].toLowerCase()} ${x.heure.replace(':', ' h ')})`).join(', ')}.</Note> : null
                })()}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="a-btn">Enregistrer</button>
                  <button type="button" className="a-btn-discret" onClick={() => setEdition(null)}>Annuler</button>
                  {etat === 'encours' && <span className="discret" role="status" style={{ fontSize: 13 }}>{LIBELLES_ENREGISTREMENT.encours}</span>}
                  {etat === 'erreur' && <span role="alert" style={{ fontSize: 13, color: '#8A2A22', overflowWrap: 'anywhere' }}>{LIBELLES_ENREGISTREMENT.erreur}{detail && <><br />{detail}</>}</span>}
                </div>
              </form>
            </Section>
          )}
          <ul className="cr-grille" aria-label="Créneaux">
            {Object.values(d.creneaux).filter((c) => garder(c.eleve)).sort((x, y) => nomEleve(x.eleve).localeCompare(nomEleve(y.eleve)) || x.jour - y.jour).map((c) => {
              const termine = !!c.fin && c.fin < aujourdhui()
              const fe = fuseauEns(c.eleve)
              const doute = aVerifier.includes(c)
              return (
                <li key={c.id} className={'cr-carte' + (termine ? ' termine' : '')}>
                  <p className="cr-nom">{nomEleve(c.eleve)}</p>
                  <p className="cr-horaire">{JOURS[c.jour]} · {h(c.heure)} – {h(finCreneau(c))}<span className="cr-duree">{c.duree} min</span></p>
                  {c.fuseau !== 'Europe/Paris' && <p className="cr-second">Heure {nomFuseau(c.fuseau) === 'France' ? 'de France' : `du ${nomFuseau(c.fuseau)}`} · soit {dans(c, 'Europe/Paris')} en France</p>}
                  <p className="cr-info">Enseignante : {nomEns(ensDe(c.eleve))}</p>
                  <p className="cr-info">{termine ? 'Terminé' : `Depuis le ${new Date(c.debut + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`}{c.fin && !termine ? ` · jusqu’au ${new Date(c.fin + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''}{c.lien ? '' : ' · lien Meet de l’enseignante'}</p>
                  {doute && <button type="button" className="cr-verifier" onClick={() => setOnglet('verifier')}>Horaire à vérifier ({lieu(fe)} : {dans(c, fe)})</button>}
                  <div className="cr-actions">
                    <button type="button" className="a-btn-contour a-petit" onClick={() => setEdition(c)}>Modifier</button>
                    {!termine && <button type="button" className="a-btn-discret a-petit" onClick={() => { if (window.confirm('Arrêter ce créneau à partir d’aujourd’hui ? Les cours passés et leur historique sont conservés.')) arreterCreneau(c.id, ajouterJoursA(aujourdhui(), -1)) }}>Arrêter</button>}
                    {termine && <button type="button" className="a-btn-discret a-petit" style={{ color: '#8A2A22' }} onClick={() => { if (window.confirm('Supprimer définitivement ce créneau ? Les cours qui ont un statut restent dans l’historique.')) supprimerCreneau(c.id) }}>Supprimer</button>}
                  </div>
                </li>
              )
            })}
          </ul>
          {!Object.values(d.creneaux).some((c) => garder(c.eleve)) && <p className="discret">Aucun créneau. Ajoutez le cours récurrent de chaque élève avec « Nouveau créneau ».</p>}
          <Note>Un créneau crée automatiquement les cours de chaque semaine. Un report, une absence ou un rattrapage se gèrent ensuite cours par cours, dans le calendrier.</Note>
        </>
      )}

      {onglet === 'verifier' && (
        <>
          <Note>Ces créneaux ont été enregistrés avec une autre heure de référence que celle de l’enseignante. Pour chacun, indiquez l’heure juste : l’avertissement disparaît définitivement. Les nouveaux créneaux prennent automatiquement l’heure de référence de l’enseignante.</Note>
          <ul className="cr-grille" style={{ marginTop: 12 }}>
            {aVerifier.map((c) => {
              const fe = fuseauEns(c.eleve)
              return (
                <li key={c.id} className="cr-carte">
                  <p className="cr-nom">{nomEleve(c.eleve)}</p>
                  <p className="cr-info">Enseignante : {nomEns(ensDe(c.eleve))}, {lieu(fe)}</p>
                  <p className="cr-info">Enregistré : {JOURS[c.jour]} {h(c.heure)} heure {nomFuseau(c.fuseau) === 'France' ? 'de France' : `du ${nomFuseau(c.fuseau)}`}, soit {dans(c, fe)} {lieu(fe)}.</p>
                  <div className="cr-actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                    <button type="button" className="a-btn-contour a-petit" onClick={() => reinterpreterCreneau(c.id, fe, true)}>Le cours est à {h(c.heure)} {lieu(fe)}</button>
                    <button type="button" className="a-btn-contour a-petit" onClick={() => reinterpreterCreneau(c.id, fe, false)}>Le cours est à {h(heureDans(aujourdhui(), c.heure, c.fuseau, fe))} {lieu(fe)}</button>
                    <button type="button" className="a-btn-discret a-petit" onClick={() => confirmerFuseau(c.id)}>L’horaire actuel est juste</button>
                  </div>
                </li>
              )
            })}
          </ul>
          {!aVerifier.length && <p className="discret">Tous les horaires sont vérifiés.</p>}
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
