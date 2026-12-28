import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { SPEECH_LOCALES, chunkText, pickVoice } from "@/lib/speech"

export function useSpeechSynthesis(language: string) {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [speaking, setSpeaking] = useState(false)
  const runRef = useRef(0)

  useEffect(() => {
    if (!supported) return
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.addEventListener("voiceschanged", load)
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load)
  }, [supported])

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel()
    }
  }, [supported])

  const locale = SPEECH_LOCALES[language] ?? "en-IN"
  const voice = useMemo(() => pickVoice(voices, locale), [voices, locale])

  const stop = useCallback(() => {
    if (!supported) return
    runRef.current += 1
    window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [supported])

  const speak = useCallback(
    (text: string) => {
      if (!supported || !voice) return
      const chunks = chunkText(text)
      if (chunks.length === 0) return
      runRef.current += 1
      const run = runRef.current
      window.speechSynthesis.cancel()
      setSpeaking(true)
      chunks.forEach((chunk, index) => {
        const utterance = new SpeechSynthesisUtterance(chunk)
        utterance.voice = voice
        utterance.lang = voice.lang
        utterance.rate = 0.95
        utterance.onerror = () => {
          if (runRef.current === run) setSpeaking(false)
        }
        if (index === chunks.length - 1) {
          utterance.onend = () => {
            if (runRef.current === run) setSpeaking(false)
          }
        }
        window.speechSynthesis.speak(utterance)
      })
    },
    [supported, voice]
  )

  return {
    supported,
    ready: voices.length > 0,
    hasVoice: voice !== null,
    speaking,
    speak,
    stop,
  }
}
