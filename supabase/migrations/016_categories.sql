-- 016 · Catégories pédagogiques personnalisées (Maison Hafidat, 21 décembre 2026)
-- Ajoute uniquement des droits d'accès : aucune donnée n'est modifiée ni supprimée.
--  • Toute personne connectée (élève, enseignante) peut LIRE les catégories pédagogiques de l'institut.
--  • Une enseignante peut CRÉER et MODIFIER les catégories qu'elle ajoute elle-même (clé « ens-<son dossier>-… »).
--  • L'administration garde tous les droits (règles existantes).
-- Ces règles s'ajoutent aux règles existantes (PostgreSQL combine les règles d'une même action par « ou »).

drop policy if exists "categories pedagogiques lecture" on public.enregistrements;
create policy "categories pedagogiques lecture" on public.enregistrements for select to authenticated
  using (collection = 'categorie_pedagogique' and (select public.mon_dossier()) is not null);

drop policy if exists "categories pedagogiques creation" on public.enregistrements;
create policy "categories pedagogiques creation" on public.enregistrements for insert to authenticated
  with check (collection = 'categorie_pedagogique' and eleve is null and (select public.mon_role()) = 'enseignante'
              and cle like 'ens-' || (select public.mon_dossier()) || '-%');

drop policy if exists "categories pedagogiques modification" on public.enregistrements;
create policy "categories pedagogiques modification" on public.enregistrements for update to authenticated
  using (collection = 'categorie_pedagogique' and (select public.mon_role()) = 'enseignante'
         and cle like 'ens-' || (select public.mon_dossier()) || '-%')
  with check (collection = 'categorie_pedagogique' and eleve is null and (select public.mon_role()) = 'enseignante'
              and cle like 'ens-' || (select public.mon_dossier()) || '-%');

-- Vérification : doit afficher trois lignes.
select policyname from pg_policies where tablename = 'enregistrements' and policyname like 'categories pedagogiques%' order by 1;
