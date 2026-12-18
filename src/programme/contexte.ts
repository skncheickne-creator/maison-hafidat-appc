// Contexte de génération de l'élève ouverte : ses versets mémorisés dans « Mon Coran ».
import { progressionActuelle } from '../progression/store'
import { contexteDe } from './reajuster'
import type { Contexte } from './moteur'

export const contexteEleve = (): Contexte => contexteDe(progressionActuelle().memo)
