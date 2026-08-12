// 忧愈桌面宠物（D4）：透明、无边框、置顶小窗，右键菜单控制。
// 开发：先 npm run dev（起 vite+后端），再 npm run pet。
// 打包：npm run pack（免安装目录版）/ npm run dist（NSIS 安装包）。
const { app, BrowserWindow, Menu, shell } = require('electron')
const path = require('node:path')

const DEV_URL = process.env.PET_URL || 'http://localhost:3002/?pet=1'

let win = null
let pinned = true

function createWindow() {
  win = new BrowserWindow({
    width: 300,
    height: 400,
    transparent: true, // 透明背景：桌面上只显示形象本体
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      // 桌宠只读本地/开发服务器页面，不开远程内容，保持默认安全策略即可
    },
  })

  // 开发模式连 vite；打包后加载本地构建产物（query 标记桌宠模式）
  if (app.isPackaged) {
    win.loadFile(path.join(__dirname, '../dist/index.html'), { query: { pet: '1' } })
  } else {
    win.loadURL(DEV_URL)
  }

  win.setAlwaysOnTop(true, 'screen-saver') // 置顶级别拉高，全屏应用也能浮在上面

  // 右键菜单
  const menu = Menu.buildFromTemplate([
    {
      label: '置顶',
      type: 'checkbox',
      checked: pinned,
      click: (item) => {
        pinned = item.checked
        win.setAlwaysOnTop(pinned, 'screen-saver')
      },
    },
    {
      label: '打开完整版',
      click: () => shell.openExternal(app.isPackaged ? 'https://localhost' : 'http://localhost:3002/'),
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ])
  win.webContents.on('context-menu', () => menu.popup({ window: win }))

  win.on('closed', () => { win = null })
}

app.whenReady().then(createWindow)
app.on('window-all-closed', () => app.quit())
