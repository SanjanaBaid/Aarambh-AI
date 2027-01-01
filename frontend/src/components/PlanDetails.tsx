import { useTranslation } from "react-i18next"
import { Input } from "@/components/ui/input"
import type { BusinessType } from "@/lib/businessType"

const COMMON: Record<string, string[]> = {
  en: ["Who will buy from you?", "Where and at what times will you sell?", "Why will they choose you over others?"],
  hi: ["आपसे कौन खरीदेगा?", "आप कहाँ और किस समय बेचेंगे?", "लोग दूसरों के बजाय आपको क्यों चुनेंगे?"],
  gu: ["તમારી પાસેથી કોણ ખરીદશે?", "તમે ક્યાં અને કયા સમયે વેચશો?", "લોકો બીજાને બદલે તમને કેમ પસંદ કરશે?"],
  mr: ["तुमच्याकडून कोण खरेदी करेल?", "तुम्ही कुठे आणि कोणत्या वेळी विकणार?", "लोक इतरांऐवजी तुम्हाला का निवडतील?"],
}

const EXTRA: Record<BusinessType, Record<string, string>> = {
  food: { en: "Main dishes, and how many seats or orders a day?", hi: "मुख्य पकवान, और दिन में कितनी सीटें या ऑर्डर?", gu: "મુખ્ય વાનગીઓ, અને દિવસમાં કેટલી બેઠકો કે ઑર્ડર?", mr: "मुख्य पदार्थ, आणि दिवसाला किती आसने किंवा ऑर्डर?" },
  service: { en: "Which services, and how many jobs can you do a day?", hi: "कौन सी सेवाएँ, और दिन में कितने काम?", gu: "કઈ સેવાઓ, અને દિવસમાં કેટલાં કામ?", mr: "कोणत्या सेवा, आणि दिवसाला किती कामे?" },
  product: { en: "How will you make or buy it, and how much each month?", hi: "आप इसे कैसे बनाएँगे या खरीदेंगे, और हर महीने कितना?", gu: "તમે તે કેવી રીતે બનાવશો કે ખરીદશો, અને દર મહિને કેટલું?", mr: "तुम्ही ते कसे बनवणार किंवा घेणार, आणि दरमहा किती?" },
}

interface Props {
  type: BusinessType
  answers: string[]
  onChange: (answers: string[]) => void
}

export default function PlanDetails({ type, answers, onChange }: Props) {
  const { i18n } = useTranslation()
  const questions = [...(COMMON[i18n.language] ?? COMMON.en), EXTRA[type][i18n.language] ?? EXTRA[type].en]
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {questions.map((question, i) => (
        <label key={i} className="space-y-1 font-medium">
          <span className="block">{question}</span>
          <Input
            maxLength={200}
            value={answers[i] ?? ""}
            onChange={(e) => {
              const next = [...answers]
              next[i] = e.target.value
              onChange(next)
            }}
          />
        </label>
      ))}
    </div>
  )
}
