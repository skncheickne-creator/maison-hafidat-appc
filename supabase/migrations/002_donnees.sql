-- Maison Hafidat · étape A : profils et dossiers partagés (à exécuter une fois dans Supabase › SQL Editor)
-- Chaque fiche est une ligne : (collection, clé) + son contenu. Les colonnes « eleve » et « enseignante »
-- servent aux règles d'accès : une élève ne lit que ce qui la concerne, une enseignante que ses élèves,
-- l'administration lit et modifie tout. Les dossiers administratifs (notes internes…) restent réservés à l'administration.

create table if not exists public.enregistrements (
  collection  text not null,
  cle         text not null,
  eleve       text,          -- dossier de l'élève concernée
  enseignante text,          -- dossier de l'enseignante concernée
  donnees     jsonb not null,
  maj_le      timestamptz not null default now(),
  maj_par     uuid default auth.uid(),
  primary key (collection, cle)
);
create index if not exists enregistrements_eleve on public.enregistrements (eleve);
create index if not exists enregistrements_enseignante on public.enregistrements (enseignante);

alter table public.enregistrements enable row level security;
revoke all on public.enregistrements from anon, authenticated;
grant select, insert, update, delete on public.enregistrements to authenticated;
grant all on public.enregistrements to service_role;

-- Dossier (identifiant) de la personne connectée, si son compte est actif.
create or replace function public.mon_dossier() returns text
language sql stable security definer set search_path = '' as $$
  select dossier from public.comptes where id = auth.uid() and statut <> 'suspendu';
$$;
-- Enseignante attribuée à l'élève connectée.
create or replace function public.mon_enseignante() returns text
language sql stable security definer set search_path = '' as $$
  select e.enseignante from public.enregistrements e
  where e.collection = 'profil_eleve' and e.cle = public.mon_dossier();
$$;
revoke execute on function public.mon_dossier() from public, anon;
revoke execute on function public.mon_enseignante() from public, anon;
grant execute on function public.mon_dossier() to authenticated;
grant execute on function public.mon_enseignante() to authenticated;

-- Lecture
drop policy if exists "lecture" on public.enregistrements;
create policy "lecture" on public.enregistrements for select to authenticated using (
  (select public.est_admin())
  or (collection in ('profil_eleve', 'abonnement') and (eleve = (select public.mon_dossier()) or enseignante = (select public.mon_dossier())))
  or (collection = 'profil_enseignante' and (cle = (select public.mon_dossier()) or cle = (select public.mon_enseignante())))
);

-- Création et suppression : administration uniquement.
drop policy if exists "creation" on public.enregistrements;
create policy "creation" on public.enregistrements for insert to authenticated with check ((select public.est_admin()));
drop policy if exists "suppression" on public.enregistrements;
create policy "suppression" on public.enregistrements for delete to authenticated using ((select public.est_admin()));

-- Modification : l'administration ; chacune pour son propre profil (pas l'abonnement ni les dossiers).
drop policy if exists "modification" on public.enregistrements;
create policy "modification" on public.enregistrements for update to authenticated
  using (
    (select public.est_admin())
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
  )
  with check (
    (select public.est_admin())
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
  );

-- Une élève ou une enseignante ne peut jamais changer à qui appartient une fiche ni l'enseignante attribuée.
create or replace function public.enregistrement_protege() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_admin() then
    new.collection := old.collection; new.cle := old.cle;
    new.eleve := old.eleve; new.enseignante := old.enseignante;
  end if;
  new.maj_le := now(); new.maj_par := auth.uid();
  return new;
end $$;
drop trigger if exists enregistrement_protege on public.enregistrements;
create trigger enregistrement_protege before update on public.enregistrements
  for each row execute function public.enregistrement_protege();
