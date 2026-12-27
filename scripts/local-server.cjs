'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
if(fs.existsSync('.env'))process.loadEnvFile('.env');
const core=require('../server/api-core.cjs');
const root=path.resolve(__dirname,'../public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const send=(res,status,content,type='application/json; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(content)};
http.createServer(async (req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/.netlify/functions/api'){
   if(req.method!=='POST')return send(res,405,JSON.stringify({error:'POST required.'}));
   let length=0,chunks=[];
   for await(const chunk of req){length+=chunk.length;if(length>1000000){return send(res,413,JSON.stringify({error:'Request too large.'}));}chunks.push(chunk);}
   const result=await core.handler({httpMethod:'POST',headers:req.headers,body:Buffer.concat(chunks).toString('utf8'),ip:req.socket.remoteAddress||'local'});
   res.writeHead(result.statusCode,result.headers);return res.end(result.body);
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'Method not allowed.','text/plain');
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep)||!types[path.extname(file)]||!fs.existsSync(file)||!fs.statSync(file).isFile())return send(res,404,'Not found.','text/plain');
  send(res,200,req.method==='HEAD'?'':fs.readFileSync(file),types[path.extname(file)]);
 }catch(e){if(!res.headersSent)send(res,500,JSON.stringify({error:'Local server error.'}));else res.end();}
}).listen(Number(process.env.PORT||8888),process.env.SKILLSWAP_LAN==='1'?'0.0.0.0':'127.0.0.1',()=>{
 const port=process.env.PORT||8888;console.log('SkillSwap on this computer: http://127.0.0.1:'+port);
 if(process.env.SKILLSWAP_LAN==='1'){console.log('Other devices on your private Wi-Fi:');for(const group of Object.values(os.networkInterfaces()))for(const a of group||[])if(a.family==='IPv4'&&!a.internal)console.log('  http://'+a.address+':'+port);console.log('Keep this window and XAMPP running. Do not forward this port to the internet.');}
});
