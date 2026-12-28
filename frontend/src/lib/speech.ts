export const SPEECH_LOCALES: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  gu: "gu-IN",
  mr: "mr-IN",
  bn: "bn-IN",
  ta: "ta-IN",
  te: "te-IN",
}

function splitLong(sentence: string, limit: number): string[] {
  const parts: string[] = []
  let current = ""
  for (const word of sentence.split(" ")) {
    const next = current ? `${current} ${word}` : word
    if (next.length > limit && current) {
      parts.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) parts.push(current)
  return parts
}

export function chunkText(text: string, limit = 180): string[] {
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?।])\s+/)
  const chunks: string[] = []
  let current = ""
  for (const sentence of sentences) {
    if (sentence.length > limit) {
      if (current) chunks.push(current)
      current = ""
      chunks.push(...splitLong(sentence, limit))
      continue
    }
    const next = current ? `${current} ${sentence}` : sentence
    if (next.length > limit && current) {
      chunks.push(current)
      current = sentence
    } else {
      current = next
    }
  }
  if (current) chunks.push(current)
  return chunks.filter(Boolean)
}

export function pickVoice(
  voices: SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice | null {
  const wanted = locale.toLowerCase()
  const base = wanted.split("-")[0]
  const normalised = (voice: SpeechSynthesisVoice) => voice.lang.replace("_", "-").toLowerCase()
  return (
    voices.find((voice) => normalised(voice) === wanted) ??
    voices.find((voice) => normalised(voice).split("-")[0] === base) ??
    null
  )
}

export function adviceText(summary: string, actions: string[]): string {
  return `${summary} ${actions.map((action, index) => `${index + 1}. ${action}`).join(" ")}`
}
