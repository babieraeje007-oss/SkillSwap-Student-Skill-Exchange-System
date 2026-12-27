'use strict';
const fs=require('node:fs'),path=require('node:path');
if(fs.existsSync('.env'))process.loadEnvFile('.env');
const {getPool}=require('../server/db.cjs');
(async()=>{
 const pool=getPool();
 try{
   const [tables]=await pool.query("SELECT TABLE_NAME AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()");
   if(tables.length){
     throw Error('For safety, use a NEW empty database. Existing tables were not modified.');
   }
   const sql=fs.readFileSync(path.join(__dirname,'../database/schema.sql'),'utf8')
     .split('\n').filter(line=>!line.trim().startsWith('--')).join('\n');
   for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await pool.query(statement);
   console.log('MySQL schema initialized. Start the site and sign in as one of the original sample accounts.');
 }finally{await pool.end()}
})().catch(e=>{console.error(e.code||e.message);process.exitCode=1});
