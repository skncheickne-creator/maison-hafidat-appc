import { Link } from 'react-router-dom'

export type Cours = {
  id: string
  date: Date // jour du cours (heure ignorée)
  heure: string // « 10:00 »
  dureeMin: number
  eleve: string
  detail: string
  statut: 'prevu' | 'reporte' | 'annule'
  meet?: string
}

const debut = (c: Cours) => { const d = new Date(c.date); const [h, m] = c.heure.split(':').map(Number); d.setHours(h, m, 0, 0); return d }
const memeJour = (a: Date, b: Date) => a.toDateString() === b.toDateString()
const jourCourt = (d: Date) => { const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1) }

const IconeCalendrier = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="1.5" /><path d="M4 9.5h16M9 3v4M15 3v4" /></svg>
)
const IconeVideo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6.5" width="12.5" height="11" rx="2" /><path d="M15.5 10.5l5-3v9l-5-3" /></svg>
)
const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--bordeaux)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
)

// « Mes cours du jour » : le prochain cours mis en avant ; le bouton « Rejoindre » n’apparaît
// que le jour J (et jusqu’à la fin du cours). Les autres cours du jour suivent en liste.
export default function CoursDuJour({ cours, lienPlanning }: { cours: Cours[]; lienPlanning: string }) {
  const maintenant = new Date()
  const aVenir = cours
    .filter((c) => c.statut === 'prevu' && debut(c).getTime() + c.dureeMin * 60_000 > maintenant.getTime())
    .sort((a, b) => debut(a).getTime() - debut(b).getTime())
  const prochain = aVenir[0]
  const jourJ = prochain ? memeJour(prochain.date, maintenant) : false
  const enCours = prochain && jourJ && debut(prochain) <= maintenant
  const duJour = cours.filter((c) => memeJour(c.date, maintenant) && c.id !== prochain?.id).sort((a, b) => a.heure.localeCompare(b.heure))

  return (
    <section className="section">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h2 className="titre-section" style={{ color: 'var(--bordeaux)', fontSize: 24 }}>Mes cours du jour</h2>
        <Link to={lienPlanning} style={{ fontSize: 13, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
          Tout voir
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
        </Link>
      </div>

      {prochain && (
        <div style={{ marginTop: 12, border: '1px solid var(--sable-fonce)', borderRadius: 10, padding: '14px 16px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--discret)' }}>
            <p className="etiquette" style={{ margin: 0, fontWeight: 400, letterSpacing: '0.08em' }}>
              {enCours ? 'En cours' : jourJ ? 'Prochain cours' : `Prochain cours · ${jourCourt(prochain.date)}`}
            </p>
            <span style={{ color: 'var(--bordeaux)' }}><IconeCalendrier /></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 12 }}>
            <span style={{ fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, color: 'var(--bordeaux)', lineHeight: 1 }}>{prochain.heure}</span>
            <span>
              <span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>{prochain.eleve}</span>
              <span className="discret" style={{ display: 'block', marginTop: 2, fontSize: 13.5 }}>{prochain.detail}</span>
            </span>
          </div>
          {jourJ && prochain.meet && (
            <a href={prochain.meet} target="_blank" rel="noreferrer" className="bouton" style={{ width: '100%', marginTop: 16, height: 46, borderRadius: 8, gap: 10, fontSize: 14.5 }}>
              <IconeVideo /> Rejoindre le cours
            </a>
          )}
        </div>
      )}

      {duJour.length > 0 ? (
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
          {duJour.map((c) => {
            const passe = c.statut === 'prevu' && debut(c).getTime() + c.dureeMin * 60_000 <= maintenant.getTime()
            return (
              <li key={c.id} style={{ borderBottom: '1px solid var(--sable)' }}>
                <Link to={lienPlanning} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 0', textDecoration: 'none', color: 'var(--encre)' }}>
                  <span style={{ width: 44, fontSize: 14, fontWeight: 700, color: 'var(--bordeaux)', opacity: passe || c.statut !== 'prevu' ? 0.6 : 1 }}>{c.heure}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>{c.eleve}</span>
                    <span className="discret" style={{ display: 'block', marginTop: 2, fontSize: 13.5 }}>{passe ? `Terminé · ${c.detail}` : c.detail}</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        !prochain || !jourJ ? <p className="discret" style={{ margin: '12px 0 0', fontSize: 14 }}>Aucun autre cours aujourd’hui.</p> : null
      )}
    </section>
  )
}
