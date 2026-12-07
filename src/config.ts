import fs from 'node:fs';
import {encodings,modes,type Options,type Mode,type Encoding} from './engine.js';
const keys=new Set(['encoding','mode','budget','inputPricePerMillion','requests','outputTokens','outputPricePerMillion','allowedModes']);
export function parseOptions(value:unknown):Options {
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Configuration must be an object');
 const obj=value as Record<string,unknown>;
 for(const key of Object.keys(obj))if(!keys.has(key))throw Error(`Unknown option: ${key}`);
 if(obj.encoding!==undefined&&(typeof obj.encoding!=='string'||!encodings.includes(obj.encoding as Encoding)))throw Error('Unsupported encoding');
 if(obj.mode!==undefined&&(typeof obj.mode!=='string'||!modes.includes(obj.mode as Mode)))throw Error('Unsupported mode');
 if(obj.allowedModes!==undefined&&(!Array.isArray(obj.allowedModes)||!obj.allowedModes.every(x=>typeof x==='string'&&modes.includes(x as Mode))))throw Error('Invalid allowedModes');
 for(const k of ['budget','inputPricePerMillion','requests','outputTokens','outputPricePerMillion'])if(obj[k]!==undefined&&typeof obj[k]!=='number')throw Error(`Invalid ${k}`);
 return obj as Options;
}
export function loadConfig(file?:string):Options {return file?parseOptions(JSON.parse(fs.readFileSync(file,'utf8'))):{};}
