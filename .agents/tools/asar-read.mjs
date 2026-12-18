#!/usr/bin/env node
// Read a file out of an Electron .asar archive without installing anything.
// The header is a JSON directory tree; the file bodies follow it, each at the
// offset the header gives.
//
//   node .agents/tools/asar-read.mjs <asar> list [filter]
//   node .agents/tools/asar-read.mjs <asar> read <path-in-archive>
//
import { readFileSync, openSync, readSync, closeSync } from 'node:fs'

const [, , archive, mode, arg] = process.argv

function readHeader(fd) {
  const head = Buffer.alloc(16)
  readSync(fd, head, 0, 16, 0)
  const pickleSize = head.readUInt32LE(4)
  const jsonSize = head.readUInt32LE(12)
  const json = Buffer.alloc(jsonSize)
  readSync(fd, json, 0, jsonSize, 16)
  const tree = JSON.parse(json.toString('utf8'))
  const dataStart = 16 + jsonSize + ((4 - (jsonSize % 4)) % 4)
  return { tree, dataStart, pickleSize }
}

function walk(node, prefix, out) {
  for (const [name, child] of Object.entries(node.files ?? {})) {
    const path = prefix ? `${prefix}/${name}` : name
    if (child.files) walk(child, path, out)
    else out.push({ path, offset: Number(child.offset ?? 0), size: Number(child.size ?? 0), unpacked: Boolean(child.unpacked) })
  }
  return out
}

const fd = openSync(archive, 'r')
const { tree, dataStart } = readHeader(fd)

if (mode === 'list') {
  const files = walk(tree, '', [])
  const needle = arg ? arg.toLowerCase() : ''
  for (const f of files) {
    if (!needle || f.path.toLowerCase().includes(needle)) console.log(`${f.size}\t${f.path}`)
  }
  console.error(`total files: ${files.length}`)
} else if (mode === 'read') {
  const target = arg.replace(/^\/+/, '')
  const files = walk(tree, '', [])
  const hit = files.find((f) => f.path === target)
  if (!hit) {
    console.error(`not in archive: ${target}`)
    process.exit(2)
  }
  const buf = Buffer.alloc(hit.size)
  readSync(fd, buf, 0, hit.size, dataStart + hit.offset)
  process.stdout.write(buf)
} else if (mode === 'grep') {
  // grep <path-in-archive> <regex> [contextChars]
  const target = arg.replace(/^\/+/, '')
  const pattern = process.argv[5]
  const around = Number(process.argv[6] ?? 240)
  const files = walk(tree, '', [])
  const hit = files.find((f) => f.path === target)
  if (!hit) {
    console.error(`not in archive: ${target}`)
    process.exit(2)
  }
  const buf = Buffer.alloc(hit.size)
  readSync(fd, buf, 0, hit.size, dataStart + hit.offset)
  const text = buf.toString('utf8')
  const re = new RegExp(pattern, 'g')
  let m
  let count = 0
  while ((m = re.exec(text)) !== null && count < 40) {
    const start = Math.max(0, m.index - around)
    const end = Math.min(text.length, m.index + m[0].length + around)
    console.log(`--- ${hit.path} @${m.index} ---`)
    console.log(text.slice(start, end).replace(/\s+/g, ' '))
    count += 1
    if (m[0].length === 0) re.lastIndex += 1
  }
  console.error(`hits printed: ${count}`)
} else if (mode === 'grepall') {
  // grepall <regex> [pathFilter] [contextChars] [maxHits]
  // Greps EVERY file in the archive (optionally only those whose path contains
  // pathFilter) and prints where a match lives. The archive is read in one
  // pass; a file whose body is not valid UTF-8 is skipped silently.
  const pattern = process.argv[4]
  const pathFilter = process.argv[5] ?? ''
  const around = Number(process.argv[6] ?? 200)
  const maxHits = Number(process.argv[7] ?? 40)
  const re = new RegExp(pattern, 'g')
  const files = walk(tree, '', [])
  let count = 0
  for (const f of files) {
    if (count >= maxHits) break
    if (pathFilter && !f.path.includes(pathFilter)) continue
    if (f.unpacked || f.size === 0 || f.size > 8_000_000) continue
    const buf = Buffer.alloc(f.size)
    readSync(fd, buf, 0, f.size, dataStart + f.offset)
    const text = buf.toString('utf8')
    re.lastIndex = 0
    let m
    while ((m = re.exec(text)) !== null && count < maxHits) {
      const start = Math.max(0, m.index - around)
      const end = Math.min(text.length, m.index + m[0].length + around)
      console.log(`--- ${f.path} @${m.index} ---`)
      console.log(text.slice(start, end).replace(/\s+/g, ' '))
      count += 1
      if (m[0].length === 0) re.lastIndex += 1
    }
  }
  console.error(`hits printed: ${count}`)
} else {
  console.error('usage: asar-read.mjs <asar> list|read|grep|grepall')
}
closeSync(fd)
