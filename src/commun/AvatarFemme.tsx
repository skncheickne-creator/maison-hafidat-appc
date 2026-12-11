// Avatars féminins illustrés, sobres et diversifiés (carnation, couleur de hijab, pose).
// Ils serviront aussi au choix d’avatar dans le profil.

export type StyleAvatar = { fond: string; peau: string; hijab: string; vetement: string; pose: 'face' | 'profil' }

export const avatars: Record<string, StyleAvatar> = {
  sable: { fond: '#E6CDB5', peau: '#B98262', hijab: '#3B2622', vetement: '#9C6A5D', pose: 'profil' },
  terre: { fond: '#C8A890', peau: '#E3B992', hijab: '#4B2D25', vetement: '#6E3C2F', pose: 'face' },
  bordeaux: { fond: '#EAD3BD', peau: '#8C5A3C', hijab: '#6E2633', vetement: '#4F1A24', pose: 'face' },
  olive: { fond: '#DCD2B8', peau: '#C68E6A', hijab: '#5E6B3A', vetement: '#3F4826', pose: 'profil' }
}

export default function AvatarFemme({ style, taille = 96, label }: { style: StyleAvatar; taille?: number; label: string }) {
  const id = 'av-' + style.fond.slice(1) + style.pose
  return (
    <svg width={taille} height={taille} viewBox="0 0 96 96" role="img" aria-label={label}>
      <defs><clipPath id={id}><circle cx="48" cy="48" r="48" /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect width="96" height="96" fill={style.fond} />
        {style.pose === 'face' ? (
          <>
            <path d="M14 96c2-18 15-29 34-31 19 2 32 13 34 31z" fill={style.vetement} />
            <path d="M27 96c-1-20 5-34 14-41-8-5-12-14-12-24 0-14 9-23 19-23s19 9 19 23c0 10-4 19-12 24 9 7 15 21 14 41z" fill={style.hijab} />
            <ellipse cx="48" cy="33" rx="10.5" ry="13.5" fill={style.peau} />
          </>
        ) : (
          <>
            <path d="M18 96c3-17 15-27 32-28 17 1 27 11 30 28z" fill={style.vetement} />
            <path d="M24 96c-2-24 1-42 8-53-2-17 8-31 23-31 12 0 19 9 19 20 0 12-5 21-11 26 6 7 9 20 8 38z" fill={style.hijab} />
            <path d="M56 19c7 0 12 6 12 13l3.5 5.5-3.5 2c0 6-4 11-10 11-5 0-8.5-5-8.5-12 0-10 1.5-17.5 6.5-19.5z" fill={style.peau} />
          </>
        )}
      </g>
    </svg>
  )
}
