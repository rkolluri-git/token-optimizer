import {getEncoding} from 'js-tiktoken';

export const encodings = ['o200k_base', 'cl100k_base'] as const;
export const modes = ['count', 'json', 'prose', 'dedup'] as const;
export type Encoding = typeof encodings[number];
export type Mode = typeof modes[number];
export type Options = {encoding?: Encoding; mode?: Mode; budget?: number; inputPricePerMillion?: number; requests?: number; outputTokens?: number; outputPricePerMillion?: number; allowedModes?: Mode[]};
export type Report = {encoding:Encoding; mode:Mode; original:string; result:string; beforeTokens:number; afterTokens:number; tokensSaved:number; savingsPercent:number; budget?:number; withinBudget?:boolean; costs?:{currency:'USD'; requests:number; beforeInput:number; afterInput:number; output?:number; beforeTotal?:number; afterTotal?:number}; warnings:string[]; changes:string[]};
const tokenizers = new Map<Encoding, ReturnType<typeof getEncoding>>();
function count(value:string, encoding:Encoding):number {
  let tokenizer=tokenizers.get(encoding);
  if(!tokenizer){tokenizer=getEncoding(encoding);tokenizers.set(encoding,tokenizer);}
  return tokenizer.encode(value, [], []).length;
}
function validNumber(value:unknown, field:string, integer=false, positive=false):void {
  if(value!==undefined && (typeof value!=='number'||!Number.isFinite(value)||(positive?value<=0:value<0)||(integer&&!Number.isSafeInteger(value))))throw new Error(`Invalid ${field}`);
}
export function analyze(source:string, options:Options={}):Report {
  if(typeof source!=='string')throw new Error('source must be a string');
  const encoding=options.encoding??'o200k_base', mode=options.mode??'count';
  if(!encodings.includes(encoding))throw new Error('Unsupported encoding');
  if(!modes.includes(mode))throw new Error('Unsupported mode');
  if(options.allowedModes && (!Array.isArray(options.allowedModes)||!options.allowedModes.every(m=>modes.includes(m))||!options.allowedModes.includes(mode)))throw new Error('Mode is not permitted by configuration');
  validNumber(options.budget,'budget',true,true);validNumber(options.inputPricePerMillion,'inputPricePerMillion');validNumber(options.requests,'requests',true,true);validNumber(options.outputTokens,'outputTokens',true);validNumber(options.outputPricePerMillion,'outputPricePerMillion');
  if((options.outputTokens===undefined)!==(options.outputPricePerMillion===undefined))throw new Error('outputTokens and outputPricePerMillion must be provided together');
  if(options.outputTokens!==undefined && options.inputPricePerMillion===undefined)throw new Error('inputPricePerMillion is required for total cost');
  const warnings=['Token counts cover supplied text only; message framing, tools, caching and other charges are not included.'];
  const changes:string[]=[];let candidate=source;
  if(mode==='json'){
    try{JSON.parse(source);}catch{throw new Error('Compact JSON requires a single valid JSON value');}
    candidate=source.replace(/"(?:\\[\s\S]|[^"\\])*"|[ \t\r\n]+/g,part=>part.startsWith('"')?part:'');
    changes.push('Removed whitespace outside JSON strings; preserved key order, duplicate keys and numeric spellings.');
  } else if(mode==='prose'||mode==='dedup'){
    if(/^\s*(?:`{3,}|~{3,})/m.test(source)){warnings.push('Fenced content detected; prose transformations were skipped.');}
    else {candidate=source.trim().replace(/[ \t]+(?=\r?$)/gm,'').replace(/(?:\r?\n){3,}/g,'\n\n');changes.push('Cleaned outer whitespace, trailing spaces and excess blank lines.');
      if(mode==='dedup'){const seen=new Set<string>();const blocks=candidate.split(/\r?\n\r?\n/);candidate=blocks.filter(block=>{if(seen.has(block))return false;seen.add(block);return true;}).join('\n\n');warnings.push('Deduplication can change emphasis or meaning; review every change.');changes.push(`Removed ${blocks.length-seen.size} exact duplicate paragraph(s).`);}
    }
  }
  const beforeTokens=count(source,encoding), candidateTokens=count(candidate,encoding);const result=candidateTokens<beforeTokens?candidate:source;const afterTokens=result===source?beforeTokens:candidateTokens;
  if(candidate!==source && result===source){warnings.push('Candidate did not reduce token count; original retained.');changes.length=0;}
  const tokensSaved=beforeTokens-afterTokens;
  const report:Report={encoding,mode,original:source,result,beforeTokens,afterTokens,tokensSaved,savingsPercent:beforeTokens?tokensSaved*100/beforeTokens:0,warnings,changes};
  if(options.budget!==undefined){report.budget=options.budget;report.withinBudget=afterTokens<=options.budget;}
  if(options.inputPricePerMillion!==undefined){const requests=options.requests??1,rate=options.inputPricePerMillion/1e6;report.costs={currency:'USD',requests,beforeInput:beforeTokens*rate*requests,afterInput:afterTokens*rate*requests};if(options.outputTokens!==undefined&&options.outputPricePerMillion!==undefined){const output=options.outputTokens*options.outputPricePerMillion/1e6*requests;Object.assign(report.costs,{output,beforeTotal:report.costs.beforeInput+output,afterTotal:report.costs.afterInput+output});}}
  return report;
}
