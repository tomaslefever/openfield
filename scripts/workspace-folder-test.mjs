// Checks that a generation's file lands in the folder of the workspace it was queued for, whichever
// workspace is active when it starts or finishes. Runs the real queues against a throwaway database
// with every provider call stubbed: no network, no credits, no user data.
//
//   npm run build:main && node scripts/workspace-folder-test.mjs [compiledMainDir]
//
// compiledMainDir defaults to dist/main.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const main = path.resolve(process.argv[2] || 'dist/main')
const require = createRequire(import.meta.url)
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'openfield-workspace-test-'))

// Outside Electron: only what the main-process modules touch
const Module = require('node:module')
const realLoad = Module._load
const electron = {
  app: { getPath: () => userData, getAppPath: () => userData, getVersion: () => '0.0.0', isPackaged: false, on() {}, whenReady: () => new Promise(() => {}) },
  BrowserWindow: { getAllWindows: () => [], getFocusedWindow: () => null },
  ipcMain: { handle() {}, on() {} },
  Notification: class { static isSupported() { return false } on() {} show() {} },
  nativeImage: { createFromPath: () => ({ isEmpty: () => true }), createFromBuffer: () => ({ isEmpty: () => true }) },
}
Module._load = function (request, ...rest) {
  return request === 'electron' ? electron : realLoad.call(this, request, ...rest)
}

// The app's own logging (ffmpeg rejecting the fake videos) would bury the results
const print = console.log
console.log = console.warn = console.error = () => {}

const bytes = Buffer.from('not really media')
globalThis.fetch = async () => new Response(bytes, { headers: { 'content-type': 'image/png' } })

const load = (name) => require(path.join(main, name))
const { initDatabase, runMigrations, getRawDb } = load('db/index.js')
const ws = load('services/workspace-service.js')

await initDatabase()
runMigrations()
const active = ws.createWorkspace('Active').id
const target = ws.createWorkspace('Target').id
ws.setActiveWorkspaceId(active)

const assetsOf = (taskId) => getRawDb().prepare('SELECT * FROM assets WHERE task_id = ?').all(taskId)
const targetDir = path.resolve(ws.workspaceAssetsDir(target)) + path.sep
let failures = 0
function check(label, fn) {
  try { fn(); print(`ok    ${label}`) } catch (err) { failures++; print(`FAIL  ${label}\n      ${err.message.split('\n')[0]}`) }
}
function checkFiles(label, taskId) {
  check(label, () => {
    const rows = assetsOf(taskId)
    assert.ok(rows.length > 0, 'no asset')
    for (const row of rows) {
      assert.equal(row.workspaceId, target, 'asset listed in the wrong workspace')
      assert.ok(row.localPath && fs.existsSync(row.localPath), `file not saved (${row.localPath})`)
      assert.ok(path.resolve(row.localPath).startsWith(targetDir), `file saved outside the target workspace: ${row.localPath}`)
    }
  })
}

// 1. The reported case: three APIMart images queued back to back over MCP (runInWorkspace is what
// the bridge uses for workspace_id). Two run at once; the third starts after its call returned.
{
  const { ApimartQueue } = load('services/apimart-queue.js')
  const queue = new ApimartQueue('test-key')
  let submitted = 0
  queue.buildModelRequest = async () => ({})
  queue.apiClient = {
    generateImage: async () => ({ data: [{ task_id: `job-${++submitted}` }] }),
    downloadAsset: async () => bytes,
  }
  queue.pollTask = async () => ({ stub: true })
  queue.extractOutputUrl = () => 'https://example.test/out.png'
  queue.extractExtraOutputs = () => []
  const { APIMART_MODELS } = load('services/apimart/index.js')
  const model = APIMART_MODELS.find((m) => m.type === 'image').id
  let pending = 3
  const finished = new Promise((resolve, reject) => {
    queue.on('task:completed', () => { if (--pending === 0) resolve() })
    queue.on('task:failed', (e) => reject(new Error(e.error)))
    setTimeout(() => reject(new Error('timed out')), 20000).unref()
  })
  const ids = []
  for (let i = 0; i < 3; i++) {
    ids.push(await ws.runInWorkspace(target, () => queue.enqueue('image', { model, mode: 'image', prompt: `p${i}` })))
  }
  await finished
  ids.forEach((id, i) => checkFiles(`apimart: queued image ${i + 1} of 3`, id))
  check('apimart: run logs belong to the queued workspace', () => {
    const logs = getRawDb().prepare(`SELECT DISTINCT workspace_id FROM run_logs WHERE task_id IN (?, ?, ?)`).all(...ids)
    assert.deepEqual(logs.map((l) => l.workspaceId), [target])
  })
}

// 2. Every queue: a task of the target workspace that finishes while another one is active.
const url = 'https://example.test/out.png'
const video = 'https://example.test/out.mp4'
const queues = [
  ['task-queue', 'TaskQueue', 'openfield', 'image', { resultJson: { resultUrls: [url] } }],
  ['fal-queue', 'FalQueue', 'fal', 'image', { images: [{ url }] }],
  ['fal-queue', 'FalQueue', 'fal', 'video', { video: { url: video } }],
  ['fal-queue', 'FalQueue', 'fal', 'audio', { audio: { url: 'https://example.test/out.mp3' } }],
  ['replicate-queue', 'ReplicateQueue', 'replicate', 'image', { id: 'p', status: 'succeeded', output: url }],
  ['machgen-queue', 'MachgenQueue', 'machgen', 'image', { task_output: { image: url } }],
  ['higgsfield-queue', 'HiggsfieldQueue', 'higgsfield', 'image', { images: [{ url }] }],
  ['kling-queue', 'KlingQueue', 'kling', 'video', { outputs: [{ type: 'video', url: video }] }],
  ['pruna-queue', 'PrunaQueue', 'pruna', 'image', { status: 'succeeded', generation_url: url }],
]
for (const [file, cls, provider, type, result] of queues) {
  const queue = new (load(`services/${file}.js`)[cls])('test-key')
  queue.apiClient.downloadAsset = async () => bytes
  queue.apiClient.download = async () => ({ buffer: bytes, contentType: 'image/png' })
  const taskId = `${provider}-${type}`
  const now = Date.now()
  const payload = JSON.stringify({ model: 'm', mode: type, prompt: 'p' })
  const raw = getRawDb()
  raw.prepare('INSERT INTO tasks (task_id, provider, status, type, payload, workspace_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(taskId, provider, 'processing', type, payload, target, now, now)
  raw.prepare('INSERT INTO assets (id, type, file_path, local_path, file_name, mime_type, model_used, prompt, task_id, workspace_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(`asset-${taskId}`, type, '', '', `pending-${taskId}`, '', 'm', 'p', taskId, target, now, now)
  try {
    await queue.completeRemote(raw.prepare('SELECT * FROM tasks WHERE task_id = ?').get(taskId), result, 'remote')
  } catch (err) {
    print(`      ${taskId}: ${err.message}`)
  }
  checkFiles(`${provider}: ${type} finished while another workspace is active`, taskId)
}

// 3. A lookup made before the task row exists must not pin the active workspace to the task
check('getTaskWorkspace: an early lookup is not cached', () => {
  assert.equal(ws.getTaskWorkspace('late'), active)
  getRawDb().prepare('INSERT INTO tasks (task_id, provider, status, type, payload, workspace_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run('late', 'apimart', 'pending', 'image', '{}', target, 1, 1)
  assert.equal(ws.getTaskWorkspace('late'), target)
})

getRawDb().close()
fs.rmSync(userData, { recursive: true, force: true })
print(failures ? `\n${failures} failed` : '\nAll passed')
process.exit(failures ? 1 : 0)
