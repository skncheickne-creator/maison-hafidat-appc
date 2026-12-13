# Mise en service des comptes et des invitations

État actuel : **démonstration**. Créer un dossier dans l'administration ne crée aucun compte réel et
n'envoie aucun e-mail. Les invitations restent « en attente du service e-mail ».

## Fonctionnement prévu

1. L'administration crée le dossier (adresse e-mail = identifiant).
2. « Envoyer l'invitation » appelle une fonction serveur qui crée le compte dans Supabase Auth
   (`auth.admin.inviteUserByEmail`) avec le rôle (élève, enseignante, administratrice).
3. La personne reçoit un e-mail en français avec un lien personnel, à usage unique et limité dans le temps.
4. Le lien ouvre la page « Crée ton mot de passe » de l'application ; la personne choisit son mot de passe.
5. Le statut passe à « Compte activé ». Renvoyer l'invitation invalide l'ancien lien.
6. Suspendre l'accès bloque la connexion (sessions révoquées) sans supprimer les données.

La clé d'administration Supabase (`service_role`) ne doit **jamais** se trouver dans l'application :
elle reste côté serveur (Cloudflare Worker ou fonction Supabase).

## Ce qu'il reste à mettre en place

| Étape | Qui | Coût |
|---|---|---|
| Créer le projet Supabase (base, comptes, stockage privé) | Claude, avec votre accord | Offre gratuite disponible |
| Tables et règles d'accès (RLS) : élèves, enseignantes, fiches, documents, autorisations administratives | Claude | — |
| Fonction serveur d'invitation, de suspension et de vérification des autorisations | Claude | — |
| Choisir un service d'envoi d'e-mails (SMTP) | Vous | Offres gratuites limitées (voir ci-dessous) |
| Adresse d'expédition sur un domaine à vous (ex. `contact@votre-domaine`) et enregistrements DNS SPF, DKIM, DMARC | Vous (accès au domaine), Claude vous guide | Prix du domaine si vous n'en avez pas |
| Brancher le SMTP dans Supabase, relever la limite d'envoi, modèles d'e-mails en français | Claude | — |
| Test complet sur une adresse de test, puis sur une vraie personne | Ensemble | — |

Le service d'e-mails intégré à Supabase n'est fait que pour les essais : il est limité à quelques
messages par heure et n'est pas prévu pour de vrais utilisateurs. Un service SMTP est donc nécessaire.

Exemples d'offres gratuites (à vérifier au moment du choix) :
- **Brevo** : 300 e-mails par jour, mention « Sent with Brevo » sur l'offre gratuite.
- **Resend** : 3 000 e-mails par mois, 100 par jour, un domaine.

Aucun service ne sera souscrit sans votre accord.

## Mot de passe oublié et invitations (branché)

- « Mot de passe oublié ? » (page de connexion) appelle `resetPasswordForEmail` : Supabase envoie l'e-mail par Brevo.
  La réponse affichée est la même que l'adresse ait un compte ou non.
- Le lien de l'e-mail (réinitialisation ou invitation) ouvre `/nouveau-mot-de-passe`, où la personne choisit son mot de passe.
  Un lien d'invitation arrivant sur l'accueil y est redirigé automatiquement ; un lien expiré affiche « Ce lien n'est plus valable ».
- Activation : renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (clé publique uniquement) au moment de la compilation.
  Sans ces valeurs, l'application garde le comportement de démonstration.
- Modèles Supabase : garder `{{ .ConfirmationURL }}` comme lien dans « Reset password » et « Invite user ».

## Comptes réels (branché)

- Connexion réelle (`signInWithPassword`) ; le rôle lu dans la table `comptes` ouvre l'espace. Les espaces sont protégés
  (`src/auth/Garde.tsx`) : l'administration peut tout ouvrir, une élève ou une enseignante seulement son espace.
- Le bloc « Compte et accès » d'un dossier appelle la fonction serveur `inviter` (`supabase/functions/inviter`) :
  invitation, renvoi, suspension, réactivation. La clé secrète reste dans Supabase.
- Base : `supabase/migrations/001_comptes.sql` (table `comptes`, règles RLS, `activer_mon_compte`, `id_utilisateur`).
- Le premier compte administrateur est créé à la main (invitation depuis le tableau de bord, puis une ligne dans `comptes`).
- Le contenu des espaces (dossiers, suivis, messages…) reste pour l'instant enregistré sur l'appareil : migration à venir.

## Étape A : profils et dossiers partagés (branché)

- Table `enregistrements` (`supabase/migrations/002_donnees.sql`) : profils des élèves, abonnements, profils des enseignantes,
  dossiers administratifs. Règles : l'élève lit les siens, l'enseignante ceux de ses élèves, l'administration tout ;
  les dossiers administratifs (notes internes) restent réservés à l'administration.
- `src/donnees/synchro.ts` charge ces fiches à l'ouverture d'un espace puis envoie chaque modification.
- En service réel, aucune donnée fictive n'est affichée ; les données sur l'appareil sont rangées par personne.
- Restent sur l'appareil jusqu'aux étapes suivantes : programme, suivis, fiches de cours, progression, messagerie,
  documents, ressources, calendrier, paiements, e-mails.

## Étape B : pédagogie partagée (branché)

- `supabase/migrations/003_pedagogie.sql` : programmes, progressions, suivis quotidiens, mots de l'enseignante,
  fiches de cours, note privée (ligne à part, jamais lisible par l'élève), points à retravailler, évaluations.
  La colonne `enseignante` est recalculée par le serveur ; changer l'enseignante d'une élève met à jour toutes ses fiches.
- Jours de repos : jours choisis dans le programme, sans tâche ce jour-là. Aucun suivi demandé, jamais comptés manquants.
- Plus de statut « traité / non traité ». Alertes : élève sans suivi depuis 2 jours ou plus (repos exclus, le suivi
  d'un jour restant modifiable jusqu'au lendemain midi), visibles par l'enseignante et l'administration.
- Notifications calculées (`src/suivi/notifs.ts`) : nouveau suivi et alerte pour l'enseignante ; nouvelle fiche et mot
  de l'enseignante pour l'élève. Les rappels du soir et les e-mails automatiques relèvent de l'étape C (serveur).

## Étape C : automatisations du serveur (branché)

- `supabase/migrations/005_automatisations.sql` : pg_cron (rappel du soir 20 h, alertes 9 h, heure de Dakar = UTC),
  pg_net (événements : suivi, mot de l'enseignante, fiche, notification), table `abonnements_push`, réglages internes
  (`parametres_serveur`, inaccessible depuis l'application ; le jeton de la fonction y est généré).
- `supabase/functions/automatisations` (nom exact en minuscules, « Verify JWT » désactivé) : crée les notifications
  (identifiants identiques à ceux calculés dans l'application, donc jamais en double) et les envoie sur l'écran
  des appareils abonnés (Web Push, clés VAPID générées et gardées dans la base).
- Rappel du soir : jamais un jour de repos, jamais si le suivi est déjà renseigné.
- E-mail récapitulatif à l'administration (élèves sans suivi) : seulement si le secret `BREVO_API_KEY` est ajouté.
- iPhone : notifications sur l'écran seulement si l'application est installée sur l'écran d'accueil (iOS 16.4 ou plus).

## Étape D (1/2) : données de l'administration (branché)

- `supabase/migrations/006_institut.sql`. Collections réservées à l'administration : paiement, relance, presence, email,
  avertissement, journal, notification_admin, annonce, modele, modele_avertissement, automatisation, procedure, formule.
  Les réglages (modèles, automatisations, guide, formules) sont envoyés au serveur à la première connexion de l'administration.
- Calendrier : lu par toutes les personnes connectées. Signalements : créés par l'enseignante (pour ses élèves), traités par l'administration.
- Annonces avec « notifier » : une vraie notification à chaque destinataire.
- Reste (2/2) : fichiers (contrats, documents, photos, ressources) dans un stockage privé, et messagerie.

## Étape D (2/2) : fichiers privés et messagerie (branché)

- `supabase/migrations/007_fichiers_messagerie.sql` : seau « fichiers » privé (50 Mo par fichier sur l'offre gratuite),
  accès selon le dossier (voir l'en-tête de `src/ressources/fichiers.ts`), liens signés d'une heure.
- Messagerie : collection `message` ; chaque message porte ses membres (`direction`, `eleve:<id>`, `enseignante:<id>`).
  Lecture réservée aux membres : l'administration ne lit pas les échanges élève ↔ enseignante. Groupes ouverts par l'administration.
  Un nouveau message notifie les autres membres (nom de l'expéditrice seulement, jamais le contenu).
- Ressources et documents partagés (`ressource`, `document`) ; une ressource publiée avec « notifier » envoie une vraie notification.
- Pas encore : pièces jointes et messages vocaux dans la messagerie (boutons masqués en service réel).
