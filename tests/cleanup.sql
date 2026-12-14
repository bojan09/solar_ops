-- Run before each e2e suite (and after the last): removes companies created by the e2e-* test accounts.
-- Everything under a company (plants, structure, equipment, history, invitations) goes with it.
delete from public.organizations where created_by in (select id from auth.users where email like 'e2e-%@solarops.test');
-- Queued e-mail to the test accounts (and test invitations): .test addresses can never receive mail.
delete from private.email_outbox where to_email like '%.test';
-- After the last run also remove the accounts:
-- delete from auth.identities where user_id in (select id from auth.users where email like 'e2e-%@solarops.test');
-- delete from auth.users where email like 'e2e-%@solarops.test';
