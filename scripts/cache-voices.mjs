// Paid generation runs here only. Tests and regular builds read the checked-in recordings.
import {mkdir,readFile,open,rename,unlink,writeFile,copyFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import {VOICE_ID} from '../dist/voice-lines.js';
import {hash,narration} from './narration.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=join(root,'dist');
const work=process.env.READLING_VOICE_CACHE || join(root,'scripts','.voice-cache-ana-rita');
const ledger=join(root,'scripts','voice-lock.json'), timing=join(dist,'assets/audio/blends/cues.json');
const args=process.argv.slice(2);
const verify=args.length===1 && args[0]==='--check';
if(args.length && !verify && !(args.length===2 && args[0]==='--key-file')) throw Error('Use --check or --key-file <local file>.');
const plan=narration();
const wordOf=entry=>basename(entry.path,'.mp3');
const blendOf=entry=>entry.path.replace('/words/','/blends/');
const cues=JSON.parse(await readFile(timing,'utf8'));
const previous=existsSync(ledger)?JSON.parse(await readFile(ledger,'utf8')):{};
const changed=[];
const current={};

async function audioHash(path) {
  const bytes=await readFile(join(dist,path));
  if(bytes.length<256) throw Error('Incomplete recording '+path);
  return hash(bytes);
}
async function fingerprint(entry) {
  const parts=[entry.key,await audioHash(entry.path)];
  if(entry.phones) {
    const points=cues[wordOf(entry)];
    if(points?.length!==entry.phones.length-1) return null;
    parts.push(entry.phones,await audioHash(blendOf(entry)),points);
  }
  return hash(JSON.stringify(parts));
}
for(const entry of plan) {
  let key;
  if(previous[entry.path]) {
    try { key=await fingerprint(entry); }
    catch(e) { if(e.code!=='ENOENT') throw e; }
  }
  if(key && key===previous[entry.path]) current[entry.path]=key;
  else changed.push(entry);
}
if(verify && (changed.length || Object.keys(previous).length!==plan.length)) {
  throw Error('Missing or changed narration. Check '+(changed[0]?.path || 'scripts/voice-lock.json')+' and run npm run voices to update it.');
}

let paid=0;
async function record(entry) {
  const file=join(work,'cache',entry.key+'.json');
  if(existsSync(file)) return;
  const key=args[0]==='--key-file'?(await readFile(args[1],'utf8')).trim():process.env.ELEVENLABS_API_KEY?.trim();
  if(!key) throw Error('Set ELEVENLABS_API_KEY locally or pass --key-file <path> to generate '+entry.path+'.');
  const res=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+VOICE_ID+'/with-timestamps?output_format=mp3_44100_128',{
    method:'POST',headers:{'xi-api-key':key,'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify(entry.body),signal:AbortSignal.timeout(90000)
  });
  if(!res.ok) throw Error('ElevenLabs returned '+res.status+' for '+entry.path);
  const {audio_base64,alignment}=await res.json();
  if(!audio_base64 || audio_base64.length<350) throw Error('Invalid MP3 for '+entry.path);
  await writeFile(file+'.tmp',JSON.stringify({audio_base64,alignment,id:VOICE_ID,body:entry.body}));
  await rename(file+'.tmp',file);
  paid++;
}

if(!verify && (changed.length || Object.keys(previous).length!==plan.length)) {
  await mkdir(join(work,'cache'),{recursive:true});
  const lock=join(work,'voices.lock');
  const handle=await open(lock,'wx');
  try {
    if(changed.length) {
      // Check the mixer dependencies before paying for any new takes.
      const python=process.env.PYTHON || 'python';
      const options={stdio:'inherit',windowsHide:true};
      execFileSync(python,['-c','import av, numpy, pocketsphinx'],options);
      for(const entry of changed) await record(entry);
      await writeFile(join(work,'plan.json'),JSON.stringify(changed));
      execFileSync(python,[join(root,'scripts','mix-narration.py'),work],options);
      const mixed=join(work,'mixed');
      const times=JSON.parse(await readFile(join(mixed,'cues.json'),'utf8'));
      for(const entry of changed) {
        const paths=[entry.path];
        if(entry.phones) {
          const word=wordOf(entry);
          if(times[word]?.length!==entry.phones.length-1) throw Error('Check blend cues for '+entry.path);
          cues[word]=times[word];
          paths.push(blendOf(entry));
        }
        for(const path of paths) {
          await mkdir(dirname(join(dist,path)),{recursive:true});
          await copyFile(join(mixed,path),join(dist,path));
        }
        current[entry.path]=await fingerprint(entry);
      }
      await writeFile(timing,JSON.stringify(cues,null,2)+'\n');
    }
    const ordered=Object.fromEntries(plan.map(p=>[p.path,current[p.path]]));
    await writeFile(ledger,JSON.stringify(ordered,null,2)+'\n');
  } finally {await handle.close();await unlink(lock);}
}
console.log(`${plan.length} narration clips and ${plan.filter(p=>p.phones).length} blends ready. ${paid} new requests.`);
