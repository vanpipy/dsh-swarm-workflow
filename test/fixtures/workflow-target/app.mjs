#!/usr/bin/env node
// A dependency-free CLI used as the real target of the verification-skill run.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const args = process.argv.slice(2)
if (args.includes('--help') || args.length === 0) {
  console.log('Ledger CLI\n  node app.mjs add <title>   add an open item\n  node app.mjs list          list items\nSet LEDGER_DATA to the JSON data file.')
  process.exit(0)
}
const file = process.env.LEDGER_DATA
if (!file) {
  console.error('LEDGER_DATA is required')
  process.exit(2)
}
const items = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []
const command = args[0]
if (command === 'add' && args.slice(1).join(' ').trim()) {
  const title = args.slice(1).join(' ').trim()
  items.push({ title, done: false })
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(items, null, 2))
  console.log(`added: ${title}`)
} else if (command === 'list' && args.length === 1) {
  if (items.length === 0) console.log('No items.')
  else items.forEach((item, index) => console.log(`${index + 1}. [${item.done ? 'x' : ' '}] ${item.title}`))
} else {
  console.error('usage: node app.mjs add <title> | list | --help')
  process.exit(2)
}
