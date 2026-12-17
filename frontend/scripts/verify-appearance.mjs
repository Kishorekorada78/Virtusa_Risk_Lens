// Local browser smoke test. Set CHROME_PATH if Chrome is installed elsewhere.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const profile = await mkdtemp(join(tmpdir(), 'risklens-appearance-'))
const mock = createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json')
  if (req.url === '/api/auth/me') {
    res.end(JSON.stringify({ name: 'Appearance test', email: 'test@example.org', role: 'care_manager', org: 'Test workspace' }))
  } else { res.statusCode = 404; res.end('{}') }
})
await new Promise((done) => mock.listen(0, '127.0.0.1', done))
const mockPort = mock.address().port
const portFinder = createServer()
await new Promise((done) => portFinder.listen(0, '127.0.0.1', done))
const vitePort = portFinder.address().port
await new Promise((done) => portFinder.close(done))
const options = { windowsHide: true, stdio: 'ignore' }
const vite = spawn(process.execPath, [resolve('node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'], {
  ...options, env: { ...process.env, VITE_DEV_PROXY_TARGET: `http://127.0.0.1:${mockPort}`, VITE_API_BASE_URL: '/api' },
})
const browser = spawn(chrome, ['--headless=new', '--disable-gpu', '--disable-extensions', '--disable-background-networking', '--window-size=1440,1000', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], options)
let ws
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    try { const value = await fn(); if (value) return value } catch {}
    await delay(200)
  }
  throw new Error('Timed out waiting for browser or development server.')
}
try {
  const debugPort = await until(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0])
  await until(async () => (await fetch(`http://127.0.0.1:${vitePort}/settings`)).ok)
  const targets = await until(async () => {
    const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()
    return list.find((entry) => entry.type === 'page')
  })
  ws = new WebSocket(targets.webSocketDebuggerUrl)
  await new Promise((done, fail) => { ws.onopen = done; ws.onerror = fail })
  let id = 0
  const pending = new Map()
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(message.error.message))
      else resolve(message.result)
    }
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const next = ++id
    pending.set(next, { resolve, reject })
    ws.send(JSON.stringify({ id: next, method, params }))
  })
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ': ' + result.exceptionDetails.exception?.description)
    return result.result.value
  }
  await send('Page.enable')
  await send('Page.navigate', { url: `http://127.0.0.1:${vitePort}/settings` })
  try {
    await until(() => evaluate("!!document.querySelector('input[name=workspace-finish]')"))
  } catch (error) {
    console.error('Page diagnostics:', await evaluate(`(async () => ({ url: location.href, text: document.body.innerText.slice(0, 700), auth: await fetch('/api/auth/me').then(r => r.text()).catch(String) }))()`))
    throw error
  }
  const report = await evaluate(`(async () => {
    const wait = () => new Promise(r => setTimeout(r, 40));
    const palette = [...document.querySelectorAll('input[name=workspace-background]')];
    const finish = [...document.querySelectorAll('input[name=workspace-finish]')];
    const results = [];
    for (const mode of ['dark', 'light']) {
      localStorage.setItem('theme', mode);
      document.documentElement.classList.remove('dark', 'light');
      document.documentElement.classList.add(mode);
      const backgrounds = new Set(), surfaces = new Set();
      for (const p of palette) {
        p.click(); await wait();
        backgrounds.add(getComputedStyle(document.querySelector('.workspace-shell')).backgroundImage);
      }
      for (const f of finish) {
        f.click(); await wait();
        const style = getComputedStyle(document.querySelector('.workspace-shell .card-surface'));
        surfaces.add(style.backgroundColor + '|' + style.backdropFilter + '|' + style.borderColor + '|' + style.boxShadow);
      }
      results.push({ mode, palettes: palette.length, distinctBackgrounds: backgrounds.size,
        finishes: finish.length, distinctSurfaces: surfaces.size });
    }
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
    palette.find(p => p.value === 'ocean').click();
    finish.find(f => f.value === 'glass').click(); await wait();
    return results;
  })()`)
  for (const row of report) {
    if (row.distinctBackgrounds !== row.palettes || row.distinctSurfaces !== row.finishes) {
      throw new Error('Appearance variants are not visually distinct: ' + JSON.stringify(report))
    }
  }
  const screenshot = await send('Page.captureScreenshot', { format: 'png' })
  console.log('Rendered styles:', await evaluate(`(() => {
    const card = getComputedStyle(document.querySelector('.workspace-shell .card-surface'));
    return { root: document.documentElement.className, panel: card.backgroundColor,
      highlight: card.backgroundImage, blur: card.backdropFilter, border: card.borderColor };
  })()`))
  await writeFile(join(profile, 'appearance.png'), Buffer.from(screenshot.data, 'base64'))
  await send('Page.navigate', { url: `http://127.0.0.1:${vitePort}/profile` })
  await until(() => evaluate("!!document.querySelector('.profile-detail')"))
  const profileCheck = await evaluate(`({
    details: document.querySelectorAll('.profile-detail').length,
    topbar: !!document.querySelector('.workspace-topbar'),
    sidebar: !!document.querySelector('.workspace-sidebar'),
    selectedNavigation: document.querySelectorAll('[aria-current=page]').length
  })`)
  if (profileCheck.details !== 4 || !profileCheck.topbar || !profileCheck.sidebar) {
    throw new Error('Profile or navigation missing: ' + JSON.stringify(profileCheck))
  }
  console.log('Profile and navigation:', profileCheck)
  console.log(JSON.stringify(report, null, 2))
  console.log('Screenshot: ' + join(profile, 'appearance.png'))
} finally {
  ws?.close()
  browser.kill()
  vite.kill()
  mock.close()
}
