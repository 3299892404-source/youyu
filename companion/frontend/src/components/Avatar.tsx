import { useEffect, useRef } from 'react'
import * as PIXI from 'pixi.js'
import { Live2DModel } from 'pixi-live2d-display-lipsyncpatch'

declare global {
  interface Window {
    PIXI: typeof PIXI
    Live2D?: unknown
  }
}
window.PIXI = PIXI

export interface AvatarHandle {
  /** 说话音量驱动口型（0~1），语音合成时逐帧调用 */
  setLipSync: (v: number) => void
  /** 随机播放一个动作（点击互动） */
  tap: () => void
  /** 心情驱动表情：>30 活泼 / <-30 安静 / 其间常态（tororo 仅 2 个动作组，差异有限） */
  setMood: (mood: number) => void
}

interface Props {
  onReady?: (handle: AvatarHandle) => void
  onError?: (err: string) => void
}

/** Live2D 形象面板（tororo，Cubism 2 模型，资产已本地化） */
export default function Avatar({ onReady, onError }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let model: Live2DModel | null = null
    let destroyed = false
    let tapListener: (() => void) | null = null

    const app = new PIXI.Application({
      backgroundAlpha: 0,
      resizeTo: container,
      autoDensity: true,
      antialias: true,
    })
    container.appendChild(app.view as HTMLCanvasElement)

    ;(async () => {
      try {
        model = await Live2DModel.from('/live2d/tororo/tororo.model.json', {
          autoInteract: false,
        })
        if (destroyed) return

        // 适配容器：按高度缩放居中偏下
        const fit = () => {
          if (!model) return
          const scale = (container.clientHeight * 0.9) / model.height
          model.scale.set(scale)
          model.x = container.clientWidth / 2 - model.width / 2
          model.y = container.clientHeight * 0.95 - model.height
        }
        app.stage.addChild(model)
        fit()
        window.addEventListener('resize', fit)

        // 点击互动：tororo 未定义热区，直接点画布随机播放动作
        let mood = 0
        const tapMotion = () => {
          const g = mood > 30 ? '' : 'idle' // 开心时播动作组，其余播待机
          try {
            void model?.motion(g)
          } catch {
            /* 动作播放失败不影响主流程 */
          }
        }
        model.on('hit', () => tapMotion())
        tapListener = tapMotion
        container.addEventListener('click', tapListener)

        onReady?.({
          setLipSync: (v: number) => {
            try {
              const core = (model?.internalModel.coreModel as unknown as {
                setParamFloat?: (id: string, val: number) => void
              })
              core?.setParamFloat?.('PARAM_MOUTH_OPEN_Y', Math.min(1, Math.max(0, v)))
            } catch {
              /* 口型驱动失败不影响主流程 */
            }
          },
          tap: tapMotion,
          setMood: (v: number) => {
            mood = v
            if (Math.abs(v) > 30) tapMotion() // 心情越过分段阈值时给一个即时反馈动作
          },
        })
      } catch (err) {
        onError?.(err instanceof Error ? err.message : String(err))
      }
    })()

    return () => {
      destroyed = true
      if (tapListener) container.removeEventListener('click', tapListener)
      app.destroy(true, { children: true, texture: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={containerRef} className="h-full w-full" aria-label="Live2D 陪伴形象" role="img" />
}
