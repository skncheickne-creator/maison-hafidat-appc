// Notifications sur l'écran de l'appareil (même application fermée), par Web Push.
// L'appareil s'abonne avec la clé publique du serveur ; l'abonnement est enregistré dans « abonnements_push »
// (chacune ne voit que ses propres appareils). iPhone : uniquement quand l'application est installée sur l'écran d'accueil.

import { supabase } from '../auth/client'
import { lireSession } from '../auth/session'

export type EtatPush = 'indisponible' | 'installer-ios' | 'refuse' | 'inactif' | 'actif'

const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installee = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export async function etatPush(): Promise<EtatPush> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return estIOS() && !installee() ? 'installer-ios' : 'indisponible'
  if (Notification.permission === 'denied') return 'refuse'
  const reg = await navigator.serviceWorker.getRegistration()
  const abo = await reg?.pushManager.getSubscription()
  return abo && Notification.permission === 'granted' ? 'actif' : 'inactif'
}

const base64VersOctets = (b: string) => {
  const s = atob((b + '='.repeat((4 - (b.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function appeler(action: string) {
  const { data, error } = await supabase().functions.invoke('automatisations', { body: { action } })
  if (error) throw error
  return data as Record<string, unknown>
}

export async function activerPush(): Promise<{ ok: boolean; message: string }> {
  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return { ok: false, message: 'Les notifications ont été refusées. Vous pouvez les autoriser dans les réglages du navigateur ou du téléphone.' }
    const reg = await navigator.serviceWorker.ready
    const { cle } = await appeler('cle-publique') as { cle: string }
    const abo = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64VersOctets(cle) })
    const j = abo.toJSON()
    const compte = lireSession().session?.user.id
    const { error } = await supabase().from('abonnements_push').upsert({ endpoint: abo.endpoint, compte, cles: j.keys, appareil: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' })
    if (error) throw error
    await appeler('essai')
    return { ok: true, message: 'Notifications activées : une notification d’essai vient d’être envoyée sur cet appareil.' }
  } catch (e) {
    console.warn('Notifications', e)
    return { ok: false, message: 'L’activation n’a pas abouti. Réessayez dans un instant ; si cela persiste, prévenez l’administration.' }
  }
}

export async function desactiverPush() {
  const reg = await navigator.serviceWorker.getRegistration()
  const abo = await reg?.pushManager.getSubscription()
  if (abo) {
    await supabase().from('abonnements_push').delete().eq('endpoint', abo.endpoint)
    await abo.unsubscribe()
  }
}
