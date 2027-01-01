import { useTranslation } from "react-i18next"
import { TYPE_NAMES, type BusinessType } from "@/lib/businessType"

export default function TypeSelect({ value, onChange }: { value: BusinessType; onChange: (type: BusinessType) => void }) {
  const { i18n } = useTranslation()
  const names = TYPE_NAMES[i18n.language] ?? TYPE_NAMES.en
  return (
    <label className="flex flex-wrap items-center gap-3 font-medium">
      {names[0]}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as BusinessType)}
        className="rounded-lg border border-input bg-background px-3 py-2"
      >
        <option value="food">{names[1]}</option>
        <option value="service">{names[2]}</option>
        <option value="product">{names[3]}</option>
      </select>
    </label>
  )
}
