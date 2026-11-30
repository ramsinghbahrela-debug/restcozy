import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {modelNames,prepareConcept} from './concept-import.mjs';
// Deployment gate: every manifest record must correspond to actual approved bytes.
export async function verifyMedia(root=process.cwd()){
 const entries=JSON.parse(await readFile(resolve(root,'media/concepts.json'),'utf8'));
 if(!Array.isArray(entries))throw Error('Invalid media manifest');
 const ids=new Set(),hashes=new Set();
 for(const e of entries){
  if(!e||!Number.isInteger(e.id)||modelNames[e.id-1]!==e.model||e.approved!==true||e.illustrative!==true||e.sourceKind!=='ai_concept'||typeof e.sha256!=='string'||!/^[a-f0-9]{64}$/.test(e.sha256))throw Error('Invalid concept record');
  if(ids.has(e.id)||hashes.has(e.sha256))throw Error('Duplicate concept record');
  if(!['png','webp','jpg'].some(ext=>e.path==='media/concepts/'+e.id+'-'+e.sha256+'.'+ext))throw Error('Unsafe concept path');
  const bytes=await readFile(resolve(root,e.path));
  const actual=prepareConcept({id:e.id,model:e.model,source:e.source,approved:e.approved,bytes});
  if(actual.path!==e.path||createHash('sha256').update(bytes).digest('hex')!==e.sha256)throw Error('Concept bytes do not match manifest');
  ids.add(e.id);hashes.add(e.sha256);
 }
 return {verified:ids.size,total:modelNames.length};
}
