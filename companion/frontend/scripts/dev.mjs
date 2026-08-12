// 开发启动脚本：同时拉起 FastAPI 后端和 Vite 前端，CLI 参数透传给 vite。
// 用法：npm run dev -- --port 7100
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const frontendDir = path.dirname(fileURLToPath(import.meta.url)) + '/..'
const args = process.argv.slice(2)

// 后端专属虚拟环境（首次使用先在 backend 下：python -m venv .venv && pip install -r requirements.txt）
const PYTHON = path.resolve(frontendDir, '../backend/.venv/Scripts/python.exe')

const backend = spawn(
  PYTHON,
  ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000', '--app-dir', '../backend'],
  { cwd: frontendDir, stdio: 'inherit' },
)
backend.on('error', () => {
  console.warn('[dev] 后端启动失败：未找到 python。聊天功能不可用，界面仍可预览。')
})

// 未显式指定端口时固定 3002（网站展示站用 3000，避免互相抢端口）
const hasPort = args.some((a, i) => a === '--port' || a.startsWith('--port=') || (a === '-p' && args[i + 1]))
const viteArgs = hasPort ? args : ['--port', '3002', ...args]

const vite = spawn('npx', ['vite', ...viteArgs], { cwd: frontendDir, stdio: 'inherit', shell: true })

function shutdown(code) {
  backend.kill()
  process.exit(code ?? 0)
}
vite.on('exit', (code) => shutdown(code))
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
