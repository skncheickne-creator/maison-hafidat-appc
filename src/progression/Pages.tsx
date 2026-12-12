// Pages de détail du tracker : un juz (ses sourates et passages) et une sourate (saisie de la mémorisation).

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Retour } from '../commun/Icones'
import { SOURATES } from '../donnees/mushaf'
import { JUZ_NOMS, SOURATES_FR } from '../donnees/noms'
import { dateCourte, nomSourate, pagesJuz } from '../programme/moteur'
import { arrondiPages, comptePortion, contenuJuz, juzDeSourate, memorise, pageVerset, pagesDeSourate, pourcent, qualitesVersets, statistiques, versetsSurPage,
  type Compte, type PassageMem, type Qualite } from './calcul'
import { enregistrerSourate, useProgression } from './store'
import { BEIGE_SOUTENU, BarreEmpilee, COULEURS, Legende } from './Tracker'

export interface Contexte { base: string; retour: string; auteur: string }

function EnTete({ retour, etiquette }: { retour: string; etiquette: string }) {
  return (
    <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <Link to={retour} aria-label="Retour" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, color: 'var(--encre)' }}><Retour /></Link>
      <p className="etiquette" style={{ margin: 0 }}>{etiquette}</p>
    </header>
  )
}

const pc = (c: Compte) => { const p = pourcent(c); return p >= 99.5 ? '100' : p > 0 && p < 1 ? '< 1' : String(Math.round(p)) }

/* ---------- Juz ---------- */

export function PageJuz({ base, retour }: Contexte) {
  const j = Math.min(30, Math.max(1, Number(useParams().n) || 1))
  const prog = useProgression()
  const st = useMemo(() => statistiques(prog.memo), [prog.memo])
  const q = useMemo(() => qualitesVersets(prog.memo), [prog.memo])
  const c = st.juz[j]
  const [p1, p2] = pagesJuz(j)
  const morceaux = contenuJuz(j)
  const lienJuz = (n: number) => `${base}/juz/${n}`
  return (
    <div className="ecran">
      <EnTete retour={retour} etiquette="Mon Coran · Progression" />
      <section style={{ marginTop: 8, padding: '22px 18px 18px', borderRadius: 18, background: BEIGE_SOUTENU, animation: 'apparition 300ms ease-out' }}>
        <p className="etiquette" style={{ margin: 0, color: 'var(--bordeaux)' }}>Juz {j}</p>
        <h1 className="titre-page" style={{ fontSize: 34, marginTop: 2 }}>{JUZ_NOMS[j - 1]}</h1>
        <p className="discret" style={{ margin: '4px 0 0', fontSize: 12.5 }}>p. {p1}–{p2} · {morceaux.length} sourate{morceaux.length > 1 ? 's' : ''}{morceaux.some((m) => m.de > 1 || m.a < SOURATES[m.s - 1][1]) ? ' ou parties de sourates' : ''}</p>
        <div style={{ marginTop: 18, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <p style={{ margin: 0, fontFamily: 'var(--titre)', fontSize: 58, fontWeight: 600, lineHeight: 0.85, color: 'var(--bordeaux)' }}>{pc(c)}<span style={{ fontSize: 26 }}> %</span></p>
          <p style={{ margin: '0 0 3px', fontSize: 13, color: 'var(--encre-douce)', whiteSpace: 'nowrap' }}>{arrondiPages(memorise(c))} page{memorise(c) >= 2 ? 's' : ''} mémorisée{memorise(c) >= 2 ? 's' : ''}<br />sur {arrondiPages(c.total)}</p>
        </div>
        <div style={{ marginTop: 14 }}><BarreEmpilee c={c} hauteur={12} /></div>
        <Legende style={{ marginTop: 10 }} />
      </section>

      <h2 className="titre-section" style={{ marginTop: 26 }}>Sourates de ce juz</h2>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
        {morceaux.map((m) => {
          const n = SOURATES[m.s - 1][1]
          const entiere = m.de === 1 && m.a === n
          const cp = comptePortion(q, m.s, m.de, m.a)
          const [ja, jb] = juzDeSourate(m.s)
          return (
            <li key={m.s} style={{ borderBottom: '1px solid var(--sable)' }}>
              <Link to={`${base}/sourate/${m.s}`} style={{ display: 'block', padding: '14px 0', textDecoration: 'none', color: 'var(--encre)' }}>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span className="discret" style={{ fontSize: 12, width: 24 }}>{m.s}</span>
                  <span style={{ fontFamily: 'var(--titre)', fontSize: 20, fontWeight: 600 }}>{nomSourate(m.s)}</span>
                  <span lang="ar" dir="rtl" style={{ marginLeft: 'auto', fontFamily: 'var(--arabe)', fontSize: 19, color: 'var(--bordeaux)' }}>{SOURATES[m.s - 1][2]}</span>
                </span>
                <span className="discret" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, margin: '2px 0 8px 32px' }}>
                  <span>{entiere ? `Sourate entière · ${n} versets` : `Versets ${m.de} à ${m.a} sur ${n}${ja !== jb ? ` · suite dans ${m.a < n ? `le juz ${j + 1}` : `le juz ${j - 1}`}` : ''}`}</span>
                  <span style={{ fontWeight: 700, color: memorise(cp) > 0 ? 'var(--bordeaux)' : undefined, flexShrink: 0 }}>{memorise(cp) > 0 ? `${pc(cp)} %` : cp.apprentissage > 0 ? 'En cours' : 'Pas commencée'}</span>
                </span>
                <span style={{ display: 'block', marginLeft: 32 }}><BarreEmpilee c={cp} hauteur={5} /></span>
              </Link>
            </li>
          )
        })}
      </ul>
      <nav aria-label="Autres juz" style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between' }}>
        {j > 1 ? <Link to={lienJuz(j - 1)} className="bouton-contour">‹ Juz {j - 1}</Link> : <span />}
        {j < 30 ? <Link to={lienJuz(j + 1)} className="bouton-contour">Juz {j + 1} ›</Link> : <span />}
      </nav>
    </div>
  )
}

/* ---------- Sourate ---------- */

type Brouillon = { id: number; unite: 'versets' | 'pages'; de: number; a: number; q: Qualite }
type Etat = 'complete' | 'partielle' | 'non'
const QUALITES: [Qualite, string][] = [['maitrise', 'Maîtrisé'], ['consolider', 'À consolider'], ['apprentissage', 'En apprentissage']]
let idB = 1

function etatInitial(s: number, passages: PassageMem[] | undefined): { etat: Etat; qualite: 'maitrise' | 'consolider'; brouillons: Brouillon[] } {
  const n = SOURATES[s - 1][1]
  if (!passages?.length) return { etat: 'non', qualite: 'maitrise', brouillons: [{ id: idB++, unite: 'versets', de: 1, a: Math.min(n, 10), q: 'maitrise' }] }
  if (passages.length === 1 && passages[0].de <= 1 && passages[0].a >= n && passages[0].q !== 'apprentissage')
    return { etat: 'complete', qualite: passages[0].q as 'maitrise' | 'consolider', brouillons: [{ id: idB++, unite: 'versets', de: 1, a: n, q: passages[0].q }] }
  return { etat: 'partielle', qualite: 'maitrise', brouillons: passages.map((p) => ({ id: idB++, unite: 'versets', de: p.de, a: Math.min(p.a, n), q: p.q })) }
}

function versPassage(s: number, b: Brouillon): PassageMem | null {
  const n = SOURATES[s - 1][1]
  if (b.unite === 'versets') {
    const de = Math.max(1, Math.min(n, Math.round(b.de))), a = Math.max(1, Math.min(n, Math.round(b.a)))
    return { de: Math.min(de, a), a: Math.max(de, a), q: b.q }
  }
  const [pa, pb] = pagesDeSourate(s)
  const x = versetsSurPage(s, Math.max(pa, Math.min(pb, Math.min(b.de, b.a)))), y = versetsSurPage(s, Math.max(pa, Math.min(pb, Math.max(b.de, b.a))))
  return x && y ? { de: x[0], a: y[1], q: b.q } : null
}

const champNombre = { width: 64, height: 40, borderRadius: 10, border: '1px solid var(--sable-fonce)', background: 'var(--beige)', textAlign: 'center' as const, font: '16px var(--texte)', color: 'var(--encre)' }

export function PageSourate({ base, retour, auteur }: Contexte) {
  const s = Math.min(114, Math.max(1, Number(useParams().n) || 1))
  const naviguer = useNavigate()
  const prog = useProgression()
  const actuel = prog.memo[s]
  const init = useMemo(() => etatInitial(s, actuel?.passages), [s, actuel])
  const [etat, setEtat] = useState<Etat>(init.etat)
  const [qualite, setQualite] = useState(init.qualite)
  const [brouillons, setBrouillons] = useState<Brouillon[]>(init.brouillons)
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => { setEtat(init.etat); setQualite(init.qualite); setBrouillons(init.brouillons) }, [init])
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(null), 3500); return () => clearTimeout(t) }, [message])

  const n = SOURATES[s - 1][1]
  const [p1, p2] = pagesDeSourate(s)
  const [j1, j2] = juzDeSourate(s)

  const passages: PassageMem[] = etat === 'non' ? [] : etat === 'complete' ? [{ de: 1, a: n, q: qualite }] : brouillons.map((b) => versPassage(s, b)).filter((x): x is PassageMem => !!x)
  const apercu = statistiques({ [s]: { passages } }).versets[s]
  const enregistre = statistiques(prog.memo).versets[s]
  const modifie = JSON.stringify(passages) !== JSON.stringify(actuel?.passages ?? [])
  const chevauchement = etat === 'partielle' && passages.some((p, i) => passages.some((o, k) => k !== i && p.de <= o.a && o.de <= p.a))

  const enregistrer = () => {
    enregistrerSourate(s, { passages }, auteur)
    setMessage('Progression mise à jour. Le juz et ton total sont recalculés.')
  }
  const majB = (id: number, m: Partial<Brouillon>) => setBrouillons(brouillons.map((b) => (b.id === id ? { ...b, ...m } : b)))
  const optionEtat = (k: Etat, titre: string, texte: string) => (
    <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '13px 14px', borderRadius: 12, cursor: 'pointer', border: `1px solid ${etat === k ? 'var(--bordeaux)' : 'var(--sable)'}`, background: etat === k ? '#FBEDE6' : 'var(--beige-clair)', transition: 'background 200ms, border-color 200ms' }}>
      <input type="radio" name="etat" checked={etat === k} onChange={() => setEtat(k)} style={{ width: 19, height: 19, marginTop: 2, accentColor: 'var(--bordeaux)' }} />
      <span><span style={{ display: 'block', fontWeight: 700, fontSize: 14.5 }}>{titre}</span><span className="discret" style={{ display: 'block', fontSize: 12.5, marginTop: 2 }}>{texte}</span></span>
    </label>
  )
  const puceQ = (actif: boolean, couleur: string, l: string, onClick: () => void) => (
    <button type="button" aria-pressed={actif} onClick={onClick}
      style={{ height: 34, padding: '0 12px', borderRadius: 17, fontSize: 12.5, fontWeight: 700, border: `1px solid ${actif ? couleur : 'var(--sable-fonce)'}`, background: actif ? couleur : 'transparent', color: actif ? (couleur === COULEURS.apprentissage ? 'var(--encre)' : '#FFF3E4') : 'var(--encre)' }}>{l}</button>
  )

  return (
    <div className="ecran">
      <header style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button type="button" aria-label="Retour" onClick={() => (window.history.length > 1 ? naviguer(-1) : naviguer(retour))} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -12, border: 0, background: 'none', color: 'var(--encre)' }}><Retour /></button>
        <p className="etiquette" style={{ margin: 0 }}>Sourate {s} · {n} versets</p>
      </header>

      <section style={{ marginTop: 6, padding: '20px 18px 18px', borderRadius: 18, background: BEIGE_SOUTENU }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 className="titre-page" style={{ fontSize: 32 }}>{nomSourate(s)}</h1>
            <p style={{ margin: '2px 0 0', fontFamily: 'var(--titre)', fontStyle: 'italic', fontSize: 17, color: 'var(--encre-douce)' }}>{SOURATES_FR[s - 1]}</p>
          </div>
          <p lang="ar" dir="rtl" style={{ margin: 0, fontFamily: 'var(--arabe)', fontSize: 32, color: 'var(--bordeaux)', lineHeight: 1.2 }}>{SOURATES[s - 1][2]}</p>
        </div>
        <p className="discret" style={{ margin: '10px 0 0', fontSize: 12.5 }}>
          {p1 === p2 ? `Page ${p1}` : `Pages ${p1} à ${p2}`} · {j1 === j2 ? <Link to={`${base}/juz/${j1}`} style={{ color: 'inherit' }}>Juz {j1}</Link> : <>Juz <Link to={`${base}/juz/${j1}`} style={{ color: 'inherit' }}>{j1}</Link> à <Link to={`${base}/juz/${j2}`} style={{ color: 'inherit' }}>{j2}</Link></>}
        </p>
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 13, color: 'var(--encre-douce)' }}>{memorise(enregistre)} verset{memorise(enregistre) > 1 ? 's' : ''} mémorisé{memorise(enregistre) > 1 ? 's' : ''} sur {n}{enregistre.consolider ? ` · ${enregistre.consolider} à consolider` : ''}</span>
          <span style={{ fontFamily: 'var(--titre)', fontSize: 24, fontWeight: 600, color: 'var(--bordeaux)', whiteSpace: 'nowrap', marginLeft: 10 }}>{pc(enregistre)} %</span>
        </div>
        <div style={{ marginTop: 8 }}><BarreEmpilee c={enregistre} hauteur={10} /></div>
        {actuel?.maj && <p className="discret" style={{ margin: '10px 0 0', fontSize: 11.5 }}>Mis à jour par {actuel.maj.par} le {dateCourte(actuel.maj.le)}</p>}
      </section>

      {message && <p role="status" style={{ margin: '14px 0 0', padding: '10px 14px', borderRadius: 10, background: '#E9EDDF', color: '#3F4A26', fontSize: 13.5, animation: 'apparition 250ms ease-out' }}>{message}</p>}

      <h2 className="titre-section" style={{ marginTop: 24 }}>Ma mémorisation</h2>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {optionEtat('complete', 'Entièrement mémorisée', `Les ${n} versets`)}
        {optionEtat('partielle', 'Mémorisée en partie', 'Indique les versets ou les pages appris')}
        {optionEtat('non', 'Pas encore commencée', 'Rien n’est compté pour cette sourate')}
      </div>

      {etat === 'complete' && (
        <div style={{ marginTop: 16 }}>
          <p className="etiquette">Qualité de la mémorisation</p>
          <div style={{ display: 'flex', gap: 8 }}>
            {puceQ(qualite === 'maitrise', COULEURS.maitrise, 'Bien maîtrisée', () => setQualite('maitrise'))}
            {puceQ(qualite === 'consolider', COULEURS.consolider, 'À consolider', () => setQualite('consolider'))}
          </div>
        </div>
      )}

      {etat === 'partielle' && (
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {brouillons.map((b, i) => {
            const p = versPassage(s, b)
            return (
              <div key={b.id} style={{ padding: 14, borderRadius: 12, background: 'var(--beige-clair)', border: '1px solid var(--sable)', animation: 'apparition 220ms ease-out' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <p className="etiquette" style={{ margin: 0 }}>Passage {i + 1}</p>
                  <div style={{ display: 'flex', padding: 2, borderRadius: 9, border: '1px solid var(--sable-fonce)' }}>
                    {(['versets', 'pages'] as const).map((u) => (
                      <button key={u} type="button" aria-pressed={b.unite === u} onClick={() => {
                        if (u === b.unite) return
                        if (u === 'pages' && p) majB(b.id, { unite: 'pages', de: pageVerset(s, p.de), a: pageVerset(s, p.a) })
                        else majB(b.id, { unite: u, de: p?.de ?? 1, a: p?.a ?? n })
                      }} style={{ height: 28, padding: '0 10px', border: 0, borderRadius: 7, fontSize: 12, fontWeight: 700, background: b.unite === u ? 'var(--encre)' : 'transparent', color: b.unite === u ? 'var(--beige)' : 'var(--encre-douce)' }}>{u === 'versets' ? 'Versets' : 'Pages'}</button>
                    ))}
                  </div>
                </div>
                <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                  <span>{b.unite === 'versets' ? 'Du verset' : 'De la page'}</span>
                  <input aria-label="Début" type="number" inputMode="numeric" min={b.unite === 'versets' ? 1 : p1} max={b.unite === 'versets' ? n : p2} value={b.de} onChange={(e) => majB(b.id, { de: Number(e.target.value) })} style={champNombre} />
                  <span>{b.unite === 'versets' ? 'au' : 'à'}</span>
                  <input aria-label="Fin" type="number" inputMode="numeric" min={b.unite === 'versets' ? 1 : p1} max={b.unite === 'versets' ? n : p2} value={b.a} onChange={(e) => majB(b.id, { a: Number(e.target.value) })} style={champNombre} />
                </div>
                <p className="discret" style={{ margin: '6px 0 0', fontSize: 12 }}>
                  {p ? (b.unite === 'pages' ? `Soit les versets ${p.de} à ${p.a}` : `Versets ${p.de} à ${p.a} · ${p.a - p.de + 1} verset${p.a > p.de ? 's' : ''}`) : `Cette sourate est sur les pages ${p1} à ${p2}.`}
                  {b.unite === 'pages' && <> · pages {p1} à {p2} pour cette sourate</>}
                </p>
                <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {QUALITES.map(([k, l]) => puceQ(b.q === k, COULEURS[k], l, () => majB(b.id, { q: k })))}
                </div>
                {brouillons.length > 1 && (
                  <button type="button" onClick={() => setBrouillons(brouillons.filter((x) => x.id !== b.id))} style={{ marginTop: 10, height: 32, padding: '0 12px', borderRadius: 16, border: '1px solid var(--sable-fonce)', background: 'transparent', color: '#B3261E', fontSize: 12.5, fontWeight: 700 }}>Retirer ce passage</button>
                )}
              </div>
            )
          })}
          <button type="button" className="bouton-contour" style={{ alignSelf: 'flex-start' }} onClick={() => {
            const fin = Math.max(0, ...passages.map((x) => x.a))
            setBrouillons([...brouillons, { id: idB++, unite: 'versets', de: Math.min(n, fin + 1), a: Math.min(n, fin + 10), q: 'maitrise' }])
          }}>+ Ajouter un passage</button>
          {chevauchement && <p style={{ margin: 0, fontSize: 12.5, color: '#8A4B20' }}>Certains passages se recouvrent : chaque verset n’est compté qu’une fois, avec la qualité du dernier passage.</p>}
        </div>
      )}

      <div style={{ marginTop: 20, padding: '14px 16px', borderRadius: 12, background: BEIGE_SOUTENU }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <span>Après enregistrement</span>
          <span style={{ fontWeight: 700, color: 'var(--bordeaux)' }}>{memorise(apercu)} / {n} versets mémorisés</span>
        </div>
        <div style={{ marginTop: 8 }}><BarreEmpilee c={apercu} hauteur={6} /></div>
        <p className="discret" style={{ margin: '8px 0 0', fontSize: 11.5, lineHeight: 1.45 }}>Un passage à consolider reste mémorisé : il compte dans ton total. Les versets en apprentissage s’affichent à part et ne sont pas encore comptés.</p>
      </div>

      <button type="button" className="bouton large" style={{ marginTop: 18, opacity: modifie ? 1 : 0.5 }} disabled={!modifie} onClick={enregistrer}>Enregistrer</button>
      <p className="discret" style={{ margin: '10px 0 0', textAlign: 'center', fontSize: 12 }}>La vue par juz et ta progression globale se mettent à jour automatiquement.</p>
    </div>
  )
}
