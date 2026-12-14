// Envoi réel des e-mails écrits dans l'administration, par la fonction serveur « automatisations » (Brevo).
// La clé Brevo reste dans Supabase (secret BREVO_API_KEY) : elle n'est jamais dans l'application.

import { supabase } from '../auth/client'

export interface DestinataireEmail { email: string; nom?: string; variables?: Record<string, string> }

export async function envoyerEmails(destinataires: DestinataireEmail[], objet: string, html: string, pieces: { nom: string; ref: string }[] = []): Promise<{ ok: boolean; message: string; envoyes?: number }> {
  const sansAdresse = destinataires.filter((d) => !d.email?.trim()).length
  const avec = destinataires.filter((d) => d.email?.trim())
  if (!avec.length) return { ok: false, message: 'Aucun destinataire n’a d’adresse e-mail dans son dossier.' }
  const { data, error } = await supabase().functions.invoke('automatisations', { body: { action: 'envoyer-emails', destinataires: avec, objet, html, pieces } })
  if (error) {
    let code = ''
    try { code = (await (error as { context?: Response }).context?.json())?.erreur ?? '' } catch { /* réponse illisible */ }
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
