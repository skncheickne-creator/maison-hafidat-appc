// Champ « Téléphone » avec indicatif du pays (administration : ajout et modification d'une élève ou d'une enseignante).
// Le numéro est enregistré au format international, par exemple « +221 77 123 45 67 ».

import { useEffect, useState } from 'react'

/** Indicatifs proposés : pays les plus fréquents à Maison Hafidat d'abord, puis par ordre alphabétique. */
export const INDICATIFS: { pays: string; code: string }[] = [
  { pays: 'Sénégal', code: '+221' }, { pays: 'France', code: '+33' }, { pays: 'Belgique', code: '+32' },
  { pays: 'Suisse', code: '+41' }, { pays: 'Canada', code: '+1' }, { pays: 'Maroc', code: '+212' },
  { pays: 'Algérie', code: '+213' }, { pays: 'Tunisie', code: '+216' }, { pays: 'Côte d’Ivoire', code: '+225' },
  { pays: 'Mali', code: '+223' }, { pays: 'Guinée', code: '+224' }, { pays: 'Mauritanie', code: '+222' },
  ...[
    { pays: 'Allemagne', code: '+49' }, { pays: 'Arabie saoudite', code: '+966' }, { pays: 'Bénin', code: '+229' },
    { pays: 'Burkina Faso', code: '+226' }, { pays: 'Cameroun', code: '+237' }, { pays: 'Comores', code: '+269' },
    { pays: 'Djibouti', code: '+253' }, { pays: 'Égypte', code: '+20' }, { pays: 'Émirats arabes unis', code: '+971' },
    { pays: 'Espagne', code: '+34' }, { pays: 'États-Unis', code: '+1' }, { pays: 'Gabon', code: '+241' },
    { pays: 'Gambie', code: '+220' }, { pays: 'Italie', code: '+39' }, { pays: 'Jordanie', code: '+962' },
    { pays: 'Koweït', code: '+965' }, { pays: 'Luxembourg', code: '+352' }, { pays: 'Madagascar', code: '+261' },
    { pays: 'Niger', code: '+227' }, { pays: 'Pays-Bas', code: '+31' }, { pays: 'Qatar', code: '+974' },
    { pays: 'République démocratique du Congo', code: '+243' }, { pays: 'Congo', code: '+242' },
    { pays: 'Royaume-Uni', code: '+44' }, { pays: 'Tchad', code: '+235' }, { pays: 'Togo', code: '+228' },
    { pays: 'Turquie', code: '+90' },
  ].sort((a, b) => a.pays.localeCompare(b.pays, 'fr')),
]
const cleDe = (i: { pays: string; code: string }) => `${i.code}|${i.pays}`

/** Indicatif correspondant à un pays saisi en toutes lettres (sans tenir compte des accents ni des majuscules). */
export function indicatifDuPays(pays: string) {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  return INDICATIFS.find((i) => n(i.pays) === n(pays))
}

/** Sépare un numéro enregistré en indicatif + numéro local (le plus long indicatif reconnu l'emporte). */
function decouper(valeur: string, paysParDefaut?: string) {
  const v = valeur.trim()
  if (v.startsWith('+')) {
    const compact = v.replace(/[\s.-]/g, '')
    const trouve = [...INDICATIFS].sort((a, b) => b.code.length - a.code.length).find((i) => compact.startsWith(i.code))
    if (trouve) {
      // à indicatif égal (+1), on garde le pays par défaut s'il correspond
      const memeCode = INDICATIFS.find((i) => i.code === trouve.code && i.pays === paysParDefaut) ?? trouve
      // on retire les chiffres de l'indicatif, quels que soient les espaces saisis
      let reste = trouve.code.length - 1, k = 1
      while (k < v.length && reste > 0) { if (/\d/.test(v[k])) reste--; k++ }
      return { indicatif: memeCode, local: v.slice(k).replace(/^[\s.-]+/, '') }
    }
  }
  return { indicatif: (paysParDefaut && indicatifDuPays(paysParDefaut)) || INDICATIFS[0], local: v }
}

export default function ChampTelephone({ valeur, onChange, pays, libelle = 'Téléphone' }: { valeur: string; onChange: (v: string) => void; pays?: string; libelle?: string }) {
  const depart = decouper(valeur, pays)
  const [indicatif, setIndicatif] = useState(cleDe(depart.indicatif))
  const [local, setLocal] = useState(depart.local)

  // Le pays de résidence change et aucun numéro n'est encore saisi : l'indicatif suit.
  useEffect(() => {
    const i = pays ? indicatifDuPays(pays) : undefined
    if (i && !local.trim()) setIndicatif(cleDe(i))
  }, [pays]) // eslint-disable-line react-hooks/exhaustive-deps

  const publier = (cle: string, numero: string) => {
    const code = cle.split('|')[0]
    const chiffres = numero.trim().replace(/^0(?=\d)/, '') // le 0 national tombe devant l'indicatif
    onChange(chiffres ? `${code} ${chiffres}` : '')
  }
  return (
    <div className="a-champ" role="group" aria-label={libelle}>
      <span>{libelle}</span>
      <span style={{ display: 'flex', gap: 6 }}>
        <select aria-label="Indicatif du pays" value={indicatif} style={{ width: 'auto', flex: '0 0 auto', maxWidth: 150, paddingRight: 6 }}
          onChange={(e) => { setIndicatif(e.target.value); publier(e.target.value, local) }}>
          {INDICATIFS.map((i) => <option key={cleDe(i)} value={cleDe(i)}>{i.code} · {i.pays}</option>)}
        </select>
        <input type="tel" inputMode="tel" aria-label="Numéro" value={local} placeholder="77 123 45 67" autoComplete="off"
          onChange={(e) => { setLocal(e.target.value); publier(indicatif, e.target.value) }} style={{ flex: 1 }} />
      </span>
    </div>
  )
}
