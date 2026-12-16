// Envoi réel des e-mails écrits dans l'administration, par la fonction serveur « automatisations » (Brevo).
// La clé Brevo reste dans Supabase (secret BREVO_API_KEY) : elle n'est jamais dans l'application.

import { supabase } from '../auth/client'

export interface DestinataireEmail { email: string; nom?: string; variables?: Record<string, string> }

let envoiEnCours = false

export async function envoyerEmails(destinataires: DestinataireEmail[], objet: string, html: string, pieces: { nom: string; ref: string }[] = []): Promise<{ ok: boolean; message: string; envoyes?: number; enAttente?: boolean }> {
  const sansAdresse = destinataires.filter((d) => !d.email?.trim()).length
  const avec = destinataires.filter((d) => d.email?.trim())
  if (!avec.length) return { ok: false, message: 'Aucun destinataire n’a d’adresse e-mail dans son dossier.' }
  if (envoiEnCours) return { ok: false, enAttente: true, message: 'Un envoi est déjà en cours.' }
  envoiEnCours = true
  const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'envoyer-emails', destinataires: avec, objet, html, pieces } }).finally(() => { envoiEnCours = false })
  if (error) {
    let code = ''
    try { code = (await (error as { context?: Response }).context?.clone().json())?.erreur ?? '' } catch { /* réponse illisible */ }
    if (!code) return { ok: false, enAttente: true, message: 'La réponse du serveur n’est pas arrivée : l’e-mail est peut-être parti. Vérifiez une boîte de réception avant de renvoyer.' }
    const messages: Record<string, string> = {
      'cle-brevo': 'L’envoi d’e-mails n’est pas encore activé : la clé API Brevo n’est pas enregistrée dans Supabase (secret BREVO_API_KEY).',
      'pieces-trop-lourdes': 'Les pièces jointes dépassent 10 Mo au total.',
      'reserve-admin': 'Seule l’administration peut envoyer des e-mails.',
    }
    return { ok: false, message: messages[code] ?? 'L’envoi n’a pas abouti. Vérifiez votre connexion, puis réessayez.' }
  }
  const r = data as { envoyes: number; echecs: string[] }
  const details = [r.echecs?.length ? `Échec pour : ${r.echecs.join(', ')}.` : '', sansAdresse ? `${sansAdresse} destinataire${sansAdresse > 1 ? 's' : ''} sans adresse e-mail.` : ''].filter(Boolean).join(' ')
  return { ok: r.envoyes > 0, envoyes: r.envoyes, message: `E-mail envoyé à ${r.envoyes} destinataire${r.envoyes > 1 ? 's' : ''}.${details ? ' ' + details : ''}` }
}
