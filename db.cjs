const mysql=require('mysql2/promise');
const crypto=require('node:crypto');
const {promisify}=require('node:util');
const scrypt=promisify(crypto.scrypt);
let pool;
const env=key=>globalThis.Netlify?.env?.get(key)||process.env[key];
function getPool(){
  if(pool)return pool;
  const raw=env('MYSQL_URL');
  let config;
  if(raw){
    const url=new URL(raw);if(!['mysql:','mysql2:'].includes(url.protocol))throw new Error('Invalid MYSQL_URL.');
    config={host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:decodeURIComponent(url.pathname.slice(1))};
  }else{
    config={host:env('MYSQL_HOST'),port:Number(env('MYSQL_PORT')||3306),user:env('MYSQL_USER'),password:env('MYSQL_PASSWORD')||'',database:env('MYSQL_DATABASE')};
  }
  if(!config.host||!config.user||!config.database)throw new Error('Set the MySQL connection variables.');
  // A separate MySQL container is local to the isolated Compose backend network.
  const local=['localhost','127.0.0.1','::1'].includes(config.host)||(env('SKILLSWAP_DOCKER')==='1'&&config.host==='db');
  if(env('MYSQL_SSL')==='false'&&!local)throw new Error('TLS is required for remote MySQL.');
  const ssl=env('MYSQL_SSL')==='false'&&local?undefined:{rejectUnauthorized:true,...(env('MYSQL_CA')?{ca:env('MYSQL_CA').replace(/\\n/g,'\n')}:{})};
  pool=mysql.createPool({...config,ssl,connectionLimit:4,connectTimeout:8000,dateStrings:true,timezone:'Z',charset:'utf8mb4'});
  pool.on("connection",conn=>conn.query("SET time_zone = '+00:00'"));
  return pool;
}
async function hashPassword(p){const salt=crypto.randomBytes(16).toString('hex');return 'scrypt$'+salt+'$'+(await scrypt(p,salt,64)).toString('hex')}
async function verifyPassword(p,h){const [scheme,salt,hash]=String(h||'').split('$');if(scheme!=='scrypt'||!/^[a-f0-9]{32}$/.test(salt)||!/^[a-f0-9]{128}$/.test(hash))return false;return crypto.timingSafeEqual(await scrypt(p,salt,64),Buffer.from(hash,'hex'))}
function secret(){const s=env('SESSION_SECRET');if(!s||s.length<32||s.startsWith('replace_with_'))throw new Error('SESSION_SECRET must be at least 32 characters.');return s}
function makeToken(u){const body=Buffer.from(JSON.stringify({id:u.user_id,version:u.session_version,exp:Math.floor(Date.now()/1000)+3600*8,nonce:crypto.randomBytes(8).toString('hex')})).toString('base64url');return body+'.'+crypto.createHmac('sha256',secret()).update(body).digest('base64url')}
function readToken(token){try{const [body,sig,...rest]=token.split('.');if(!body||!sig||rest.length)return null;const expected=crypto.createHmac('sha256',secret()).update(body).digest(),actual=Buffer.from(sig,'base64url');if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return null;const p=JSON.parse(Buffer.from(body,'base64url'));return p.exp>Date.now()/1000&&Number.isInteger(p.id)&&Number.isInteger(p.version)?p:null}catch{return null}}
function equal(a,b){const digest=s=>crypto.createHash('sha256').update(String(s)).digest();return crypto.timingSafeEqual(digest(a),digest(b))}
function hashKey(s){return crypto.createHash('sha256').update(String(s)).digest('hex')}
module.exports={getPool,hashPassword,verifyPassword,makeToken,readToken,env,equal,hashKey};
