-- Runs against a dedicated Supabase local test database, not production.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
insert into auth.users(id,email) values
('11111111-1111-4111-8111-111111111111','briefready-a@example.invalid'),
('22222222-2222-4222-8222-222222222222','briefready-b@example.invalid');
insert into public.briefready_projects(id,owner_id,title) values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','A'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222','B');
insert into public.briefready_revisions(project_id,archive) values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','{"fictional":"A"}'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','{"fictional":"B"}');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select is((select count(*) from public.briefready_projects),1::bigint,'A sees only A');
select is((select count(*) from public.briefready_revisions),1::bigint,'A sees only A revisions');
select lives_ok($$insert into public.briefready_revisions(project_id,archive) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','{"saved":true}')$$,'A can append own archive');
select throws_ok($$insert into public.briefready_revisions(project_id,archive) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','{"attack":true}')$$,'42501',NULL,'A cannot write B');
select throws_ok($$update public.briefready_revisions set archive='{}'$$,'42501',NULL,'Revision update denied');
select is((with deleted as (delete from public.briefready_projects where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning id) select count(*) from deleted),0::bigint,'A cannot delete B');
select is((with deleted as (delete from public.briefready_projects where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning id) select count(*) from deleted),1::bigint,'A can delete own project');
select is((select count(*) from public.briefready_revisions),0::bigint,'Own revision cascade');
reset role;
set local role anon;
select throws_ok('select * from public.briefready_projects','42501',NULL,'Anonymous project read denied');
select throws_ok('select * from public.briefready_revisions','42501',NULL,'Anonymous archive read denied');
reset role;
select * from finish();
rollback;
