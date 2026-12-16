// Choix des destinataires (e-mails, annonces, messages collectifs).

import { useState } from 'react'
import { useEquipe } from '../profil/equipe'
import { useProfils, type Formule } from '../profil/store'
import { destinatairesDe, useAdmin, type Cible } from './store'
import { lireAdmin, toutesFormules } from './store'

type TypeCible = Cible['type']
const LIBELLES: Record<TypeCible, string> = {
  eleves: 'Une ou plusieurs élèves', 'toutes-eleves': 'Toutes les élèves', 'toutes-enseignantes': 'Toutes les enseignantes',
  'eleves-enseignante': 'Les élèves d’une enseignante', formule: 'Les élèves d’une formule', institut: 'L’ensemble de l’institut', enseignantes: 'Une ou plusieurs enseignantes',
}

export default function ChoixCible({ valeur, onChange, types = Object.keys(LIBELLES) as TypeCible[] }: { valeur: Cible; onChange: (c: Cible) => void; types?: TypeCible[] }) {
  const d = useAdmin()
  const { eleves } = useProfils()
  const { enseignantes } = useEquipe()
  const [q, setQ] = useState('')
  const changerType = (t: TypeCible) => onChange(
    t === 'eleves' ? { type: 'eleves', ids: [] } : t === 'enseignantes' ? { type: 'enseignantes', ids: [] }
      : t === 'eleves-enseignante' ? { type: t, id: Object.keys(enseignantes)[0] } : t === 'formule' ? { type: t, formule: 'Thabat' } : { type: t } as Cible)
  const n = destinatairesDe(valeur, d)
  const total = n.eleves.length + n.enseignantes.length
  const choix = valeur.type === 'eleves'
    ? Object.values(d.eleves).filter((x) => x.statut !== 'ancienne' && eleves[x.id]).map((x) => [x.id, `${eleves[x.id].prenom} ${eleves[x.id].nom}`] as [string, string])
    : valeur.type === 'enseignantes' ? Object.values(enseignantes).map((e) => [e.id, `${e.prenom} ${e.nom}`] as [string, string]) : []
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="a-form">
        <label className="a-champ">Destinataires
          <select value={valeur.type} onChange={(e) => changerType(e.target.value as TypeCible)}>{types.map((t) => <option key={t} value={t}>{LIBELLES[t]}</option>)}</select>
        </label>
        {valeur.type === 'eleves-enseignante' && (
          <label className="a-champ">Enseignante<select value={valeur.id} onChange={(e) => onChange({ type: 'eleves-enseignante', id: e.target.value })}>{Object.values(enseignantes).map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}</select></label>
        )}
        {valeur.type === 'formule' && (
          <label className="a-champ">Formule<select value={valeur.formule} onChange={(e) => onChange({ type: 'formule', formule: e.target.value as Formule })}>{toutesFormules(lireAdmin()).map((f) => <option key={f}>{f}</option>)}</select></label>
        )}
      </div>
      {(valeur.type === 'eleves' || valeur.type === 'enseignantes') && (
        <div style={{ border: '1px solid var(--sable-fonce)', borderRadius: 6, background: 'var(--beige-clair)', padding: 8 }}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher un destinataire" style={{ width: '100%', height: 36, border: 0, borderBottom: '1px solid var(--sable)', background: 'transparent', font: '16px var(--texte)', padding: '0 4px' }} />
          <div style={{ maxHeight: 190, overflowY: 'auto', marginTop: 4 }}>
            {choix.filter(([, nom]) => !q.trim() || nom.toLowerCase().includes(q.trim().toLowerCase())).map(([id, nom]) => {
              const on = valeur.ids.includes(id)
              return (
                <label key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 4px', fontSize: 14.5, cursor: 'pointer' }}>
                  <input type="checkbox" checked={on} onChange={() => onChange({ ...valeur, ids: on ? valeur.ids.filter((x) => x !== id) : [...valeur.ids, id] })} style={{ width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />{nom}
                </label>
              )
            })}
          </div>
        </div>
      )}
      <p className="discret" style={{ margin: 0, fontSize: 13 }}>{total} destinataire{total > 1 ? 's' : ''}{n.eleves.length && n.enseignantes.length ? ` (${n.eleves.length} élèves, ${n.enseignantes.length} enseignantes)` : ''}.</p>
    </div>
  )
}
