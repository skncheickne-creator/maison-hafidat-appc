/* Maison Hafidat · script SQL 14 · résultats d'évaluations partagés et copies corrigées confidentielles
   À exécuter une fois dans Supabase › SQL Editor. Ne supprime et ne modifie aucune donnée ; n'envoie rien.

   1. L'enseignante lit les résultats publiés de SES élèves (collection « evaluation_eleve », déjà lue par chaque élève).
      Ces copies ne contiennent jamais la copie corrigée.
   2. Chaque élève lit ses seules copies corrigées (collection « copie_evaluation ») ; ni les autres élèves,
      ni les enseignantes n'y ont accès.
   3. Les PDF de copies corrigées (dossier « copie-evaluation ») suivent la même règle. */

drop policy if exists "lecture evaluations partagees" on public.enregistrements;
create policy "lecture evaluations partagees" on public.enregistrements for select to authenticated using (
  (collection = 'evaluation_eleve' and (select public.mon_role()) = 'enseignante' and eleve is not null
     and public.enseignante_de(eleve) = (select public.mon_dossier()))
  or (collection = 'copie_evaluation' and (select public.mon_role()) = 'eleve' and eleve = (select public.mon_dossier())
     and cle like '%:' || eleve)
);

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
  if d1 = 'copie-evaluation' then
    -- Copie corrigée : copie-evaluation/<épreuve>/<élève>/<fichier>, lisible par la seule élève concernée (et l'administration).
    return role = 'eleve' and split_part(chemin, '/', 3) = moi and exists (select 1 from public.enregistrements e
      where e.collection = 'copie_evaluation' and e.eleve = moi and e.cle = d2 || ':' || moi);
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
