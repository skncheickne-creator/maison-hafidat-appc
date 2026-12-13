-- Maison Hafidat · étape D (1/2) : données de l'administration partagées entre ses appareils (à exécuter après 005)
-- Collections réservées à l'administration (aucune règle à ajouter, « est_admin » les couvre déjà) :
--   paiement, relance, presence, email, avertissement, journal, notification_admin, annonce,
--   modele, modele_avertissement, automatisation, procedure, formule
-- Collections partagées :
--   calendrier  → lu par toutes les personnes connectées (vacances, séminaires, événements de l'institut)
--   signalement → créé par une enseignante, lu par elle et par l'administration

drop policy if exists "lecture" on public.enregistrements;
create policy "lecture" on public.enregistrements for select to authenticated using (
  (select public.est_admin())
  or (collection in ('profil_eleve', 'abonnement', 'programme', 'progression', 'suivi', 'suivi_commentaire', 'fiche', 'point', 'evaluation')
      and (eleve = (select public.mon_dossier()) or enseignante = (select public.mon_dossier())))
  or (collection = 'note_privee' and enseignante = (select public.mon_dossier()))
  or (collection = 'profil_enseignante' and (cle = (select public.mon_dossier()) or cle = (select public.mon_enseignante())))
  or (collection = 'notification' and (eleve = (select public.mon_dossier()) or (eleve is null and enseignante = (select public.mon_dossier()))))
  or (collection = 'calendrier' and (select public.mon_dossier()) is not null)
  or (collection = 'signalement' and enseignante = (select public.mon_dossier()))
);

drop policy if exists "creation" on public.enregistrements;
create policy "creation" on public.enregistrements for insert to authenticated with check (
  (select public.est_admin())
  or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
  or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
      and public.enseignante_de(eleve) = (select public.mon_dossier()))
  or (collection = 'signalement' and enseignante = (select public.mon_dossier())
      and (eleve is null or public.enseignante_de(eleve) = (select public.mon_dossier())))
);
