-- Deleting a practice removes its professionals, patients, plans and visits
-- together. The links from plans and visits to a professional are checked once
-- all of them are gone, not part way through.
alter table public.plans alter constraint plans_professional_id_practice_id_fkey deferrable initially deferred;
alter table public.visits alter constraint visits_professional_id_practice_id_fkey deferrable initially deferred;
