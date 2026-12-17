// Recopie dans la fonction serveur la liste des notifications prévues et la bibliothèque de départ,
// pour que l'application et le serveur partagent exactement les mêmes réglages par défaut.
// Usage : node scripts/defauts-fonction.mjs
// (Node 22.6 ou plus : les fichiers TypeScript, sans dépendance, sont lus directement.)
import { readFileSync, writeFileSync } from 'node:fs'
import { NOTIFS_SYSTEME } from '../src/notifs/systeme.ts'
import { VARIANTES_DEFAUT } from '../src/notifs/variantesDefaut.ts'
const f = 'supabase/functions/automatisations/index.ts'
const src = readFileSync(f, 'utf8')
const bloc = `// <defauts> (généré par scripts/defauts-fonction.mjs : ne pas modifier à la main)
const NOTIFS_SYSTEME: any[] = ${JSON.stringify(NOTIFS_SYSTEME)}
const VARIANTES_DEFAUT: Record<string, string[]> = ${JSON.stringify(VARIANTES_DEFAUT)}
// </defauts>`
const nouveau = src.replace(/\/\/ <defauts>[\s\S]*?\/\/ <\/defauts>/, bloc)
if (nouveau === src && !src.includes(bloc)) throw new Error('Repères <defauts> introuvables dans la fonction')
writeFileSync(f, nouveau)
console.log(`Fonction mise à jour : ${NOTIFS_SYSTEME.length} notifications, ${Object.keys(VARIANTES_DEFAUT).length} catégories de formulations.`)
