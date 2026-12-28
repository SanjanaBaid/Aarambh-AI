import { useCallback, useEffect, useRef, useState } from "react"
import { SPEECH_LOCALES } from "@/lib/speech"

interface RecognitionAlternative {
  transcript: string
}

interface RecognitionResult {
  isFinal: boolean 
  0: RecognitionAlternative
}

interface RecognitionEvent {
  resultIndex: number
  results: { length: number; [index: number]: RecognitionResult }
}

interface RecognitionErrorEvent {
  error: string
}

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type RecognitionConstructor = new () => Recognition

export type SpeechError =
  | "not-allowed"
  | "no-speech"
  | "language-not-supported"
  | "network"
  | "audio-capture"
  | "unknown"

const KNOWN_ERRORS: SpeechError[] = [
  "not-allowed",
  "no-speech",
  "language-not-supported",
  "network",
  "audio-capture",
]

function getConstructor(): RecognitionConstructor | null {
  const host = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null
}

function toSpeechError(code: string): SpeechError {
  if (code === "service-not-allowed") return "not-allowed"
  return KNOWN_ERRORS.find((known) => known === code) ?? "unknown"
}

export function useSpeechRecognition(language: string, onFinal: (text: string) => void) {
  const Constructor = getConstructor()
  const supported = Constructor !== null
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState("")
  const [error, setError] = useState<SpeechError | null>(null)
  const recognitionRef = useRef<Recognition | null>(null)
  const onFinalRef = useRef(onFinal)

  useEffect(() => {
    onFinalRef.current = onFinal
  }, [onFinal])

  useEffect(() => {
    return () => recognitionRef.current?.abort()
  }, [])

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
  }, [])

  const start = useCallback(() => {
    if (!Constructor) return
    setError(null)
    setInterim("")
    const recognition = new Constructor()
    recognition.lang = SPEECH_LOCALES[language] ?? "en-IN"
    recognition.continuous = false
    recognition.interimResults = true
    recognition.onresult = (event) => {
      let finalText = ""
      let interimText = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        if (result.isFinal) finalText += result[0].transcript
        else interimText += result[0].transcript
      }
      setInterim(interimText)
      if (finalText.trim()) onFinalRef.current(finalText.trim())
    }
    recognition.onerror = (event) => {
      setError(toSpeechError(event.error))
    }
    recognition.onend = () => {
      setListening(false)
      setInterim("")
      recognitionRef.current = null
    }
    recognitionRef.current = recognition
    setListening(true)
    try {
      recognition.start()
    } catch {
      setListening(false)
      setError("unknown")
    }
  }, [Constructor, language])

  return { supported, listening, interim, error, start, stop }
}
