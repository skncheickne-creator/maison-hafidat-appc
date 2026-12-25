# Maison Hafidat — avancement (session du 16 décembre 2026, finalisation)

Fichier tenu à jour à chaque étape pour reprendre le travail après une interruption.
Légende : [x] fait et testé · [~] en cours · [ ] à faire

## Demande « Finalisation » (13 points)
- [x] 5. Devoirs (interface testée ; notifications serveur dans le script 11) : enseignante (ajouter, modifier, supprimer, pièces, audio, lien, réponse attendue ou non, correction) ; élève (Mes devoirs, rendre, historique) ; admin (consultation) ; notifications
- [x] 2. Mes cours du jour : carte avec heures début/fin, durée, statut, bouton « Rejoindre le cours » ; « Mon prochain cours » ; lisibilité du planning semaine
- [x] 4. Lien Meet par défaut de chaque enseignante (futurs cours, reports, rattrapages, remplacement ponctuel)
- [x] 3. Fuseaux : heure de référence de l'enseignante pour les créneaux, outil de vérification des 19 créneaux existants, cohérence des vues, doublons
- [x] 6. Évaluations : création, attribution, tentatives et rattrapages, statuts, import CSV/Excel avec correspondance, publication, espace élève
- [x] 7. Assistant de rédaction gratuit (ChatGPT Plus : demande préparée à copier ou ouverte dans ChatGPT)
- [x] 8. Mon Coran : saisie en langage naturel (règles + données coraniques), confirmation, saisie manuelle conservée
- [x] 9. Couvertures : générateur gratuit, modèles, aperçu, import, remplacement
- [x] 11. Page « Diagnostic » de l'administration (scripts, fonction, stockage, notifications, Brevo)
- [x] 1, 10, 12. Synchronisation, vérification des 26 points, audit de bout en bout
- [x] 11. Guide des interventions techniques restantes
- [x] 13. Bilan final

## Interventions manuelles connues (Supabase)
- Script 9 (fichiers et messagerie) puis script 10 (évolutions) : à vérifier avec la page Diagnostic
- Fonction « automatisations » : redéployer avec la dernière version

## Constat important (16 décembre)
Le script 10 contenait une règle d'accès que PostgreSQL refuse (« infinite recursion detected in policy ») :
une fois exécuté, plus aucune nouvelle ligne ne peut être créée depuis l'application (seules les modifications passent).
Le script 11 corrige cette règle. Vérifié sur une base PostgreSQL 16 locale avec des comptes fictifs (scripts 1 à 11).

## Demande complémentaire (16 décembre, 9 points)
- [x] 8. Lien du cours accessible à tout moment, bouton bordeaux plein avec caméra, heures harmonisées
- [x] 7. « Mon planning » de l'élève (jour, semaine, mois, cours habituels, historique) + carte d'accueil
- [x] 9. Planning de l'enseignante : semaine aérée (heures début–fin, totaux, jour actuel, caméra, statuts), fenêtre de cours repensée, actions après le cours, fiche préremplie
- [x] 2-5. Rémunérations : fiches par groupe et date, prévisionnel/confirmé/en attente/versé/restant, versements partiels, décalages, ajustements, brouillons 3 mois à l'avance, « Mes rémunérations »
- [x] 1. Contrats et fiches de travail (plusieurs par enseignante, versions, duplication, élèves automatiques, envoi)
- [x] 6. Vrais PDF A4 (pdf-lib, polices et logo intégrés), « Télécharger en PDF » et « Imprimer » ; champs de date contenus
- Script 11 complété (lecture des documents envoyés) : vérifié sur PostgreSQL 16 local.

## Demande du 17 décembre (points 10 à 13 + planning élève)
- [x] 10. Accompagnements : l'éditeur gardait l'état de l'élève précédente (cause du changement de formule) ; corrigé, fusion sur la dernière version, confirmation après réponse du serveur, formule introuvable signalée sans remplacement automatique
- [x] Synchronisation : un rafraîchissement n'écrase plus une modification en attente ; envoi immédiat à la fermeture ou mise en arrière-plan
- [x] 11. Créneaux en cartes (nom, jour et heures, enseignante, date, actions sur une ligne dédiée)
- [x] 12. Fuseaux : second horaire discret, onglet « Horaires à vérifier », confirmation définitive, heure de référence de l'enseignante par défaut
- [x] 13. Contrôle visuel 375/390/430 px avec noms longs, 135 pages et fenêtres : aucun chevauchement ni débordement restant
- [x] Planning élève : rubrique dans la barre de navigation, carte « Mon prochain cours » après « Mon suivi du jour », toujours visible

## 17 décembre (nuit) · « L'enregistrement n'a pas abouti »
- Cause : la règle d'écriture des messages refusait à l'administration le message d'ouverture du groupe pédagogique
  (et les annonces d'arrivée/départ). Le refus se répétait toutes les 10 s et faisait échouer la confirmation de
  toute modification de l'administration (accompagnement, créneaux).
- Script SQL 12 (`012_groupes.sql`) : l'administration peut écrire dans un groupe ; les membres y écrivent ensuite. Testé en local.
- Application : confirmation calculée sur les seules données modifiées ; cause précise affichée ; messages envoyés un par un
  pour l'administration ; Diagnostic : essai d'écriture réel (ligne technique supprimée aussitôt) et refus en attente.
- Diagnostic de la fonction « automatisations » réécrit : appel direct en deux temps (avec puis sans la session) avec délai
  de 15 s et cause nommée ; nouvelle ligne « Automatisations (appel réel depuis la base) » via les fonctions SQL
  `verifier_automatisations` / `reponses_automatisations` (script 12, réservées à l'administration).
  Vérifié : CORS, OPTIONS, en-têtes (supabase-js 2.120 n'envoie que authorization, apikey, x-client-info, content-type),
  URL du projet, version ; la fonction déployée répond depuis app.maisonhafidat.com.

## 17 décembre · Gestion avancée des notifications
- Administration › Notifications automatiques (`/admin/automatisations`) : 22 notifications de l'application (rappels
  de révision, apprentissage, jadid, suivi, devoirs, cours, paiements, événements, enseignantes) + ajouts récurrents ;
  textes, heure, jours, fréquence, condition, page, activation ; règle obligatoire / facultative / non concernée par
  formule, groupe d'élèves, élève ou enseignante ; aperçu (et envoi d'aperçu sur son téléphone).
- Bibliothèque de formulations (9 catégories, 10 à 15 chacune ; révision = formulations de la fondatrice), rotation
  sans répétition rapprochée par personne (`notif_rotation`).
- Groupes d'élèves (`groupe_eleves`), insistance d'autorisation (invitation / insistante / obligatoire) par formule,
  groupe, élève ; écran bloquant uniquement si l'appareil le permet ; instructions de réactivation par appareil.
- Espace élève : Notifications essentielles (cadenas), facultatives (préférences dans `preferences_notif`), Mes rappels
  personnels (`/eleve/rappels`, table `rappels_perso` strictement privée) ; rappels du jour aussi dans le centre interne.
- Serveur (fichier 8, version « 2026-12-17 · notifications ») : moteur toutes les 5 minutes, heure locale de chaque
  destinataire, conditions d'activité réelle (révision faite, suivi renseigné, repos / programme adapté, devoir rendu),
  anti-doublon ; tous les événements soumis aux règles et préférences. Anciennes tâches planifiées redirigées vers le moteur.
- Script SQL 13 : tables `preferences_notif`, `rappels_perso`, lecture de `notif_destinataire`, tâche `mh-notifs-auto`.
- Défauts partagés app/serveur : `src/notifs/systeme.ts` + `variantesDefaut.ts`, recopiés par `node scripts/defauts-fonction.mjs`.
- Vérifié : RLS (Postgres local), moteur (Deno + faux serveur), parcours navigateur (24 contrôles), visuel 174 pages, crawl 416.

## 17 décembre (après-midi) · Évaluations : une seule source, copies corrigées
- Cause : la fiche pédagogique lisait l'ancien format (« evaluation », saisi dans la fiche) ; les résultats de la
  rubrique Évaluations (épreuves) n'y apparaissaient pas. Recopier vers l'ancien format aurait déclenché une
  notification par élève : écarté.
- Une seule source (épreuve + résultats) : fiche pédagogique admin (`ResultatsEvaluations` mode admin, toutes les
  tentatives), Suivi pédagogique › Évaluations, espace enseignante (`/enseignante/eleves/:eleve/evaluations`,
  résultats publiés seulement via `evaluation_eleve`), espace élève (inchangé + boutons).
- Copie corrigée par tentative (`Tentative.copie` : lien Google Forms ou PDF dans `copie-evaluation/<épreuve>/<élève>`),
  publiée dans `copie_evaluation` (élève seule) ; jamais dans `evaluation_eleve` (lue par l'enseignante).
  Boutons élève « Accéder à l'évaluation » et « Consulter ma copie corrigée ». Ajout sur un résultat déjà publié :
  date de publication conservée, aucune notification.
- Fiche pédagogique : « Devoirs en cours » (consignes de la dernière fiche) déplacé sous « Fiches de cours » ;
  « Devoirs » = devoirs de l'application ; points à retravailler + ceux des évaluations ; formulaire de double saisie retiré
  (anciens résultats conservés en lecture, avec « Retirer »).
- Script SQL 14 : lecture `evaluation_eleve` par l'enseignante de l'élève, `copie_evaluation` par l'élève, fichiers
  `copie-evaluation`. Testé en local (Postgres) ; parcours navigateur 18/18, visuel 183 pages.

## 17 décembre (14 h) · Annonces visibles dans les espaces
- Cause : la collection « annonce » est réservée à l'administration ; aucun écran élève/enseignante ne l'affichait ;
  une annonce programmée n'était jamais notifiée à sa date.
- `annonce_recue` : une copie par destinataire (cible résolue par l'administration), retirée à l'expiration ou au retrait.
  Encart « Annonce de Maison Hafidat » en tête des accueils élève et enseignante (« Masquer » par appareil).
- Notifications : identifiants fixes `annonce-<id>-<type>-<personne>` (publication immédiate par l'administration) ;
  annonces programmées envoyées par le moteur de la fonction (version « 2026-12-17 · annonces »), sans doublon,
  soumises à la règle « Communications de l'administration ».
- Script SQL 15 : lecture de `annonce_recue` par la seule destinataire. Testé (Postgres local, navigateur).
- Annonces dans le carrousel de l'accueil élève (première diapositive « Annonce de Maison Hafidat », titre + texte) ;
  encart conservé sur l'accueil enseignante.

## 17 décembre (14 h 30) · Couvertures des ressources harmonisées
- Administration › Ressources › « Harmoniser les couvertures » : aperçu, modèle par catégorie ou modèle unique,
  application à toutes les ressources (PNG 900 × 1200), sans notification ; image d'origine gardée
  (`couvertureOriginale`, « Revenir à l'image d'origine » dans « Modifier »).
- Ressource publiée sans image : couverture créée automatiquement aux couleurs de Maison Hafidat.
- Polices des couvertures chargées depuis `public/polices` (Cormorant Garamond, Lato) : rendu correct même sans Google Fonts.

## 18 décembre · Génération des programmes d'après les acquis réels
- Cause : l'apprentissage allait du point de départ jusqu'à la fin du Coran sans consulter Mon Coran ; la révision
  reposait sur une liste figée ; le jadid couvrait l'étendue de pages entre la première et la dernière portion.
- Moteur (`moteur.ts`) : parcours au verset près (`ordreApprentissage`), sens croissant ou décroissant, saut automatique
  des versets maîtrisés ou à consolider (sauf `reapprendre`, ou `ignorerAcquis`), portions en versets ou en pages
  (poids réel des versets), libellés précis (v. a–b · p.), `Tache.versets` ; jadid = versets réellement appris ;
  révision `acquisAuto` = acquis de Mon Coran à chaque génération ; `Contexte` (memorises, depuis, appris).
- Réajustement (`reajuster.ts`, `Reajustement.tsx`) : analyse des tâches à venir sur des acquis et des acquis hors
  révision ; réajustement à partir d'aujourd'hui sans toucher au passé, aux tâches déplacées (`manuel`) ni retirées
  (`retirees`) ; anciens programmes lus d'après leurs libellés (pages, demi-pages, versets). Proposé à l'élève
  (Mon programme) et à l'enseignante (page Progression de l'élève).
- Éditeur et assistant : sens d'apprentissage, « Les sauter / Les apprendre aussi », passages à réapprendre,
  révision « Mes acquis de Mon Coran » ; l'assistant comprend « à l'envers », « en partant de la fin »…
- Tests : 35 contrôles moteur (5 profils dont acquis dispersés et décroissant), 11 contrôles de réajustement,
  10 contrôles navigateur, crawl 416.

## 19 décembre · Générateur simplifié, apprentissage entièrement automatique
- Apprentissage : options « Les sauter / Les apprendre aussi / passages à réapprendre » retirées de l'éditeur (les
  consignes existantes qui les utilisent restent respectées par le moteur). Quatre questions : départ, sens
  (« En remontant » An-Nas → Al-Baqara, « En avançant » Al-Baqara → An-Nas ; versets toujours dans l'ordre habituel),
  quantité, jours. Aperçu immédiat de la première portion réelle (« Tu commenceras par… »).
- Ajout d'une tâche : choix visuel de la catégorie avec une ligne d'explication ; chaque catégorie n'affiche que ses
  réglages ; secondaires dans « Plus d'options » (versets, sourates entières, passage fixe du jadid, répartition).
- Récupération : par défaut les passages « à consolider » de Mon Coran (`acquisAuto`, `Contexte.aConsolider`).
- Révision et récupération automatiques : intitulés limités aux versets réellement acquis (`libelleAcquis`).
- Libellés multi-sourates dans l'ordre d'apprentissage (`dansLOrdre`).
- Programmé ≠ acquis : `validationSuivi` (« fait » dans le suivi) ; un apprentissage passé non validé revient dans la
  suite du parcours. Modifier un programme en cours (`actualiserProgramme`) garde les jours passés, les tâches
  déplacées (`origine`) et retirées ; ces jours sont laissés libres (`Contexte.sauter`) sans perdre leur contenu.
- Bandeau de mise à jour raccourci.
- Tests : 7 profils (14 cas, Deno), 13 contrôles navigateur, crawl 416.

## 19 décembre · Révision sur un cycle hebdomadaire
- Moteur : tous les acquis (ou la sélection, au verset près via `masqueRevision`) découpés en parts de poids égal
  (pages au poids réel, sourates entières si demandé, versets s'il y a moins d'une page par jour) sur les jours de
  révision de la semaine, du lundi au dimanche ; chaque jour garde sa part chaque semaine (`decouper`). Intitulés
  limités aux versets acquis, sourates consécutives regroupées (« Al-Haqqa → An-Nas »).
- Éditeur : indication dynamique « N pages à réviser sur X jours par semaine, soit environ a à b pages par jour ».
- `CycleRevisions` (espace élève) + `cycleRevisionsAJour` : nouveaux acquis intégrés automatiquement au cycle suivant
  (lundi), révisions de l'ancienne méthode remplacées dès aujourd'hui ; passé, tâches manuelles et identifiants
  conservés, aucune écriture si rien ne change.
- Tests : 5/6/7 jours sur 187 pages dispersées (3 semaines, couverture exacte), sélection, cycle automatique (7 contrôles).

## 19 décembre · « Seules les révisions apparaissent » après modification
- Cause (reproduite en service réel simulé) : programme déjà en cours (révisions seules) modifié un samedi ; les trois
  catégories étaient bien enregistrées, mais à partir du lundi suivant, et la vue comme l'aperçu s'ouvraient sur la
  semaine en cours, faite des seuls jours passés (historique) — sans rien qui l'indique.
- Vue : ouverture sur la semaine où commencent les prochaines tâches ; message « Il commence le lundi… ».
- Aperçu : ouvert sur la semaine du premier jour modifié, jours passés marqués « passé », note explicite.
- Jadid : `jadidAJour` (dans `CycleRevisions`, à chaque suivi) recalcule le jadid à partir d'aujourd'hui sur
  l'apprentissage validé ; indication « rien à revoir » les jours sans apprentissage récent (`jadidSansApprentissage`).
- Éditeur : départ + sens entièrement mémorisés → avertissement, « Ajouter » bloqué, propositions (autre départ,
  autre sens) ; toute tâche qui ne produirait rien est signalée en rouge dans « Mon travail ».
- Tests : service réel simulé (programme en cours et nouveau), jadid validé (6), avertissement (5), suites
  existantes, crawl 416.

## 19 décembre · Notifications : « L'activation n'a pas abouti » (plusieurs comptes sur un appareil)
- Cause : un appareil n'a qu'un abonnement Web Push, partagé par tous les comptes qui s'y connectent ; la table
  `abonnements_push` (clé : endpoint, RLS « mes appareils ») le laissait au premier compte enregistré, et l'écriture
  des autres comptes était refusée par la base → message d'échec. Rien ne le détachait à la déconnexion (le compte
  précédent continuait de recevoir ses notifications sur l'appareil). Autres fragilités : abonnement créé avec une
  ancienne clé réutilisé tel quel, notification d'essai bloquante, aucun détail sur l'étape en échec.
- `push.ts` réécrit : états actif / à rétablir / jamais demandé / refusé / à installer ; étapes tracées
  (autorisation, service, clé, abonnement, enregistrement) avec message adapté ; clé comparée et abonnement renouvelé ;
  session renouvelée sur 401 ; clé gardée en mémoire ; essai non bloquant ; échec signalé au serveur.
- Rattachement automatique au compte connecté (`Garde`, sans redemander l'autorisation), détachement à la déconnexion
  (`seDeconnecter`), « Ne manque aucun rappel » n'apparaît plus si le rattachement silencieux réussit.
- Fonction « 2026-12-19 · appareils » (livrable 16) : actions `appareil` (réattribution), `retirer-appareil`,
  `rapport-appareil`, `etat-push` (admin) ; journal `journal_push` (envois acceptés / rejetés / expirés, événements
  d'appareil, échecs d'activation), 30 jours. Repli côté application si la fonction n'est pas encore déployée.
- Diagnostic : section « Notifications sur l'écran » (appareils, comptes, dernier rattachement, journal filtrable).
- Tests : 20 scénarios navigateur (faux Supabase + faux Push), 17 contrôles de la fonction réelle (Deno, faux
  service d'envoi HTTPS), tests notifications existants (24), crawl 416. Aucun script SQL nécessaire.

## 20 décembre · Révision personnalisée saisie d'An-Nas vers Al-Humaza
- Cause : la sélection était parcourue du premier au dernier verset saisi ; à l'envers (114 → 104) la boucle était
  vide → « Aucune révision : aucun acquis à réviser ». De plus l'analyse des programmes croyait alors les acquis hors
  révision et proposait de remplacer la sélection par « Tous mes acquis ».
- `versetsDuPassage` : mêmes versets dans les deux sens ; à l'envers, sourates en remontant (« Du An-Nas v. 1 au
  Al-Humaza v. 9 » = An-Nas depuis le v. 1, sourates intermédiaires, Al-Humaza v. 1–9), versets toujours dans l'ordre
  naturel ; pages saisies à l'envers idem. `versetsRevision` + `unitesRevision` : répartition hebdomadaire dans l'ordre
  choisi (libellés « An-Nas → Al-Falaq »).
- Une sélection personnalisée n'est plus jamais proposée au remplacement par l'ensemble des acquis.
- Programmes existants : une révision restée sans tâche est rétablie dès aujourd'hui (`cycleRevisionsAJour`),
  historique intact.
- Tests : 5 cas × 2 sens (sourates, pages, Juz, partiels), programme existant, parcours navigateur complet dans les
  deux sens (éditeur → aperçu → validation → jour → semaine), suites existantes, crawl 416.

## 21 décembre · Programme vu par l'enseignante, installation, connexion, catégories, avatars
- Enseignante : rubrique « Programme de révision et d'apprentissage » dans la fiche de l'élève (résumé de la semaine)
  et page `/enseignante/eleves/:eleve/programme` (`ProgrammeEnseignante.tsx`) : vues Jour / Semaine, semaines
  précédentes et suivantes, catégories, passages, jours de repos, état d'après le suivi (Fait, En partie, Non fait,
  À faire, Suivi non renseigné) ; programme particulier : tâches de la projection `adapte`, sans nom ni motif.
- Installation : manifeste (id, purpose any, apple-touch-icon 180), `mobile-web-app-capable` ; instructions selon le
  système, la version d'iOS et le navigateur (`contexteInstallation` : Safari, Chrome/Edge/Firefox iOS ≥ 16.4 ou non,
  navigateurs intégrés Instagram/Facebook/TikTok…, Samsung Internet, navigateur Xiaomi, Chrome Android) ; dépannage
  « s'ouvre comme une page Internet » ; adresse de l'application ; page mot de passe : marges de sécurité et rappel
  d'ouvrir l'icône.
- Connexion : mise en page en classes CSS (`.connexion`, `.cnx-*`) : photo rognée par le haut sur écran court (logo
  calé par marges en % de la largeur), espacements resserrés ≤ 700 px et ≤ 620 px, deux colonnes sur écran large et
  téléphone à l'horizontale ; « Se connecter » visible sans défiler de 375×667 à 1440×900.
- Catégories pédagogiques (`pedagogie/categories.ts`, `ChoixCategorie.tsx`, `admin/Categories.tsx`) : 14 de base
  (les 13 demandées + Prononciation existante ; « Méthode » devient « Méthodologie », même clé), administration :
  renommer, réordonner, couleur, archiver, créer ; enseignante : « ＋ Nouvelle catégorie… » (clé ens-<dossier>-…) ;
  fiches de cours, travail à effectuer, points à retravailler, devoirs (nouveau champ `categorie`), programmes
  (« Autres catégories »). Nom et couleur gardés avec chaque élément. Collection `categorie_pedagogique`, SQL 016
  (livrable 17) pour la lecture par toutes et l'écriture des enseignantes.
- Avatars : `AvatarCompte` (identifiant réel → profil à jour, photo comprise) dans les contacts de la messagerie,
  la fiche de cours de l'élève, « À accompagner » ; les avatars figés (terre, sable) ne servent plus que de repli.
- Tests : 24 contrôles multi-rôles (faux Supabase), 10 contrôles d'installation (8 appareils/navigateurs), RLS 016
  sur PostgreSQL 16, mesures de la connexion sur 11 formats, régressions (crawl 416, notifications 24, appareils 20,
  éditeur 13, sens 17, moteur 8 suites).

## 21 décembre (2) · Mode autonome sur iPhone, y compris anciennes versions d'iOS
- Manifeste en production vérifié (standalone, départ et portée « / »). Cause trouvée dans l'application : des
  téléchargements (bibliothèque, documents du profil) et l'ouverture des PDF (secours `window.location.href`) chargeaient
  un fichier dans la fenêtre même de l'application, à une autre adresse (stockage Supabase, blob) : iOS affiche alors la
  barre d'adresse et l'application peut rester sur cette page à la réouverture.
- `commun/modeAutonome.ts` : liens externes, fichiers et PDF toujours ouverts à part (`ouvrirAPart`, cible _blank
  imposée) ; liens internes qui rechargeraient la page gardés dans l'application (anciens iOS) ; branché dans main.tsx.
- Départ de l'icône `/?source=icone` : si un iPhone ouvre l'icône dans Safari au lieu du plein écran, une seule ligne
  discrète (masquable) l'indique (`IndicationPleinEcran`) ; la section « L'application s'ouvre avec la barre
  d'adresse ? » et le lien de la page de connexion sont supprimés.
- Tests : 11 contrôles (manifeste, indication conditionnelle, ouverture à part, navigation interne sans rechargement),
  24 contrôles multi-rôles, éditeur 13, crawl 416.

## 21 décembre (3) · Programme personnel : catégories épurées, Nourania, catégories de l'élève, supports

- **Choix épuré** (« Que veux-tu ajouter ? ») : Révision, Apprentissage, Jadid récent, Tilawa, Récupération, puis les catégories que l'élève a déjà ajoutées. La liste « Autres catégories » a disparu de l'éditeur de l'élève. Un lien discret « + Ajouter une catégorie » propose Nourania, Exercice pratique ou « Créer ma propre catégorie » (nom et couleur de la palette Maison Hafidat). Ses catégories se modifient ou se retirent depuis l'icône de réglages de « Mon travail ». Elles restent dans son programme et ne s'ajoutent jamais chez les autres élèves ni dans les catégories de l'institut.
- **Nourania** (`Consigne.libre`) :
  - réglages : leçon, pages du livre (de… à…), répartition automatique (pages par jour, et « travailler chaque portion N jours » dans Plus d'options) ou pages choisies jour par jour, jours, consigne et support facultatifs ;
  - aperçu immédiat de la répartition ;
  - indépendance du Coran : les tâches n'ont ni `pages` (Moushaf) ni `versets`, et n'entrent dans aucun calcul (acquis, révisions, apprentissage, jadid) ;
  - une élève peut avoir un programme de Nourania seule.
- **Exercice pratique et catégories personnelles** :
  - formats à la demande (Pages : un nombre ou de… à…, identiques chaque jour ou réparties ; Leçon ou exercice ; Durée ; Consigne) ;
  - aucun champ n'apparaît avant d'être choisi.
- **Supports** (facultatifs) : PDF ou photo (10 Mo au maximum), lien externe, ou ressource de Maison Hafidat.
  - Une ressource est un simple renvoi et n'est jamais recopiée.
  - Les fichiers vont dans le dossier privé existant `devoir/<élève>/`, lisible par l'élève, son enseignante et l'administration. Ce sont les règles déjà en place : aucun script SQL et aucun service nouveau.
  - Le document s'ouvre depuis la tâche du jour (programme et suivi), à part, sans quitter l'application.
- **Suivi** :
  - seules les tâches du programme apparaissent ; les lignes Révision et Apprentissage par défaut ne restent que sans programme ;
  - pour un travail hors Coran « En partie », l'élève peut indiquer la page atteinte et un commentaire, tous deux facultatifs (`SuiviJour.details`) ;
  - l'enseignante les voit dans « Suivis » et dans le programme de l'élève, avec le support.
- **Inchangé** : les fiches, devoirs et exercices de l'enseignante gardent toutes les catégories pédagogiques. Les anciennes tâches des catégories pédagogiques (passages du Coran) restent modifiables comme avant.
- **Répartition** : la répartition d'un travail hors Coran part du jour où il est créé ou modifié (`libre.debut`). Le passé n'est jamais recalculé.
- **Vérifications** :
  - moteur : 11/11 pour le hors Coran, et 169 contrôles existants sans régression ;
  - navigateur : 28/28 sur les 8 scénarios demandés ; non-régression : prog2 13/13, sens 17/17, 5chantiers 24/24 (contrôle des « Autres catégories » adapté), autonome 11/11, notifications 24/24 ; parcours complet sur 416 pages ;
  - rendu vérifié à 320, 375 et 390 px.

## 22 décembre · Notifications : diagnostic approfondi, plus aucune activation infinie

**Constats (journal réel `journal_push` et journaux Supabase, consultés en lecture seule)**
- Les échecs d'activation signalés proviennent tous d'un seul compte (enseignante), sur iPhone puis sur Mac (Safari), toujours à l'étape « clé du serveur », avec l'erreur « Failed to send a request to the Edge Function ».
  - Les journaux montrent pourtant que ces requêtes arrivent bien sur la fonction et reçoivent une réponse 200.
  - Le navigateur a donc rejeté une réponse correcte. C'est le comportement d'une règle d'origine (CORS) qui n'accepte que `https://app.maisonhafidat.com`, quand l'application est ouverte depuis une autre adresse.
  - L'appareil n'avait par ailleurs jamais reçu la clé : il n'y avait pas de repli possible.
- Aucun rapport n'existe venant d'Android. L'activation y restait suspendue avant tout envoi de rapport, ce qui correspond au code d'avant :
  - `pushManager.subscribe`, `Notification.requestPermission` et les appels à la fonction n'avaient aucun délai ; un abonnement bloqué côté Google (services Google Play, économiseur de batterie ou de données, réseau filtrant) attendait donc indéfiniment ;
  - la tentative automatique lancée à l'ouverture était partagée avec le bouton, si bien qu'un geste de l'élève rejoignait la tentative bloquée et que le bouton restait sur « Activation… ».
- Les envois acceptés existent pour Apple (21) et Google (6). Aucun rejet ni abonnement expiré n'est enregistré. La clé VAPID est cohérente.

**Corrections (application, en ligne)**
- `push.ts` :
  - délai maximal sur chaque étape : autorisation 60 s, service 15 s (une réinscription), abonnement 20 s, réseau 15 s, plafond global ;
  - plus de tentative partagée bloquée ;
  - clé publique intégrée, la clé du serveur restant prioritaire si elle répond ;
  - enregistrement direct dans la base si la fonction est injoignable (règle RLS existante « mes appareils ») ;
  - un abonnement valide déjà relié est réutilisé sans demander quoi que ce soit ;
  - causes distinctes avec messages précis : refus, sans réponse, service de l'application, service de notifications Google ou Apple, réseau, serveur, session ;
  - rapports enrichis à l'administration : cause, adresse de la page, application installée ou non, durée ;
  - état de l'appareil signalé au plus une fois par jour : refus, non autorisé, à installer.
- Bouton « Réessayer » après un échec, et lien discret « Tester mes notifications » quand l'appareil est relié.
- Administration › Diagnostic › « État par compte » (élèves et enseignantes, filtre « À vérifier », recherche) :
  - statut : opérationnelles lors du dernier contrôle, autorisation refusée, activation incomplète (avec sa cause), appareil non enregistré, abonnement expiré, erreur technique, application à installer ;
  - dernière synchronisation, dernier envoi et son résultat, adresse inattendue ;
  - « Envoyer une notification de test » avec confirmation.

**Fonction serveur (fichier 18, à déployer)** `2026-12-22 · diagnostic` :
- CORS ouvert (`*`), possible parce que chaque appel est authentifié par le jeton Bearer, jamais par cookie ;
- collection `etat_push` (un enregistrement par compte, lue par la fonction seulement) ;
- actions `etat-appareil` et `essai-compte` (administration) ;
- `etat-push` enrichi ;
- aucun changement des horaires, catégories, préférences ni règles d'envoi ; aucun script SQL.

**Tests (simulations navigateur, aucun appareil réel)**
- test_push2 14/14 :
  - abonnement Google bloqué : libéré en 19 s, cause expliquée, « Réessayer » réussit, sans doublon ;
  - autorisation sans réponse : libérée en 60 s ;
  - fonction injoignable : relié par le repli ;
  - « Tester mes notifications » ;
  - état par compte et test ciblé avec confirmation.
- Non-régression : test_push 18/18, notifications 24/24, autonome 11/11, 5chantiers 24/24.

## 24 décembre · Messagerie : ordre, flèche de retour, écriture libre

- **Ordre** :
  - les conversations sont triées par date du dernier message, la plus récente en haut (élève, enseignante, administration) ;
  - l'heure n'est affichée que pour aujourd'hui ; sinon « Hier », le jour de la semaine ou la date (`quandMessage`).
- **Flèche de retour** :
  - la conversation occupe l'écran en mise en page fixe : l'en-tête, avec la flèche « Retour aux conversations », et la zone d'écriture restent toujours visibles, et seul le fil défile ;
  - la hauteur suit la zone visible (`visualViewport`), clavier ouvert compris ;
  - la conversation s'ouvre directement sur le dernier message.
- **Écriture libre** : la zone d'écriture accepte plusieurs lignes.
  - Elle grandit jusqu'à environ 7 lignes, puis défile.
  - Retours à la ligne, lignes vides et espaces sont conservés ; seuls les blancs du début et de la fin sont retirés.
  - Sur téléphone, Entrée va à la ligne. Sur ordinateur, Entrée envoie et Maj+Entrée va à la ligne.
  - Les aperçus de la liste restent sur une ligne.
- **Vérifications** :
  - test_msg 18/18 (iPhone SE, Android, ordinateur) ;
  - non-régression : 5chantiers 24/24, autonome 11/11, notifications 24/24, parcours de 416 pages.

## 25 décembre · Fiche précédente, brouillons, messages lus, « L'expérience Maison Hafidat »

- **Fiche de suivi** :
  - sous chaque rubrique de la nouvelle fiche, la fiche précédente apparaît en rappel discret : appréciation, travail, récitation, devoirs avec « Reprendre ces devoirs », note privée ;
  - les points à retravailler restent la liste suivie d'une fiche à l'autre.
- **Brouillon automatique** (`cours/brouillons.ts`, enregistré sur l'appareil, propre au compte) :
  - à chaque saisie et en quittant la fiche ; la liste affiche « Brouillon · non envoyé » avec « Reprendre » ;
  - la fiche se rouvre telle qu'elle a été laissée, avec « Effacer le brouillon » ;
  - rien n'est envoyé à l'élève avant l'enregistrement.
- **Messages lus** :
  - la date de lecture n'est jamais antérieure au dernier message, ce qui corrige le « 1 » qui restait quand les horloges des téléphones étaient décalées ;
  - le magasin est propre au compte ;
  - les dates de lecture sont enregistrées sur le serveur (collection `lus`, une ligne par compte, synchronisation facultative : un refus n'est ni signalé ni réessayé en boucle).
- **« L'expérience Maison Hafidat »** :
  - page côté élève : lien « Ce que comprend mon abonnement » sous la carte de l'abonnement, puis `/eleve/profil/experience` ;
  - contenu de la page : titre, formule de l'élève, trois parties ; cours adaptés au nombre de séances (« Deux cours individuels par semaine… ») ; détail des applications sur demande ; projets à venir dans un encadré distinct avec leur statut et la mention « ne font pas partie de ton abonnement » ;
  - administration : Abonnements › « Page L'expérience Maison Hafidat » (`/admin/experience`) permet de modifier les textes, d'ajouter, modifier, réordonner, masquer ou supprimer chaque élément, de réserver des prestations à certaines formules et de changer le statut des projets ; l'aperçu se règle par formule et la publication se fait en une fois ;
  - la liste Mushafi est vide par défaut, à compléter par la fondatrice.
- **SQL 017** (fichier livrable 19), à exécuter : règles `lus personnels`, `experience lecture`, et les règles des catégories pédagogiques de 016, jamais exécutées.
- **Tests** :
  - test_quatre 17/17 ; sans SQL, pas d'erreur ni de boucle ;
  - non-régression : 5chantiers 24/24, notifications 24/24, autonome 11/11, parcours de 416 pages.
