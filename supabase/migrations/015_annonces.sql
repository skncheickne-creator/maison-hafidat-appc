/* Maison Hafidat · script SQL 15 · annonces visibles dans les espaces élève et enseignante
   À exécuter une fois dans Supabase › SQL Editor. Ne supprime et ne modifie aucune donnée ; n'envoie rien.

   L'administration publie une copie de chaque annonce pour chacune de ses destinataires (collection « annonce_recue »).
   Chaque élève ou enseignante ne lit que les siennes : une annonce destinée à certaines élèves reste invisible
   pour les autres. */

drop policy if exists "lecture annonce_recue" on public.enregistrements;
create policy "lecture annonce_recue" on public.enregistrements for select to authenticated using (
  collection = 'annonce_recue'
  and ((eleve is not null and eleve = (select public.mon_dossier()) and (select public.mon_role()) = 'eleve')
    or (eleve is null and enseignante = (select public.mon_dossier()) and (select public.mon_role()) = 'enseignante'))
);
