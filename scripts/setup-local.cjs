'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const mysql=require('mysql2/promise');
const location=path.join(__dirname,'..','.env');
const makeHex=(n)=>crypto.randomBytes(n).toString('hex');
(async()=>{
 if(fs.existsSync(location)){
   console.log('Existing .env found. No database or credentials changed. Starting with your existing configuration.');
   return;
 }
 const database='skillswap_web';
 const con=await mysql.createConnection({host:'127.0.0.1',port:3306,user:'root',password:process.env.MYSQL_SETUP_ROOT_PASSWORD||'',connectTimeout:5000});
 try{
  const [found]=await con.execute('SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[database]);
  if(found.length)throw Error('Database skillswap_web already exists. No changes made. Follow the existing database instructions in README.txt.');
  const username='ssweb_'+makeHex(5),pass=makeHex(24);
  await con.query('CREATE DATABASE `'+database+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci');
  await con.query('USE `'+database+'`');
  const source=fs.readFileSync(path.join(__dirname,'../database/schema.sql'),'utf8').split('\n').filter(l=>!l.trim().startsWith('--')).join('\n');
  for(const stmt of source.split(';').map(s=>s.trim()).filter(Boolean))await con.query(stmt);
  for(const localHost of ['localhost','127.0.0.1']){
    await con.query('CREATE USER ?@? IDENTIFIED BY ?',[username,localHost,pass]);
    await con.query('GRANT SELECT, INSERT, UPDATE, DELETE ON `'+database+'`.* TO ?@?',[username,localHost]);
  }
  const env='MYSQL_HOST=127.0.0.1\nMYSQL_PORT=3306\nMYSQL_DATABASE='+database+'\nMYSQL_USER='+username+'\nMYSQL_PASSWORD='+pass+'\nMYSQL_SSL=false\nSESSION_SECRET='+makeHex(32)+'\n';
  fs.writeFileSync(location,env,{flag:'wx',mode:0o600});
  console.log('Local MySQL database, five initial accounts and configuration created.');
 }finally{await con.end()}
})().catch(e=>{console.error('Local setup failed:',e.code||e.message);console.error('Start MySQL in XAMPP, and check the README.txt if your root account has a password or database already exists.');process.exitCode=1});
