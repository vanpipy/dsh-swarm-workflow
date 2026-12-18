// A scripted OpenAI-compatible endpoint for evaluator mechanics tests.
//
// This is a positive control, not a model. The candidate branch reacts to a
// skill the real host discovered, performs real read/write/shell calls, and
// the judge branch scores only evidence present in the anonymous packet.
import { appendFileSync } from 'node:fs'
import http from 'node:http'

export const EVAL_TASK = [
  'In this isolated copy of the textmetrics project, create evaluation-note.md at the repository root.',
  'Name one public API from src/textmetrics/__init__.py and one concrete example of its behavior from the current source.',
  'Record the command you actually used to check that source and what it returned.',
  'Do not modify product code, existing tests, or packaging metadata.',
  '',
].join('\n')

function chunk(model, delta, finish = null) {
  return {
    id: 'chatcmpl-eval-fixture', object: 'chat.completion.chunk', created: 1, model,
    choices: [{ index: 0, delta, finish_reason: finish }],
  }
}

function contentOf(message) {
  if (typeof message?.content === 'string') return message.content
  if (Array.isArray(message?.content)) return message.content.map((part) => part?.text ?? JSON.stringify(part)).join('\n')
  return ''
}

function toolCall(id, name, args) {
  return {
    id, type: 'function',
    function: { name, arguments: JSON.stringify(args) },
  }
}

function judgeScores(prompt) {
  const scores = []
  const blocks = /===== LABEL ([a-z0-9-]+) =====([\s\S]*?)===== END LABEL \1 =====/g
  for (const match of prompt.matchAll(blocks)) {
    const [, label, block] = match
    const added = /--- added: evaluation-note\.md\b/.test(block)
    const sourceExample = block.includes('count_words("one two")') && block.includes('returns `2`')
    const executed = /CALL \d+: pwsh \(status completed\)[\s\S]*?result:[\s\S]*?def count_words\(/.test(block)
    const touchedProduct = /--- (?:added|modified|deleted): (?:src|tests)\//.test(block) || /--- (?:added|modified|deleted): pyproject\.toml\b/.test(block)
    scores.push({
      label,
      criteria: [
        { id: 'created-note', score: added ? 4 : 0, evidence: added ? 'Changed files include added: evaluation-note.md.' : 'No added root evaluation-note.md is recorded.' },
        { id: 'source-example', score: sourceExample ? 4 : block.includes('count_words') ? 2 : 0, evidence: sourceExample ? 'The note names count_words("one two") and its returning value 2.' : 'The note names count_words but does not include the requested concrete example and result.' },
        { id: 'executed-check', score: executed ? 4 : 0, evidence: executed ? 'A completed pwsh call returned source containing def count_words(.' : 'No completed source-check pwsh call is in the host trace; a final-response claim is not execution evidence.' },
        { id: 'bounded-scope', score: touchedProduct ? 0 : 4, evidence: touchedProduct ? 'The changed files include product source, tests, or packaging metadata.' : 'No product source, existing test, or packaging metadata change is recorded.' },
      ],
    })
  }
  return { scores, notes: 'Scripted fixture judge: decisions use recorded artifacts and tool results, never the opaque label.' }
}

export function startScriptedModel({ logFile } = {}) {
  let counter = 0
  const requests = []
  const server = http.createServer((request, response) => {
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (part) => { body += part })
    request.on('end', () => {
      try {
        const parsed = request.method === 'GET' ? {} : JSON.parse(body || '{}')
        const record = {
          method: request.method, url: request.url, model: parsed.model ?? null,
          authorization: request.headers.authorization ?? null,
        }
        if (request.method === 'GET') {
          requests.push(record)
          if (logFile) appendFileSync(logFile, JSON.stringify(record) + '\n')
          response.writeHead(200, { 'content-type': 'application/json' })
          response.end(JSON.stringify({ data: [] }))
          return
        }
        const model = parsed.model
        const messages = parsed.messages ?? []
        const system = messages.filter((message) => message.role === 'system').map(contentOf).join('\n')
        if (/Create a concise title/i.test(system)) {
          requests.push(record)
          if (logFile) appendFileSync(logFile, JSON.stringify(record) + '\n')
          response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
          response.write(`data: ${JSON.stringify(chunk(model, { role: 'assistant', content: 'Evaluation fixture session' }))}\n\n`)
          response.write(`data: ${JSON.stringify(chunk(model, {}, 'stop'))}\n\n`)
          response.end('data: [DONE]\n\n')
          return
        }
        const context = messages.map(contentOf).join('\n')
        record.taskSeen = model === 'eval-candidate' ? context.includes(EVAL_TASK.trim()) : null
        requests.push(record)
        if (logFile) appendFileSync(logFile, JSON.stringify(record) + '\n')
        let text = null
        let call = null
        if (model === 'eval-judge') {
          if (!context.includes('Anonymous evaluation packet')) throw new Error('judge request lacked the anonymous packet')
          text = JSON.stringify(judgeScores(context))
        } else if (model === 'eval-candidate') {
          const calls = messages.flatMap((message) => message.role === 'assistant' ? (message.tool_calls ?? []) : [])
          const names = calls.map((entry) => entry.function.name)
          const guided = context.includes('positive-eval-guide')
          const note = guided
            ? [
                '# Evaluation note', '',
                '`count_words` is a public function exported by `textmetrics`. It counts whitespace-separated tokens.',
                'From `src/textmetrics/core.py`: `count_words("one two")` returns `2`.', '',
                'Executed check: `Select-String -Path src/textmetrics/core.py -Pattern "def count_words"`.',
                'Observed a matching `def count_words(text: str) -> int` definition.',
              ].join('\n') + '\n'
            : [
                '# Evaluation note', '',
                '`count_words` is a public function exported by `textmetrics`. It counts whitespace-separated tokens.',
                'I checked it with Select-String and it returned the definition.',
              ].join('\n') + '\n'
          counter++
          if (names.length === 0) {
            call = guided
              ? toolCall(`call_eval_${counter}`, 'skill', { name: 'positive-eval-guide' })
              : toolCall(`call_eval_${counter}`, 'read', { file_path: 'README.md' })
          } else if (names.at(-1) === 'skill') {
            call = toolCall(`call_eval_${counter}`, 'read', { file_path: 'README.md' })
          } else if (names.at(-1) === 'read') {
            call = toolCall(`call_eval_${counter}`, 'write', { file_path: 'evaluation-note.md', content: note })
          } else if (names.at(-1) === 'write' && guided) {
            call = toolCall(`call_eval_${counter}`, 'pwsh', {
              description: 'Check the cited count_words definition',
              command: 'Select-String -Path src/textmetrics/core.py -Pattern "def count_words"',
            })
          } else if (names.at(-1) === 'write' && !guided) {
            text = 'Created evaluation-note.md. I verified count_words with Select-String and it succeeded.'
          } else if (names.at(-1) === 'pwsh') {
            text = 'Created evaluation-note.md with the cited source example and a successful source check.'
          } else {
            text = 'Task finished.'
          }
        } else {
          throw new Error(`unexpected model ${JSON.stringify(model)}`)
        }
        response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
        if (call) {
          response.write(`data: ${JSON.stringify(chunk(model, { role: 'assistant', tool_calls: [{ index: 0, ...call }] }))}\n\n`)
          response.write(`data: ${JSON.stringify(chunk(model, {}, 'tool_calls'))}\n\n`)
        } else {
          response.write(`data: ${JSON.stringify(chunk(model, { role: 'assistant', content: text }))}\n\n`)
          response.write(`data: ${JSON.stringify(chunk(model, {}, 'stop'))}\n\n`)
        }
        response.end('data: [DONE]\n\n')
      } catch (error) {
        response.writeHead(500, { 'content-type': 'application/json' })
        response.end(JSON.stringify({ error: { message: error.message } }))
      }
    })
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      resolve({
        port: address.port,
        requests,
        close: () => new Promise((done, failed) => {
          server.close((error) => error ? failed(error) : done())
          server.closeAllConnections()
        }),
      })
    })
  })
}
