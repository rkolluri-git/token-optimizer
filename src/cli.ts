#!/usr/bin/env node
import fs from 'node:fs';
import {analyze, type Options} from './engine.js';
import {loadConfig,parseOptions} from './config.js';
import {listen} from './server.js';
const help=`Token Optimizer

Usage:
  token-optimizer analyze [--file PATH] [--config PATH] [--encoding NAME] [--mode MODE]
    [--budget N] [--input-price USD] [--requests N] [--output-tokens N] [--output-price USD] [--json] [--check]
  token-optimizer serve [--port N] [--config PATH]

Without --file, analyze reads UTF-8 from standard input. --check exits 2 when over budget.
Encodings: o200k_base, cl100k_base. Modes: count, json, prose, dedup.
Prices are USD per 1 million tokens. Configuration is a JSON object; see examples/team.json.
`;
function parse(args:string[]){const values:Record<string,string>={};const flags=new Set<string>();const valueNames=new Set(['file','config','encoding','mode','budget','input-price','requests','output-tokens','output-price','port']);const flagNames=new Set(['json','check']);for(let i=0;i<args.length;i++){const arg=args[i];if(!arg.startsWith('--'))throw Error(`Unexpected argument: ${arg}`);const name=arg.slice(2);if(flagNames.has(name)){if(flags.has(name))throw Error(`Duplicate option: --${name}`);flags.add(name);continue;}if(!valueNames.has(name))throw Error(`Unknown option: --${name}`);if(values[name]!==undefined||!args[i+1]||args[i+1].startsWith('--'))throw Error(`Missing or duplicate value for --${name}`);values[name]=args[++i];}return {values,flags};}
function numberValue(value:string|undefined,name:string):number|undefined{if(value===undefined)return undefined;if(!value.trim()||!Number.isFinite(Number(value)))throw Error(`Invalid ${name}`);return Number(value);}
async function input():Promise<string>{const chunks:Buffer[]=[];let size=0;for await(const chunk of process.stdin){const data=Buffer.from(chunk);size+=data.length;if(size>1024*1024)throw Error('Input exceeds 1 MiB');chunks.push(data);}return Buffer.concat(chunks).toString('utf8');}
async function main(){const [command,...args]=process.argv.slice(2);if(!command||command==='--help'||command==='help'){console.log(help);return;}const {values,flags}=parse(args);const defaults=loadConfig(values.config);
 if(command==='serve'){if(flags.size||Object.keys(values).some(k=>!['config','port'].includes(k)))throw Error('Unsupported option for serve');listen(numberValue(values.port,'port')??8787,defaults);return;}
 if(command!=='analyze')throw Error(`Unknown command: ${command}`);if(values.port)throw Error('--port is only valid for serve');
 const overrides:Record<string,unknown>={};const mapping:Record<string,string>={encoding:'encoding',mode:'mode',budget:'budget','input-price':'inputPricePerMillion',requests:'requests','output-tokens':'outputTokens','output-price':'outputPricePerMillion'};for(const [key,target] of Object.entries(mapping)){if(values[key]!==undefined)overrides[target]=['encoding','mode'].includes(key)?values[key]:numberValue(values[key],key);}
 const options:Options={...defaults,...parseOptions(overrides),allowedModes:defaults.allowedModes};
 let source:string;if(values.file){const stat=fs.statSync(values.file);if(stat.size>1024*1024)throw Error('Input exceeds 1 MiB');source=fs.readFileSync(values.file,'utf8');}else source=await input();
 const report=analyze(source,options);if(flags.has('json'))console.log(JSON.stringify(report,null,2));else{console.log(`Encoding: ${report.encoding}\nOriginal: ${report.beforeTokens} tokens\nResult: ${report.afterTokens} tokens\nSaved: ${report.tokensSaved} (${report.savingsPercent.toFixed(1)}%)`);if(report.budget!==undefined)console.log(`Budget: ${report.budget} (${report.withinBudget?'within':'over'})`);if(report.costs)console.log(`Estimated cost (USD): ${JSON.stringify(report.costs)}`);for(const warning of report.warnings)console.error(`Warning: ${warning}`);console.log(`\nResult:\n${report.result}`);}if(flags.has('check')){if(report.budget===undefined)throw Error('--check requires a budget');if(!report.withinBudget)process.exitCode=2;}
}
main().catch((error:unknown)=>{console.error(error instanceof Error?error.message:'Unexpected error');process.exitCode=1;});
