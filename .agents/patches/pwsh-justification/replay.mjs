import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
const here=path.dirname(fileURLToPath(import.meta.url))
if (!process.argv[2]) throw Error('Usage: node replay.mjs <prepared scratch directory>')
const root=path.resolve(process.argv[2])
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
const sandbox=read('original/sandbox.js')
function between(s,a,b){const start=s.indexOf(a),end=s.indexOf(b,start);assert(start>=0&&end>start);return s.slice(start,end)}
const shared=between(sandbox,'const WIDER_MODES =','/**\n* The model-facing denial marker')
function build(version){
 const source=read(version+'/index.js')
 const validators=between(source,'function rejectUnadvertisedArgs(','function pwshDescription(')
 const body=between(source,'async execute(args, exec) {','const cwd = exec.agent')
 const context=vm.createContext({ToolArgsError:Error,SandboxEscalationError:Error})
 const code=shared+validators+'\n'+body.replace('async execute(args, exec) {','async function run(args, exec) {\nconst escalationModes=exec.advertised?ESCALATION_TARGETS:[]; const backgroundEnabled=exec.background; const resolveSandboxPolicy=()=>exec.policy; const approvePwshEscalation=(...args)=>exec.approve(...args);')+'return policy; }\nrun'
 return vm.runInContext(code,context)
}
const original=build('original'), patched=build('patched')
const historical=JSON.parse(fs.readFileSync(path.resolve(here,'../../../test/fixtures/pwsh-justification-cases.json'),'utf8')).map(c=>({arm:c.arm,args:{command:'git status',description:'Read Git working tree status',...c.arguments}}))
assert.equal(historical.length,39)
let approvals=0
const env=(mode='danger-full-access', options={})=>({policy:{mode,marker:'preserve'},advertised:true,background:true,approve:async()=>{approvals++;throw Error('approval rejected')},...options})
let red=0,green=0
for(const {args} of historical){await assert.rejects(original(args,env()),/invalid justification/);red++;const r=await patched(args,env());assert.equal(r.mode,'danger-full-access');assert.equal(r.marker,'preserve');green++}
assert.equal(approvals,0)
console.log(`Historical calls: ${red}/39 fail before; ${green}/39 pass patched authorization prefix; zero approval calls`)
const base={command:'git status',description:'Read Git working tree status'}
let checks=0
async function pass(args,e,mode){const n=approvals;const p=await patched({...base,...args},e);assert.equal(p?.mode,mode);assert.equal(approvals,n);checks++}
async function reject(args,e,pattern){const n=approvals;await assert.rejects(patched({...base,...args},e),pattern);assert.equal(approvals,n);checks++}
await pass({},env('read-only'),'read-only')
await pass({justification:'  '},env('read-only'),'read-only')
await pass({sandbox_permissions:'workspace-write',justification:''},env('workspace-write'),'workspace-write')
await pass({sandbox_permissions:'danger-full-access'},env(),'danger-full-access')
await pass({sandbox_permissions:'workspace-write'},env(),'danger-full-access')
await reject({sandbox_permissions:'workspace-write',justification:''},env('read-only'),/invalid justification/)
await reject({sandbox_permissions:'danger-full-access'},env('workspace-write'),/requires a justification/)
await reject({sandbox_permissions:'danger-full-access',justification:'   '},env('workspace-write'),/invalid justification/)
await reject({justification:'unpaired reason'},env(),/only valid together/)
await reject({sandbox_permissions:'workspace-write',justification:''},env('danger-full-access',{advertised:false}),/not available/)
await reject({command:''},env(),/invalid command/)
await reject({description:''},env(),/invalid description/)
await reject({timeoutMs:0},env(),/invalid timeoutMs/)
await reject({run_in_background:true},env('danger-full-access',{background:false}),/disabled/)
await assert.rejects(patched({...base,sandbox_permissions:'danger-full-access',justification:'Need wider access.'},env('workspace-write')),/approval rejected/);assert.equal(approvals,1);checks++
const granted=await patched({...base,sandbox_permissions:'danger-full-access',justification:'Need wider access.'},env('workspace-write',{approve:async(mode,reason)=>{assert.equal(mode,'danger-full-access');assert.equal(reason,'Need wider access.');approvals++;return mode}}));assert.equal(granted.mode,'danger-full-access');assert.equal(granted.marker,'preserve');assert.equal(approvals,2);checks++
console.log(`Boundary checks: ${checks}/${checks}; genuine widening invokes unchanged approval seam; rejection prevents policy return`)
console.log('Scope: replay actual extracted validation/authorization prefix with stub approval; no commands executed and no full Host integration claimed.')
