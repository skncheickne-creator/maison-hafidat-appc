import { useState } from 'react'
import type { Conversation, Message } from '../donnees/messagerie'
import type { Contact } from '../donnees/annuaire'
import { cleLocale, MODE_REEL } from '../auth/local'
import { carteDe, lireCartes, lireProfils, useCartes, useProfils } from '../profil/store'
import { lireEquipe, useEquipe } from '../profil/equipe'
import { apercuMessage, cleConversation, dossierConversation, envoyerMessage, maPartie, marquerConversationLue, useLus, useMessages } from '../messagerie/store'
import { useMesEleves } from '../donnees/mesEleves'
import { moiId } from '../auth/session'
import { avatars } from './AvatarFemme'

// État de la messagerie gardé sur l’appareil pour la démonstration :
// contacts ajoutés, discussions créées et messages envoyés. En phase 3, tout sera en base.
type Etat = { contacts: string[] | null; creees: Conversation[]; envois: Record<string, Message[]> }

export function useMessagerie(espace: string, base: Conversation[], contactsDeDepart: string[] = []) {
  // MODE_REEL est fixé à la compilation : l'ordre des hooks ne change jamais.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  if (MODE_REEL) return useMessagerieReelle(espace)
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useMessagerieDemo(espace, base, contactsDeDepart)
}

function useMessagerieDemo(espace: string, base: Conversation[], contactsDeDepart: string[] = []) {
  const cle = cleLocale('messagerie-' + espace)
  const [etat, setEtat] = useState<Etat>(() => {
    try { return { contacts: null, creees: [], envois: {}, ...JSON.parse(localStorage.getItem(cle) ?? '{}') } }
    catch { return { contacts: null, creees: [], envois: {} } }
  })
  const enregistrer = (e: Etat) => { setEtat(e); try { localStorage.setItem(cle, JSON.stringify(e)) } catch { /* stockage indisponible */ } }

  const conversations: Conversation[] = [...base, ...etat.creees.filter((c) => !base.some((b) => b.id === c.id))].map((c) => {
    const envois = etat.envois[c.id] ?? []
    const messages = [...c.messages, ...envois]
    const dernier = messages.at(-1)
    return { ...c, messages, dernierLe: envois.at(-1)?.le ?? c.dernierLe, apercu: dernier ? (dernier.vocal ? `Message vocal · ${dernier.vocal}` : apercuMessage(dernier.texte, dernier.pieces)) : 'Nouvelle discussion' }
  }).sort((a, b) => (b.dernierLe ?? '').localeCompare(a.dernierLe ?? ''))
  const contacts = etat.contacts ?? contactsDeDepart

  return {
    conversations,
    contacts,
    ajouterContact: (id: string) => enregistrer({ ...etat, contacts: Array.from(new Set([...contacts, id])) }),
    retirerContact: (id: string) => enregistrer({ ...etat, contacts: contacts.filter((x) => x !== id) }),
    // Ouvre une discussion avec un membre de l’équipe : la crée si elle n’existe pas encore.
    discussionAvec: (c: Contact, groupe = 'enseignantes') => {
      if (!conversations.some((x) => x.id === c.id)) {
        const nouvelle: Conversation = { id: c.id, groupe, nom: c.nom, initiales: c.prenom.slice(0, 1).toUpperCase(), apercu: 'Nouvelle discussion', messages: [] }
        enregistrer({ ...etat, contacts: Array.from(new Set([...contacts, c.id])), creees: [...etat.creees, nouvelle] })
      } else if (!contacts.includes(c.id)) {
        enregistrer({ ...etat, contacts: [...contacts, c.id] })
      }
      return c.id
    },
    /** Crée une conversation (groupe ou message collectif), avec un premier message éventuel. */
    creer: (c: Conversation, premier?: Message) => enregistrer({ ...etat, creees: [...etat.creees.filter((x) => x.id !== c.id), c], envois: premier ? { ...etat.envois, [c.id]: [...(etat.envois[c.id] ?? []), premier] } : etat.envois }),
    /** Ajoute plusieurs conversations et messages d'un coup (message collectif). */
    creerPlusieurs: (cs: { c: Conversation; m: Message }[]) => {
      const creees = [...etat.creees]; const envois = { ...etat.envois }
      for (const { c, m } of cs) {
        if (!conversations.some((x) => x.id === c.id) && !creees.some((x) => x.id === c.id)) creees.push(c)
        envois[c.id] = [...(envois[c.id] ?? []), m]
      }
      enregistrer({ ...etat, creees, envois })
    },
    envoyer: (id: string, m: Message) => enregistrer({ ...etat, envois: { ...etat.envois, [id]: [...(etat.envois[id] ?? []), m] } }),
    creerGroupe: (_nom: string, _membres: string[], _texte: string) => '',
    convVide: (_id: string): Conversation | undefined => undefined,
    marquerLu: (_id: string) => {},
    dossierFichiers: (_id: string) => 'conversation/demo',
  }
}

/* ---------- Service réel ---------- */

/** Nom affiché d'un membre d'une conversation. */
export function nomDePartie(p: string): string {
  if (p === 'direction') return 'Direction Maison Hafidat'
  const [type, id] = p.split(':')
  if (type === 'eleve') { const e = lireProfils().eleves[id]; if (e) return `${e.prenom} ${e.nom}`; const c = lireCartes()[id]; return c ? c.prenom : 'Élève' }
  const e = lireEquipe().enseignantes[id]; return e ? `Moualima ${e.prenom}` : 'Enseignante'
}
const initialesDe = (p: string) => (p === 'direction' ? 'MH' : (nomDePartie(p).replace('Moualima ', '')[0] ?? '?').toUpperCase())
/** Partie (membre) correspondant à un identifiant de contact ou de dossier. */
function partieDe(id: string, groupe?: string) {
  if (id === 'direction' || id.includes(':') || id.startsWith('groupe-')) return id
  return groupe === 'eleves' ? `eleve:${id}` : `enseignante:${id}`
}
const heureDe = (iso: string) => new Date(iso).toTimeString().slice(0, 5)

/** Annuaire réel : la direction, puis l'enseignante de l'élève ou les élèves de l'enseignante. */
export function useAnnuaireReel(espace: string): Contact[] {
  const { eleves } = useProfils(); const { enseignantes } = useEquipe(); const cartes = useCartes()
  const mesEleves = useMesEleves()
  const direction: Contact = { id: 'direction', prenom: 'Direction', nom: 'Direction Maison Hafidat', role: 'Administration de l’institut', avatar: avatars.bordeaux }
  if (espace === 'eleve') {
    const ens = enseignantes[eleves[moiId('maryam')]?.enseignanteId ?? '']
    const binome = carteDe(eleves[moiId('maryam')]?.binome, eleves, cartes)
    return [direction, ...(ens ? [{ id: `enseignante:${ens.id}`, prenom: ens.prenom, nom: `Moualima ${ens.prenom}`, role: 'Mon enseignante', avatar: avatars.terre }] : []),
      ...(binome ? [{ id: `eleve:${binome.id}`, prenom: binome.prenom, nom: binome.prenom, role: 'Mon binôme', avatar: avatars[binome.avatar] ?? avatars.sable }] : [])]
  }
  if (espace === 'enseignante') return [direction, ...mesEleves.map((e) => ({ id: `eleve:${e.id}`, prenom: e.prenom, nom: `${e.prenom} ${e.nom}`, role: 'Mon élève', avatar: avatars.sable }))]
  return [direction]
}

function useMessagerieReelle(espace: string) {
  const tous = useMessages(); const lusPar = useLus(); useProfils(); useEquipe()
  const annuaire = useAnnuaireReel(espace)
  const moi = maPartie()
  const groupeDe = (autre: string, groupe: boolean) =>
    groupe ? 'groupes' : espace === 'admin' ? (autre.startsWith('eleve:') ? 'eleves' : 'enseignantes') : espace === 'enseignante' ? (autre.startsWith('eleve:') ? 'eleves' : 'enseignantes') : 'toutes'
  const parConv = new Map<string, typeof tous[string][]>()
  for (const m of Object.values(tous)) if (m.membres.includes(moi)) parConv.set(m.conv, [...(parConv.get(m.conv) ?? []), m])
  const conversations: Conversation[] = [...parConv.entries()].filter(([conv]) => {
    // Un groupe dont je ne fais plus partie (dernière liste de membres) n'apparaît plus.
    if (!conv.startsWith('groupe-')) return true
    const dernier = Object.values(tous).filter((x) => x.conv === conv).sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe))[0]
    return !dernier || dernier.membres.includes(moi)
  }).map(([conv, ms]) => {
    ms.sort((a, b) => a.envoyeLe.localeCompare(b.envoyeLe))
    const groupe = conv.startsWith('groupe-')
    const autre = groupe ? conv : ms[0].membres.find((x) => x !== moi) ?? moi
    const dernier = ms.at(-1)!
    const lu = lusPar[conv] ?? ''
    return {
      id: autre, groupe: groupeDe(autre, groupe),
      nom: groupe ? `${dernier.nomGroupe ?? 'Groupe'} · ${dernier.membres.length - 1} membres` : nomDePartie(autre),
      initiales: groupe ? (ms[0].nomGroupe ?? 'G').slice(0, 2).toUpperCase() : initialesDe(autre),
      apercu: apercuMessage(dernier.texte, dernier.pieces), nonLus: ms.filter((m) => m.de !== moi && m.envoyeLe > lu).length,
      messages: ms.map((m) => ({ de: m.de === moi ? 'moi' as const : 'autre' as const, texte: m.texte, auteur: groupe && m.de !== moi ? nomDePartie(m.de) : undefined, heure: heureDe(m.envoyeLe), le: m.envoyeLe, pieces: m.pieces })),
      dernierLe: dernier.envoyeLe,
    }
  }).sort((a, b) => (b.dernierLe ?? '').localeCompare(a.dernierLe ?? ''))
  const convDe = (id: string) => {
    const p = partieDe(id)
    // Groupe : la liste de membres la plus récente fait foi (un groupe évolue : arrivée ou départ d'une enseignante).
    if (p.startsWith('groupe-')) { const m = Object.values(tous).filter((x) => x.conv === p).sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe))[0]; return m ? { cle: p, membres: m.membres, nom: m.nomGroupe } : null }
    return { cle: cleConversation(moi, p), membres: [moi, p], nom: undefined }
  }
  return {
    conversations,
    contacts: annuaire.map((c) => c.id),
    ajouterContact: (_id: string) => {},
    retirerContact: (_id: string) => {},
    discussionAvec: (c: Contact, groupe = 'enseignantes') => partieDe(c.id, groupe),
    creer: (c: Conversation, premier?: Message) => { const p = partieDe(c.id, c.groupe); if (premier) envoyerMessage(cleConversation(moi, p), [moi, p], premier.texte) },
    creerPlusieurs: (cs: { c: Conversation; m: Message }[]) => cs.forEach(({ c, m }) => { const p = partieDe(c.id, c.groupe); envoyerMessage(cleConversation(moi, p), [moi, p], m.texte) }),
    envoyer: (id: string, m: Message) => { const c = convDe(id); if (c) envoyerMessage(c.cle, c.membres, m.texte, c.nom, m.pieces) },
    /** Groupe créé par l'administration : chaque membre peut y répondre. */
    creerGroupe: (nom: string, membres: string[], texte: string) => { const cle = `groupe-${Date.now().toString(36)}`; envoyerMessage(cle, [moi, ...membres], texte, nom); return cle },
    /** Conversation encore vide (premier message à écrire). */
    convVide: (id: string): Conversation | undefined => {
      const p = partieDe(id)
      if (p.startsWith('groupe-')) return undefined
      return { id: p, groupe: groupeDe(p, false), nom: nomDePartie(p), initiales: initialesDe(p), apercu: '', messages: [] }
    },
    marquerLu: (id: string) => { const c = convDe(id); if (!c) return; const dernier = Object.values(tous).filter((x) => x.conv === c.cle).reduce((d, x) => (x.envoyeLe > d ? x.envoyeLe : d), ''); marquerConversationLue(c.cle, dernier || undefined) },
    dossierFichiers: (id: string) => { const c = convDe(id); return c ? dossierConversation(c.cle) : 'conversation/inconnue' },
  }
}
