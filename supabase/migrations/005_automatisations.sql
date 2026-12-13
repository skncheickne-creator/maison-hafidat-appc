-- Maison Hafidat · étape C : automatisations du serveur (à exécuter dans Supabase › SQL Editor, après 004)
-- · Tâches planifiées (pg_cron) : rappel du soir à 20 h, alertes de suivis manquants à 9 h (heure de Dakar = UTC).
-- · Événements (pg_net) : un suivi, un mot de l'enseignante ou une fiche crée aussitôt la notification de la personne
--   concernée ; chaque notification est aussi envoyée sur l'écran de ses appareils (si elle l'a autorisé).
-- · Le jeton qui protège la fonction « automatisations » est généré ici, dans la base : il n'apparaît nulle part ailleurs.
-- Prérequis : la fonction Edge « automatisations » (en minuscules) est déployée, avec « Verify JWT » désactivé.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Réglages internes du serveur (jeton, clés des notifications) : aucun accès depuis l'application.
create table if not exists public.parametres_serveur (cle text primary key, valeur text not null);
alter table public.parametres_serveur enable row level security;
revoke all on public.parametres_serveur from anon, authenticated;
grant all on public.parametres_serveur to service_role;
insert into public.parametres_serveur (cle, valeur)
  values ('jeton_automatisations', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (cle) do nothing;

-- Appareils autorisés à recevoir les notifications sur l'écran.
create table if not exists public.abonnements_push (
  endpoint  text primary key,
  compte    uuid not null references auth.users (id) on delete cascade,
  cles      jsonb not null,
  appareil  text,
  cree_le   timestamptz not null default now()
);
alter table public.abonnements_push enable row level security;
revoke all on public.abonnements_push from anon, authenticated;
grant select, insert, update, delete on public.abonnements_push to authenticated;
grant all on public.abonnements_push to service_role;
drop policy if exists "mes appareils" on public.abonnements_push;
create policy "mes appareils" on public.abonnements_push for all to authenticated
  using (compte = (select auth.uid())) with check (compte = (select auth.uid()));

-- Appel de la fonction « automatisations » depuis la base.
create or replace function public.appeler_automatisations(action text, corps jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare jeton text;
begin
  select valeur into jeton from public.parametres_serveur where cle = 'jeton_automatisations';
  perform net.http_post(
    url := 'https://cgvghreeddvtnpvdjwwq.supabase.co/functions/v1/automatisations',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-jeton', jeton),
    body := jsonb_build_object('action', action) || corps,
    timeout_milliseconds := 10000
  );
end $$;
revoke execute on function public.appeler_automatisations(text, jsonb) from public, anon, authenticated;

-- Événements : nouveau suivi, mot de l'enseignante, fiche publiée, notification créée.
create or replace function public.evenement_enregistrement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.collection = 'suivi' and tg_op = 'INSERT')
     or new.collection = 'suivi_commentaire'
     or (new.collection = 'fiche' and (tg_op = 'INSERT' or new.donnees->>'publieeLe' is distinct from old.donnees->>'publieeLe'))
     or (new.collection = 'notification' and tg_op = 'INSERT') then
    perform public.appeler_automatisations('evenement', jsonb_build_object('collection', new.collection, 'cle', new.cle));
  end if;
  return null;
end $$;
drop trigger if exists evenement_enregistrement on public.enregistrements;
create trigger evenement_enregistrement after insert or update on public.enregistrements
  for each row execute function public.evenement_enregistrement();

-- Tâches planifiées (heure UTC = heure de Dakar).
select cron.unschedule(jobid) from cron.job where jobname in ('mh-rappel-soir', 'mh-alertes');
select cron.schedule('mh-rappel-soir', '0 20 * * *', $$select public.appeler_automatisations('rappel_soir')$$);
select cron.schedule('mh-alertes', '0 9 * * *', $$select public.appeler_automatisations('alertes')$$);
