// Procédures de départ du Guide administratif (modifiables par la fondatrice).
// Mise en forme : « ## » titre, « - » liste à puces, « 1. » liste numérotée, ligne vide = nouveau paragraphe, **gras**.

import type { Procedure } from './store'

const p = (id: string, categorie: string, ordre: number, titre: string, contenu: string): Procedure => ({ id, categorie, ordre, titre, contenu: contenu.trim(), majLe: '2026-12-13', par: 'Fondatrice' })

export const CATEGORIES_GUIDE = ['Prise en main', 'Inscriptions', 'Suivi pédagogique', 'Abonnements et paiements', 'Communication', 'Documents et calendrier', 'Comptes et sécurité']

export const PROCEDURES_DEMO: Procedure[] = [
  p('pr-journee', 'Prise en main', 1, 'Ma journée type d’administratrice', `
Chaque jour, commencez par l’**Accueil** de l’administration. La rubrique « À traiter » regroupe tout ce qui demande une action, classé en trois blocs : côté élèves, côté enseignantes et administration.

1. Ouvrez la cloche des notifications et lisez les nouveautés (signalements, inscriptions, comptes activés).
2. Traitez les **signalements des enseignantes** en priorité, surtout ceux marqués « urgent ».
3. Vérifiez les **suivis non renseignés par les élèves** : au-delà de deux jours (jours de repos exclus), écrivez à l’élève avec bienveillance.
4. Parcourez les nouveaux suivis : l’enseignante les lit et peut laisser un mot, sans validation à faire.
5. Finalisez les **inscriptions en cours** (étapes à compléter dans chaque dossier).
6. Répondez aux **messages non lus**.
7. En fin de semaine : paiements à relancer et abonnements à renouveler.

## Bon à savoir
- Toute action importante est inscrite dans le Journal des actions, avec votre nom et la date.
- En cas de doute, contactez la fondatrice avant d’agir sur un compte ou un paiement.`),
  p('pr-inscription', 'Inscriptions', 1, 'Inscrire une nouvelle élève', `
1. Dans **Élèves**, choisissez « Ajouter une élève ».
2. Renseignez le prénom, le nom et l’adresse e-mail : **l’adresse e-mail sera son identifiant de connexion**. Vérifiez-la attentivement.
3. Choisissez le statut « Inscription en cours », l’enseignante si elle est déjà connue, la formule, la périodicité et la date de début.
4. Choisissez d’envoyer l’invitation maintenant ou plus tard. Conseil : envoyez-la plus tard si le paiement ou le contrat ne sont pas encore réglés.
5. Dans le dossier, suivez la liste « Étapes à finaliser » : enseignante, paiement, contrat, créneaux, invitation, activation. Les étapes se cochent d’elles-mêmes lorsque l’information est enregistrée.
6. Quand tout est prêt, choisissez « Passer l’élève en active ».`),
  p('pr-invitation', 'Inscriptions', 2, 'Inviter une élève ou une enseignante, renvoyer une invitation', `
L’invitation est un e-mail contenant un **lien sécurisé et personnel** qui permet à la personne de créer elle-même son mot de passe. Personne d’autre, ni la direction, ne connaît ce mot de passe.

- Statut « Invitation non envoyée » : utilisez « Envoyer l’invitation » dans le dossier.
- Statut « Invitation envoyée » : si la personne n’a rien reçu, vérifiez son adresse e-mail et ses courriers indésirables, puis « Renvoyer l’invitation ». Le lien précédent n’est plus valable.
- Statut « Compte activé » : la personne a créé son mot de passe. Si elle l’a oublié, elle utilise « Mot de passe oublié » sur la page de connexion.

**Tant que le service d’envoi d’e-mails n’est pas configuré, l’invitation reste « en attente du service e-mail » : rien n’est envoyé.**`),
  p('pr-suspension', 'Inscriptions', 3, 'Suspendre ou réactiver un accès', `
Suspendre un accès empêche la personne de se connecter, sans supprimer ses données (programme, fiches, progression).

1. Ouvrez le dossier de la personne.
2. Dans « Accès au compte », choisissez « Suspendre l’accès ». Ajoutez une note privée expliquant la raison.
3. Prévenez la personne par message si la fondatrice l’a demandé.
4. Pour rétablir l’accès : « Réactiver l’accès ».

Une élève qui quitte l’institut passe au statut « Ancienne élève » : son dossier est conservé.`),
  p('pr-suivis', 'Suivi pédagogique', 1, 'Superviser les suivis quotidiens', `
Chaque soir, l’élève renseigne son suivi du jour (modifiable jusqu’au lendemain midi). Son enseignante reçoit une notification, le lit et peut lui laisser un mot : ce retour est facultatif, il n’y a rien à « valider ».

- **Jours de repos** : les jours choisis comme repos dans le programme de l’élève ne demandent aucun suivi et ne comptent jamais comme manquants.
- **Suivis manquants** : à partir de deux jours sans suivi (hors repos), l’élève apparaît dans « Suivis non renseignés » de l’accueil, et son enseignante est alertée. Écrivez-lui un message encourageant.

Dans **Suivi pédagogique › Suivis quotidiens**, filtrez par élève ou enseignante ; ouvrez une élève pour voir ses derniers suivis et les mots de son enseignante.`),
  p('pr-signalements', 'Suivi pédagogique', 2, 'Traiter un signalement d’enseignante', `
Les enseignantes peuvent signaler une difficulté importante depuis leur profil.

1. Ouvrez **Signalements** (ou la cloche).
2. Lisez le signalement et passez-le « En cours ».
3. Agissez : message à l’élève, appel, avertissement, ou échange avec la fondatrice pour les situations délicates.
4. Rédigez une réponse pour l’enseignante et passez le signalement « Résolu ». L’enseignante voit la réponse dans son espace.`),
  p('pr-paiements', 'Abonnements et paiements', 1, 'Enregistrer un paiement et relancer', `
L’application ne prélève aucun paiement : elle sert à **suivre** les règlements.

1. À réception d’un virement ou d’un paiement, ouvrez **Abonnements et paiements**.
2. Choisissez l’élève, puis « Enregistrer un paiement » : montant, date, mode, période couverte.
3. Le statut de l’abonnement passe « À jour » et l’élève le voit dans « Mon abonnement ».
4. Pour un paiement en retard : onglet « Paiements », bouton « Relancer ». La relance est conservée dans l’historique.`),
  p('pr-formules', 'Abonnements et paiements', 2, 'Modifier une formule ou un tarif', `
Seuls les comptes autorisés à gérer les paiements peuvent modifier les formules.

1. Menu, **Formules et tarifs**.
2. Modifiez le nombre de séances, les tarifs par périodicité, les frais d’inscription et les modalités.
3. Enregistrez. Les nouveaux tarifs s’appliquent aux nouvelles inscriptions ; les abonnements en cours ne changent pas automatiquement.`),
  p('pr-messages', 'Communication', 1, 'Écrire, message collectif, e-mail ou annonce : que choisir ?', `
- **Message interne** : une conversation avec une personne, dans l’application.
- **Message collectif** : le même message envoyé individuellement à un groupe (chacune le reçoit dans sa conversation, sans voir les autres).
- **E-mail** : pour les informations officielles ou les personnes qui n’ouvrent pas encore l’application. Vérifiez toujours avant l’envoi.
- **Annonce** : une information visible pendant une période, avec notification.

Les échanges entre une élève et l’administration ne sont jamais visibles par son enseignante.`),
  p('pr-documents', 'Documents et calendrier', 1, 'Déposer un contrat ou un document', `
1. Menu, **Documents**, « Ajouter un document ».
2. Choisissez le type (contrat d’accompagnement, contrat de travail, règlement, document individuel ou commun).
3. Choisissez qui peut le voir. Un document individuel n’est visible que par la personne concernée et l’administration.
4. Importez le PDF. Il apparaît aussitôt dans le profil de la personne.

Pour une nouvelle version, utilisez « Remplacer » : l’ancien fichier disparaît.`),
  p('pr-calendrier', 'Documents et calendrier', 2, 'Ajouter un événement au calendrier', `
1. Menu, **Calendrier**, « Ajouter un événement ».
2. Type (vacances, séminaire, évaluation, réunion, événement, fermeture), titre, dates.
3. Choisissez les personnes concernées : tout l’institut, les élèves ou les enseignantes.

L’événement apparaît dans le calendrier de leur profil.`),
  p('pr-confidentialite', 'Comptes et sécurité', 1, 'Règles de confidentialité', `
- Ne communiquez jamais les coordonnées, photos, contrats ou échanges d’une élève à une autre personne.
- Ne demandez jamais de mot de passe : chacune crée le sien grâce à son lien d’invitation.
- Les notes administratives privées ne sont visibles ni par les élèves ni par les enseignantes.
- En cas de doute sur une demande inhabituelle, parlez-en à la fondatrice.`),
]
