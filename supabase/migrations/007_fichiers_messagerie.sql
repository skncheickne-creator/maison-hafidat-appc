-- Maison Hafidat · étape D (2/2) : fichiers privés et messagerie (à exécuter après 006)
--
-- FICHIERS : seau « fichiers » PRIVÉ (aucun lien public). Le premier dossier du chemin décide qui peut ouvrir :
--   institut/                toutes les personnes connectées
--   equipe/                  administration et enseignantes
--   eleve/<id>/              administration et cette élève (contrats, documents personnels)
--   enseignante/<id>/        administration et cette enseignante
--   photo-eleve/<id>/        administration, l'élève et son enseignante
--   photo-enseignante/<id>/  toutes les personnes connectées
--   admin/                   administration seulement
-- Les fichiers ne s'ouvrent qu'avec des liens signés valables une heure.
--
-- MESSAGERIE : collection « message ». Un message n'est lisible que par les membres de sa conversation :
-- l'administration ne lit pas les échanges entre une élève et son enseignante. Une élève écrit à la direction
-- et à son enseignante ; une enseignante à la direction, à ses élèves et aux autres enseignantes ;
-- dans un groupe créé par l'administration, chaque membre peut répondre.

-- Rôle et place de la personne connectée
create or replace function public.mon_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.comptes where id = auth.uid() and statut <> 'suspendu';
$$;
create or replace function public.ma_partie() returns text
language sql stable security definer set search_path = '' as $$
  select case when role = 'admin' then 'direction' else role || ':' || coalesce(dossier, '') end
  from public.comptes where id = auth.uid() and statut <> 'suspendu';
$$;
revoke execute on function public.mon_role() from public, anon;
revoke execute on function public.ma_partie() from public, anon;
grant execute on function public.mon_role() to authenticated;
grant execute on function public.ma_partie() to authenticated;

-- Qui peut écrire ce message ?
create or replace function public.peut_ecrire_message(d jsonb) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare moi text := public.ma_partie(); membres jsonb := d->'membres'; autre text;
begin
  if moi is null or d->>'de' is distinct from moi or jsonb_typeof(membres) <> 'array' or not (membres ? moi) then return false; end if;
  if jsonb_array_length(membres) = 2 then
    if d->>'conv' is distinct from (select string_agg(y, '|' order by y collate "C") from jsonb_array_elements_text(membres) y) then return false; end if;
    select x into autre from jsonb_array_elements_text(membres) x where x <> moi limit 1;
    if autre = 'direction' or moi = 'direction' then return true; end if;
    if moi like 'eleve:%' then return autre = 'enseignante:' || coalesce(public.mon_enseignante(), ''); end if;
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
  ((select public.est_admin()) and collection <> 'message')
  or (collection in ('profil_eleve', 'abonnement', 'programme', 'progression', 'suivi', 'suivi_commentaire', 'fiche', 'point', 'evaluation')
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
);

-- Création (règle complète)
drop policy if exists "creation" on public.enregistrements;
create policy "creation" on public.enregistrements for insert to authenticated with check (
  ((select public.est_admin()) and collection <> 'message')
  or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
  or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
      and public.enseignante_de(eleve) = (select public.mon_dossier()))
  or (collection = 'signalement' and enseignante = (select public.mon_dossier())
      and (eleve is null or public.enseignante_de(eleve) = (select public.mon_dossier())))
  or (collection = 'message' and public.peut_ecrire_message(donnees))
);

-- Un message envoyé ne se modifie plus.
drop policy if exists "modification" on public.enregistrements;
create policy "modification" on public.enregistrements for update to authenticated
  using (
    ((select public.est_admin()) and collection <> 'message')
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
  )
  with check (
    ((select public.est_admin()) and collection <> 'message')
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
  );

-- Un nouveau message déclenche la notification des autres membres (fonction « automatisations »).
create or replace function public.evenement_enregistrement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.collection = 'suivi' and tg_op = 'INSERT')
     or new.collection = 'suivi_commentaire'
     or (new.collection = 'fiche' and (tg_op = 'INSERT' or new.donnees->>'publieeLe' is distinct from old.donnees->>'publieeLe'))
     or (new.collection in ('notification', 'message') and tg_op = 'INSERT') then
    perform public.appeler_automatisations('evenement', jsonb_build_object('collection', new.collection, 'cle', new.cle));
  end if;
  return null;
end $$;

/* ---------- Stockage privé ---------- */

insert into storage.buckets (id, name, public, file_size_limit)
  values ('fichiers', 'fichiers', false, 52428800)
  on conflict (id) do update set public = false, file_size_limit = 52428800;

create or replace function public.peut_lire_fichier(chemin text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare d1 text := split_part(chemin, '/', 1); d2 text := split_part(chemin, '/', 2);
        moi text := public.mon_dossier(); role text := public.mon_role();
begin
  if public.est_admin() then return true; end if;
  if moi is null then return false; end if;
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
  if public.est_admin() then return true; end if;
  return (d1 = 'photo-eleve' and public.mon_role() = 'eleve' and d2 = public.mon_dossier())
      or (d1 = 'photo-enseignante' and public.mon_role() = 'enseignante' and d2 = public.mon_dossier());
end $$;
revoke execute on function public.peut_lire_fichier(text) from public, anon;
revoke execute on function public.peut_ecrire_fichier(text) from public, anon;
grant execute on function public.peut_lire_fichier(text) to authenticated;
grant execute on function public.peut_ecrire_fichier(text) to authenticated;

drop policy if exists "fichiers lecture" on storage.objects;
create policy "fichiers lecture" on storage.objects for select to authenticated
  using (bucket_id = 'fichiers' and public.peut_lire_fichier(name));
drop policy if exists "fichiers ajout" on storage.objects;
create policy "fichiers ajout" on storage.objects for insert to authenticated
  with check (bucket_id = 'fichiers' and public.peut_ecrire_fichier(name));
drop policy if exists "fichiers suppression" on storage.objects;
create policy "fichiers suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'fichiers' and public.peut_ecrire_fichier(name));
