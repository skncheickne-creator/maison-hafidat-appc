/* Maison Hafidat · script SQL 13 · notifications gérées par l'administration et rappels personnels
   À exécuter une fois dans Supabase › SQL Editor, APRÈS avoir déployé la fonction « automatisations » (fichier 8).
   Ne supprime et ne modifie aucune donnée existante.

   1. preferences_notif : notifications facultatives désactivées par chaque personne (elle seule les modifie ;
      l'administration peut les consulter).
   2. rappels_perso : rappels personnels des élèves. Lus et écrits uniquement par leur autrice ; ni les
      enseignantes, ni les autres élèves, ni l'administration n'y ont accès. Seule la fonction serveur les lit
      pour les envoyer à l'heure prévue.
   3. Lecture, par chaque personne, de sa ligne « notif_destinataire » (ses niveaux : obligatoire, facultative…).
   4. Vérification des notifications toutes les 5 minutes (heure locale de chaque destinataire, sans doublon). */

/* ---------- 1. Préférences ---------- */
create table if not exists public.preferences_notif (
  compte      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  desactivees text[] not null default '{}',
  maj         timestamptz not null default now()
);
alter table public.preferences_notif enable row level security;
revoke all on public.preferences_notif from anon, authenticated;
grant select, insert, update, delete on public.preferences_notif to authenticated;
grant all on public.preferences_notif to service_role;
drop policy if exists "mes preferences" on public.preferences_notif;
create policy "mes preferences" on public.preferences_notif for all to authenticated
  using (compte = (select auth.uid())) with check (compte = (select auth.uid()));
drop policy if exists "preferences lues par l administration" on public.preferences_notif;
create policy "preferences lues par l administration" on public.preferences_notif for select to authenticated
  using ((select public.est_admin()));

/* ---------- 2. Rappels personnels (strictement privés) ---------- */
create table if not exists public.rappels_perso (
  id            text primary key,
  compte        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  donnees       jsonb not null,
  dernier_envoi text,          -- occurrence déjà envoyée (écrit par le serveur) : jamais deux fois la même
  maj           timestamptz not null default now()
);
create index if not exists rappels_perso_compte on public.rappels_perso (compte);
alter table public.rappels_perso enable row level security;
revoke all on public.rappels_perso from anon, authenticated;
grant select, insert, update, delete on public.rappels_perso to authenticated;
grant all on public.rappels_perso to service_role;
drop policy if exists "mes rappels" on public.rappels_perso;
create policy "mes rappels" on public.rappels_perso for all to authenticated
  using (compte = (select auth.uid())) with check (compte = (select auth.uid()));

/* ---------- 3. Niveaux de chaque destinataire ---------- */
drop policy if exists "lecture notif_destinataire" on public.enregistrements;
create policy "lecture notif_destinataire" on public.enregistrements for select to authenticated using (
  collection = 'notif_destinataire'
  and ((eleve is not null and eleve = (select public.mon_dossier()) and (select public.mon_role()) = 'eleve')
    or (eleve is null and enseignante = (select public.mon_dossier()) and (select public.mon_role()) = 'enseignante'))
);

/* ---------- 4. Vérification toutes les 5 minutes ---------- */
select cron.unschedule(jobid) from cron.job where jobname = 'mh-notifs-auto';
select cron.schedule('mh-notifs-auto', '*/5 * * * *', $$select public.appeler_automatisations('notifs_auto')$$);
