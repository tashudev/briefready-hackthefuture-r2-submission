import {PGlite} from '@electric-sql/pglite';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=process.argv[2]??process.cwd();
const db=new PGlite(); const checks=[]; const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',PA='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',PB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const sql=(q)=>db.query(q); const check=(name,actual,expected)=>{assert.deepEqual(actual,expected,name);checks.push(name)};
const denied=async(name,q)=>{try{await sql(q);throw Error('unexpected success: '+name)}catch(e){assert.equal(e.code,'42501',String(e));checks.push(name)}};
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; GRANT USAGE ON SCHEMA auth TO authenticated,anon; GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon; INSERT INTO auth.users VALUES ('${A}'),('${B}');`);
await db.exec(readFileSync(root+'/supabase/migrations/202612280001_scope_memory.sql','utf8'));
await db.exec(`insert into briefready_projects(id,owner_id,title) values ('${PA}','${A}','A'),('${PB}','${B}','B'); insert into briefready_revisions(project_id,archive) values ('${PA}','{"case":"A"}'),('${PB}','{"case":"B"}');`);
const role=async(id)=>{await db.exec('RESET ROLE; SET ROLE authenticated');await sql(`select set_config('request.jwt.claim.sub','${id}',false)`);};
for(const [owner,project,other,otherOwner,label] of [[A,PA,PB,B,'A'],[B,PB,PA,A,'B']]){
 await role(owner);check(label+' sees own project only',(await sql('select id from briefready_projects')).rows.map(x=>x.id),[project]);check(label+' sees own revision only',(await sql('select archive from briefready_revisions')).rows.map(x=>x.archive.case),[label]);
 await denied(label+' cannot insert revision into other project',`insert into briefready_revisions(project_id,archive) values ('${other}','{}')`);
 await denied(label+' cannot create project with foreign owner',`insert into briefready_projects(owner_id,title) values ('${otherOwner}','forged')`);
 await denied(label+' cannot update own project',`update briefready_projects set title='forged' where id='${project}'`);
 await denied(label+' cannot directly delete revisions',`delete from briefready_revisions where project_id='${project}'`);
 check(label+' cannot delete foreign project',(await sql(`delete from briefready_projects where id='${other}' returning id`)).rows.length,0);
 check(label+' can append own revision',(await sql(`insert into briefready_revisions(project_id,archive) values ('${project}','{"additional":true}') returning project_id`)).rows[0].project_id,project);
}
await role(A);check('A deletes own project',(await sql(`delete from briefready_projects where id='${PA}' returning id`)).rows[0].id,PA);
await db.exec('RESET ROLE');check('cascade deletes only A revisions',(await sql('select project_id from briefready_revisions order by project_id')).rows.map(x=>x.project_id),[PB,PB]);await db.exec('SET ROLE anon');await denied('anonymous cannot list projects','select * from briefready_projects');await denied('anonymous cannot read archives','select * from briefready_revisions');
const report={passed:checks.length,checks,scope:'Actual PostgreSQL SQL/RLS via ephemeral PGlite with test-only auth.uid claim shim. No hosted Supabase Auth, network, projects or user data exercised.'};console.log(JSON.stringify(report,null,2));writeFileSync(root+'/test-results/postgres-isolation-local.json',JSON.stringify(report,null,2));await db.close();
