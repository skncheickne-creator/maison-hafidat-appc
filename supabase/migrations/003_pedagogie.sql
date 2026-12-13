-- Maison Hafidat · étape B : pédagogie partagée (à exécuter une fois dans Supabase › SQL Editor, après 002)
-- Nouvelles collections dans « enregistrements » :
--   programme, progression        → écrits par l'élève et par son enseignante
--   suivi                         → écrit par l'élève seulement (suivi quotidien)
--   suivi_commentaire             → mot facultatif de l'enseignante sur un suivi
--   fiche, point, evaluation      → écrits par l'enseignante, lus par l'élève
--   note_privee                   → note privée de l'enseignante sur une fiche : jamais lisible par l'élève
-- La colonne « enseignante » est toujours recalculée par le serveur à partir de l'élève : personne ne peut la falsifier.

-- Enseignante attribuée à une élève (d'après son profil).
create or replace function public.enseignante_de(e text) returns text
language sql stable security definer set search_path = '' as $$
  select enseignante from public.enregistrements where collection = 'profil_eleve' and cle = e;
$$;
revoke execute on function public.enseignante_de(text) from public, anon;
grant execute on function public.enseignante_de(text) to authenticated;

-- Lecture
drop policy if exists "lecture" on public.enregistrements;
create policy "lecture" on public.enregistrements for select to authenticated using (
  (select public.est_admin())
  or (collection in ('profil_eleve', 'abonnement', 'programme', 'progression', 'suivi', 'suivi_commentaire', 'fiche', 'point', 'evaluation')
      and (eleve = (select public.mon_dossier()) or enseignante = (select public.mon_dossier())))
  or (collection = 'note_privee' and enseignante = (select public.mon_dossier()))
  or (collection = 'profil_enseignante' and (cle = (select public.mon_dossier()) or cle = (select public.mon_enseignante())))
);

-- Création
drop policy if exists "creation" on public.enregistrements;
create policy "creation" on public.enregistrements for insert to authenticated with check (
  (select public.est_admin())
  or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
  or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
      and public.enseignante_de(eleve) = (select public.mon_dossier()))
);

-- Modification
drop policy if exists "modification" on public.enregistrements;
create policy "modification" on public.enregistrements for update to authenticated
  using (
    (select public.est_admin())
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
  )
  with check (
    (select public.est_admin())
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
  );

-- Suppression : l'administration ; l'enseignante pour ses fiches, notes, points, évaluations et mots.
drop policy if exists "suppression" on public.enregistrements;
create policy "suppression" on public.enregistrements for delete to authenticated using (
  (select public.est_admin())
  or (collection in ('suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
      and public.enseignante_de(eleve) = (select public.mon_dossier()))
);

-- Protection des colonnes d'appartenance, recalcul de l'enseignante.
create or replace function public.enregistrement_protege() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and not public.est_admin() then
    new.collection := old.collection; new.cle := old.cle; new.eleve := old.eleve;
    if new.collection in ('profil_eleve', 'profil_enseignante') then new.enseignante := old.enseignante; end if;
  end if;
  if new.collection not in ('profil_eleve', 'profil_enseignante', 'dossier_eleve', 'dossier_enseignante') and new.eleve is not null then
    new.enseignante := public.enseignante_de(new.eleve);
  end if;
  new.maj_le := now(); new.maj_par := auth.uid();
  return new;
end $$;
drop trigger if exists enregistrement_protege on public.enregistrements;
create trigger enregistrement_protege before insert or update on public.enregistrements
  for each row execute function public.enregistrement_protege();

-- Quand l'administration change l'enseignante d'une élève, toutes les fiches de l'élève suivent.
create or replace function public.suivre_enseignante() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.collection = 'profil_eleve' and new.enseignante is distinct from old.enseignante then
    update public.enregistrements set enseignante = new.enseignante
    where eleve = new.cle and collection not in ('profil_eleve', 'profil_enseignante', 'dossier_enseignante');
  end if;
  return null;
end $$;
drop trigger if exists suivre_enseignante on public.enregistrements;
create trigger suivre_enseignante after update on public.enregistrements
  for each row when (new.collection = 'profil_eleve') execute function public.suivre_enseignante();
