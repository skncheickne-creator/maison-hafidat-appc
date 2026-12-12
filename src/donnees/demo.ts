// Données fictives de démonstration. Aucune donnée réelle d’élève.
// Elles seront remplacées par la base Supabase en phase 1.

export type Verset = { arabe: string; traduction: string; reference: string }

// Textes vérifiés sur quran.com (texte uthmani, traduction de Muhammad Hamidullah).
// 54:17 : la coquille « médiation » de la source est corrigée en « méditation ».
// 20:114 (fin du verset) : « Accroît » de la source est corrigé en « Accrois » (impératif).
export const versets: Verset[] = [
  {
    arabe: 'وَقُل رَّبِّ زِدْنِى عِلْمًا',
    traduction: '« Et dis : Mon Seigneur ! Accrois mon savoir ! »',
    reference: 'Sourate Tâ-Hâ · 20:114'
  },
  {
    arabe: 'وَلَقَدْ يَسَّرْنَا ٱلْقُرْءَانَ لِلذِّكْرِ فَهَلْ مِن مُّدَّكِرٍ',
    traduction: '« En effet, Nous avons rendu le Coran facile pour la méditation. Y a-t-il quelqu’un pour réfléchir ? »',
    reference: 'Sourate Al-Qamar · 54:17'
  },
  {
    arabe: 'وَرَتِّلِ ٱلْقُرْءَانَ تَرْتِيلًا',
    traduction: '« Et récite le Coran, lentement et clairement. »',
    reference: 'Sourate Al-Muzzammil · 73:4'
  },
  {
    arabe: 'إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
    traduction: '« A côté de la difficulté, est certes, une facilité ! »',
    reference: 'Sourate Ash-Sharh · 94:6'
  }
]

export const eleve = { prenom: 'Maryam', moualima: 'Moualima Amina' }

export const devoirs = ['Réciter Al-Qalam, versets 1 à 15', 'Retravailler l’idgham sans ghunna']
export const pointsATravailler = ['Prolonger les madd de deux temps', 'Confusion entre ‘Abasa et At-Takwir']

export const ressources = [
  { titre: 'Garder une intention pure', theme: 'Spiritualité', fond: '#E9D6BC', encre: '#6E2633' },
  { titre: 'Les zones d’articulation', theme: 'Tajwid', fond: '#6E2633', encre: '#FFF0DC' },
  { titre: 'Perfectionnisme et Coran', theme: 'Méthodologie', fond: '#D8C1A0', encre: '#2B1D18' },
  { titre: 'Construire un programme durable', theme: 'Organisation', fond: '#5E6B3A', encre: '#FFF0DC' }
]

export type Etat = 'fait' | 'partiel' | 'non-fait' | 'non-renseigne' | 'repos'
export const semaine: { jour: string; num: number; etat: Etat | 'aujourdhui' }[] = [
  { jour: 'L', num: 7, etat: 'fait' },
  { jour: 'M', num: 8, etat: 'fait' },
  { jour: 'M', num: 9, etat: 'non-renseigne' },
  { jour: 'J', num: 10, etat: 'partiel' },
  { jour: 'V', num: 11, etat: 'aujourdhui' },
  { jour: 'S', num: 12, etat: 'repos' },
  { jour: 'D', num: 13, etat: 'repos' }
]

export const categories = {
  revision: { nom: 'Révision', couleur: '#6E2633' },
  apprentissage: { nom: 'Apprentissage', couleur: '#8A5A3C' },
  jadid: { nom: 'Jadid récent', couleur: '#5E6B3A' },
  tilawah: { nom: 'Tilawah', couleur: '#3F5A6B' },
  lecture: { nom: 'Lecture', couleur: '#A3803F' },
  recuperation: { nom: 'Récupération', couleur: '#7A4E6B' }
} as const
type Cat = keyof typeof categories

export const programme: { court: string; num: number; repos?: boolean; taches: { cat: Cat; quoi: string }[] }[] = [
  { court: 'Lun', num: 7, taches: [{ cat: 'revision', quoi: 'An-Naba → An-Nazi‘at' }, { cat: 'apprentissage', quoi: 'Al-Qalam · v. 1–15' }, { cat: 'jadid', quoi: 'Al-Mulk · v. 16–30' }, { cat: 'tilawah', quoi: 'Juz 28 · 1 hizb' }] },
  { court: 'Mar', num: 8, taches: [{ cat: 'revision', quoi: '‘Abasa → Al-Infitar' }, { cat: 'apprentissage', quoi: 'Al-Qalam · v. 1–15' }, { cat: 'jadid', quoi: 'Al-Mulk · v. 16–30' }] },
  { court: 'Mer', num: 9, taches: [{ cat: 'revision', quoi: 'Al-Mutaffifin → At-Tariq' }, { cat: 'apprentissage', quoi: 'Al-Qalam · v. 1–15' }, { cat: 'tilawah', quoi: 'Al-Baqara · p. 2–5' }] },
  { court: 'Jeu', num: 10, taches: [{ cat: 'revision', quoi: 'Al-A‘la → Ash-Shams' }, { cat: 'apprentissage', quoi: 'Al-Qalam · v. 1–15' }, { cat: 'jadid', quoi: 'Al-Mulk · v. 16–30' }, { cat: 'recuperation', quoi: 'Révision de mardi' }] },
  { court: 'Ven', num: 11, taches: [{ cat: 'revision', quoi: 'Al-Mulk · p. 562–564' }, { cat: 'apprentissage', quoi: 'Al-Qalam · v. 1–15' }, { cat: 'jadid', quoi: 'Al-Mulk · v. 16–30' }, { cat: 'lecture', quoi: 'Juz 29 · 2 pages à voix haute' }] },
  { court: 'Sam', num: 12, repos: true, taches: [] },
  { court: 'Dim', num: 13, repos: true, taches: [] }
]

export type EtatPassage = 'Mémorisée' | 'À consolider' | 'En apprentissage'
export const sourates: { n: number; nom: string; detail: string; etat: EtatPassage }[] = [
  { n: 68, nom: 'Al-Qalam', detail: 'v. 1–15 sur 52', etat: 'En apprentissage' },
  { n: 67, nom: 'Al-Mulk', detail: '30 versets', etat: 'À consolider' },
  { n: 78, nom: 'An-Naba', detail: '40 versets', etat: 'Mémorisée' },
  { n: 80, nom: '‘Abasa', detail: '42 versets', etat: 'À consolider' },
  { n: 2, nom: 'Al-Baqara', detail: 'p. 2 à 21', etat: 'À consolider' },
  { n: 114, nom: 'An-Nas → At-Tariq', detail: '29 sourates', etat: 'Mémorisée' }
]
