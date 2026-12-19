import { Mic, Lightbulb, Landmark, Users, TrendingUp, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import ThemeToggle from "@/components/ThemeToggle"

const stages = [
  { icon: Lightbulb, title: "Validate", text: "Pressure-test your idea before spending a rupee." },
  { icon: FileText, title: "Plan", text: "Business plan, pitch and grant drafts in your language." },
  { icon: Landmark, title: "Register & Fund", text: "GST, licences and schemes you actually qualify for." },
  { icon: Users, title: "Find Mentors", text: "The network you were never given." },
  { icon: TrendingUp, title: "Grow", text: "Track every month and expand within 500 km." },
]

export default function App() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-2xl font-bold tracking-tight">Aarambh</span>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20">
        <section className="py-16 text-center">
          <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">
            You bring the dream.
            <br />
            <span className="text-muted-foreground">We'll help you build it.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            A voice-first AI co-founder that speaks your language.
          </p>
          <Button size="lg" className="mt-8 gap-2 rounded-full">
            <Mic className="h-5 w-5" /> Start by speaking
          </Button>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stages.map(({ icon: Icon, title, text }) => (
            <Card key={title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Icon className="h-5 w-5" /> {title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">{text}</CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  )
}