'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { getPool, hashPassword } = require('../server/db.cjs');
(async()=>{
  const schema = fs.readFileSync(path.join(__dirname,'..','database','schema.sql'),'utf8');
  const accounts = [...schema.matchAll(/SELECT '([a-z]+)' AS username, '[^']+' AS name, '(?:Administrator|Student)' AS role, '(scrypt\$[a-f0-9]{32}\$[a-f0-9]{128})'/g)];
  const required = ['admin','princes','christian','matteo','alex'];
  if(accounts.length!==required.length||required.some(u=>!accounts.some(a=>a[1]===u))) throw Error('Original seed accounts not found.');
  const pool = getPool();
  try {
    const db = await pool.getConnection();
    try {
      await db.beginTransaction();
      for (const [,username,oldHash] of accounts) {
        const password=process.env['SKILLSWAP_'+username.toUpperCase()+'_PASSWORD'];
        if (!password || password.length<24 || password.length>128 || password==='swap123') throw Error('Private password required for '+username);
        const [rows] = await db.execute('SELECT password FROM users WHERE username=? FOR UPDATE',[username]);
        if(rows.length && rows[0].password===oldHash){
          await db.execute('UPDATE users SET password=?,session_version=session_version+1 WHERE username=? AND password=?',[await hashPassword(password),username,oldHash]);
        }
      }
      await db.commit();
      console.log('SkillSwap database ready. Original demo passwords replaced when necessary.');
    } catch(e) {
      await db.rollback();
      throw e;
    } finally {db.release();}
  } finally {await pool.end();}
})().catch(e=>{console.error('Database preparation failed:',e.code||e.message);process.exitCode=1;});
