// Optional server-side Supabase adapter. No service-role credential, no automatic sync.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const configFor=env=>{
 try{const u=new URL(env.SUPABASE_URL||'');const key=env.SUPABASE_PUBLISHABLE_KEY||'';
 if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||u.pathname!=='/'||u.username||u.password||u.search||u.hash||!key.startsWith('sb_publishable_'))return null;
 return {url:u.origin,key};}catch{return null;}
};
const bounded=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n;
export async function memoryOperation({body,token,config,fetcher=fetch}){
 if(!body||typeof body!=='object'||Array.isArray(body))return {code:400,data:{error:'Invalid request'}};
 if(body.action==='status')return {code:200,data:{configured:!!config,storage:'optional account-scoped Supabase; local-first by default'}};
 if(!config)return {code:503,data:{error:'Cloud memory is not configured. Local scope is unchanged.'}};
 let path,method='GET',payload,auth=token;
 if(body.action==='login'){
  if(!bounded(body.email,254)||!bounded(body.password,512))return {code:400,data:{error:'Email and password required'}};
  path='/auth/v1/token?grant_type=password';method='POST';payload={email:body.email,password:body.password};auth=null;
 }else{
  if(!bounded(token,8192))return {code:401,data:{error:'Sign in before using cloud memory'}};
  if(body.action==='list'){path='/rest/v1/briefready_projects?select=id,title,created_at&order=created_at.desc&limit=100'}
  else if(body.action==='create'){if(!bounded(body.title?.trim(),120))return {code:400,data:{error:'Project title required'}};path='/rest/v1/briefready_projects?select=id,title,created_at';method='POST';payload={title:body.title.trim()}}
  else if(!UUID.test(body.projectId||''))return {code:400,data:{error:'Invalid project ID'}};
  else if(body.action==='save'){
   if(body.consent!==true||!body.archive||typeof body.archive!=='object'||Array.isArray(body.archive)||body.archive.format!=='briefready-scope-archive-v1'||JSON.stringify(body.archive).length>750000)return {code:400,data:{error:'Explicit save consent and a bounded archive required'}};
   path='/rest/v1/briefready_revisions?select=id,project_id,created_at';method='POST';payload={project_id:body.projectId,archive:body.archive};
  }else if(body.action==='revisions'){path='/rest/v1/briefready_revisions?select=id,project_id,created_at&project_id=eq.'+body.projectId+'&order=created_at.desc&limit=100'}
  else if(body.action==='delete'){if(body.confirm!==true)return {code:400,data:{error:'Explicit project deletion confirmation required'}};path='/rest/v1/briefready_projects?id=eq.'+body.projectId+'&select=id';method='DELETE'}
  else return {code:400,data:{error:'Unknown action'}};
 }
 try{
  const response=await fetcher(config.url+path,{method,headers:{apikey:config.key,'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{}),...(method!=='GET'?{Prefer:'return=representation'}:{})},...(payload?{body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!response.ok)return {code:response.status===401||response.status===403?response.status:502,data:{error:'Cloud operation rejected; local scope unchanged.'}};
  const data=await response.json();
  if(body.action==='login'){
   if(!bounded(data.access_token,8192))return {code:502,data:{error:'Auth response missing access token'}};
   return {code:200,data:{accessToken:data.access_token,expiresIn:data.expires_in}};
  }
  if(!Array.isArray(data))return {code:502,data:{error:'Unexpected storage response'}};
  if((body.action==='create'||body.action==='save'||body.action==='delete')&&data.length!==1)return {code:409,data:{error:'No matching authorized record changed'}};
  return {code:200,data:{rows:data}};
 }catch{return {code:503,data:{error:'Cloud memory temporarily unavailable. Local scope unchanged.'}}}
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');if(req.method!=='POST'){res.status(405).json({error:'POST required'});return}
 let body=req.body;try{if(typeof body==='string')body=JSON.parse(body);if(JSON.stringify(body??{}).length>850000)throw Error()}catch{res.status(400).json({error:'Invalid or oversized request'});return}
 const token=typeof req.headers.authorization==='string'&&req.headers.authorization.startsWith('Bearer ')?req.headers.authorization.slice(7):null;
 const r=await memoryOperation({body,token,config:configFor(process.env)});res.status(r.code).json(r.data);
}
