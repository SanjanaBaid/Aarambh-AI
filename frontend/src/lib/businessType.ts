export type BusinessType = "food" | "service" | "product"

const FOOD = /food|shack|restaurant|cafe|café|stall|tiffin|maggi|dessert|coffee|tea\b|snack|bakery|dhaba|खाना|चाय|ખાવા|जेवण/i
const SERVICE = /salon|parlour|tailor|tuition|repair|clean|service|class|consult|delivery|सेवा|સેવા/i

export function detectBusinessType(idea: string): BusinessType {
  if (FOOD.test(idea)) return "food"
  return SERVICE.test(idea) ? "service" : "product"
}

export const TYPE_NAMES: Record<string, string[]> = {
  en: ["Type of business", "Food or drink", "Service", "Product"],
  hi: ["व्यवसाय का प्रकार", "खाना या पेय", "सेवा", "सामान"],
  gu: ["વ્યવસાયનો પ્રકાર", "ખાણીપીણી", "સેવા", "વસ્તુ"],
  mr: ["व्यवसायाचा प्रकार", "खाद्य किंवा पेय", "सेवा", "वस्तू"],
}
