-- Maison Hafidat · notifications adressées à une personne (à exécuter dans Supabase › SQL Editor, après 003)
-- Collection « notification » : écrite par l'administration (et, plus tard, par les automatisations du serveur).
-- Une élève ne lit que les siennes ; une enseignante seulement celles qui lui sont adressées (pas celles de ses élèves).

drop policy if exists "lecture" on public.enregistrements;
create policy "lecture" on public.enregistrements for select to authenticated using (
  (select public.est_admin())
  or (collection in ('profil_eleve', 'abonnement', 'programme', 'progression', 'suivi', 'suivi_commentaire', 'fiche', 'point', 'evaluation')
      and (eleve = (select public.mon_dossier()) or enseignante = (select public.mon_dossier())))
  or (collection = 'note_privee' and enseignante = (select public.mon_dossier()))
  or (collection = 'profil_enseignante' and (cle = (select public.mon_dossier()) or cle = (select public.mon_enseignante())))
  or (collection = 'notification' and (eleve = (select public.mon_dossier()) or (eleve is null and enseignante = (select public.mon_dossier()))))
);
