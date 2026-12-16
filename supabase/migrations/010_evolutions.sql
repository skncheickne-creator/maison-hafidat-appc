-- Maison Hafidat · 010 · Évolutions de décembre 2026 : programmes alternatifs privés, sondages, binômes, planning des cours
-- À exécuter une fois dans Supabase › SQL Editor (après 007). Ne supprime aucune donnée.
--
-- programme_prive : les programmes alternatifs de l'élève (motif compris). Lus et écrits par elle seule :
--                   ni l'enseignante ni l'administration n'y ont accès. L'enseignante ne voit que les jours
--                   de repos, sans motif, dans le programme habituel.
-- sondage         : écrit par l'administration, lu par les élèves destinataires (jamais en brouillon).
-- sondage_reponse : chaque élève écrit et lit sa propre réponse ; l'administration les lit toutes.
-- carte_binome   : ce que l'élève a choisi de montrer à son binôme (présentation, objectifs, disponibilités…),
--                   lu par elle et par son binôme uniquement ; jamais le nom, la photo ni le reste du profil.
-- formation       : formations et séminaires, lus par les personnes qui y ont accès ; fichiers dans formation/<id>/.
-- releve_enseignante : copie du relevé de rémunération, lue par l'enseignante concernée seulement
--                   (modalités et relevés complets avec la part de l'institut : administration seulement).
-- reglement       : règlements intérieurs publiés (« eleves » pour les élèves, « enseignantes » pour les enseignantes) ;
--                   les brouillons (« reglement_brouillon ») restent à l'administration.
-- creneau, seance : planning des cours. Lus par l'élève et son enseignante ; l'administration écrit tout,
--                   l'enseignante renseigne les cours de ses élèves (statut, report, rattrapage, lien).
-- resultats_sondage(id) : pourcentages pour les destinataires quand l'administration les a rendus visibles,
--                   sans aucun nom.

-- Binôme de l'élève connectée (attribué par l'administration dans son profil).
create or replace function public.mon_binome() returns text
language sql stable security definer set search_path = '' as $$
  select donnees->>'binome' from public.enregistrements
  where collection = 'profil_eleve' and cle = public.mon_dossier() and public.mon_role() = 'eleve'
$$;
revoke execute on function public.mon_binome() from public, anon;
grant execute on function public.mon_binome() to authenticated;

-- Formations : accès d'une personne à une formation publiée et non archivée.
create or replace function public.acces_formation(id_formation text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.enregistrements f
    where f.collection = 'formation' and f.cle = id_formation
      and coalesce(f.donnees->>'publiee', 'false') = 'true' and coalesce(f.donnees->>'archivee', 'false') <> 'true'
      and ((public.mon_role() = 'eleve' and (f.donnees->'acces'->>'eleves' = 'toutes' or f.donnees->'acces'->'eleves' ? public.mon_dossier()))
        or (public.mon_role() = 'enseignante' and coalesce(f.donnees->'acces'->>'enseignantes', 'false') = 'true')))
$$;
revoke execute on function public.acces_formation(text) from public, anon;
grant execute on function public.acces_formation(text) to authenticated;

-- Messagerie : une élève peut aussi écrire à son binôme (en plus de son enseignante et de l'administration).
create or replace function public.peut_ecrire_message(d jsonb) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare moi text := public.ma_partie(); membres jsonb := d->'membres'; autre text;
begin
  if moi is null or d->>'de' is distinct from moi or jsonb_typeof(membres) <> 'array' or not (membres ? moi) then return false; end if;
  if jsonb_array_length(membres) = 2 then
    if d->>'conv' is distinct from (select string_agg(y, '|' order by y collate "C") from jsonb_array_elements_text(membres) y) then return false; end if;
    select x into autre from jsonb_array_elements_text(membres) x where x <> moi limit 1;
    if autre = 'direction' or moi = 'direction' then return true; end if;
    if moi like 'eleve:%' then
      return autre = 'enseignante:' || coalesce(public.mon_enseignante(), '') or autre = 'eleve:' || coalesce(public.mon_binome(), '');
    end if;
    if moi like 'enseignante:%' then
      if autre like 'eleve:%' then return public.enseignante_de(substr(autre, 7)) = public.mon_dossier(); end if;
      return autre like 'enseignante:%';
    end if;
    return false;
  end if;
  -- Groupe : ouvert par l'administration, avec exactement ces membres.
  return d->>'conv' like 'groupe-%' and exists (
    select 1 from public.enregistrements m
    where m.collection = 'message' and m.donnees->>'conv' = d->>'conv' and m.donnees->>'de' = 'direction' and m.donnees->'membres' = membres);
end $$;
revoke execute on function public.peut_ecrire_message(jsonb) from public, anon;
grant execute on function public.peut_ecrire_message(jsonb) to authenticated;

-- Lecture (règle complète)
drop policy if exists "lecture" on public.enregistrements;
create policy "lecture" on public.enregistrements for select to authenticated using (
  ((select public.est_admin()) and collection not in ('message', 'programme_prive'))
  or (collection in ('profil_eleve', 'abonnement', 'programme', 'progression', 'suivi', 'suivi_commentaire', 'fiche', 'point', 'evaluation', 'creneau', 'seance')
      and (eleve = (select public.mon_dossier()) or enseignante = (select public.mon_dossier())))
  or (collection = 'note_privee' and enseignante = (select public.mon_dossier()))
  or (collection = 'profil_enseignante' and (cle = (select public.mon_dossier()) or cle = (select public.mon_enseignante())))
  or (collection = 'notification' and (eleve = (select public.mon_dossier()) or (eleve is null and enseignante = (select public.mon_dossier()))))
  or (collection in ('calendrier', 'ressource') and (select public.mon_dossier()) is not null)
  or (collection = 'signalement' and enseignante = (select public.mon_dossier()))
  or (collection = 'message' and donnees->'membres' ? (select public.ma_partie()))
  or (collection = 'document' and (
        donnees->>'destinataire' = (select public.mon_dossier())
        or donnees->>'destinataire' = 'institut'
        or (donnees->>'destinataire' = 'eleves' and (select public.mon_role()) = 'eleve')
        or (donnees->>'destinataire' = 'toutes' and (select public.mon_role()) = 'enseignante')))
  or (collection = 'programme_prive' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  or (collection = 'sondage' and (select public.mon_role()) = 'eleve'
      and donnees->'destinataires' ? (select public.mon_dossier())
      and coalesce(donnees->>'brouillon', 'false') <> 'true')
  or (collection = 'sondage_reponse' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  or (collection = 'carte_binome' and (eleve = (select public.mon_dossier()) or cle = (select public.mon_binome())))
  or (collection = 'formation' and public.acces_formation(cle))
  or (collection = 'reglement' and ((cle = 'eleves' and (select public.mon_role()) = 'eleve') or (cle = 'enseignantes' and (select public.mon_role()) = 'enseignante')))
  or (collection = 'releve_enseignante' and (select public.mon_role()) = 'enseignante' and enseignante = (select public.mon_dossier()))
);

-- Création (règle complète)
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
      and exists (select 1 from public.enregistrements s where s.collection = 'sondage' and s.cle = donnees->>'sondage'
                  and s.donnees->'destinataires' ? eleve and coalesce(s.donnees->>'brouillon', 'false') <> 'true'))
);

-- Modification (règle complète)
drop policy if exists "modification" on public.enregistrements;
create policy "modification" on public.enregistrements for update to authenticated
  using (
    ((select public.est_admin()) and collection not in ('message', 'programme_prive', 'sondage_reponse'))
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation', 'seance')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
    or (collection in ('programme_prive', 'sondage_reponse', 'carte_binome') and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  )
  with check (
    ((select public.est_admin()) and collection not in ('message', 'programme_prive', 'sondage_reponse'))
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation', 'seance')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
    or (collection in ('programme_prive', 'sondage_reponse', 'carte_binome') and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  );

-- L'administration lit les réponses aux sondages (lecture ci-dessus : elle exclut seulement message et programme_prive).
-- Elle peut aussi supprimer un sondage et ses réponses (règle « suppression » inchangée : est_admin()).

-- Résultats d'un sondage, sans aucun nom.
create or replace function public.resultats_sondage(id_sondage text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s jsonb; total int; par jsonb;
begin
  select donnees into s from public.enregistrements where collection = 'sondage' and cle = id_sondage;
  if s is null then return null; end if;
  if not (public.est_admin()
          or (coalesce(s->>'resultatsVisibles', 'false') = 'true' and s->'destinataires' ? public.mon_dossier())) then
    return null;
  end if;
  select count(*) into total from public.enregistrements where collection = 'sondage_reponse' and donnees->>'sondage' = id_sondage;
  select coalesce(jsonb_object_agg(c, n), '{}'::jsonb) into par from (
    select c, count(*) n from public.enregistrements r, jsonb_array_elements_text(r.donnees->'choix') c
    where r.collection = 'sondage_reponse' and r.donnees->>'sondage' = id_sondage group by c) t;
  return jsonb_build_object('total', total, 'parOption', par);
end $$;
revoke execute on function public.resultats_sondage(text) from public, anon;
grant execute on function public.resultats_sondage(text) to authenticated;

/* ---------- Planning : notifications des changements et rappel une heure avant le cours ---------- */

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
  end if;
  return null;
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'mh-rappel-cours';
select cron.schedule('mh-rappel-cours', '*/30 * * * *', $$select public.appeler_automatisations('rappel_cours')$$);

/* ---------- Messagerie : pièces jointes (photos, audios, messages vocaux, documents) ---------- */
-- Dossier conversation/<conversation>/ : seules les membres de la conversation lisent et déposent des fichiers.
-- Cette règle passe AVANT celle de l'administration : la direction n'ouvre que les pièces de ses propres conversations.
create or replace function public.membre_conversation(dossier text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare conv text := replace(replace(dossier, '__', '|'), '~', ':'); moi text := public.ma_partie();
begin
  if moi is null or conv = '' then return false; end if;
  if conv like 'groupe-%' then
    return exists (select 1 from public.enregistrements m where m.collection = 'message' and m.donnees->>'conv' = conv and m.donnees->'membres' ? moi);
  end if;
  -- Conversation à deux : « a|b ». On peut y déposer un fichier si l'on en fait partie et qu'on a le droit d'y écrire.
  return moi = any(string_to_array(conv, '|'))
    and public.peut_ecrire_message(jsonb_build_object('conv', conv, 'de', moi, 'membres', to_jsonb(string_to_array(conv, '|'))));
end $$;
revoke execute on function public.membre_conversation(text) from public, anon;
grant execute on function public.membre_conversation(text) to authenticated;

create or replace function public.peut_lire_fichier(chemin text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare d1 text := split_part(chemin, '/', 1); d2 text := split_part(chemin, '/', 2);
        moi text := public.mon_dossier(); role text := public.mon_role();
begin
  if d1 = 'conversation' then return public.membre_conversation(d2); end if;
  if public.est_admin() then return true; end if;
  if moi is null then return false; end if;
  if d1 = 'formation' then return public.acces_formation(d2); end if;
  return d1 = 'institut' or d1 = 'photo-enseignante'
    or (d1 = 'equipe' and role = 'enseignante')
    or (d1 = 'eleve' and role = 'eleve' and d2 = moi)
    or (d1 = 'enseignante' and role = 'enseignante' and d2 = moi)
    or (d1 = 'photo-eleve' and ((role = 'eleve' and d2 = moi) or (role = 'enseignante' and public.enseignante_de(d2) = moi)));
end $$;
create or replace function public.peut_ecrire_fichier(chemin text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare d1 text := split_part(chemin, '/', 1); d2 text := split_part(chemin, '/', 2);
begin
  if d1 = 'conversation' then return public.membre_conversation(d2); end if;
  if public.est_admin() then return true; end if;
  return (d1 = 'photo-eleve' and public.mon_role() = 'eleve' and d2 = public.mon_dossier())
      or (d1 = 'photo-enseignante' and public.mon_role() = 'enseignante' and d2 = public.mon_dossier());
end $$;

/* ---------- Notifications personnalisées : traitement toutes les 15 minutes ---------- */
-- Collections « campagne_notif » (écrite par l'administration) et « campagne_envoi » (historique écrit par le serveur) :
-- réservées à l'administration par la règle générale (aucune autre règle ne les ouvre).
select cron.unschedule(jobid) from cron.job where jobname = 'mh-campagnes';
select cron.schedule('mh-campagnes', '*/15 * * * *', $$select public.appeler_automatisations('campagnes')$$);

/* ---------- Suivi automatique des paiements : chaque matin à 8 h (heure de Dakar) ---------- */
-- Réglages (collection « reglage ») et historique (collection « relance ») : réservés à l'administration.
select cron.unschedule(jobid) from cron.job where jobname = 'mh-paiements';
select cron.schedule('mh-paiements', '0 8 * * *', $$select public.appeler_automatisations('paiements')$$);
