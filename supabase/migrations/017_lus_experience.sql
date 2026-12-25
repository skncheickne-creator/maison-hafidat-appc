-- 017 · Messages lus, page « L'expérience Maison Hafidat », catégories pédagogiques (Maison Hafidat, 25 décembre 2026)
-- Ajoute uniquement des droits d'accès : aucune donnée n'est modifiée ni supprimée. L'administration garde tous ses droits.
--  • « lus » : une ligne par compte (clé = identifiant du compte). Chaque personne lit et écrit SA ligne seulement :
--    une conversation ouverte reste lue après une déconnexion ou sur un autre appareil.
--  • « experience » : la page « L'expérience Maison Hafidat », écrite par l'administration, lue par toute personne connectée.
--  • Catégories pédagogiques (reprise de 016, jamais exécutée) : lues par toutes, créées et modifiées par une
--    enseignante pour ses propres catégories (clé « ens-<son dossier>-… »).

drop policy if exists "lus personnels" on public.enregistrements;
create policy "lus personnels" on public.enregistrements for all to authenticated
  using (collection = 'lus' and cle = (select auth.uid())::text)
  with check (collection = 'lus' and cle = (select auth.uid())::text and eleve is null);

drop policy if exists "experience lecture" on public.enregistrements;
create policy "experience lecture" on public.enregistrements for select to authenticated
  using (collection = 'experience' and (select auth.uid()) is not null);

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
