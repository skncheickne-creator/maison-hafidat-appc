// Onglet « Programme » de Mon Coran : vue Aujourd'hui / Semaine, navigation entre semaines,
// et point d'entrée « Modifier mon programme » (création manuelle ou assistant coranique).

import BandeauReajustement from './Reajustement'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { JOURS, JOURS_COURTS, MOIS, ajouterJours, aujourdhuiIso, dateAbregee, dateCourte, dateLongue, jourSemaine, lundiDe, versDate, type Tache } from './moteur'
import { categorieDe, jadidSansApprentissage, useProgramme, type ProgrammeEleve } from './store'
import { alternatifActif, creerAlternatif, majAlternatif, MOTIFS, supprimerAlternatif, useAlternatifs, type Motif, type ProgrammeAlternatif } from './alternatifs'
import { moiId } from '../auth/session'
import { BoutonSupport } from './supports'

export const teinte = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

export function CarteTache({ t, p, grande = false, sansSupport = false }: { t: Tache; p: ProgrammeEleve; grande?: boolean; sansSupport?: boolean }) {
  const c = categorieDe(t.cat, p)
  return (
    <div style={{ display: 'flex', gap: 12, padding: grande ? '14px 16px' : '11px 14px', background: teinte(c.couleur, 0.07), borderRadius: 10 }}>
      <span aria-hidden="true" style={{ width: 3, borderRadius: 2, background: c.couleur, flexShrink: 0 }} />
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 10.5, letterSpacing: '0.13em', textTransform: 'uppercase', fontWeight: 700, color: c.couleur }}>{c.nom}</p>
        <p style={{ margin: '3px 0 0', fontFamily: 'var(--titre)', fontSize: grande ? 22 : 19, fontWeight: 600, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{t.titre}</p>
        {t.detail && <p className="discret" style={{ margin: '3px 0 0', fontSize: 12.5, lineHeight: 1.4 }}>{t.detail}</p>}
        {t.libre?.support && !sansSupport && <div style={{ marginTop: 8 }}><BoutonSupport s={t.libre.support} /></div>}
      </div>
    </div>
  )
}

const Fleche = ({ sens }: { sens: 'g' | 'd' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={sens === 'g' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
)

const boutonRond = { width: 40, height: 40, borderRadius: 20, border: '1px solid var(--sable-fonce)', background: 'transparent', color: 'var(--encre)', display: 'flex', alignItems: 'center', justifyContent: 'center' } as const

function etatJour(p: ProgrammeEleve, d: string): 'repos' | 'hors' | 'travail' {
  if (d < p.parametres.debut || d > p.parametres.fin) return p.taches.some((t) => t.date === d) ? 'travail' : 'hors'
  return p.parametres.repos.includes(jourSemaine(d)) ? 'repos' : 'travail'
}

export const TEXTE_JADID_VIDE = 'Jadid récent : rien à revoir ce jour-là, faute d’apprentissage validé les jours précédents.'

/** Semaine affichée à l'ouverture : celle en cours, ou celle où commencent les prochaines tâches s'il n'en reste plus cette semaine. */
function semaineInitiale(p: ProgrammeEleve, aujourdhui: string) {
  const lundi = lundiDe(aujourdhui), dimanche = ajouterJours(lundi, 6)
  if (p.taches.some((t) => t.date >= aujourdhui && t.date <= dimanche)) return lundi
  const prochaine = p.taches.filter((t) => t.date > dimanche).map((t) => t.date).sort()[0]
  return prochaine ? lundiDe(prochaine) : lundi
}

function libelleSemaine(lundi: string) {
  const dim = ajouterJours(lundi, 6)
  const a = versDate(lundi), b = versDate(dim)
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${MOIS[b.getMonth()]}` : `${a.getDate()} ${MOIS[a.getMonth()].slice(0, 4)}. – ${b.getDate()} ${MOIS[b.getMonth()].slice(0, 4)}.`
}

function Semaine({ p, lundi, aujourdhui }: { p: ProgrammeEleve; lundi: string; aujourdhui: string }) {
  const jours = Array.from({ length: 7 }, (_, k) => ajouterJours(lundi, k))
  const refs = useRef<Record<string, HTMLElement | null>>({})
  const vide = !p.taches.some((t) => t.date >= lundi && t.date <= jours[6])
  return (
    <>
      <div role="list" aria-label="Jours de la semaine" style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
        {jours.map((d) => {
          const etat = etatJour(p, d)
          const cats = [...new Set(p.taches.filter((t) => t.date === d).map((t) => t.cat))]
          const estAuj = d === aujourdhui
          return (
            <button key={d} role="listitem" type="button" onClick={() => refs.current[d]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              aria-label={dateLongue(d)}
              style={{ border: 0, background: 'transparent', padding: '4px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, color: 'var(--encre)' }}>
              <span className="discret" style={{ fontSize: 11 }}>{JOURS_COURTS[jourSemaine(d)].slice(0, 1)}</span>
              <span style={{ width: 34, height: 34, borderRadius: 17, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--titre)', fontSize: 18, fontWeight: 600,
                background: estAuj ? 'var(--bordeaux)' : 'transparent', color: estAuj ? 'var(--beige)' : etat === 'travail' ? 'var(--encre)' : '#A08A78' }}>
                {versDate(d).getDate()}
              </span>
              <span style={{ display: 'flex', gap: 2, height: 5 }}>
                {etat === 'repos' ? <span style={{ width: 10, height: 1.5, marginTop: 2, background: '#B8A48F' }} /> :
                  cats.slice(0, 4).map((c) => <span key={c} style={{ width: 5, height: 5, borderRadius: 3, background: categorieDe(c, p).couleur }} />)}
              </span>
            </button>
          )
        })}
      </div>

      {vide ? (
        <div style={{ marginTop: 22, padding: '28px 20px', border: '1px dashed var(--sable-fonce)', borderRadius: 12, textAlign: 'center' }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 21, fontStyle: 'italic' }}>Pas encore de programme pour cette semaine.</p>
          <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>Utilise « Modifier mon programme » pour le préparer.</p>
        </div>
      ) : (
        <ol className="semaine-jours" style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {jours.map((d) => {
            const etat = etatJour(p, d)
            const taches = p.taches.filter((t) => t.date === d)
            const estAuj = d === aujourdhui
            const dt = versDate(d)
            return (
              <li key={d} ref={(el) => { refs.current[d] = el }} style={{ scrollMarginTop: 16, padding: '14px 14px 14px', borderRadius: 12,
                border: estAuj ? '1px solid var(--bordeaux)' : '1px solid var(--sable)', background: etat === 'repos' || etat === 'hors' ? 'transparent' : 'var(--beige-clair)' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ fontFamily: 'var(--titre)', fontSize: 30, fontWeight: 600, lineHeight: 1, color: etat === 'travail' ? 'var(--encre)' : '#A08A78' }}>{dt.getDate()}</span>
                  <span style={{ fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, color: etat === 'travail' ? 'var(--encre-douce)' : '#A08A78' }}>{JOURS[dt.getDay()]}</span>
                  {estAuj && <span style={{ marginLeft: 'auto', fontSize: 10.5, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, color: 'var(--beige)', background: 'var(--bordeaux)', padding: '3px 8px', borderRadius: 9 }}>Aujourd’hui</span>}
                </div>
                {etat === 'repos' && taches.length === 0 ? (
                  <p style={{ margin: '8px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 18, color: 'var(--discret)' }}>Jour de repos</p>
                ) : taches.length === 0 ? (
                  <p className="discret" style={{ margin: '8px 0 0', fontSize: 13 }}>Rien de prévu</p>
                ) : (
                  <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {taches.map((t) => <CarteTache key={t.id} t={t} p={p} />)}
                  </div>
                )}
                {jadidSansApprentissage(p, d) && <p className="discret" style={{ margin: '8px 0 0', fontSize: 12.5 }}>{TEXTE_JADID_VIDE}</p>}
              </li>
            )
          })}
        </ol>
      )}
    </>
  )
}

function Jour({ p, date, setDate, aujourdhui }: { p: ProgrammeEleve; date: string; setDate: (d: string) => void; aujourdhui: string }) {
  const taches = p.taches.filter((t) => t.date === date)
  const etat = etatJour(p, date)
  return (
    <>
      <div style={{ marginTop: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
        <button type="button" aria-label="Jour précédent" onClick={() => setDate(ajouterJours(date, -1))} style={boutonRond}><Fleche sens="g" /></button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <p className="etiquette" style={{ margin: 0 }}>{date === aujourdhui ? 'Aujourd’hui' : date < aujourdhui ? 'Jour passé' : 'À venir'}</p>
          <p style={{ margin: '2px 0 0', fontFamily: 'var(--titre)', fontSize: 25, fontWeight: 600 }}>{dateLongue(date)}</p>
        </div>
        <button type="button" aria-label="Jour suivant" onClick={() => setDate(ajouterJours(date, 1))} style={boutonRond}><Fleche sens="d" /></button>
      </div>
      {taches.length === 0 ? (
        <div style={{ marginTop: 22, padding: '30px 20px', border: '1px dashed var(--sable-fonce)', borderRadius: 12, textAlign: 'center' }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 22, fontStyle: 'italic' }}>{etat === 'repos' ? 'Jour de repos' : 'Rien de prévu ce jour-là'}</p>
          {etat === 'repos' && <p className="discret" style={{ margin: '6px 0 0', fontSize: 13 }}>Ton programme reprend {dateCourte(prochainJourTravail(p, date))}.</p>}
        </div>
      ) : (
        <>
          <p className="discret" style={{ margin: '16px 0 0', fontSize: 13, textAlign: 'center' }}>{taches.length} tâche{taches.length > 1 ? 's' : ''} au programme</p>
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {taches.map((t) => <CarteTache key={t.id} t={t} p={p} grande />)}
          </div>
          {jadidSansApprentissage(p, date) && <p className="discret" style={{ margin: '10px 0 0', fontSize: 13, textAlign: 'center' }}>{TEXTE_JADID_VIDE}</p>}
          {date === aujourdhui && <Link to="/eleve/suivi" className="bouton large" style={{ marginTop: 18 }}>Renseigner mon suivi</Link>}
        </>
      )}
    </>
  )
}

function prochainJourTravail(p: ProgrammeEleve, d: string) {
  let x = ajouterJours(d, 1)
  for (let k = 0; k < 7 && p.parametres.repos.includes(jourSemaine(x)); k++) x = ajouterJours(x, 1)
  return x
}

function ChoixModification({ fermer, alt, titre = 'Modifier mon programme' }: { fermer: () => void; alt?: string; titre?: string }) {
  const q = alt ? `?alt=${alt}` : ''
  const naviguer = useNavigate()
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && fermer()
    window.addEventListener('keydown', echap)
    return () => window.removeEventListener('keydown', echap)
  }, [fermer])
  const option = (lien: string, titre: string, texte: string, icone: React.ReactNode) => (
    <button type="button" onClick={() => naviguer(lien)}
      style={{ width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 14, padding: '16px 14px', border: '1px solid var(--sable)', borderRadius: 12, background: 'var(--beige-clair)', color: 'var(--encre)' }}>
      <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 22, background: '#F3E1C8', color: 'var(--bordeaux)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icone}</span>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600, lineHeight: 1.15 }}>{titre}</span>
        <span className="discret" style={{ display: 'block', fontSize: 12.5, marginTop: 3, lineHeight: 1.4 }}>{texte}</span>
      </span>
      <Fleche sens="d" />
    </button>
  )
  return (
    <div role="dialog" aria-modal="true" aria-label={titre} onClick={fermer}
      style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(43,29,24,0.35)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', animation: 'fondu 180ms ease-out' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 560, background: 'var(--beige)', borderRadius: '18px 18px 0 0', padding: '10px 20px calc(env(safe-area-inset-bottom) + 22px)', animation: 'apparition 220ms ease-out' }}>
        <span aria-hidden="true" style={{ display: 'block', width: 38, height: 4, borderRadius: 2, background: 'var(--sable-fonce)', margin: '0 auto 16px' }} />
        <h2 className="titre-section" style={{ fontSize: 25 }}>{titre}</h2>
        <p className="discret" style={{ margin: '4px 0 16px', fontSize: 13.5 }}>Comment veux-tu préparer ton programme ?</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {option('/eleve/coran/programme/manuel' + q, 'Le créer moi-même', 'Choisis tes dates, tes catégories, tes passages et tes jours.',
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>)}
          {option('/eleve/coran/programme/assistant' + q, 'Avec l’assistant coranique', 'Explique-lui tes objectifs avec tes mots, il te propose un programme.',
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M12 2.5c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" /><path d="M18.5 15.5c.3 2 1 2.7 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.3 2.7-1 3-3z" /></svg>)}
        </div>
        <button type="button" onClick={fermer} style={{ marginTop: 14, width: '100%', height: 46, border: 0, background: 'transparent', color: 'var(--encre-douce)', fontSize: 14, fontWeight: 700 }}>Annuler</button>
      </div>
    </div>
  )
}

export default function VueProgramme() {
  const habituel = useProgramme()
  const alternatifs = useAlternatifs()
  const aujourdhui = aujourdhuiIso()
  const actif = alternatifs.length ? alternatifActif(moiId('maryam'), aujourdhui) : undefined
  // Le programme affiché est celui qui s'applique aujourd'hui ; le programme habituel n'est jamais modifié.
  const p = (actif?.programme ? { ...habituel, ...actif.programme } : habituel) as typeof habituel
  const [vue, setVue] = useState<'semaine' | 'jour'>('semaine')
  const [lundi, setLundi] = useState(() => semaineInitiale(p, aujourdhui))
  const [jour, setJour] = useState(aujourdhui)
  const [choix, setChoix] = useState(false)
  const location = useLocation()
  const [message, setMessage] = useState<string | null>((location.state as { message?: string } | null)?.message ?? null)
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(null), 4000); return () => clearTimeout(t) }, [message])

  const segment = (k: 'jour' | 'semaine', l: string) => (
    <button type="button" role="tab" aria-selected={vue === k} onClick={() => setVue(k)}
      style={{ flex: 1, height: 34, border: 0, borderRadius: 17, fontSize: 13, fontWeight: 700, background: vue === k ? 'var(--bordeaux)' : 'transparent', color: vue === k ? 'var(--beige)' : 'var(--encre-douce)' }}>{l}</button>
  )

  return (
    <>
      {message && (
        <p role="status" style={{ margin: '14px 0 0', padding: '10px 14px', borderRadius: 10, background: '#E9EDDF', color: '#3F4A26', fontSize: 13.5 }}>{message}</p>
      )}
      <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div role="tablist" aria-label="Affichage" style={{ display: 'flex', flex: 1, padding: 3, borderRadius: 20, border: '1px solid var(--sable-fonce)' }}>
          {segment('jour', 'Aujourd’hui')}{segment('semaine', 'Semaine')}
        </div>
      </div>
      {!actif && <BandeauReajustement qui="eleve" />}
      {actif && (
        <p role="status" style={{ margin: '14px 0 0', padding: '10px 14px', borderRadius: 10, background: '#EFE3D2', fontSize: 13.5, lineHeight: 1.5 }}>
          <strong>« {actif.nom} »</strong> est ton programme en ce moment{actif.activation === 'dates' && actif.fin ? `, jusqu’au ${dateAbregee(actif.fin).replace(/\.$/, '')}` : ''}. Ton programme habituel reprendra ensuite, tel quel.
        </p>
      )}
      <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <p className="discret" style={{ margin: 0, fontSize: 12, lineHeight: 1.4 }}>
          {p.source === 'demo' ? 'Démonstration' : p.source === 'assistant' ? 'Avec l’assistant' : 'Créé par toi'}<br />Mis à jour le {dateAbregee(p.maj)}
        </p>
        {!actif && <button type="button" className="bouton-contour" onClick={() => setChoix(true)} style={{ height: 40, whiteSpace: 'nowrap', flexShrink: 0 }}>Modifier mon programme</button>}
      </div>

      {vue === 'semaine' ? (
        <>
          <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" aria-label="Semaine précédente" onClick={() => setLundi(ajouterJours(lundi, -7))} style={boutonRond}><Fleche sens="g" /></button>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <p className="etiquette" style={{ margin: 0 }}>{lundi === lundiDe(aujourdhui) ? 'Cette semaine' : lundi < lundiDe(aujourdhui) ? 'Semaine passée' : 'Semaine à venir'}</p>
              <p style={{ margin: '2px 0 0', fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600 }}>{libelleSemaine(lundi)}</p>
            </div>
            <button type="button" aria-label="Semaine suivante" onClick={() => setLundi(ajouterJours(lundi, 7))} style={boutonRond}><Fleche sens="d" /></button>
          </div>
          {lundi !== lundiDe(aujourdhui) && (
            <p style={{ margin: '6px 0 0', textAlign: 'center' }}><button type="button" onClick={() => setLundi(lundiDe(aujourdhui))} style={{ border: 0, background: 'none', color: 'var(--bordeaux)', fontSize: 13, textDecoration: 'underline', textUnderlineOffset: 3 }}>Revenir à cette semaine</button></p>
          )}
          <Semaine p={p} lundi={lundi} aujourdhui={aujourdhui} />
        </>
      ) : (
        <Jour p={p} date={jour} setDate={setJour} aujourdhui={aujourdhui} />
      )}

      <ProgrammesAlternatifs alternatifs={alternatifs} actif={actif?.id} />

      {choix && <ChoixModification fermer={() => setChoix(false)} />}
    </>
  )
}


/* ---------- Mes autres programmes (programmes alternatifs) ---------- */

function ProgrammesAlternatifs({ alternatifs, actif }: { alternatifs: ProgrammeAlternatif[]; actif?: string }) {
  const [nouveau, setNouveau] = useState(false)
  const [nom, setNom] = useState('')
  const [motif, setMotif] = useState<Motif>('perso')
  const [construire, setConstruire] = useState<ProgrammeAlternatif | null>(null)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const champ = { height: 42, borderRadius: 8, border: '1px solid var(--sable-fonce)', background: 'var(--beige-clair)', padding: '0 10px', font: '16px var(--texte)', color: 'var(--encre)', minWidth: 0 } as const
  const petit = { height: 34, padding: '0 12px', borderRadius: 7, border: '1px solid var(--sable-fonce)', background: 'transparent', color: 'var(--encre)', fontSize: 13, fontWeight: 700 } as const
  const etat = (a: ProgrammeAlternatif) => !a.programme ? 'À construire'
    : a.id === actif ? 'En cours'
    : a.activation === 'dates' && a.debut && a.fin ? `Du ${dateAbregee(a.debut)} au ${dateAbregee(a.fin)}` : 'En réserve'
  return (
    <section aria-label="Mes autres programmes" style={{ marginTop: 30, paddingTop: 18, borderTop: '1px solid var(--sable)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <h2 className="titre-section" style={{ margin: 0 }}>Mes autres programmes</h2>
        {!nouveau && <button type="button" onClick={() => setNouveau(true)} style={{ border: 0, background: 'none', color: 'var(--bordeaux)', fontSize: 13.5, fontWeight: 700 }}>+ Nouveau</button>}
      </div>
      <p className="discret" style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.45 }}>Pour une période particulière (menstrues, maladie, voyage, Ramadan…). Ils restent privés : ton enseignante voit seulement ton travail du jour, jamais leur nom ni leur motif.</p>

      {nouveau && (
        <form onSubmit={(e) => { e.preventDefault(); const id = creerAlternatif(nom, motif); setNouveau(false); setNom(''); setConstruire({ id, nom: nom || MOTIFS[motif], motif, activation: 'manuel', actif: false, creeLe: '' }) }}
          style={{ marginTop: 12, padding: 14, borderRadius: 12, background: 'var(--beige-clair)', border: '1px solid var(--sable)', display: 'grid', gap: 10 }}>
          <div role="radiogroup" aria-label="Type de programme" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(Object.keys(MOTIFS) as Motif[]).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={motif === m} onClick={() => { setMotif(m); if (!nom || Object.values(MOTIFS).includes(nom)) setNom(MOTIFS[m]) }}
                style={{ height: 32, padding: '0 11px', borderRadius: 16, border: '1px solid ' + (motif === m ? 'var(--bordeaux)' : 'var(--sable-fonce)'), background: motif === m ? 'var(--bordeaux)' : 'transparent', color: motif === m ? 'var(--beige)' : 'var(--encre)', fontSize: 12.5 }}>
                {MOTIFS[m].replace('Programme ', '').replace(/^./, (c) => c.toUpperCase())}
              </button>
            ))}
          </div>
          <label style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>Nom de ce programme<input value={nom} onChange={(e) => setNom(e.target.value)} placeholder={MOTIFS[motif]} style={champ} /></label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="bouton" style={{ height: 40, borderRadius: 8, padding: '0 16px', fontSize: 14 }}>Créer</button>
            <button type="button" onClick={() => setNouveau(false)} style={{ ...petit, border: 0 }}>Annuler</button>
          </div>
        </form>
      )}

      {alternatifs.length === 0 && !nouveau && <p style={{ margin: '12px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17 }}>Aucun pour l’instant.</p>}
      <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: 8 }}>
        {alternatifs.map((a) => (
          <li key={a.id} style={{ borderRadius: 12, border: '1px solid ' + (a.id === actif ? 'var(--bordeaux)' : 'var(--sable)'), background: 'var(--beige-clair)' }}>
            <button type="button" onClick={() => setOuvert(ouvert === a.id ? null : a.id)} aria-expanded={ouvert === a.id}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', border: 0, background: 'none', textAlign: 'left', color: 'var(--encre)' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--titre)', fontSize: 19, fontWeight: 600 }}>{a.nom}</span>
                <span className="discret" style={{ fontSize: 12 }}>{etat(a)}</span>
              </span>
              {a.id === actif && <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 5, background: 'var(--bordeaux)', color: 'var(--beige)' }}>Actif</span>}
              <span aria-hidden="true" style={{ display: 'inline-flex', transform: `rotate(${ouvert === a.id ? -90 : 90}deg)`, transition: 'transform 160ms' }}><Fleche sens="d" /></span>
            </button>
            {ouvert === a.id && (
              <div style={{ padding: '0 14px 14px', display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" style={petit} onClick={() => setConstruire(a)}>{a.programme ? 'Modifier' : 'Construire'}</button>
                  {a.programme && a.activation === 'manuel' && (
                    <button type="button" style={{ ...petit, borderColor: 'var(--bordeaux)', color: a.actif ? 'var(--encre)' : 'var(--bordeaux)' }} onClick={() => majAlternatif(a.id, { actif: !a.actif })}>
                      {a.actif ? 'Reprendre mon programme habituel' : 'Activer maintenant'}
                    </button>
                  )}
                  <button type="button" style={{ ...petit, border: 0, color: '#8A2A22' }} onClick={() => { if (window.confirm(`Supprimer « ${a.nom} » ? Ton programme habituel n’est pas touché.`)) supprimerAlternatif(a.id) }}>Supprimer</button>
                </div>
                <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                  <legend className="discret" style={{ fontSize: 12.5, marginBottom: 6 }}>Activation</legend>
                  <div role="radiogroup" style={{ display: 'flex', gap: 6 }}>
                    {(['manuel', 'dates'] as const).map((m) => (
                      <button key={m} type="button" role="radio" aria-checked={a.activation === m} onClick={() => majAlternatif(a.id, { activation: m, actif: false })}
                        style={{ ...petit, flex: 1, background: a.activation === m ? '#F3E1C8' : 'transparent', borderColor: a.activation === m ? 'var(--bordeaux)' : 'var(--sable-fonce)' }}>
                        {m === 'manuel' ? 'À la main' : 'Entre deux dates'}
                      </button>
                    ))}
                  </div>
                  {a.activation === 'dates' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 8 }}>
                      <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>Du<input type="date" value={a.debut ?? ''} onChange={(e) => majAlternatif(a.id, { debut: e.target.value })} style={champ} /></label>
                      <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>Au<input type="date" value={a.fin ?? ''} min={a.debut} onChange={(e) => majAlternatif(a.id, { fin: e.target.value })} style={champ} /></label>
                    </div>
                  )}
                  <p className="discret" style={{ margin: 0, fontSize: 12 }}>{a.activation === 'dates' ? 'Il s’activera seul à la première date, et ton programme habituel reprendra le lendemain de la seconde.' : 'Tu l’actives et l’arrêtes toi-même.'}</p>
                </fieldset>
              </div>
            )}
          </li>
        ))}
      </ul>
      {construire && <ChoixModification alt={construire.id} titre={`Construire « ${construire.nom} »`} fermer={() => setConstruire(null)} />}
    </section>
  )
}
