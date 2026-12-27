'use strict';
const {getPool,hashPassword,verifyPassword,makeToken,readToken,hashKey}=require('./db.cjs');
const ok=(data,statusCode=200)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'},body:JSON.stringify(data)});
class ClientError extends Error{constructor(message,status=400){super(message);this.status=status}}
const fail=(m,s)=>{throw new ClientError(m,s)};
const guard=x=>{if(!x)fail('You do not have permission to do that.',403)};
const normal=v=>String(v??'').trim().toLowerCase();
function text(v,label,max=60,optional=false){let s=typeof v==='string'?v.trim():'';if(!s&&!optional)fail(label+' is required.');if(s.length>max)fail(label+' must be at most '+max+' characters.');return s}
function username(v){const id=normal(v);if(!/^[a-z0-9_]{2,20}$/.test(id))fail('Use 2–20 letters, numbers or underscores for the username.');return id}
function password(v){if(typeof v!=='string'||v.length<6||v.length>128)fail('Password must be 6–128 characters.');return v}
function id(v){const n=Number(v);if(!Number.isSafeInteger(n)||n<=0)fail('Invalid record ID.');return n}
const clean=u=>({username:u.username,name:u.name,role:u.role,status:u.status});
const asIso=v=>typeof v==='string'?v.replace(' ','T')+(v.endsWith('Z')?'':'Z'):new Date(v).toISOString();
const rows=async(db,sql,args=[]) => (await db.execute(sql,args))[0];
const one=async(db,sql,args=[]) => (await rows(db,sql,args))[0];
async function tx(pool,fn){const db=await pool.getConnection();try{await db.beginTransaction();const result=await fn(db);await db.commit();return result}catch(e){await db.rollback();throw e}finally{db.release()}}
const log=(db,u,action)=>rows(db,'INSERT INTO logs(who,action) VALUES (?,?)',[u.username,action]);
const exView=x=>({id:x.id,skill_id:x.skill_id,skill:x.skill,requester:x.requester,provider:x.provider,status:x.status,date:asIso(x.scheduled_at),place:x.place,message:x.message,created_at:asIso(x.created_at)});
const revView=x=>({id:x.id,exchange_id:x.exchange_id,skill:x.skill,from:x.reviewer,to:x.recipient,score:x.score,comment:x.comment,at:asIso(x.at)});
exports.handler=async event=>{
 if(event.httpMethod!=='POST')return ok({error:'POST required.'},405);
 try{
  const {action,p={}}=JSON.parse(event.body||'{}');
  if(!p||typeof p!=='object'||Array.isArray(p))fail('Invalid request.');
  const pool=getPool();
  if(action==='login'){
   const uid=username(p.username),pass=typeof p.password==='string'?p.password:'';
   if(!pass||pass.length>128)fail('Check your login details or contact your administrator.',401);
   const key=hashKey((event.ip||'unknown')+'|'+uid);
   const attempt=await tx(pool,async db=>{
    await rows(db,`INSERT INTO login_attempts(attempt_key,attempts) VALUES (?,1)
    ON DUPLICATE KEY UPDATE attempts=IF(window_started < NOW()-INTERVAL 5 MINUTE,1,attempts+1),
    window_started=IF(window_started < NOW()-INTERVAL 5 MINUTE,NOW(),window_started)`,[key]);
    return one(db,'SELECT attempts FROM login_attempts WHERE attempt_key=?',[key]);
   });
   if(attempt.attempts>8)fail('Too many login attempts. Please wait five minutes.',429);
   const u=await one(pool,'SELECT * FROM users WHERE username=?',[uid]);
   if(!u||u.status!=='Active'||!['Administrator','Student'].includes(u.role)||!await verifyPassword(pass,u.password))fail('Check your login details or contact your administrator.',401);
   await rows(pool,'DELETE FROM login_attempts WHERE attempt_key=?',[key]);
   await log(pool,u,'Logged in');return ok({token:makeToken(u),user:clean(u)});
  }
  const session=readToken((event.headers?.authorization||event.headers?.Authorization||'').replace(/^Bearer /,''));
  if(!session)fail('Your session has ended. Please log in again.',401);
  const u=await one(pool,'SELECT user_id,username,name,role,status,session_version FROM users WHERE user_id=?',[session.id]);
  if(!u||u.status!=='Active'||u.session_version!==session.version)fail('Your session has ended. Please log in again.',401);
  const admin=u.role==='Administrator',student=u.role==='Student';guard(admin||student);
  const me=u.username,related=x=>x.requester===me||x.provider===me;
  if(action==='snapshot'){
   const [users,categories,skills,exchanges,reviews,logs]=await Promise.all([
    rows(pool,'SELECT username,name,role,status FROM users'+(admin?'':" WHERE (role='Student' AND status='Active') OR username=?")+' ORDER BY name',admin?[]:[me]),
    rows(pool,'SELECT id,name FROM categories WHERE removed=0 ORDER BY id'),
    rows(pool,'SELECT s.id,s.owner,s.title,s.category,s.description FROM skills s JOIN users u2 ON u2.username=s.owner WHERE s.removed=0'+(admin?'':" AND (s.owner=? OR u2.status='Active')")+' ORDER BY s.id DESC',admin?[]:[me]),
    rows(pool,'SELECT * FROM exchanges'+(admin?'':' WHERE requester=? OR provider=?')+' ORDER BY id DESC',admin?[]:[me,me]),
    rows(pool,'SELECT * FROM reviews'+(admin?'':' WHERE reviewer=? OR recipient=?')+' ORDER BY id DESC',admin?[]:[me,me]),
    admin?rows(pool,'SELECT id,who,action,at FROM logs ORDER BY id DESC LIMIT 1000'):[]
   ]);
   return ok({user:clean(u),users,categories,skills,exchanges:exchanges.map(exView),reviews:reviews.map(revView),logs:logs.map(l=>({...l,at:asIso(l.at)}))});
  }
  const result=await tx(pool,async db=>{
   // Re-check permissions within each write transaction; a reset/disable revokes stale sessions.
   const current=await one(db,'SELECT * FROM users WHERE user_id=? FOR UPDATE',[u.user_id]);
   if(!current||current.status!=='Active'||current.session_version!==session.version)fail('Your session has ended. Please log in again.',401);
   let out={ok:true};
   if(action==='student.create'){
    guard(admin);const uid=username(p.username),name=text(p.name,'Student name');
    await rows(db,'INSERT INTO users(username,name,role,status,password) VALUES (?,?,?,?,?)',[uid,name,'Student','Active',await hashPassword(password(p.password))]);out.username=uid;await log(db,u,'Added student '+uid);
   }else if(['student.edit','student.status','student.password'].includes(action)){
    guard(admin);const t=await one(db,'SELECT * FROM users WHERE username=? FOR UPDATE',[username(p.username)]);if(!t||t.role!=='Student')fail('Student account not found.',404);
    if(action==='student.edit'){await rows(db,'UPDATE users SET name=? WHERE user_id=?',[text(p.name,'Student name'),t.user_id]);await log(db,u,'Updated student '+t.username);}
    else if(action==='student.status'){if(!['Active','Disabled'].includes(p.status))fail('Invalid account status.');await rows(db,'UPDATE users SET status=?,session_version=session_version+1 WHERE user_id=?',[p.status,t.user_id]);await log(db,u,p.status+' student '+t.username);}
    else{await rows(db,'UPDATE users SET password=?,session_version=session_version+1 WHERE user_id=?',[await hashPassword(password(p.password)),t.user_id]);await log(db,u,'Reset password for '+t.username);}
   }else if(action==='profile.name'){
    await rows(db,'UPDATE users SET name=? WHERE user_id=?',[text(p.name,'Display name'),u.user_id]);await log(db,u,'Updated display name');
   }else if(action==='profile.password'){
    if(typeof p.current_password!=='string'||p.current_password.length>128||!await verifyPassword(p.current_password,current.password))fail('Current password is incorrect.');
    if(p.password!==p.confirm_password)fail('The new passwords do not match.');
    await rows(db,'UPDATE users SET password=?,session_version=session_version+1 WHERE user_id=?',[await hashPassword(password(p.password)),u.user_id]);out.token=makeToken({...current,session_version:current.session_version+1});await log(db,u,'Changed password');
   }else if(action==='category.create'){
    guard(admin);const name=text(p.name,'Category');const existing=await one(db,'SELECT * FROM categories WHERE name=? FOR UPDATE',[name]);
    if(existing&&!existing.removed)fail('This category already exists.');
    if(existing)await rows(db,'UPDATE categories SET removed=0,name=? WHERE id=?',[name,existing.id]);else await rows(db,'INSERT INTO categories(name) VALUES (?)',[name]);
    await log(db,u,'Added category '+name);
   }else if(action==='category.remove'){
    guard(admin);const c=await one(db,'SELECT * FROM categories WHERE id=? AND removed=0 FOR UPDATE',[id(p.id)]);if(!c)fail('Category not found.');
    if(await one(db,'SELECT id FROM skills WHERE category=? AND removed=0 LIMIT 1',[c.id]))fail('Remove or move the skills in this category first.');
    await rows(db,'UPDATE categories SET removed=1 WHERE id=?',[c.id]);await log(db,u,'Removed category '+c.name);
   }else if(action==='skill.create'||action==='skill.edit'){
    const title=text(p.title,'Skill name'),description=text(p.description,'Description',500,true),category=id(p.category);
    const c=await one(db,'SELECT id FROM categories WHERE id=? AND removed=0 FOR UPDATE',[category]);if(!c)fail('Choose an existing category.');
    if(action==='skill.create'){guard(student);const r=await rows(db,'INSERT INTO skills(owner,title,category,description) VALUES (?,?,?,?)',[me,title,category,description]);out.id=r.insertId;await log(db,u,'Posted '+title);}
    else{const s=await one(db,'SELECT * FROM skills WHERE id=? AND removed=0 FOR UPDATE',[id(p.id)]);if(!s)fail('Skill not found.');guard(admin||s.owner===me);await rows(db,'UPDATE skills SET title=?,category=?,description=? WHERE id=?',[title,category,description,s.id]);out.id=s.id;await log(db,u,'Updated skill '+title);}
   }else if(action==='skill.remove'){
    const s=await one(db,'SELECT * FROM skills WHERE id=? AND removed=0 FOR UPDATE',[id(p.id)]);if(!s)fail('Skill not found.');
    guard(admin||s.owner===me);await rows(db,'UPDATE skills SET removed=1 WHERE id=?',[s.id]);await log(db,u,'Removed skill '+s.title);
   }else if(action==='exchange.create'){
    guard(student);const s=await one(db,'SELECT * FROM skills WHERE id=? AND removed=0 FOR UPDATE',[id(p.skill_id)]);
    if(!s||s.owner===me||!(await one(db,"SELECT username FROM users WHERE username=? AND status='Active' AND role='Student'",[s.owner])))fail('That skill is not available to request.');
    const time=new Date(String(p.date??''));if(!Number.isFinite(time.getTime())||time<=new Date())fail('Choose a valid future date and time.');
    if(await one(db,"SELECT id FROM exchanges WHERE skill_id=? AND requester=? AND status IN ('Pending','Accepted') LIMIT 1",[s.id,me]))fail('You already have an active request for this skill.');
    const r=await rows(db,'INSERT INTO exchanges(skill_id,skill,requester,provider,status,scheduled_at,place,message) VALUES (?,?,?,?,?,?,?,?)',[s.id,s.title,me,s.owner,'Pending',time.toISOString().slice(0,19).replace('T',' '),text(p.place,'Meeting place',100),text(p.message,'Message',400,true)]);out.id=r.insertId;await log(db,u,'Requested '+s.title);
   }else if(action==='exchange.status'){
    const x=await one(db,'SELECT * FROM exchanges WHERE id=? FOR UPDATE',[id(p.id)]);if(!x)fail('Exchange not found.',404);guard(admin||related(x));
    const t=p.status,pending=x.status==='Pending',active=x.status==='Accepted';
    if(t==='Accepted'||t==='Declined'){guard(student&&pending&&x.provider===me);if(t==='Accepted'&&new Date(asIso(x.scheduled_at))<=new Date())fail('The proposed session time has passed. Ask the requester for a new request.');}
    else if(t==='Completed')guard(student&&active&&related(x));
    else if(t==='Cancelled')guard((pending||active)&&(admin||related(x)));
    else fail('Invalid exchange status.');
    await rows(db,'UPDATE exchanges SET status=? WHERE id=?',[t,x.id]);await log(db,u,t+' exchange: '+x.skill);
   }else if(action==='review.create'){
    guard(student);const x=await one(db,'SELECT * FROM exchanges WHERE id=? FOR UPDATE',[id(p.id)]);if(!x||!related(x)||x.status!=='Completed')fail('Complete the exchange before rating it.');
    if(await one(db,'SELECT id FROM reviews WHERE exchange_id=? AND reviewer=?',[x.id,me]))fail('You have already rated this exchange.');
    const score=Number(p.score);if(!Number.isInteger(score)||score<1||score>5)fail('Choose a rating from 1 to 5.');
    await rows(db,'INSERT INTO reviews(exchange_id,skill,reviewer,recipient,score,comment) VALUES (?,?,?,?,?,?)',[x.id,x.skill,me,x.requester===me?x.provider:x.requester,score,text(p.comment,'Feedback',500)]);await log(db,u,'Rated '+x.skill);
   }else if(action==='logout')await log(db,u,'Logged out');
   else fail('Unknown operation.',404);
   return out;
  });return ok(result);
 }catch(e){
  if(e instanceof ClientError)return ok({error:e.message},e.status);
  if(e.code==='ER_DUP_ENTRY')return ok({error:'That username, category or rating already exists.'},409);
  if(e instanceof SyntaxError)return ok({error:'Invalid request.'},400);
  if(e.code==='ER_LOCK_DEADLOCK'||e.code==='ER_LOCK_WAIT_TIMEOUT')return ok({error:'Another update is in progress. Please try again.'},409);
  console.error('SkillSwap API error:',e.code||e.name);
  return ok({error:'MySQL database connection unavailable. Check that MySQL is running and the server connection settings are correct.'},500);
 }
};
