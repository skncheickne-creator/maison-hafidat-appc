-- Maison Hafidat · comptes réels (à exécuter une fois dans Supabase › SQL Editor)
-- Chaque compte Supabase Auth est relié à un rôle : élève, enseignante ou administration.
-- Les comptes sont créés uniquement par la fonction serveur « inviter » (clé secrète, jamais dans l'application).

create table if not exists public.comptes (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null unique,
  role        text not null check (role in ('eleve', 'enseignante', 'admin')),
  prenom      text,
  nom         text,
  dossier     text,                       -- identifiant du dossier dans l'administration
  statut      text not null default 'invite' check (statut in ('invite', 'actif', 'suspendu')),
  invite_le   timestamptz,
  active_le   timestamptz,
  invite_par  uuid references auth.users (id) on delete set null,
  cree_le     timestamptz not null default now()
);

alter table public.comptes enable row level security;
revoke all on public.comptes from anon, authenticated;
grant select on public.comptes to authenticated;
grant all on public.comptes to service_role;

-- Vrai si la personne connectée est une administratrice active.
create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.comptes where id = auth.uid() and role = 'admin' and statut <> 'suspendu');
$$;
revoke execute on function public.est_admin() from public, anon;
grant execute on function public.est_admin() to authenticated;

-- Lecture : chacune voit son propre compte ; l'administration voit tous les comptes. Aucune écriture depuis l'application.
drop policy if exists "lecture des comptes" on public.comptes;
create policy "lecture des comptes" on public.comptes for select to authenticated
  using (id = (select auth.uid()) or (select public.est_admin()));

-- Appelée après la création du mot de passe : « invité » devient « actif ».
create or replace function public.activer_mon_compte() returns void
language sql security definer set search_path = '' as $$
  update public.comptes set statut = 'actif', active_le = coalesce(active_le, now())
  where id = auth.uid() and statut = 'invite';
$$;
revoke execute on function public.activer_mon_compte() from public, anon;
grant execute on function public.activer_mon_compte() to authenticated;

-- Réservée à la fonction serveur : retrouve un compte Auth existant par son adresse.
create or replace function public.id_utilisateur(adresse text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(adresse) limit 1;
$$;
revoke execute on function public.id_utilisateur(text) from public, anon, authenticated;
grant execute on function public.id_utilisateur(text) to service_role;
