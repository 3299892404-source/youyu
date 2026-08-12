import { useCallback, useEffect, useRef, useState } from 'react'

interface VoiceOptions {
  /** 识别出一段完整的话时回调（用于自动填入/发送） */
  onFinalTranscript?: (text: string) => void
  /** 识别中（临时结果）回调 */
  onInterim?: (text: string) => void
  /** TTS 朗读时逐帧驱动口型（0~1） */
  onLipSync?: (v: number) => void
}

/** 浏览器语音能力：Web Speech ASR（中文）+ speechSynthesis TTS + 打断 */
export function useVoice({ onFinalTranscript, onInterim, onLipSync }: VoiceOptions) {
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const recogRef = useRef<InstanceType<NonNullable<typeof window.SpeechRecognition>> | null>(null)
  const lipTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const asrSupported = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  // 口型动画：TTS 期间模拟音量起伏
  const startLipSync = useCallback(() => {
    stopLipSync()
    let t = 0
    lipTimerRef.current = setInterval(() => {
      t += 0.25
      onLipSync?.(Math.abs(Math.sin(t)) * (0.4 + Math.random() * 0.6))
    }, 100)
  }, [onLipSync])

  const stopLipSync = useCallback(() => {
    if (lipTimerRef.current) clearInterval(lipTimerRef.current)
    lipTimerRef.current = null
    onLipSync?.(0)
  }, [onLipSync])

  /** TTS 朗读（自动选中文语音） */
  const speak = useCallback(
    (text: string) => {
      if (!ttsSupported || !text.trim()) return
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = 'zh-CN'
      utter.rate = 1.05
      const zhVoice = window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith('zh'))
      if (zhVoice) utter.voice = zhVoice
      utter.onstart = () => {
        setSpeaking(true)
        startLipSync()
      }
      utter.onend = utter.onerror = () => {
        setSpeaking(false)
        stopLipSync()
      }
      window.speechSynthesis.speak(utter)
    },
    [ttsSupported, startLipSync, stopLipSync],
  )

  /** 打断：停止朗读与识别 */
  const interrupt = useCallback(() => {
    if (ttsSupported) window.speechSynthesis.cancel()
    setSpeaking(false)
    stopLipSync()
  }, [ttsSupported, stopLipSync])

  /** ASR 开关 */
  const toggleListening = useCallback(() => {
    if (!asrSupported) return
    if (listening) {
      recogRef.current?.stop()
      return
    }
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition
    const recog = new Ctor!()
    recog.lang = 'zh-CN'
    recog.continuous = false
    recog.interimResults = true
    recog.onresult = (ev) => {
      let interim = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i]
        if (r.isFinal) onFinalTranscript?.(r[0].transcript.trim())
        else interim += r[0].transcript
      }
      if (interim) onInterim?.(interim)
    }
    recog.onend = () => setListening(false)
    recog.onerror = () => setListening(false)
    recogRef.current = recog
    recog.start()
    setListening(true)
    // 开始说话时打断 AI 朗读（barge-in）
    interrupt()
  }, [asrSupported, listening, onFinalTranscript, onInterim, interrupt])

  useEffect(() => {
    return () => {
      recogRef.current?.abort()
      if (ttsSupported) window.speechSynthesis.cancel()
      if (lipTimerRef.current) clearInterval(lipTimerRef.current)
    }
  }, [ttsSupported])

  return { asrSupported, ttsSupported, listening, speaking, speak, interrupt, toggleListening }
}
