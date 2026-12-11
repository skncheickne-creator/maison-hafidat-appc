import { useState } from 'react'
import type { Conversation, Message } from '../donnees/messagerie'
import type { Contact } from '../donnees/annuaire'

// État de la messagerie gardé sur l’appareil pour la démonstration :
// contacts ajoutés, discussions créées et messages envoyés. En phase 3, tout sera en base.
type Etat = { contacts: string[] | null; creees: Conversation[]; envois: Record<string, Message[]> }

export function useMessagerie(espace: string, base: Conversation[], contactsDeDepart: string[] = []) {
  const cle = 'messagerie-' + espace
  const [etat, setEtat] = useState<Etat>(() => {
    try { return { contacts: null, creees: [], envois: {}, ...JSON.parse(localStorage.getItem(cle) ?? '{}') } }
    catch { return { contacts: null, creees: [], envois: {} } }
  })
  const enregistrer = (e: Etat) => { setEtat(e); try { localStorage.setItem(cle, JSON.stringify(e)) } catch { /* stockage indisponible */ } }

  const conversations: Conversation[] = [...base, ...etat.creees.filter((c) => !base.some((b) => b.id === c.id))].map((c) => {
    const envois = etat.envois[c.id] ?? []
    const messages = [...c.messages, ...envois]
    const dernier = messages.at(-1)
    return { ...c, messages, apercu: dernier ? (dernier.vocal ? `Message vocal · ${dernier.vocal}` : dernier.texte) : 'Nouvelle discussion' }
  })
  const contacts = etat.contacts ?? contactsDeDepart

  return {
    conversations,
    contacts,
    ajouterContact: (id: string) => enregistrer({ ...etat, contacts: Array.from(new Set([...contacts, id])) }),
    retirerContact: (id: string) => enregistrer({ ...etat, contacts: contacts.filter((x) => x !== id) }),
    // Ouvre une discussion avec un membre de l’équipe : la crée si elle n’existe pas encore.
    discussionAvec: (c: Contact) => {
      if (!conversations.some((x) => x.id === c.id)) {
        const nouvelle: Conversation = { id: c.id, groupe: 'enseignantes', nom: c.nom, initiales: c.prenom.slice(0, 1).toUpperCase(), apercu: 'Nouvelle discussion', messages: [] }
        enregistrer({ ...etat, contacts: Array.from(new Set([...contacts, c.id])), creees: [...etat.creees, nouvelle] })
      } else if (!contacts.includes(c.id)) {
        enregistrer({ ...etat, contacts: [...contacts, c.id] })
      }
      return c.id
    },
    envoyer: (id: string, m: Message) => enregistrer({ ...etat, envois: { ...etat.envois, [id]: [...(etat.envois[id] ?? []), m] } })
  }
}
