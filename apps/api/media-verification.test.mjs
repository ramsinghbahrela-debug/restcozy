import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifyMedia} from './media-verification.mjs';
import {prepareConcept} from './concept-import.mjs';
test('repository manifest references real verified bytes',async()=>{const result=await verifyMedia();assert.equal(result.total,21)});
test('rejects missing or tampered bytes and duplicate records',async()=>{
 const root=await mkdtemp(join(tmpdir(),'restcozy-media-'));
 try{
 const bytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(24)]);
 const entry=prepareConcept({id:1,model:'Comfort Essential',source:'test fixture',approved:true,bytes});
 await mkdir(join(root,'media/concepts'),{recursive:true});
 const manifest=join(root,'media/concepts.json');
 await writeFile(manifest,JSON.stringify([entry]));
 await assert.rejects(verifyMedia(root),/ENOENT/);
 await writeFile(join(root,entry.path),bytes);
 assert.deepEqual(await verifyMedia(root),{verified:1,total:21});
 await writeFile(manifest,JSON.stringify([entry,entry]));
 await assert.rejects(verifyMedia(root),/Duplicate/);
 await writeFile(manifest,JSON.stringify([entry]));
 await writeFile(join(root,entry.path),Buffer.concat([bytes,Buffer.from([1])]));
 await assert.rejects(verifyMedia(root),/match/);
 }finally{await rm(root,{recursive:true,force:true})}
});
