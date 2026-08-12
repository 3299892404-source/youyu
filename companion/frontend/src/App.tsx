import { Routes, Route } from 'react-router'
import Knowledge from './pages/Knowledge'
import Memories from './pages/Memories'
import Users from './pages/Users'
import Pet from './pages/Pet'

export default function App() {
  // D4 桌宠模式：?pet=1 时只渲染形象窗口（Electron 透明窗体用，绕过路由兼容 file:// 打包）
  if (new URLSearchParams(window.location.search).get('pet')) {
    return <Pet />
  }
  // 纯管理台：首页即用户管理，不含陪伴聊天
  return (
    <Routes>
      <Route path="/" element={<Users />} />
      <Route path="/users" element={<Users />} />
      <Route path="/knowledge" element={<Knowledge />} />
      <Route path="/memories" element={<Memories />} />
    </Routes>
  )
}
