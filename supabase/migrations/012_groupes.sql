/* Maison Hafidat · script SQL 12 · messages de groupe de l'administration
   À exécuter une fois dans Supabase › SQL Editor. Ne supprime et ne modifie aucune donnée :
   il remplace seulement la règle qui décide qui peut écrire un message.

   Correction : la règle refusait à l'administration le message d'ouverture du « Groupe pédagogique Maison Hafidat »
   (et chaque annonce d'arrivée ou de départ d'une enseignante). Ce refus se répétait en boucle et faisait
   apparaître « L'enregistrement n'a pas abouti » sur toutes les modifications de l'administration. */

create or replace function public.peut_ecrire_message(d jsonb) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare moi text := public.ma_partie(); membres jsonb := d->'membres'; autre text;
begin
  if moi is null or d->>'de' is distinct from moi or jsonb_typeof(membres) <> 'array' or not (membres ? moi) then return false; end if;
  -- Groupes (dont le groupe pédagogique) : l'administration les ouvre et en annonce les changements de membres,
  -- y compris lorsqu'ils ne comptent que deux personnes.
  -- Les membres y écrivent ensuite, quel que soit leur nombre.
  if d->>'conv' like 'groupe-%' then
    return moi = 'direction' or exists (
      select 1 from public.enregistrements m
      where m.collection = 'message' and m.donnees->>'conv' = d->>'conv' and m.donnees->>'de' = 'direction' and m.donnees->'membres' = membres);
  end if;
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
  return false;
end $$;
revoke execute on function public.peut_ecrire_message(jsonb) from public, anon;
grant execute on function public.peut_ecrire_message(jsonb) to authenticated;
