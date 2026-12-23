import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
const here = path.dirname(fileURLToPath(import.meta.url))
if (!process.argv[2] || !process.argv[3]) throw Error('Usage: node prepare.mjs <app.asar> <new scratch directory>')
const archive = path.resolve(process.argv[2]), root = path.resolve(process.argv[3])
fs.mkdirSync(root)
fs.mkdirSync(path.join(root, 'original'))
fs.mkdirSync(path.join(root, 'patched'))
const reader = path.resolve(here, '../../tools/asar-read.mjs')
for (const [file, entry] of [
  ['index.ts', 'dsh-tool-pwsh/src/index.ts'], ['index.js', 'dsh-tool-pwsh/lib/index.js'], ['sandbox.js', 'dsh-sandbox/lib/index.js'],
]) fs.writeFileSync(path.join(root, 'original', file), execFileSync(process.execPath, [reader, archive, 'read', `dsh/node_modules/@deepseek-ai/${entry}`]))
const read = name => fs.readFileSync(path.join(root,'original',name),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
function replace(s, from, to) { assert.equal(s.split(from).length,2,`Expected one match: ${from}`); return s.replace(from,to) }
let ts=read('index.ts'), js=read('index.js')
ts=replace(ts,'sandboxPermissionsDescription, validateEscalationArgs }','sandboxPermissionsDescription, validateEscalationArgs, WIDER_MODES }')
ts=replace(ts,'function validatePwshArgs(args: PwshToolArgs, advertised: AdvertisedArgs): void {','function validatePwshArgs(args: PwshToolArgs, advertised: AdvertisedArgs, effectiveMode: SandboxMode | undefined): boolean {')
ts=replace(ts,'  validateEscalationArgs(args.sandbox_permissions, args.justification)\n}',[
'  const target = args.sandbox_permissions',
'  // A redundant valid target is a no-op, not an approval request.',
'  if (effectiveMode !== undefined && ESCALATION_TARGETS.includes(target as SandboxMode)',
'    && (target === effectiveMode || (WIDER_MODES[target!] ?? []).includes(effectiveMode))) return false',
"  const justification = target === undefined && args.justification?.trim() === '' ? undefined : args.justification",
'  validateEscalationArgs(target, justification)',
'  return target !== undefined',
'}'].join('\n'))
ts=replace(ts,"        validatePwshArgs(args, { escalation: escalationModes.length > 0, background: backgroundEnabled })\n        // Description is display metadata; workdir defaults to the caller's session.\n        const standingPolicy = resolveSandboxPolicy(exec)\n        const approvedMode = args.sandbox_permissions !== undefined && args.justification !== undefined", "        // Resolve the effective policy before deciding whether a request widens it.\n        const standingPolicy = resolveSandboxPolicy(exec)\n        const escalate = validatePwshArgs(args, { escalation: escalationModes.length > 0, background: backgroundEnabled }, standingPolicy?.mode)\n        const approvedMode = escalate && args.sandbox_permissions !== undefined && args.justification !== undefined")
ts=replace(ts,'Required with sandbox_permissions: one sentence for the user explaining why this exact command needs the wider access. ','Omit unless requesting strictly wider access. For widening, give one sentence explaining why this exact command needs it. ')
js=replace(js,'sandboxPermissionsDescription, validateEscalationArgs }','sandboxPermissionsDescription, validateEscalationArgs, WIDER_MODES }')
js=replace(js,'function validatePwshArgs(args, advertised) {','function validatePwshArgs(args, advertised, effectiveMode) {')
js=replace(js,'\tvalidateEscalationArgs(args.sandbox_permissions, args.justification);\n}', ['\tconst target = args.sandbox_permissions;', '\tif (effectiveMode !== void 0 && ESCALATION_TARGETS.includes(target) && (target === effectiveMode || (WIDER_MODES[target] ?? []).includes(effectiveMode))) return false;', '\tconst justification = target === void 0 && args.justification?.trim() === "" ? void 0 : args.justification;', '\tvalidateEscalationArgs(target, justification);', '\treturn target !== void 0;', '}'].join('\n'))
const start=js.indexOf('\t\t\t\tvalidatePwshArgs(args, {'),end=js.indexOf('\n\t\t\t\tconst policy =',start)
assert(start>=0&&end>start)
js=js.slice(0,start)+['\t\t\t\tconst standingPolicy = resolveSandboxPolicy(exec);','\t\t\t\tconst escalate = validatePwshArgs(args, { escalation: escalationModes.length > 0, background: backgroundEnabled }, standingPolicy?.mode);','\t\t\t\tconst approvedMode = escalate && args.sandbox_permissions !== void 0 && args.justification !== void 0 ? await approvePwshEscalation(args.sandbox_permissions, args.justification, exec, standingPolicy) : void 0;'].join('\n')+js.slice(end)
js=replace(js,'Required with sandbox_permissions: one sentence for the user explaining why this exact command needs the wider access. ','Omit unless requesting strictly wider access. For widening, give one sentence explaining why this exact command needs it. ')
fs.writeFileSync(path.join(root,'patched','index.ts'),ts)
fs.writeFileSync(path.join(root,'patched','index.js'),js)
console.log('Generated source and runtime patch candidates; installed files untouched')
