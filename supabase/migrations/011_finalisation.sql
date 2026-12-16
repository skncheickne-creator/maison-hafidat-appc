-- Maison Hafidat · script 11 : finalisation (à exécuter après le script 10, une seule fois ; peut être relancé sans risque)
-- Ne supprime ni ne modifie aucune donnée : il ajoute des règles d'accès, des notifications et un diagnostic.
--
--  1. Devoirs : l'enseignante de l'élève crée, modifie, corrige et supprime ; l'élève lit et rend son devoir ;
--     l'administration consulte. Pièces jointes dans le dossier privé devoir/<élève>/.
--  2. Évaluations de l'institut : épreuves et résultats complets réservés à l'administration ;
--     chaque élève lit uniquement sa propre copie (collection « evaluation_eleve »), jamais celle des autres.
--     Documents dans evaluation/<épreuve>/ (élèves concernées) et evaluation-corrige/<épreuve>/ (seulement si le corrigé est montré).
--  3. Notifications : devoir donné ou commenté → élève ; devoir rendu ou terminé → enseignante.
--  4. Diagnostic : fonction etat_installation(), réservée à l'administration, lue par la page « Diagnostic ».
--  5. Contrats et fiches de travail envoyés (collection « document_enseignante ») : lus uniquement par l'enseignante concernée.
--     Fiches de rémunération, groupes de versement et documents en préparation : administration seulement.

/* ---------- 0. Correction : enregistrement de nouvelles lignes ----------
   La règle « creation » du script 10 interrogeait la table depuis sa propre règle (réponses aux sondages), ce que
   PostgreSQL refuse (« infinite recursion detected in policy ») : plus aucune nouvelle ligne ne pouvait être créée
   depuis l'application. La vérification passe désormais par une fonction, et la règle est remise en place à l'identique. */

create or replace function public.sondage_ouvert_pour(sondage text, e text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enregistrements s where s.collection = 'sondage' and s.cle = sondage
                 and s.donnees->'destinataires' ? e and coalesce(s.donnees->>'brouillon', 'false') <> 'true');
$$;
revoke execute on function public.sondage_ouvert_pour(text, text) from public, anon;
grant execute on function public.sondage_ouvert_pour(text, text) to authenticated;

create or replace function public.devoir_de(d text, e text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enregistrements x where x.collection = 'devoir' and x.cle = d and x.eleve = e);
$$;
revoke execute on function public.devoir_de(text, text) from public, anon;
grant execute on function public.devoir_de(text, text) to authenticated;

drop policy if exists "creation" on public.enregistrements;
create policy "creation" on public.enregistrements for insert to authenticated with check (
  ((select public.est_admin()) and collection not in ('message', 'programme_prive', 'sondage_reponse'))
  or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
  or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation', 'seance')
      and public.enseignante_de(eleve) = (select public.mon_dossier()))
  or (collection = 'signalement' and enseignante = (select public.mon_dossier())
      and (eleve is null or public.enseignante_de(eleve) = (select public.mon_dossier())))
  or (collection = 'message' and public.peut_ecrire_message(donnees))
  or (collection in ('programme_prive', 'carte_binome') and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()) and cle = eleve)
  or (collection = 'sondage_reponse' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier())
      and donnees->>'eleve' = eleve and cle = (donnees->>'sondage') || ':' || eleve
      and public.sondage_ouvert_pour(donnees->>'sondage', eleve))
);

/* ---------- 1 et 2. Règles d'accès supplémentaires (elles s'ajoutent aux règles existantes) ---------- */

drop policy if exists "lecture finalisation" on public.enregistrements;
create policy "lecture finalisation" on public.enregistrements for select to authenticated using (
  (collection in ('devoir', 'devoir_rendu') and (eleve = (select public.mon_dossier()) or enseignante = (select public.mon_dossier())))
  or (collection = 'evaluation_eleve' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  or (collection = 'document_enseignante' and (select public.mon_role()) = 'enseignante' and enseignante = (select public.mon_dossier()))
);

drop policy if exists "creation finalisation" on public.enregistrements;
create policy "creation finalisation" on public.enregistrements for insert to authenticated with check (
  (collection = 'devoir' and (select public.mon_role()) = 'enseignante' and public.enseignante_de(eleve) = (select public.mon_dossier()))
  or (collection = 'devoir_rendu' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier())
      and public.devoir_de(cle, eleve))
);

drop policy if exists "modification finalisation" on public.enregistrements;
create policy "modification finalisation" on public.enregistrements for update to authenticated
  using (
    (collection = 'devoir' and (select public.mon_role()) = 'enseignante' and public.enseignante_de(eleve) = (select public.mon_dossier()))
    or (collection = 'devoir_rendu' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  )
  with check (
    (collection = 'devoir' and (select public.mon_role()) = 'enseignante' and public.enseignante_de(eleve) = (select public.mon_dossier()))
    or (collection = 'devoir_rendu' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  );

drop policy if exists "suppression finalisation" on public.enregistrements;
create policy "suppression finalisation" on public.enregistrements for delete to authenticated using (
  (collection = 'devoir' and (select public.mon_role()) = 'enseignante' and public.enseignante_de(eleve) = (select public.mon_dossier()))
  or (collection = 'devoir_rendu' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
);

/* ---------- Fichiers : devoirs et évaluations (règles complètes, reprennent celles du script 10) ---------- */

create or replace function public.peut_lire_fichier(chemin text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare d1 text := split_part(chemin, '/', 1); d2 text := split_part(chemin, '/', 2);
        moi text := public.mon_dossier(); role text := public.mon_role();
begin
  if d1 = 'conversation' then return public.membre_conversation(d2); end if;
  if public.est_admin() then return true; end if;
  if moi is null then return false; end if;
  if d1 = 'formation' then return public.acces_formation(d2); end if;
  if d1 = 'devoir' then
    return (role = 'eleve' and d2 = moi) or (role = 'enseignante' and public.enseignante_de(d2) = moi);
  end if;
  if d1 = 'evaluation' then
    return role = 'eleve' and exists (select 1 from public.enregistrements e
      where e.collection = 'evaluation_eleve' and e.eleve = moi and e.cle = d2 || ':' || moi);
  end if;
  if d1 = 'evaluation-corrige' then
    return role = 'eleve' and exists (select 1 from public.enregistrements e
      where e.collection = 'evaluation_eleve' and e.eleve = moi and e.cle = d2 || ':' || moi
        and coalesce(e.donnees->'epreuve'->'corrige'->>'publie', 'false') = 'true');
  end if;
  return d1 = 'institut' or d1 = 'photo-enseignante'
    or (d1 = 'equipe' and role = 'enseignante')
    or (d1 = 'eleve' and role = 'eleve' and d2 = moi)
    or (d1 = 'enseignante' and role = 'enseignante' and d2 = moi)
    or (d1 = 'photo-eleve' and ((role = 'eleve' and d2 = moi) or (role = 'enseignante' and public.enseignante_de(d2) = moi)));
end $$;

create or replace function public.peut_ecrire_fichier(chemin text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare d1 text := split_part(chemin, '/', 1); d2 text := split_part(chemin, '/', 2);
        moi text := public.mon_dossier(); role text := public.mon_role();
begin
  if d1 = 'conversation' then return public.membre_conversation(d2); end if;
  if public.est_admin() then return true; end if;
  if moi is null then return false; end if;
  return (d1 = 'photo-eleve' and role = 'eleve' and d2 = moi)
      or (d1 = 'photo-enseignante' and role = 'enseignante' and d2 = moi)
      or (d1 = 'devoir' and ((role = 'eleve' and d2 = moi) or (role = 'enseignante' and public.enseignante_de(d2) = moi)));
end $$;

/* ---------- 3. Notifications des devoirs (règle complète des événements, reprend celle du script 10) ---------- */

create or replace function public.evenement_enregistrement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.collection = 'suivi' and tg_op = 'INSERT')
     or new.collection = 'suivi_commentaire'
     or (new.collection = 'fiche' and (tg_op = 'INSERT' or new.donnees->>'publieeLe' is distinct from old.donnees->>'publieeLe'))
     or (new.collection in ('notification', 'message', 'evaluation') and tg_op = 'INSERT') then
    perform public.appeler_automatisations('evenement', jsonb_build_object('collection', new.collection, 'cle', new.cle));
  elsif new.collection = 'seance' and (tg_op = 'INSERT'
     or new.donnees->>'statut' is distinct from old.donnees->>'statut'
     or new.donnees->>'debut' is distinct from old.donnees->>'debut'
     or new.donnees->>'lien' is distinct from old.donnees->>'lien') then
    perform public.appeler_automatisations('evenement', jsonb_build_object('collection', new.collection, 'cle', new.cle,
      'avant', case when tg_op = 'UPDATE' then jsonb_build_object('statut', old.donnees->>'statut', 'debut', old.donnees->>'debut', 'lien', old.donnees->>'lien') end));
  elsif new.collection = 'devoir' and (tg_op = 'INSERT'
     or new.donnees->'correction'->>'le' is distinct from old.donnees->'correction'->>'le') then
    perform public.appeler_automatisations('evenement', jsonb_build_object('collection', new.collection, 'cle', new.cle,
      'avant', jsonb_build_object('type', case when tg_op = 'INSERT' then 'nouveau' else 'correction' end)));
  elsif new.collection = 'devoir_rendu' and (
     (new.donnees->>'envoyeLe' is not null and (tg_op = 'INSERT' or new.donnees->>'envoyeLe' is distinct from old.donnees->>'envoyeLe'))
     or (new.donnees->>'faitLe' is not null and (tg_op = 'INSERT' or old.donnees->>'faitLe' is null))) then
    perform public.appeler_automatisations('evenement', jsonb_build_object('collection', new.collection, 'cle', new.cle));
  end if;
  return null;
end $$;

/* ---------- 4. Diagnostic de l'installation (administration seulement, ne lit aucune donnée d'élève) ---------- */

create or replace function public.etat_installation() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not public.est_admin() then raise exception 'reserve-admin'; end if;
  select jsonb_build_object(
    'script', 11,
    'script10', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'resultats_sondage'),
    'fichiers', exists (select 1 from storage.buckets where id = 'fichiers' and not public),
    'jeton', exists (select 1 from public.parametres_serveur where cle = 'jeton_automatisations' and coalesce(valeur, '') <> ''),
    'declencheur', exists (select 1 from pg_trigger where tgname = 'evenement_enregistrement' and not tgisinternal),
    'taches', coalesce((select jsonb_agg(jsonb_build_object('nom', jobname, 'horaire', schedule, 'active', active) order by jobname) from cron.job where jobname like 'mh-%'), '[]'::jsonb),
    'appareils', (select count(*) from public.abonnements_push)
  ) into r;
  return r;
end $$;
revoke execute on function public.etat_installation() from public, anon;
grant execute on function public.etat_installation() to authenticated;
