// Avatars féminins illustrés, sans traits du visage : quatre formes de voile, quatre couleurs, quatre carnations.

import { useId } from 'react'

export type FormeVoile = 'drape' | 'khimar' | 'profil' | 'amira' | 'croise' | 'cape' | 'lisere' | 'gauche'
export type StyleAvatar = { fond: string; peau: string; voile: string; sousVoile: string; vetement: string; forme: FormeVoile }

export const avatars: Record<string, StyleAvatar> = {
  // Voile drapé sur l’épaule, épingle dorée
  sable: { fond: '#EBDCC6', peau: '#E8C2A0', voile: '#9A7556', sousVoile: '#F3E7D6', vetement: '#5B4033', forme: 'drape' },
  // Khimar long qui tombe sur les épaules
  terre: { fond: '#E3CFB8', peau: '#C08660', voile: '#3D2B26', sousVoile: '#E9D8C2', vetement: '#3D2B26', forme: 'khimar' },
  // Voile de trois quarts, pan rejeté dans le dos
  bordeaux: { fond: '#EFDDCB', peau: '#70462F', voile: '#6E2633', sousVoile: '#D9B8A0', vetement: '#2F2420', forme: 'profil' },
  // Voile deux pièces, bandeau visible et col drapé
  olive: { fond: '#E4DDC6', peau: '#A9714D', voile: '#5E6B3A', sousVoile: '#EFE3CC', vetement: '#7B5B45', forme: 'amira' },
}

/** Avatars réservés aux enseignantes. */
export type CleAvatarEnseignante = 'nuit' | 'prune' | 'ivoire' | 'cedre'
export const avatarsEnseignante: Record<CleAvatarEnseignante, StyleAvatar> = {
  // Voile aux pans croisés sur la poitrine
  nuit: { fond: '#E6DCCB', peau: '#EAC6A4', voile: '#2F3A4A', sousVoile: '#E9DFD0', vetement: '#6B5446', forme: 'croise' },
  // Cape arrondie bordée d’un liseré doré
  prune: { fond: '#EBD8C6', peau: '#5E3B28', voile: '#4A2C3D', sousVoile: '#DCC3AE', vetement: '#2B2220', forme: 'cape' },
  // Voile ivoire, bandeau doré, tenue bordeaux
  ivoire: { fond: '#D9C3A5', peau: '#B67D56', voile: '#F1E5D1', sousVoile: '#C9A46A', vetement: '#6E2633', forme: 'lisere' },
  // Voile de trois quarts, pan épinglé sur l’épaule
  cedre: { fond: '#E0DCCB', peau: '#8E5A3B', voile: '#3E5A55', sousVoile: '#E6DCC8', vetement: '#CDB89A', forme: 'gauche' },
}

export default function AvatarFemme({ style, taille = 96, label }: { style: StyleAvatar; taille?: number; label: string }) {
  const id = 'av' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const pli = 'rgba(30,15,10,.16)'
  const visage = (cx: number, cy: number, rx: number, ry: number, r = 0) => {
    const rot = r ? `rotate(${r} ${cx} ${cy})` : undefined
    return (
      <>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={rot} fill={style.peau} />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={rot} fill={`url(#${id}p)`} />
      </>
    )
  }
  return (
    <svg width={taille} height={taille} viewBox="0 0 96 96" role="img" aria-label={label || undefined} aria-hidden={label ? undefined : true} style={{ flexShrink: 0, display: 'block' }}>
      <defs>
        <clipPath id={id + 'c'}><circle cx="48" cy="48" r="48" /></clipPath>
        <radialGradient id={id + 'f'} cx="50%" cy="34%" r="70%"><stop offset="0" stopColor="#fff" stopOpacity=".42" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <radialGradient id={id + 'p'} cx="38%" cy="28%" r="80%"><stop offset="0" stopColor="#fff" stopOpacity=".26" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#2a140c" stopOpacity=".18" /></radialGradient>
        <linearGradient id={id + 'l'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".14" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="96" height="96" fill={style.fond} />
        <rect width="96" height="96" fill={`url(#${id}f)`} />
        <circle cx="48" cy="48" r="46.6" fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="1" />
        <g transform="translate(48 45) scale(1.16) translate(-48 -40)">

        {style.forme === 'drape' && (
          <>
            <path d="M8 96c2-17 17-28 40-29 23 1 38 12 40 29z" fill={style.vetement} />
            <path d="M48 13c-12.5 0-21 9.5-21 22.5 0 9 3.5 16 9 21.5C29 63 21 73 18 96h60c-2-19-8-30-16.5-38.5C67 52 69.5 44 69.5 35.5 69.5 22.5 60.5 13 48 13z" fill={style.voile} />
            <path d="M48 13c-12.5 0-21 9.5-21 22.5 0 9 3.5 16 9 21.5C29 63 21 73 18 96h60c-2-19-8-30-16.5-38.5C67 52 69.5 44 69.5 35.5 69.5 22.5 60.5 13 48 13z" fill={`url(#${id}l)`} />
            <ellipse cx="48" cy="35.5" rx="11.6" ry="14.2" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(48, 38.2, 9.6, 12.3)}
            <path d="M63 50c-3 13-15 24-37 33l-3 13h22c9-12 17-25 21-41z" fill={style.voile} />
            <path d="M63 50c-3 13-15 24-37 33" fill="none" stroke={pli} strokeWidth="1.2" />
            <path d="M58 64c-5 8-13 15-24 21M64 66c-3 9-9 18-16 25" fill="none" stroke={pli} strokeWidth="1" />
            <circle cx="62.2" cy="52.5" r="1.7" fill="#D9B77E" />
          </>
        )}

        {style.forme === 'khimar' && (
          <>
            <path d="M48 12c-13 0-21.5 10-21.5 24 0 7 1.8 13 5 18C22 61 12 73 8 96h80c-4-23-14-35-23.5-42 3.2-5 5-11 5-18C69.5 22 61 12 48 12z" fill={style.voile} />
            <path d="M48 12c-13 0-21.5 10-21.5 24 0 7 1.8 13 5 18C22 61 12 73 8 96h80c-4-23-14-35-23.5-42 3.2-5 5-11 5-18C69.5 22 61 12 48 12z" fill={`url(#${id}l)`} />
            <ellipse cx="48" cy="35.6" rx="11.4" ry="14.3" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(48, 38.4, 9.6, 12.4)}
            <path d="M36.5 52.5c3.5 4.4 7.3 6.2 11.5 6.2s8-1.8 11.5-6.2" fill="none" stroke={pli} strokeWidth="1.2" />
            <path d="M30 62c-3 10-5 21-5 34M66 62c3 10 5 21 5 34M48 64v32" fill="none" stroke={pli} strokeWidth="1" />
            <path d="M10 90c12 3 25 4.5 38 4.5S74 93 86 90" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="1.2" />
          </>
        )}

        {style.forme === 'profil' && (
          <>
            <path d="M12 96c4-16 17-26 35-27 17 1 30 10 36 27z" fill={style.vetement} />
            <path d="M49 11.5c-13.5 0-23 10-23 23.5 0 8.5 2.4 15.5 6.5 21C26 63 21 77 20 96h22c2-12 7-22 14-28 6-5 9.5-13 9.5-22.5C65.5 23 60 11.5 49 11.5z" fill={style.voile} />
            <path d="M49 11.5c-13.5 0-23 10-23 23.5 0 8.5 2.4 15.5 6.5 21C26 63 21 77 20 96h22c2-12 7-22 14-28 6-5 9.5-13 9.5-22.5C65.5 23 60 11.5 49 11.5z" fill={`url(#${id}l)`} />
            <ellipse cx="53.4" cy="35.2" rx="10.4" ry="13.8" transform="rotate(-10 53.4 35.2)" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(54.6, 38, 8.5, 12, -10)}
            <path d="M32.5 56c-5 7-8.5 18-9.5 34M38 60c-3 9-5 20-5.5 33" fill="none" stroke={pli} strokeWidth="1" />
            <path d="M44.5 52c4 3 9 3.5 13.5 1" fill="none" stroke={pli} strokeWidth="1.1" />
          </>
        )}

        {style.forme === 'amira' && (
          <>
            <path d="M6 96c3-18 18-29 42-30 24 1 39 12 42 30z" fill={style.vetement} />
            <path d="M48 14.5c-12 0-20 9.5-20 22 0 9.5 3.5 16.5 8.5 21.5-3 5-4 11-2.5 18.5 4.5 4.5 23.5 4.5 28 0 1.5-7.5.5-13.5-2.5-18.5 5-5 8.5-12 8.5-21.5 0-12.5-8-22-20-22z" fill={style.voile} />
            <path d="M48 14.5c-12 0-20 9.5-20 22 0 9.5 3.5 16.5 8.5 21.5-3 5-4 11-2.5 18.5 4.5 4.5 23.5 4.5 28 0 1.5-7.5.5-13.5-2.5-18.5 5-5 8.5-12 8.5-21.5 0-12.5-8-22-20-22z" fill={`url(#${id}l)`} />
            <ellipse cx="48" cy="35" rx="11.8" ry="14" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(48, 38.8, 9.4, 12)}
            <path d="M36.5 66c7 4.5 16 4.5 23 0" fill="none" stroke={pli} strokeWidth="1.1" />
          </>
        )}

        {style.forme === 'croise' && (
          <>
            <path d="M8 96c2-17 17-28 40-29 23 1 38 12 40 29z" fill={style.vetement} />
            <path d="M48 13c-12.5 0-21 9.5-21 22.5 0 8 2.8 14.5 7.3 19.5C29 62 25 74 24 96h48c-1-22-5-34-10.3-41.5C66.2 49.5 69 43 69 35.5 69 22.5 60.5 13 48 13z" fill={style.voile} />
            <path d="M48 13c-12.5 0-21 9.5-21 22.5 0 8 2.8 14.5 7.3 19.5C29 62 25 74 24 96h48c-1-22-5-34-10.3-41.5C66.2 49.5 69 43 69 35.5 69 22.5 60.5 13 48 13z" fill={`url(#${id}l)`} />
            <ellipse cx="48" cy="35.5" rx="11.6" ry="14.2" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(48, 38.2, 9.6, 12.3)}
            <path d="M36 54c6 9 15 16 31 22l5 20H59c-6-12-13-22-25-32z" fill={style.voile} />
            <path d="M60 54c-6 9-15 16-31 22l-5 20h13c6-12 13-22 25-32z" fill={style.voile} />
            <path d="M60 54c-6 9-15 16-31 22" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="1.1" />
            <path d="M54 66c-5 6-11 10-19 14M62 70c-4 7-9 15-12 22" fill="none" stroke={pli} strokeWidth="1" />
          </>
        )}

        {style.forme === 'cape' && (
          <>
            <path d="M4 96c2-14 14-22 44-22s42 8 44 22z" fill={style.vetement} />
            <path d="M48 12c-13 0-21.5 10-21.5 24 0 7 1.8 13 5 18C25 57 19 61 16 66c-1.2 2.2-1.6 4.5-1.3 7 11 3 22 4.4 33.3 4.4s22.3-1.4 33.3-4.4c.3-2.5-.1-4.8-1.3-7-3-5-9-9-17.6-12 3.2-5 5-11 5-18C69.5 22 61 12 48 12z" fill={style.voile} />
            <path d="M48 12c-13 0-21.5 10-21.5 24 0 7 1.8 13 5 18C25 57 19 61 16 66c-1.2 2.2-1.6 4.5-1.3 7 11 3 22 4.4 33.3 4.4s22.3-1.4 33.3-4.4c.3-2.5-.1-4.8-1.3-7-3-5-9-9-17.6-12 3.2-5 5-11 5-18C69.5 22 61 12 48 12z" fill={`url(#${id}l)`} />
            <path d="M14.7 73c11 3 22 4.4 33.3 4.4s22.3-1.4 33.3-4.4" fill="none" stroke="#D9B77E" strokeWidth="1.3" />
            <ellipse cx="48" cy="35.6" rx="11.4" ry="14.3" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(48, 38.4, 9.6, 12.4)}
            <path d="M36.5 52.5c3.5 4.4 7.3 6.2 11.5 6.2s8-1.8 11.5-6.2" fill="none" stroke={pli} strokeWidth="1.2" />
            <path d="M30 61c-2.5 4-4 8-5 13M66 61c2.5 4 4 8 5 13" fill="none" stroke={pli} strokeWidth="1" />
          </>
        )}

        {style.forme === 'lisere' && (
          <>
            <path d="M6 96c3-18 18-29 42-30 24 1 39 12 42 30z" fill={style.vetement} />
            <path d="M48 14c-12.5 0-20.5 9.5-20.5 22 0 9 3.3 16 8.3 21-4 6-6 11-6.5 17 6 6 31.5 6 37.5 0-.5-6-2.5-11-6.5-17 5-5 8.3-12 8.3-21 0-12.5-8-22-20.5-22z" fill={style.voile} />
            <path d="M48 14c-12.5 0-20.5 9.5-20.5 22 0 9 3.3 16 8.3 21-4 6-6 11-6.5 17 6 6 31.5 6 37.5 0-.5-6-2.5-11-6.5-17 5-5 8.3-12 8.3-21 0-12.5-8-22-20.5-22z" fill={`url(#${id}l)`} />
            <ellipse cx="48" cy="35" rx="11.8" ry="14" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(48, 38.6, 9.5, 12.1)}
            <path d="M36.5 57.5c6 4 17 4 23 0M33 68c8 4.5 22 4.5 30 0" fill="none" stroke={pli} strokeWidth="1" />
          </>
        )}

        {style.forme === 'gauche' && (
          <g transform="translate(96 0) scale(-1 1)">
            <path d="M12 96c4-16 17-26 35-27 17 1 30 10 36 27z" fill={style.vetement} />
            <path d="M49 11.5c-13.5 0-23 10-23 23.5 0 8.5 2.4 15.5 6.5 21C26 63 21 77 20 96h22c2-12 7-22 14-28 6-5 9.5-13 9.5-22.5C65.5 23 60 11.5 49 11.5z" fill={style.voile} />
            <path d="M49 11.5c-13.5 0-23 10-23 23.5 0 8.5 2.4 15.5 6.5 21C26 63 21 77 20 96h22c2-12 7-22 14-28 6-5 9.5-13 9.5-22.5C65.5 23 60 11.5 49 11.5z" fill={`url(#${id}l)`} />
            <ellipse cx="53.4" cy="35.2" rx="10.4" ry="13.8" transform="rotate(-10 53.4 35.2)" fill={style.sousVoile} stroke="rgba(30,15,10,.16)" strokeWidth=".9" />
            {visage(54.6, 38, 8.5, 12, -10)}
            <path d="M55.5 58c3 10 3.5 23 1.5 38h12c.5-17-3-30-9.5-39z" fill={style.voile} />
            <path d="M60 64c2 9 2.5 20 1.5 32" fill="none" stroke={pli} strokeWidth="1" />
            <circle cx="58.5" cy="61.5" r="1.7" fill="#D9B77E" />
            <path d="M32.5 56c-5 7-8.5 18-9.5 34" fill="none" stroke={pli} strokeWidth="1" />
            <path d="M44.5 52c4 3 9 3.5 13.5 1" fill="none" stroke={pli} strokeWidth="1.1" />
          </g>
        )}
        </g>
      </g>
    </svg>
  )
}
