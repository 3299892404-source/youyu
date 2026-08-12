import { NavLink } from 'react-router'
import { BookOpen, Brain, Users } from 'lucide-react'

/** 全局左侧导航栏：用户管理 / 知识库 / 记忆（纯管理台，无聊天） */
export default function AppNav() {
  const items = [
    { to: '/', icon: Users, label: '用户管理' },
    { to: '/knowledge', icon: BookOpen, label: '知识库' },
    { to: '/memories', icon: Brain, label: '记忆' },
  ]
  return (
    <nav className="z-10 flex w-14 shrink-0 flex-col items-center gap-2 border-r border-white/10 bg-black/40 py-4 backdrop-blur">
      <img
        src="/logo.png"
        alt="忧愈 YOUYU"
        title="忧愈 YOUYU"
        className="mb-2 h-8 w-8 rounded-full object-cover ring-1 ring-white/40 shadow-[0_0_14px_rgba(255,255,255,0.35)]"
      />
      {items.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          title={label}
          className={({ isActive }) =>
            `flex h-10 w-10 items-center justify-center rounded-xl transition-all ${
              isActive
                ? 'bg-[linear-gradient(180deg,rgba(255,255,255,0.9),rgba(200,200,208,0.75))] text-stone-900 shadow-[0_0_18px_rgba(255,255,255,0.35)]'
                : 'text-white/45 hover:bg-white/10 hover:text-white/85'
            }`
          }
        >
          <Icon className="h-5 w-5" />
        </NavLink>
      ))}
    </nav>
  )
}
