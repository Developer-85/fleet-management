const geocodeCache = new Map()
const inFlight = new Map()

export function needsLocationGeocode(label) {
  if (!label) return true
  const trimmed = String(label).trim()
  if (!trimmed || trimmed.toLowerCase() === 'location unavailable') return true
  return /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(trimmed)
}

function formatNominatimAddress(data) {
  const addr = data?.address || {}
  const primary =
    addr.neighbourhood ||
    addr.suburb ||
    addr.road ||
    addr.hamlet ||
    addr.village ||
    addr.town ||
    addr.city_district
  const city = addr.city || addr.town || addr.state_district || addr.county
  const parts = [primary, city].filter(Boolean)
  if (parts.length > 0) return parts.join(', ')
  if (data?.display_name) {
    return data.display_name.split(',').slice(0, 2).map((s) => s.trim()).join(', ')
  }
  return null
}

export async function reverseGeocodeCoords(lat, lon) {
  const numLat = Number(lat)
  const numLon = Number(lon)
  if (!Number.isFinite(numLat) || !Number.isFinite(numLon)) return null

  const key = `${numLat.toFixed(4)},${numLon.toFixed(4)}`
  if (geocodeCache.has(key)) return geocodeCache.get(key)
  if (inFlight.has(key)) return inFlight.get(key)

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(numLat)}&lon=${encodeURIComponent(numLon)}&zoom=16&addressdetails=1`
  const promise = fetch(url, {
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) return null
      const json = await res.json().catch(() => null)
      const label = formatNominatimAddress(json)
      if (label) geocodeCache.set(key, label)
      return label
    })
    .catch(() => null)
    .finally(() => {
      inFlight.delete(key)
    })

  inFlight.set(key, promise)
  return promise
}
