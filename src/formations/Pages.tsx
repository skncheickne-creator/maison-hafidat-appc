// Espace élève (et enseignante) : « Mes formations et séminaires ».

import { Link, useParams } from 'react-router-dom'
import { moiId } from '../auth/session'
import { Retour } from '../commun/Icones'
import { useUrl } from '../ressources/fichiers'
import type { Fichier } from '../ressources/store'
import { accessiblePour, debutPartie, libelleDate, prochainePartie, useFormations, type Formation, type Partie } from './store'

type Role = 'eleve' | 'enseignante'
const moi = (r: Role) => moiId(r === 'eleve' ? 'maryam' : 'amina')

function Couverture({ f, hauteur }: { f: Formation; hauteur?: number }) {
  const url = useUrl(f.couverture?.ref)
  return url
    ? <img src={url} alt="" style={{ display: 'block', width: '100%', height: hauteur, aspectRatio: hauteur ? undefined : '3 / 2', objectFit: 'cover' }} />
    : <span style={{ display: 'block', width: '100%', height: hauteur, aspectRatio: hauteur ? undefined : '3 / 2', background: 'linear-gradient(135deg, #771E2D, #4f1a24)' }} />
}

/** Encart d'entrée, placé en tête de la page Ressources : n'apparaît que si une formation est ouverte à la personne. */
export function EntreeFormations({ role }: { role: Role }) {
  const d = useFormations()
  const miennes = Object.values(d).filter((f) => accessiblePour(f, role, moi(role)))
  if (!miennes.length) return null
  const pr = miennes.map((f) => ({ f, x: prochainePartie(f) })).filter((y) => y.x).sort((a, b) => a.x!.debut - b.x!.debut)[0]
  return (
    <Link to={`/${role}/formations`} style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 16, padding: '14px 16px', borderRadius: 12, background: 'var(--bordeaux)', color: 'var(--beige)', textDecoration: 'none' }}>
      <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 20, background: 'rgba(255,240,220,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-5 9 5-9 5-9-5z" /><path d="M7 11.5V16c0 1.4 2.2 3 5 3s5-1.6 5-3v-4.5" /></svg>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>Mes formations et séminaires</span>
        <span style={{ fontSize: 13, opacity: 0.85 }}>{pr ? `Prochaine séance : ${libelleDate(pr.x!.p, pr.f.fuseau).toLowerCase()}` : `${miennes.length} formation${miennes.length > 1 ? 's' : ''}`}</span>
      </span>
      <span aria-hidden="true" style={{ fontSize: 22 }}>›</span>
    </Link>
  )
}

export function ListeFormations({ role }: { role: Role }) {
  const d = useFormations()
  const miennes = Object.values(d).filter((f) => accessiblePour(f, role, moi(role))).sort((a, b) => (prochainePartie(a)?.debut ?? 9e15) - (prochainePartie(b)?.debut ?? 9e15))
  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Link to={role === 'eleve' ? '/eleve/ressources' : '/enseignante'} aria-label="Retour" style={{ width: 44, height: 44, marginLeft: -12, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)' }}><Retour /></Link>
        <h1 className="titre-page" style={{ fontSize: 30 }}>Formations</h1>
      </header>
      <p className="discret" style={{ margin: '2px 0 0', fontSize: 13.5 }}>Séminaires et formations de Maison Hafidat auxquels tu as accès.</p>
      <div style={{ display: 'grid', gap: 16, marginTop: 18, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
        {miennes.map((f) => {
          const pr = prochainePartie(f)
          return (
            <Link key={f.id} to={`/${role}/formations/${f.id}`} style={{ display: 'block', borderRadius: 14, overflow: 'hidden', background: 'var(--beige-clair)', border: '1px solid var(--sable)', textDecoration: 'none', color: 'var(--encre)' }}>
              <Couverture f={f} />
              <span style={{ display: 'block', padding: '12px 14px 14px' }}>
                <span className="etiquette" style={{ color: 'var(--bordeaux)' }}>{f.type === 'seminaire' ? 'Séminaire' : 'Formation'} · {f.parties.length} partie{f.parties.length > 1 ? 's' : ''}</span>
                <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--titre)', fontSize: 22, fontWeight: 600, lineHeight: 1.15 }}>{f.titre}</span>
                {pr && <span className="discret" style={{ display: 'block', marginTop: 4, fontSize: 13 }}>Prochaine séance : {libelleDate(pr.p, f.fuseau).toLowerCase()}</span>}
              </span>
            </Link>
          )
        })}
      </div>
      {!miennes.length && <p className="discret" style={{ marginTop: 24, fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 19 }}>Aucune formation pour le moment.</p>}
    </div>
  )
}

function LienFichier({ f, libelle }: { f: Fichier; libelle?: string }) {
  const url = useUrl(f.ref)
  return (
    <a href={url ?? undefined} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8, background: '#EFE3D3', color: 'var(--encre)', textDecoration: 'none', fontSize: 14, opacity: url ? 1 : 0.6 }}>
      <span aria-hidden="true" style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.06em', color: 'var(--bordeaux)', width: 34 }}>{f.type === 'application/pdf' ? 'PDF' : f.type.startsWith('image/') ? 'IMG' : f.type.startsWith('audio/') ? 'AUDIO' : 'DOC'}</span>
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{libelle ?? f.nom}</span>
    </a>
  )
}
function Video({ f }: { f: Fichier }) {
  const url = useUrl(f.ref)
  return url ? <video src={url} controls playsInline preload="metadata" style={{ width: '100%', borderRadius: 10, background: '#000' }} /> : null
}

function BlocPartie({ p, f, n }: { p: Partie; f: Formation; n: number }) {
  const debut = debutPartie(p, f.fuseau)
  const t = Date.now()
  const enDirect = !!p.lienDirect && !!p.date && t >= debut - 15 * 60000 && t <= debut + (p.duree ?? 90) * 60000
  const passee = !!p.date && t > debut + (p.duree ?? 90) * 60000
  return (
    <li style={{ padding: '16px 0', borderBottom: '1px solid var(--sable)', display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
        <span style={{ fontFamily: 'var(--titre)', fontSize: 22, color: 'var(--bordeaux)', fontWeight: 600, minWidth: 18 }}>{n}</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontWeight: 700, fontSize: 16 }}>{p.titre}</span>
          {p.date && <span className="discret" style={{ fontSize: 13 }}>{libelleDate(p, f.fuseau)}{p.duree ? ` · ${p.duree} min` : ''}{passee ? ' · terminée' : ''}</span>}
        </span>
      </div>
      {p.description && <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: 'var(--encre-douce)' }}>{p.description}</p>}
      {p.lienDirect && !passee && (
        enDirect
          ? <a href={p.lienDirect} target="_blank" rel="noreferrer" className="bouton" style={{ borderRadius: 8, textDecoration: 'none', textAlign: 'center' }}>Rejoindre la séance</a>
          : <p className="discret" style={{ margin: 0, fontSize: 12.5 }}>Le lien de connexion s’ouvre 15 minutes avant la séance.</p>
      )}
      {p.video && <Video f={p.video} />}
      {p.lienVideo && <a href={p.lienVideo} target="_blank" rel="noreferrer" style={{ fontSize: 14, fontWeight: 700, color: 'var(--bordeaux)' }}>{passee ? 'Voir le replay' : 'Voir la vidéo'} ›</a>}
      {p.supports.length > 0 && <div style={{ display: 'grid', gap: 6 }}>{p.supports.map((s) => <LienFichier key={s.ref} f={s} />)}</div>}
    </li>
  )
}

export function PageFormation({ role }: { role: Role }) {
  const { id } = useParams()
  const d = useFormations()
  const f = id ? d[id] : undefined
  if (!f || !accessiblePour(f, role, moi(role))) return <div className="ecran"><Link to={`/${role}/formations`}>Retour aux formations</Link><p className="discret">Cette formation n’est pas disponible.</p></div>
  return (
    <div style={{ maxWidth: 720, margin: '0 auto', paddingBottom: 'calc(var(--barre) + 24px)' }}>
      <div style={{ position: 'relative' }}>
        <Couverture f={f} hauteur={220} />
        <Link to={`/${role}/formations`} aria-label="Retour" style={{ position: 'absolute', top: 'calc(env(safe-area-inset-top) + 12px)', left: 12, width: 40, height: 40, borderRadius: 20, background: 'rgba(255,248,238,.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--encre)' }}><Retour /></Link>
      </div>
      <div style={{ padding: '18px 24px 0' }}>
        <p className="etiquette" style={{ margin: 0, color: 'var(--bordeaux)' }}>{f.type === 'seminaire' ? 'Séminaire' : 'Formation'}</p>
        <h1 style={{ margin: '4px 0 0', fontFamily: 'var(--titre)', fontSize: 32, fontWeight: 600, lineHeight: 1.1 }}>{f.titre}</h1>
        {f.description && <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.55, color: 'var(--encre-douce)', whiteSpace: 'pre-wrap' }}>{f.description}</p>}
        <ol style={{ listStyle: 'none', margin: '18px 0 0', padding: 0 }}>
          {f.parties.map((p, i) => <BlocPartie key={p.id} p={p} f={f} n={i + 1} />)}
        </ol>
      </div>
    </div>
  )
}
