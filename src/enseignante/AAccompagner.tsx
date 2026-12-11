import { Link } from 'react-router-dom'
import AvatarFemme, { type StyleAvatar } from '../commun/AvatarFemme'

export type EleveAAccompagner = { id: string; prenom: string; raison: string; avatar: StyleAvatar }

const IconeBulle = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5z" /></svg>
)

// « À accompagner » : les élèves qui demandent une attention particulière, avec un accès direct à la messagerie.
export default function AAccompagner({ eleves, lienTout, lienSuivis }: { eleves: EleveAAccompagner[]; lienTout: string; lienSuivis: string }) {
  return (
    <section className="section">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h2 className="titre-section" style={{ color: 'var(--bordeaux)', fontSize: 24 }}>À accompagner</h2>
        <Link to={lienTout} aria-label="Voir toutes mes élèves" style={{ padding: 6, display: 'flex' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
        </Link>
      </div>
      <p className="discret" style={{ margin: '4px 0 0', fontSize: 14 }}>Ces élèves nécessitent une attention particulière.</p>

      {eleves.length === 0 ? (
        <p className="discret" style={{ margin: '16px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18 }}>Toutes vos élèves sont à jour, alhamdoulillah.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: '18px -24px 0', padding: '0 24px', display: 'flex', gap: 8, overflowX: 'auto', scrollSnapType: 'x mandatory', overscrollBehaviorX: 'contain', scrollbarWidth: 'none' }}>
          {eleves.map((e) => (
            <li key={e.id} style={{ flex: '0 0 46%', scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '0 4px' }}>
              <AvatarFemme style={e.avatar} label={`Avatar de ${e.prenom}`} />
              <p style={{ margin: '14px 0 0', fontFamily: 'var(--titre)', fontSize: 21, fontWeight: 600, color: 'var(--bordeaux)' }}>{e.prenom}</p>
              <p className="discret" style={{ margin: '6px 0 4px', fontSize: 13.5, lineHeight: 1.45, maxWidth: 170 }}>{e.raison}</p>
              <Link to={`/enseignante/messages/${e.id}`} style={{ marginTop: 'auto', paddingTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--bordeaux)', textUnderlineOffset: 3, paddingBottom: 6, paddingInline: 4 }}>
                <IconeBulle /> Lui écrire
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div style={{ marginTop: 18, borderTop: '1px solid var(--sable)', textAlign: 'center' }}>
        <Link to={lienSuivis} style={{ display: 'inline-block', padding: '16px 8px', fontSize: 14, textDecoration: 'none' }}>Consulter tous les suivis</Link>
      </div>
    </section>
  )
}
