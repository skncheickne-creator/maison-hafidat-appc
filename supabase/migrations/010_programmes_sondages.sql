-- Maison Hafidat · 010 · Programmes alternatifs privés et sondages
-- À exécuter une fois dans Supabase › SQL Editor (après 007). Ne supprime aucune donnée.
--
-- programme_prive : les programmes alternatifs de l'élève (motif compris). Lus et écrits par elle seule :
--                   ni l'enseignante ni l'administration n'y ont accès. L'enseignante ne voit que les jours
--                   de repos, sans motif, dans le programme habituel.
-- sondage         : écrit par l'administration, lu par les élèves destinataires (jamais en brouillon).
-- sondage_reponse : chaque élève écrit et lit sa propre réponse ; l'administration les lit toutes.
-- resultats_sondage(id) : pourcentages pour les destinataires quand l'administration les a rendus visibles,
--                   sans aucun nom.

-- Lecture (règle complète)
drop policy if exists "lecture" on public.enregistrements;
create policy "lecture" on public.enregistrements for select to authenticated using (
  ((select public.est_admin()) and collection not in ('message', 'programme_prive'))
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
  or (collection = 'programme_prive' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  or (collection = 'sondage' and (select public.mon_role()) = 'eleve'
      and donnees->'destinataires' ? (select public.mon_dossier())
      and coalesce(donnees->>'brouillon', 'false') <> 'true')
  or (collection = 'sondage_reponse' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
);

-- Création (règle complète)
drop policy if exists "creation" on public.enregistrements;
create policy "creation" on public.enregistrements for insert to authenticated with check (
  ((select public.est_admin()) and collection not in ('message', 'programme_prive', 'sondage_reponse'))
  or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
  or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
      and public.enseignante_de(eleve) = (select public.mon_dossier()))
  or (collection = 'signalement' and enseignante = (select public.mon_dossier())
      and (eleve is null or public.enseignante_de(eleve) = (select public.mon_dossier())))
  or (collection = 'message' and public.peut_ecrire_message(donnees))
  or (collection = 'programme_prive' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()) and cle = eleve)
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
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
    or (collection in ('programme_prive', 'sondage_reponse') and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
  )
  with check (
    ((select public.est_admin()) and collection not in ('message', 'programme_prive', 'sondage_reponse'))
    or (collection = 'profil_eleve' and eleve = (select public.mon_dossier()))
    or (collection = 'profil_enseignante' and cle = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi') and eleve = (select public.mon_dossier()))
    or (collection in ('programme', 'progression', 'suivi_commentaire', 'fiche', 'note_privee', 'point', 'evaluation')
        and public.enseignante_de(eleve) = (select public.mon_dossier()))
    or (collection in ('programme_prive', 'sondage_reponse') and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier()))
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
