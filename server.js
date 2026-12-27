import {createServer} from 'node:http';import{readFile}from'node:fs/promises';import{extname,join,normalize}from'node:path';
import{MandateEngine,demoMandate}from'./src/policy.js';import{identityFromSeed,validatePayAddress,settlementStatus,initAnoma}from'./src/anoma.js';import{ReceiptSigner,verifyReceipt}from'./src/receipts.js';
await initAnoma();
const agent=identityFromSeed(11),alice=identityFromSeed(12),bob=identityFromSeed(13);
let mandate=demoMandate();mandate.recipients=[alice.payAddress,bob.payAddress];let engine=new MandateEngine(mandate);const signer=new ReceiptSigner();
const root=new URL('.',import.meta.url).pathname,types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const json=(res,v,s=200)=>res.writeHead(s,{'content-type':'application/json'}).end(JSON.stringify(v));
async function body(req){let s='';for await(const c of req)s+=c;return s?JSON.parse(s):{}}
export const server=createServer(async(req,res)=>{const u=new URL(req.url,'http://x');
 if(u.pathname==='/api/health')return json(res,{ok:true,backend:true,...settlementStatus(),agentPayAddress:agent.payAddress,recipients:{alice:alice.payAddress,bob:bob.payAddress},spentCents:engine.spentCents,remainingCents:engine.remainingCents});
 if(u.pathname==='/api/validate-address'&&req.method==='POST'){const b=await body(req);return json(res,validatePayAddress(b.payAddress||''));}
 if(u.pathname==='/api/authorize'&&req.method==='POST'){const b=await body(req);const entry=await engine.authorize(b);return json(res,{entry,receipt:signer.sign(engine.disclose(entry,'owner'))});}
 if(u.pathname==='/api/verify-receipt'&&req.method==='POST'){const b=await body(req);return json(res,{valid:verifyReceipt(b.receipt)});}
 if(u.pathname==='/api/reset'&&req.method==='POST'){mandate=demoMandate();mandate.recipients=[alice.payAddress,bob.payAddress];engine=new MandateEngine(mandate);return json(res,{ok:true});}
 if(u.pathname==='/api/revoke'&&req.method==='POST'){engine.revoke();return json(res,{ok:true,revoked:true});}
 let path=u.pathname==='/'?'/index.html':u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;const file=normalize(join(root,path));if(!file.startsWith(root))return res.writeHead(403).end();
 try{res.writeHead(200,{'content-type':types[extname(file)]||'text/plain'}).end(await readFile(file))}catch{res.writeHead(404).end('not found')}});
if(process.env.NODE_ENV!=='test')server.listen(process.env.PORT||4173,()=>console.log('Attack Lab backend http://localhost:'+(process.env.PORT||4173)));
