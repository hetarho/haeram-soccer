// Usage: node measure.mjs  (run from repo root; needs GUSTA_NODE/GUSTA_BIN env)
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const [node,bin]=[process.env.GUSTA_NODE,process.env.GUSTA_BIN];
const tasks=fs.readdirSync('spec/tasks').filter(f=>/^T\d+\..*\.md$/.test(f));
const rows=[];
for(const f of tasks){
  const id=f.split('.')[0];
  const txt=fs.readFileSync('spec/tasks/'+f,'utf8');
  if(!/\|\s*st:todo|^> st:todo/m.test(txt)&&!/> st:todo/.test(txt)) continue;
  const raw=execFileSync(node,[bin,'vibe','brief',id,'--json'],{maxBuffer:1<<28}).toString();
  const j=JSON.parse(raw);
  const have=new Set(j.decisions.map(d=>d.id));
  const body=txt.split('## acceptance')[0]+(txt.split('## impl notes')[1]||'').split('## result')[0];
  const named=[...new Set(body.match(/\b[A-Z]{3,6}-\d+\b/g)||[])];
  const missing=named.filter(x=>!have.has(x));
  rows.push({id,bytes:Buffer.byteLength(raw),briefChars:j.size.chars,complete:j.complete,decisions:j.decisions.length,named,missing});
}
fs.writeFileSync(new URL('./results.json',import.meta.url),JSON.stringify(rows,null,1));
for(const r of rows)console.log(r.id,r.bytes,r.briefChars,r.complete?'complete:yes':'complete:no',r.decisions,'missing:',r.missing.join(',')||'-');
