import http from 'node:http';
import {analyze, type Options} from './engine.js';
import {parseOptions} from './config.js';
const MAX_BYTES=1024*1024;
export function createServer(defaults:Options={}){return http.createServer((req,res)=>{
 res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
 const reply=(status:number,body:unknown)=>{res.writeHead(status);res.end(JSON.stringify(body));};
 if(req.method==='GET'&&req.url==='/health'){reply(200,{status:'ok'});return;}
 if(req.method!=='POST'||req.url!=='/analyze'){reply(404,{error:'Not found'});return;}
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']??'')){reply(415,{error:'Content-Type must be application/json'});return;}
 // Reject browser cross-origin requests; this local endpoint has no authentication.
 if(req.headers.origin){reply(403,{error:'Browser origin requests are not accepted'});return;}
 let size=0;const chunks:Buffer[]=[];let tooLarge=false;
 req.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>MAX_BYTES){tooLarge=true;chunks.length=0;}else if(!tooLarge)chunks.push(chunk);});
 req.on('end',()=>{if(tooLarge){reply(413,{error:'Request exceeds 1 MiB'});return;}try{const body:unknown=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Expected an object');const data=body as Record<string,unknown>;if(Object.keys(data).some(k=>!['source','options'].includes(k)))throw Error('Unknown request field');if(typeof data.source!=='string')throw Error('source must be a string');const options=data.options===undefined?{}:parseOptions(data.options);if(options.allowedModes!==undefined)throw Error('allowedModes is controlled by server configuration');reply(200,analyze(data.source,{...defaults,...options,allowedModes:defaults.allowedModes}));}catch(error){reply(400,{error:error instanceof Error?error.message:'Invalid request'});}});
});}
export function listen(port:number,defaults:Options={}):void {if(!Number.isSafeInteger(port)||port<1||port>65535)throw Error('Invalid port');createServer(defaults).listen(port,'127.0.0.1',()=>console.error(`Token Optimizer listening on 127.0.0.1:${port}`));}
