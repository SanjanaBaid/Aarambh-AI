import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import type { Opportunity } from "@/services/api"
import { formatInr } from "@/lib/format"

const NAVY = "#001420"
const PEACH = "#fcd5ab"

export default function ExpansionMap({
  origin,
  places,
  onPick,
  label,
}: {
  origin: [number, number] | null
  places: Opportunity[]
  onPick: (latitude: number, longitude: number) => void
  label: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const pick = useRef(onPick)

  useEffect(() => {
    pick.current = onPick
  }, [onPick])

  useEffect(() => {
    if (!box.current) return
    const created = L.map(box.current, { scrollWheelZoom: false }).setView([20.8, 73.8], 6)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a> · Places: <a href="https://www.geonames.org">GeoNames</a>',
    }).addTo(created)
    created.on("click", (e) => pick.current(e.latlng.lat, e.latlng.lng))
    layer.current = L.layerGroup().addTo(created)
    map.current = created
    return () => {
      created.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    if (!map.current || !layer.current) return
    layer.current.clearLayers()
    if (!origin) return
    const circle = L.circle(origin, {
      radius: 500000,
      color: NAVY,
      weight: 1,
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(layer.current)
    L.circleMarker(origin, { radius: 9, color: NAVY, fillColor: "#ef4444", fillOpacity: 1 }).addTo(
      layer.current
    )
    places.forEach((place, i) => {
      L.circleMarker([place.latitude, place.longitude], {
        radius: i === 0 ? 14 : 9,
        color: NAVY,
        fillColor: PEACH,
        fillOpacity: 1,
        weight: 3,
      })
        .bindTooltip(`${i + 1}. ${place.name} · ${formatInr(place.net_per_trip)}`, {
          permanent: i === 0,
          direction: "top",
        })
        .addTo(layer.current!)
    })
    if (places.length === 0) {
      map.current.fitBounds(circle.getBounds())
      return
    }
    const bounds = L.latLngBounds([origin, ...places.map((p) => L.latLng(p.latitude, p.longitude))])
    map.current.fitBounds(bounds.pad(0.25), { maxZoom: 10 })
  }, [origin, places])

  return (
    <div
      ref={box}
      role="application"
      aria-label={label}
      className="relative z-0 h-[420px] w-full overflow-hidden rounded-2xl border-2 border-border"
    />
  )
}
