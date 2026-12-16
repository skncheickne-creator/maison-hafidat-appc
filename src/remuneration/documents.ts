// Mise en page A4 des fiches de rémunération (version destinée à l'enseignante : sans pourcentage ni part de l'institut).

import type { Bloc, DocumentPdf } from '../documents/pdf'
import { STATUTS_FICHE, type CopieFiche } from './fiches'
import { euros, libelleMois } from './store'

const dateFr = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function documentFiche(c: CopieFiche, nomEnseignante: string): DocumentPdf {
  const definitive = c.statut === 'verse'
  const lignes: string[][] = [...c.prestations.map((p, i) => [p, i === 0 ? euros(c.prevision - c.ajustements.reduce((t, a) => t + a.montant, 0)) : '']), ...c.ajustements.map((a) => [a.libelle, `${a.montant > 0 ? '+' : ''}${euros(a.montant)}`])]
  return {
    type: definitive ? 'Fiche de rémunération' : 'Fiche de rémunération prévisionnelle',
    reference: c.reference,
    date: `Établie le ${dateFr(new Date().toISOString())}`,
    blocs: [
      { type: 'titre', texte: definitive ? 'Fiche de rémunération' : 'Fiche de rémunération prévisionnelle', sousTitre: `${c.libelle} · ${libelleMois(c.mois)}` },
      { type: 'meta', lignes: [
        ['Enseignante', nomEnseignante],
        ['Fonction', c.statutPro],
        ['Période concernée', libelleMois(c.mois)],
        ['Élèves accompagnées', `${c.nbEleves}${c.prenoms.length ? ` (${c.prenoms.join(', ')})` : ''}`],
        ['Date de versement', `${dateFr(c.dateVersement)}${c.dateVersement !== c.datePrevue ? ` (initialement prévue le ${dateFr(c.datePrevue)})` : ''}`],
        ['Statut', STATUTS_FICHE[c.statut].nom],
      ] },
      { type: 'section', titre: 'Détail des prestations' },
      { type: 'tableau', colonnes: [{ titre: 'Prestation', largeur: 3 }, { titre: 'Montant', largeur: 1, droite: true }], lignes, total: ['Total de la rémunération', euros(c.prevision)] },
      { type: 'montant', libelle: definitive ? 'Montant versé' : 'Rémunération prévue', valeur: euros(definitive ? c.verse : c.prevision), detail: definitive ? `Versée le ${dateFr(c.versements[c.versements.length - 1]?.date ?? c.dateVersement)}` : c.verse > 0 ? `${euros(c.verse)} déjà versés · ${euros(c.restant)} restants` : `Versement prévu le ${dateFr(c.dateVersement)}` },
      ...(c.versements.length ? [{ type: 'section', titre: 'Versements' }, { type: 'tableau', colonnes: [{ titre: 'Date', largeur: 2 }, { titre: 'Montant', largeur: 1, droite: true }], lignes: c.versements.map((v) => [dateFr(v.date), euros(v.montant)]) }] as Bloc[] : []),
      { type: 'espace', hauteur: 10 },
      { type: 'paragraphe', texte: definitive ? 'Document établi par Maison Hafidat pour la période indiquée. Il ne remplace pas une fiche de paie.' : 'Montants prévisionnels, susceptibles d’évoluer selon les règlements reçus. Document établi par Maison Hafidat ; il ne remplace pas une fiche de paie.', discret: true },
    ],
  }
}
