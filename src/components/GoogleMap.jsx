import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { STATUS_META } from '../data/statusMeta'
import { useFleet } from '../context/FleetContext'

const DEFAULT_CENTER = [20.5937, 78.9629]
const MAX_TRAIL_METERS = 100
const TRAIL_TTL_MS = 12000

// Nested layers all extending to the head (100m) so there are zero end-to-end joint seams
const TRAIL_BANDS = [
  { fromM: 0, toM: MAX_TRAIL_METERS, opacity: 0.08, weight: 3.5 },
  { fromM: 8, toM: MAX_TRAIL_METERS, opacity: 0.10, weight: 3.8 },
  { fromM: 16, toM: MAX_TRAIL_METERS, opacity: 0.12, weight: 4.1 },
  { fromM: 24, toM: MAX_TRAIL_METERS, opacity: 0.14, weight: 4.4 },
  { fromM: 32, toM: MAX_TRAIL_METERS, opacity: 0.16, weight: 4.7 },
  { fromM: 40, toM: MAX_TRAIL_METERS, opacity: 0.20, weight: 5.0 },
  { fromM: 50, toM: MAX_TRAIL_METERS, opacity: 0.35, weight: 5.0 },
]

function interpolateAtDistance(points, cumDists, targetDist) {
  if (targetDist <= 0) return { lat: points[0].lat, lng: points[0].lng }
  const lastIdx = points.length - 1
  if (targetDist >= cumDists[lastIdx]) return { lat: points[lastIdx].lat, lng: points[lastIdx].lng }

  let idx = 0
  while (idx < lastIdx - 1 && cumDists[idx + 1] < targetDist) {
    idx++
  }
  const d0 = cumDists[idx]
  const d1 = cumDists[idx + 1]
  const ratio = d1 > d0 ? (targetDist - d0) / (d1 - d0) : 0
  return {
    lat: points[idx].lat + (points[idx + 1].lat - points[idx].lat) * ratio,
    lng: points[idx].lng + (points[idx + 1].lng - points[idx].lng) * ratio,
  }
}

function extractTrailBandPath(points, cumDists, fromM, toM) {
  const total = cumDists[cumDists.length - 1]
  if (points.length < 2 || total <= fromM) return []
  const clampedTo = Math.min(total, toM)
  if (clampedTo <= fromM) return []

  const path = [interpolateAtDistance(points, cumDists, fromM)]
  for (let i = 1; i < points.length - 1; i++) {
    if (cumDists[i] > fromM && cumDists[i] < clampedTo) {
      path.push({ lat: points[i].lat, lng: points[i].lng })
    }
  }
  path.push(interpolateAtDistance(points, cumDists, clampedTo))
  return path
}

function syncTrailPolylines(trail, map) {
  const { points, polylines } = trail
  if (points.length < 2) {
    polylines.forEach((pl) => pl.setPath([]))
    return
  }

  const cumDists = [0]
  for (let i = 1; i < points.length; i++) {
    cumDists.push(
      cumDists[i - 1] +
        haversineMeters(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng)
    )
  }

  TRAIL_BANDS.forEach((band, idx) => {
    const pl = polylines[idx]
    const bandPath = extractTrailBandPath(points, cumDists, band.fromM, band.toM)
    if (bandPath.length >= 2) {
      if (pl.getMap() !== map) pl.setMap(map)
      pl.setPath(bandPath)
    } else {
      pl.setPath([])
    }
  })
}

function setTrailPolylinesMap(trail, targetMap) {
  trail.polylines.forEach((pl) => {
    if (pl.getMap() !== targetMap) pl.setMap(targetMap)
  })
}

// Trim trail from the tail side by age (TTL) and exact 100m max distance
function trimTrailPoints(points, now) {
  while (points.length > 0 && now - points[0].ts > TRAIL_TTL_MS) {
    points.shift()
  }
  if (points.length < 2) return points

  let accDist = 0
  let cutIdx = 0
  for (let i = points.length - 1; i > 0; i--) {
    const segDist = haversineMeters(
      points[i - 1].lat,
      points[i - 1].lng,
      points[i].lat,
      points[i].lng
    )
    if (accDist + segDist > MAX_TRAIL_METERS) {
      const remaining = Math.max(0, MAX_TRAIL_METERS - accDist)
      const ratio = segDist > 0 ? remaining / segDist : 0
      points[i - 1] = {
        lat: points[i].lat + (points[i - 1].lat - points[i].lat) * ratio,
        lng: points[i].lng + (points[i - 1].lng - points[i].lng) * ratio,
        ts: points[i - 1].ts,
      }
      cutIdx = i - 1
      break
    }
    accDist += segDist
  }
  if (cutIdx > 0) {
    points.splice(0, cutIdx)
  }
  return points
}

// Dark mode map styles matching #080a0d / #12151b dashboard theme
const DARK_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#0d1016' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6f7b8a' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0d1016' }] },
  {
    featureType: 'administrative',
    elementType: 'geometry',
    stylers: [{ color: '#1f2633' }],
  },
  {
    featureType: 'administrative.country',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#8b96a3' }],
  },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#a3aebc' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5b6572' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#11181f' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4d5c68' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.fill',
    stylers: [{ color: '#171c26' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6b7785' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry',
    stylers: [{ color: '#1e2532' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#242d3d' }],
  },
  {
    featureType: 'road.highway.controlled_access',
    elementType: 'geometry',
    stylers: [{ color: '#2b3649' }],
  },
  {
    featureType: 'road.local',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#535e6b' }],
  },
  {
    featureType: 'transit',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5b6572' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#070a0f' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#3b4654' }],
  },
]

// Inline SVG golf cart – top-down view, front faces UP (north at 0 deg heading)
function getCartSvg(bodyColor) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 160" width="100" height="160">
  <!-- soft ground shadow -->
  <ellipse cx="50" cy="86" rx="42" ry="70" fill="#000" opacity="0.15"/>
  <!-- wheels -->
  <g fill="#1f2638" stroke="#0f1422" stroke-width="1.5">
    <rect x="9"  y="26"  width="15" height="26" rx="5"/>
    <rect x="76" y="26"  width="15" height="26" rx="5"/>
    <rect x="9"  y="108" width="15" height="26" rx="5"/>
    <rect x="76" y="108" width="15" height="26" rx="5"/>
  </g>
  <!-- body -->
  <rect x="20" y="10" width="60" height="140" rx="20" fill="${bodyColor}" stroke="#2a3350" stroke-width="3"/>
  <!-- hood highlight -->
  <rect x="27" y="17" width="46" height="30" rx="12" fill="${bodyColor}" opacity="0.75"/>
  <!-- headlights -->
  <circle cx="33" cy="19" r="3.5" fill="#ffe27a" stroke="#2a3350" stroke-width="1"/>
  <circle cx="67" cy="19" r="3.5" fill="#ffe27a" stroke="#2a3350" stroke-width="1"/>
  <!-- windshield -->
  <path d="M28 50 L72 50 L69 63 L31 63 Z" fill="#bcd6ee" stroke="#2a3350" stroke-width="2" stroke-linejoin="round"/>
  <!-- roof canopy -->
  <rect x="22" y="60" width="56" height="76" rx="10" fill="${bodyColor}" stroke="#2a3350" stroke-width="3" opacity="0.85"/>
  <!-- roof grooves -->
  <g stroke="#2a3350" stroke-width="2.5" stroke-linecap="round" opacity="0.5">
    <line x1="40" y1="70" x2="40" y2="126"/>
    <line x1="60" y1="70" x2="60" y2="126"/>
  </g>
  <!-- tail lights -->
  <rect x="27" y="141" width="12" height="4" rx="2" fill="#e5484d"/>
  <rect x="61" y="141" width="12" height="4" rx="2" fill="#e5484d"/>
</svg>`
}

let googleMapsLibrariesPromise

function loadGoogleMapsLibraries(apiKey) {
  if (googleMapsLibrariesPromise) return googleMapsLibrariesPromise

  googleMapsLibrariesPromise = new Promise((resolve, reject) => {
    let timeoutId
    let script = document.getElementById('google-maps-js')
    const prevAuthFailure = window.gm_authFailure

    const finish = (error, controlPosition) => {
      clearTimeout(timeoutId)
      if (window.gm_authFailure === handleAuthFailure) {
        window.gm_authFailure = prevAuthFailure
      }
      if (error) {
        // Remove failed/timed-out script so a retry can inject a fresh tag.
        if (script && script.parentNode) {
          script.parentNode.removeChild(script)
        }
        googleMapsLibrariesPromise = null
        reject(error)
      } else {
        resolve(controlPosition)
      }
    }

    const handleAuthFailure = () => {
      if (typeof prevAuthFailure === 'function') prevAuthFailure()
      finish(new Error('Google Maps authentication failed. Check API key, billing, and allowed referrers.'))
    }
    window.gm_authFailure = handleAuthFailure

    const initLibraries = async () => {
      const mapsApi = window.google?.maps
      if (!mapsApi) {
        finish(new Error('Google Maps API failed to initialize'))
        return
      }
      try {
        if (mapsApi.Map && mapsApi.ControlPosition) {
          finish(null, mapsApi.ControlPosition)
          return
        }
        if (mapsApi.importLibrary) {
          const [, coreLibrary] = await Promise.all([
            mapsApi.importLibrary('maps'),
            mapsApi.importLibrary('core'),
          ])
          const cp = coreLibrary?.ControlPosition || mapsApi.ControlPosition
          if (!cp) throw new Error('Google Maps core library did not provide ControlPosition')
          finish(null, cp)
          return
        }
        finish(new Error('Google Maps API is incomplete'))
      } catch (error) {
        finish(error)
      }
    }

    timeoutId = setTimeout(() => finish(new Error('Google Maps timed out after 30s')), 30000)

    if (window.google?.maps?.Map && window.google?.maps?.ControlPosition) {
      finish(null, window.google.maps.ControlPosition)
      return
    }

    // If an old script tag exists without a ready maps API, replace it so load events fire cleanly.
    if (script && (script.dataset.failed === 'true' || script.dataset.loaded === 'true')) {
      script.parentNode?.removeChild(script)
      script = null
    }

    if (!script) {
      script = document.createElement('script')
      script.id = 'google-maps-js'
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=quarterly`
      script.async = true
      script.defer = true
      script.addEventListener(
        'load',
        () => {
          script.dataset.loaded = 'true'
          initLibraries()
        },
        { once: true }
      )
      script.addEventListener(
        'error',
        () => {
          script.dataset.failed = 'true'
          finish(new Error('Google Maps script failed to load (network or blocked by browser)'))
        },
        { once: true }
      )
      document.head.appendChild(script)
    } else {
      script.addEventListener('load', initLibraries, { once: true })
      script.addEventListener(
        'error',
        () => finish(new Error('Google Maps script failed to load (network or blocked by browser)')),
        { once: true }
      )
    }

    // A script can finish between the initial check and listener registration.
    if (window.google?.maps?.Map && window.google?.maps?.ControlPosition) {
      finish(null, window.google.maps.ControlPosition)
    }
  })

  return googleMapsLibrariesPromise
}

export function warmGoogleMaps() {
  const apiKey = import.meta.env.VITE_MAP_API_KEY
  if (apiKey) loadGoogleMapsLibraries(apiKey).catch(() => {})
}

// Dynamically loads Google Maps JavaScript API once for all map instances.
function useGoogleMaps() {
  const [controlPosition, setControlPosition] = useState(() => window.google?.maps?.ControlPosition || null)
  const [errorMessage, setErrorMessage] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState(() => {
    if (window.google?.maps?.Map && window.google?.maps?.ControlPosition) return 'ready'
    if (!import.meta.env.VITE_MAP_API_KEY) return 'missing-key'
    return 'loading'
  })

  useEffect(() => {
    let cancelled = false
    const apiKey = import.meta.env.VITE_MAP_API_KEY
    if (!apiKey) {
      setStatus('missing-key')
      return undefined
    }
    setStatus('loading')
    setErrorMessage('')
    loadGoogleMapsLibraries(apiKey)
      .then((position) => {
        if (!cancelled) {
          setControlPosition(position)
          setStatus('ready')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(err?.message || '')
          setStatus('error')
        }
      })

    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = useCallback(() => {
    setAttempt((n) => n + 1)
  }, [])

  return { status, controlPosition, errorMessage, retry }
}

function makeCartMarkerHtml({ color, heading = 0, name = '', mapStyle = 'Dark Mode' }) {
  const deg = Math.round(heading)

  const isStandardVector =
    String(mapStyle).toLowerCase().includes('standard') ||
    String(mapStyle).toLowerCase().includes('vector')

  const textColor = isStandardVector ? '#000000' : '#ffffff'
  const textShadow = isStandardVector
    ? '0 0 2px #ffffff, 0 0 4px #ffffff, 0 1px 2px rgba(255,255,255,0.95)'
    : '0 1px 3px rgba(0,0,0,0.95), 0 0 2px #000'

  const svgString = getCartSvg(color)
  const svgDataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString)

  return `
    <div class="golf-cart-marker" style="position:relative;display:flex;flex-direction:column;align-items:center;width:30px;height:54px;cursor:pointer;">
      <div class="golf-cart-rotator" style="width:25px;height:40px;display:flex;align-items:center;justify-content:center;transform:rotate(${deg}deg);transition:transform 0.12s linear;transform-origin:center;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.6));">
        <img src="${svgDataUri}" style="width:25px;height:40px;object-fit:contain;display:block;user-select:none;pointer-events:none;" alt="Golf Cart" />
      </div>
      ${name ? `
        <div style="position:absolute;top:42px;left:50%;transform:translateX(-50%);font-size:9px;font-weight:600;font-family:Inter,sans-serif;color:${textColor};text-shadow:${textShadow};letter-spacing:-0.1px;white-space:nowrap;pointer-events:none;z-index:2;line-height:11px;">
          ${name}
        </div>
      ` : ''}
    </div>
  `
}

function getGoogleMapConfig(style) {
  switch (style) {
    case 'Standard Vector':
      return { mapTypeId: 'roadmap', styles: null }
    case 'Satellite Hybrid':
      return { mapTypeId: 'hybrid', styles: null }
    case 'Dark Mode':
    default:
      return { mapTypeId: 'roadmap', styles: DARK_MAP_STYLES }
  }
}

// Synchronous Web Mercator pixel projection for grid clustering
function latLngToWorldPixel(lat, lng, zoom) {
  const scale = 256 * Math.pow(2, zoom)
  const x = ((lng + 180) / 360) * scale
  const sinLat = Math.sin((lat * Math.PI) / 180)
  const clampedSin = Math.max(-0.9999, Math.min(0.9999, sinLat))
  const y = (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * scale
  return { x, y }
}

// Compute compass bearing (0-360 deg, 0 = North) between two coordinates
function computeBearing(fromLat, fromLng, toLat, toLng) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const toDeg = (rad) => (rad * 180) / Math.PI
  const dLng = toRad(toLng - fromLng)
  const lat1 = toRad(fromLat)
  const lat2 = toRad(toLat)
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

// Haversine distance in meters between two coordinates
function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Shortest-arc angular interpolation (handles 359 -> 1 deg wrap-around)
function lerpAngle(fromDeg, toDeg, factor) {
  const diff = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180
  return (fromDeg + diff * factor + 360) % 360
}

function getRefreshIntervalMs(refreshInterval) {
  if (refreshInterval === 'Real-time') return 3000
  if (refreshInterval === '30s') return 30000
  if (refreshInterval === '1m') return 60000
  if (refreshInterval === 'Manual') return 4000
  return 10000
}

// Centripetal Catmull-Rom spline between p1 -> p2 using p0, p1, p2, p3 (never self-intersects)
function catmullRomSegment(p0, p1, p2, p3, subdivisions = 14) {
  const alpha = 0.5
  const distPow = (a, b) => {
    const dLat = b.lat - a.lat
    const dLng = b.lng - a.lng
    const d = Math.hypot(dLat, dLng)
    return Math.max(1e-7, Math.pow(d, alpha))
  }

  const t0 = 0
  const t1 = t0 + distPow(p0, p1)
  const t2 = t1 + distPow(p1, p2)
  const t3 = t2 + distPow(p2, p3)

  const pts = []
  for (let i = 0; i <= subdivisions; i++) {
    const t = t1 + ((t2 - t1) * i) / subdivisions
    const lerpPt = (a, b, ta, tb) => {
      const denom = tb - ta || 1e-7
      const w1 = (tb - t) / denom
      const w2 = (t - ta) / denom
      return {
        lat: a.lat * w1 + b.lat * w2,
        lng: a.lng * w1 + b.lng * w2,
      }
    }

    const A1 = lerpPt(p0, p1, t0, t1)
    const A2 = lerpPt(p1, p2, t1, t2)
    const A3 = lerpPt(p2, p3, t2, t3)
    const B1 = lerpPt(A1, A2, t0, t2)
    const B2 = lerpPt(A2, A3, t1, t3)
    pts.push(lerpPt(B1, B2, t1, t2))
  }
  pts[0] = p1
  pts[pts.length - 1] = p2
  return pts
}

// Heading-aware Cubic Hermite spline between p0 -> p1 using compass headings (degrees, 0 = North)
function hermiteSegmentWithHeadings(p0, p1, fromHeadingDeg, toHeadingDeg, subdivisions = 14) {
  const cosLat = Math.max(0.2, Math.cos((((p0.lat + p1.lat) * 0.5) * Math.PI) / 180))
  const dLat = p1.lat - p0.lat
  const dLngScaled = (p1.lng - p0.lng) * cosLat
  const chord = Math.hypot(dLat, dLngScaled)
  if (chord < 1e-8) return [p0, p1]

  const chordBearing = computeBearing(p0.lat, p0.lng, p1.lat, p1.lng)
  const h0 = Number.isFinite(fromHeadingDeg) ? fromHeadingDeg : chordBearing
  const h1 = Number.isFinite(toHeadingDeg) ? toHeadingDeg : chordBearing

  const angleDiff = Math.abs((((h1 - h0 + 540) % 360) - 180))
  // Dampen tangent length on sharp U-turns to avoid looping
  const tangentFactor = angleDiff > 110 ? 0.55 : 0.85
  const tangentLen = chord * tangentFactor

  const toVec = (deg) => {
    const rad = (deg * Math.PI) / 180
    return {
      lat: Math.cos(rad) * tangentLen,
      lng: (Math.sin(rad) * tangentLen) / cosLat,
    }
  }

  const m0 = toVec(h0)
  const m1 = toVec(h1)

  const pts = []
  for (let i = 0; i <= subdivisions; i++) {
    const t = i / subdivisions
    const t2 = t * t
    const t3 = t2 * t
    const h00 = 2 * t3 - 3 * t2 + 1
    const h10 = t3 - 2 * t2 + t
    const h01 = -2 * t3 + 3 * t2
    const h11 = t3 - t2

    pts.push({
      lat: h00 * p0.lat + h10 * m0.lat + h01 * p1.lat + h11 * m1.lat,
      lng: h00 * p0.lng + h10 * m0.lng + h01 * p1.lng + h11 * m1.lng,
    })
  }
  pts[0] = p0
  pts[pts.length - 1] = p1
  return pts
}

// Build smooth curve using Heading-Aware Cubic Hermite (or Catmull-Rom fallback)
function buildSmoothCurveFromHistory(history, fromPos, toPos, fromHeading, toHeading) {
  const dist = haversineMeters(fromPos.lat, fromPos.lng, toPos.lat, toPos.lng)
  if (dist < 1.5) return [fromPos, toPos]

  if (Number.isFinite(fromHeading) || Number.isFinite(toHeading)) {
    return hermiteSegmentWithHeadings(fromPos, toPos, fromHeading, toHeading, 14)
  }

  const pts = history && history.length >= 2 ? history : [fromPos, toPos]
  const n = pts.length
  const p2 = toPos
  const p1 = fromPos
  const p0 = n >= 3 ? pts[n - 3] : p1
  const p3 = p2
  return catmullRomSegment(p0, p1, p2, p3, 14)
}

const osrmPathCache = new Map()

// Optional self-hosted OSRM map-matching (/match/v1/driving/...) with Hermite spline fallback
async function fetchOsrmOrHermitePath(history, fromPos, toPos, fromHeading, toHeading) {
  const osrmBaseUrl = import.meta.env.VITE_OSRM_URL?.trim()?.replace(/\/+$/, '')
  const dist = haversineMeters(fromPos.lat, fromPos.lng, toPos.lat, toPos.lng)
  if (!osrmBaseUrl || dist < 3 || dist > 15000) {
    return buildSmoothCurveFromHistory(history, fromPos, toPos, fromHeading, toHeading)
  }

  const windowPts = (history && history.length >= 2 ? history : [fromPos, toPos]).slice(-8)
  const cacheKey = windowPts.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|')
  if (osrmPathCache.has(cacheKey)) {
    return osrmPathCache.get(cacheKey)
  }

  try {
    const coordsParam = windowPts.map((p) => `${p.lng},${p.lat}`).join(';')
    const url = `${osrmBaseUrl}/match/v1/driving/${coordsParam}?geometries=geojson&overview=full&tidy=true`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)

    if (res.ok) {
      const data = await res.json()
      const rawCoords = data?.matchings?.[0]?.geometry?.coordinates || []
      const matched = rawCoords.map(([lng, lat]) => ({ lat, lng }))

      if (matched.length >= 2) {
        let startIdx = 0
        let minStartDist = Infinity
        let endIdx = matched.length - 1
        let minEndDist = Infinity

        matched.forEach((pt, idx) => {
          const dStart = haversineMeters(pt.lat, pt.lng, fromPos.lat, fromPos.lng)
          if (dStart < minStartDist) {
            minStartDist = dStart
            startIdx = idx
          }
          const dEnd = haversineMeters(pt.lat, pt.lng, toPos.lat, toPos.lng)
          if (dEnd < minEndDist) {
            minEndDist = dEnd
            endIdx = idx
          }
        })

        if (endIdx > startIdx && minStartDist < 40 && minEndDist < 40) {
          const segment = matched.slice(startIdx, endIdx + 1)
          segment[0] = fromPos
          segment[segment.length - 1] = toPos
          if (osrmPathCache.size > 200) {
            const firstKey = osrmPathCache.keys().next().value
            osrmPathCache.delete(firstKey)
          }
          osrmPathCache.set(cacheKey, segment)
          return segment
        }
      }
    }
  } catch {
    // OSRM unavailable or timed out: fall back seamlessly to Heading-Aware Hermite Spline
  }

  return buildSmoothCurveFromHistory(history, fromPos, toPos, fromHeading, toHeading)
}

// Smooth an entire array of [lat, lng] waypoints for route playback
function smoothPolylineWaypoints(waypoints, subdivisions = 8) {
  if (!waypoints || waypoints.length < 2) {
    return (waypoints || []).map((wp) => ({ lat: wp[0], lng: wp[1] }))
  }
  const coords = waypoints.map((wp) => ({ lat: wp[0], lng: wp[1] }))
  if (coords.length === 2) {
    return catmullRomSegment(coords[0], coords[0], coords[1], coords[1], subdivisions)
  }

  const out = []
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)]
    const p1 = coords[i]
    const p2 = coords[i + 1]
    const p3 = coords[Math.min(coords.length - 1, i + 2)]
    const seg = catmullRomSegment(p0, p1, p2, p3, subdivisions)
    if (i > 0) seg.shift()
    out.push(...seg)
  }
  return out
}

// Lightweight OverlayView wrapper for arbitrary HTML markers, tooltips, and popups
function createHtmlOverlay({
  map,
  position,
  html,
  pane = 'overlayMouseTarget',
  anchorX = 0,
  anchorY = 0,
  transform = '',
  zIndex = 1,
  pointerEvents = 'auto',
  preventMapHits = false,
  onClick,
  onMouseEnter,
  onMouseLeave,
}) {
  const gmaps = window.google.maps

  class HtmlOverlay extends gmaps.OverlayView {
    constructor() {
      super()
      this.position = new gmaps.LatLng(position.lat, position.lng)
      this.html = html
      this.div = null
      this.setMap(map)
    }

    onAdd() {
      const div = document.createElement('div')
      div.style.position = 'absolute'
      div.style.zIndex = String(zIndex)
      div.style.pointerEvents = pointerEvents
      if (transform) div.style.transform = transform
      div.innerHTML = this.html

      if (preventMapHits && gmaps.OverlayView.preventMapHitsAndGesturesFrom) {
        gmaps.OverlayView.preventMapHitsAndGesturesFrom(div)
      }

      if (onClick) {
        div.addEventListener('click', (e) => {
          e.stopPropagation()
          onClick(e)
        })
      }
      if (onMouseEnter) {
        div.addEventListener('mouseenter', (e) => onMouseEnter(e))
      }
      if (onMouseLeave) {
        div.addEventListener('mouseleave', (e) => onMouseLeave(e))
      }

      this.div = div
      const panes = this.getPanes()
      if (panes && panes[pane]) {
        panes[pane].appendChild(div)
      }
    }

    draw() {
      if (!this.div) return
      const projection = this.getProjection()
      if (!projection) return
      const point = projection.fromLatLngToDivPixel(this.position)
      if (!point) return
      this.div.style.left = `${point.x - anchorX}px`
      this.div.style.top = `${point.y - anchorY}px`
    }

    onRemove() {
      if (this.div && this.div.parentNode) {
        this.div.parentNode.removeChild(this.div)
      }
      this.div = null
    }

    setPosition(nextPos) {
      this.position = new gmaps.LatLng(nextPos.lat, nextPos.lng)
      this.draw()
    }

    setHtml(nextHtml) {
      this.html = nextHtml
      if (this.div) {
        this.div.innerHTML = nextHtml
      }
    }
  }

  return new HtmlOverlay()
}

export default function GoogleMap({
  vehicles = [],
  height = '100%',
  zoom = 5,
  center = DEFAULT_CENTER,
  mapStyle,
  geofences,
  hideLegend = false,
  playbackData = null,
  showPlate = false,
  enableClustering = false,
  showGeofenceTooltip = true,
  showVehicleHoverTooltip = true,
  followVehicle = false,
  onUserDrag,
  recenterKey = 0,
}) {
  const { settings, geofences: contextGeofences, setSelectedVehicleId } = useFleet()
  const activeMapStyle = mapStyle || settings?.mapStyle || 'Dark Mode'
  const activeGeofences = useMemo(() => geofences || contextGeofences || [], [geofences, contextGeofences])

  const { status: mapsStatus, controlPosition, errorMessage, retry: retryMaps } = useGoogleMaps()
  const mapsReady = mapsStatus === 'ready' && Boolean(controlPosition)

  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const vehicleMarkersRef = useRef(new Map())
  const clusterMarkersRef = useRef([])
  const prevPositionsRef = useRef(new Map())
  const liveTrailsRef = useRef(new Map())
  const fencesRef = useRef([])
  const activePopupRef = useRef(null)
  const activePopupVehicleIdRef = useRef(null)
  const activeTooltipRef = useRef(null)
  const [active, setActive] = useState(false)
  const [currentZoom, setCurrentZoom] = useState(zoom)
  const overlayRef = useRef(null)
  const followVehicleRef = useRef(followVehicle)
  followVehicleRef.current = followVehicle
  const onUserDragRef = useRef(onUserDrag)
  onUserDragRef.current = onUserDrag

  // Refs for Route Playback layers
  const playbackLayersRef = useRef(null)
  const lastPlaybackTripIdRef = useRef(null)
  const pendingPlaybackBoundsRef = useRef(null)

  const clearPopup = () => {
    if (activePopupRef.current) {
      activePopupRef.current.setMap(null)
      activePopupRef.current = null
    }
    activePopupVehicleIdRef.current = null
  }

  const clearTooltip = () => {
    if (activeTooltipRef.current) {
      activeTooltipRef.current.setMap(null)
      activeTooltipRef.current = null
    }
  }

  const fitBoundsWithMaxZoom = (map, bounds, maxZoom = 16) => {
    const gmaps = window.google.maps
    map.fitBounds(bounds, 60)
    const listener = gmaps.event.addListenerOnce(map, 'idle', () => {
      if (map.getZoom() > maxZoom) {
        map.setZoom(maxZoom)
      }
    })
    return listener
  }

  // Register window handlers for popup action buttons
  useEffect(() => {
    window.__selectMapVehicle = (id) => {
      setSelectedVehicleId(id)
    }
    return () => {
      delete window.__selectMapVehicle
    }
  }, [setSelectedVehicleId])

  // Status counts for bottom legend overlay
  const statusCounts = useMemo(() => {
    const counts = { online: 0, idle: 0, alert: 0, offline: 0 }
    vehicles.forEach((v) => {
      if (counts[v.status] !== undefined) counts[v.status]++
    })
    return counts
  }, [vehicles])

  // Init map once Google Maps is loaded
  useEffect(() => {
    if (!mapsReady || !containerRef.current) return
    if (mapRef.current) return

    const gmaps = window.google.maps
    const { mapTypeId, styles } = getGoogleMapConfig(activeMapStyle)

    const map = new gmaps.Map(containerRef.current, {
      center: { lat: center[0], lng: center[1] },
      zoom,
      mapTypeId,
      styles,
      disableDefaultUI: true,
      zoomControl: true,
      zoomControlOptions: {
        position: controlPosition.RIGHT_BOTTOM,
      },
      scrollwheel: false,
      disableDoubleClickZoom: true,
      gestureHandling: 'cooperative',
      backgroundColor: '#080a0d',
    })

    mapRef.current = map
    setCurrentZoom(map.getZoom() ?? zoom)

    const zoomListener = map.addListener('zoom_changed', () => {
      const z = map.getZoom()
      if (typeof z === 'number') setCurrentZoom(z)
    })

    const clickListener = map.addListener('click', () => {
      clearPopup()
    })

    const dragListener = map.addListener('dragstart', () => {
      onUserDragRef.current?.()
    })

    const vehicleMarkersMap = vehicleMarkersRef.current
    const liveTrailsMap = liveTrailsRef.current
    const prevPositionsMap = prevPositionsRef.current

    return () => {
      gmaps.event.removeListener(zoomListener)
      gmaps.event.removeListener(clickListener)
      gmaps.event.removeListener(dragListener)
      vehicleMarkersMap.forEach((entry) => {
        if (entry.animFrameId) cancelAnimationFrame(entry.animFrameId)
        entry.overlay.setMap(null)
      })
      vehicleMarkersMap.clear()
      clusterMarkersRef.current.forEach((m) => m.setMap(null))
      clusterMarkersRef.current = []
      liveTrailsMap.forEach((trail) => setTrailPolylinesMap(trail, null))
      liveTrailsMap.clear()
      prevPositionsMap.clear()
      clearPopup()
      clearTooltip()
      mapRef.current = null
    }
  }, [mapsReady]) // eslint-disable-line react-hooks/exhaustive-deps

  // Automatically handle container resizing (fullscreen toggling, panel opening) without remounting
  useEffect(() => {
    if (!mapsReady || !containerRef.current) return
    const container = containerRef.current
    let resizeTimer = null
    const observer = new ResizeObserver(() => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        if (mapRef.current && window.google?.maps) {
          window.google.maps.event.trigger(mapRef.current, 'resize')
          if (
            pendingPlaybackBoundsRef.current &&
            container.clientWidth > 0 &&
            container.clientHeight > 0
          ) {
            const bounds = pendingPlaybackBoundsRef.current
            pendingPlaybackBoundsRef.current = null
            fitBoundsWithMaxZoom(mapRef.current, bounds, 16)
          }
        }
      }, 60)
    })
    observer.observe(container)
    return () => {
      clearTimeout(resizeTimer)
      observer.disconnect()
    }
  }, [mapsReady])

  // Handle map style updates
  useEffect(() => {
    if (!mapsReady || !mapRef.current) return
    const { mapTypeId, styles } = getGoogleMapConfig(activeMapStyle)
    mapRef.current.setOptions({ mapTypeId, styles })
  }, [activeMapStyle, mapsReady])

  // Handle geofences
  useEffect(() => {
    if (!mapsReady || !mapRef.current) return
    const gmaps = window.google.maps
    const map = mapRef.current

    fencesRef.current.forEach((f) => f.setMap(null))
    fencesRef.current = []

    activeGeofences.forEach((g) => {
      if (g.lat === null || g.lat === undefined || g.lon === null || g.lon === undefined) return
      const color = g.status === 'Active' ? '#00ff66' : '#f5a623'
      const circle = new gmaps.Circle({
        map,
        center: { lat: Number(g.lat), lng: Number(g.lon) },
        radius: (g.radius || 1) * 1000,
        strokeColor: color,
        strokeOpacity: 1,
        strokeWeight: 1.5,
        fillColor: color,
        fillOpacity: 0.1,
        clickable: showGeofenceTooltip,
      })

      if (showGeofenceTooltip) {
        circle.addListener('mouseover', (e) => {
          clearTooltip()
          const pos = e?.latLng
            ? { lat: e.latLng.lat(), lng: e.latLng.lng() }
            : { lat: Number(g.lat), lng: Number(g.lon) }
          activeTooltipRef.current = createHtmlOverlay({
            map,
            position: pos,
            pane: 'floatPane',
            zIndex: 1000,
            pointerEvents: 'none',
            transform: 'translate(-50%, calc(-100% - 10px))',
            html: `<div style="font-size:12px;font-weight:600;padding:4px 8px;background:#12151b;color:#e8edf2;border:1px solid #242a33;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,0.4);white-space:nowrap;">
              ${g.name} (${g.type})
            </div>`,
          })
        })
        circle.addListener('mouseout', () => {
          clearTooltip()
        })
      }

      fencesRef.current.push(circle)
    })

    return () => {
      fencesRef.current.forEach((f) => f.setMap(null))
      fencesRef.current = []
    }
  }, [mapsReady, activeGeofences, showGeofenceTooltip])

  const centerLat = center?.[0]
  const centerLng = center?.[1]
  const prevZoomPropRef = useRef(zoom)
  const prevCenterRef = useRef([centerLat, centerLng])
  const prevRecenterKeyRef = useRef(recenterKey)
  useEffect(() => {
    if (!mapsReady || !mapRef.current || centerLat === undefined || centerLng === undefined) return
    const zoomChanged = prevZoomPropRef.current !== zoom
    const centerChanged =
      prevCenterRef.current[0] !== centerLat || prevCenterRef.current[1] !== centerLng
    const recenterRequested = prevRecenterKeyRef.current !== recenterKey
    prevZoomPropRef.current = zoom
    prevCenterRef.current = [centerLat, centerLng]
    prevRecenterKeyRef.current = recenterKey

    if (playbackData?.route) {
      if (recenterRequested) {
        const pt = playbackData.route.points?.[playbackData.currentIndex || 0]
        if (pt) {
          mapRef.current.panTo({ lat: pt.lat, lng: pt.lon })
        }
        if (zoomChanged) {
          mapRef.current.setZoom(zoom)
        }
      }
      return
    }

    // Only update view if not currently in playback mode
    if (zoomChanged || centerChanged || recenterRequested) {
      const targetVehicleId = vehicles.length === 1 ? vehicles[0]?.id : null
      const activeEntry = targetVehicleId ? vehicleMarkersRef.current.get(targetVehicleId) : null
      const targetPos =
        followVehicleRef.current && activeEntry?.currentPos
          ? activeEntry.currentPos
          : { lat: centerLat, lng: centerLng }
      mapRef.current.setCenter(targetPos)
      if (zoomChanged) {
        mapRef.current.setZoom(zoom)
      }
    }
  }, [centerLat, centerLng, mapsReady, zoom, playbackData, recenterKey, vehicles])

  // Update vehicle markers, road-snapped continuous queue, progressive #22ba66 trails, and smooth steering
  const refreshIntervalSetting = settings?.refreshInterval
  useEffect(() => {
    if (!mapsReady || !mapRef.current) return
    const gmaps = window.google.maps
    const map = mapRef.current
    const pollIntervalMs = getRefreshIntervalMs(refreshIntervalSetting)

    // Always rebuild cluster badges when zoom/vehicles change
    clusterMarkersRef.current.forEach((m) => m.setMap(null))
    clusterMarkersRef.current = []
    clearTooltip()

    // If playback is active, hide static markers and live trails so animated route vehicle is the focal point
    if (playbackData?.route) {
      clearPopup()
      vehicleMarkersRef.current.forEach((entry) => {
        if (entry.animFrameId) cancelAnimationFrame(entry.animFrameId)
        entry.overlay.setMap(null)
      })
      vehicleMarkersRef.current.clear()
      liveTrailsRef.current.forEach((trail) => setTrailPolylinesMap(trail, null))
      return
    }

    const validVehicles = vehicles.filter(
      (v) => v && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lon))
    )
    const validVehicleIds = new Set(validVehicles.map((v) => v.id))

    // Remove trails and position history for vehicles no longer present
    liveTrailsRef.current.forEach((trail, id) => {
      if (!validVehicleIds.has(id)) {
        setTrailPolylinesMap(trail, null)
        liveTrailsRef.current.delete(id)
        prevPositionsRef.current.delete(id)
      }
    })

    // Partition vehicles into single markers vs clusters
    const singleVehicles = new Map()
    const clusterGroups = []

    if (enableClustering && currentZoom < 16 && validVehicles.length > 1) {
      const CELL_SIZE = 56
      const cells = new Map()

      validVehicles.forEach((v) => {
        const pt = latLngToWorldPixel(Number(v.lat), Number(v.lon), currentZoom)
        const cellKey = `${Math.floor(pt.x / CELL_SIZE)}:${Math.floor(pt.y / CELL_SIZE)}`
        if (!cells.has(cellKey)) cells.set(cellKey, [])
        cells.get(cellKey).push(v)
      })

      cells.forEach((group) => {
        if (group.length === 1) {
          const v = group[0]
          singleVehicles.set(v.id, { v, lat: Number(v.lat), lon: Number(v.lon) })
        } else {
          clusterGroups.push(group)
        }
      })
    } else {
      // Track coordinates to apply slight offset jitter for overlapping markers in depot yards
      const coordCounts = {}
      validVehicles.forEach((v) => {
        const baseLat = Number(v.lat)
        const baseLon = Number(v.lon)
        const key = `${baseLat.toFixed(3)},${baseLon.toFixed(3)}`
        const count = coordCounts[key] || 0
        coordCounts[key] = count + 1

        let lat = baseLat
        let lon = baseLon
        if (count > 0) {
          const angle = count * (Math.PI / 3)
          const radius = 0.0008 * Math.ceil(count / 6)
          lat += Math.sin(angle) * radius
          lon += Math.cos(angle) * radius
        }
        singleVehicles.set(v.id, { v, lat, lon })
      })
    }

    // Remove individual markers for vehicles that are now clustered or removed
    vehicleMarkersRef.current.forEach((entry, id) => {
      if (!singleVehicles.has(id)) {
        if (entry.animFrameId) cancelAnimationFrame(entry.animFrameId)
        entry.overlay.setMap(null)
        vehicleMarkersRef.current.delete(id)
        if (activePopupVehicleIdRef.current === id) {
          clearPopup()
        }
        const trail = liveTrailsRef.current.get(id)
        if (trail) setTrailPolylinesMap(trail, null)
      }
    })

    // Helper to append a point to a vehicle's progressive #22ba66 trail (100m max, 5-band taper)
    const appendTrailPoint = (vehicleId, point, force = false) => {
      const now = Date.now()
      let trail = liveTrailsRef.current.get(vehicleId)
      if (!trail) {
        const points = [{ lat: point.lat, lng: point.lng, ts: now }]
        const polylines = TRAIL_BANDS.map(
          (band, idx) =>
            new gmaps.Polyline({
              map,
              path: [],
              strokeColor: '#22ba66',
              strokeWeight: band.weight,
              strokeOpacity: band.opacity,
              zIndex: 5 + idx,
            })
        )
        trail = { points, polylines }
        liveTrailsRef.current.set(vehicleId, trail)
        return
      }

      const lastPt = trail.points[trail.points.length - 1]
      if (!lastPt || force || haversineMeters(lastPt.lat, lastPt.lng, point.lat, point.lng) >= 1) {
        trail.points.push({ lat: point.lat, lng: point.lng, ts: now })
        trimTrailPoints(trail.points, now)
        syncTrailPolylines(trail, map)
      }
    }

    // Helper to drive continuous waypoint queue animation for a vehicle
    const runVehicleQueue = (vehicleId, entry) => {
      if (entry.animFrameId) return

      const step = (now) => {
        if (!vehicleMarkersRef.current.has(vehicleId)) {
          entry.animFrameId = null
          return
        }

        if (!entry.activeSegment) {
          const nextSeg = entry.queue.shift()
          if (!nextSeg || nextSeg.waypoints.length < 2) {
            entry.animFrameId = null
            return
          }

          const { waypoints, durationMs } = nextSeg
          const cumDistances = [0]
          let totalDist = 0
          for (let i = 1; i < waypoints.length; i++) {
            totalDist += haversineMeters(
              waypoints[i - 1].lat,
              waypoints[i - 1].lng,
              waypoints[i].lat,
              waypoints[i].lng
            )
            cumDistances.push(totalDist)
          }

          // Speed up slightly if multiple segments are queued so we stay near real-time
          const adjustedDuration =
            entry.queue.length > 0 ? Math.max(800, durationMs * 0.65) : durationMs

          entry.activeSegment = {
            waypoints,
            cumDistances,
            totalDist,
            startTime: now,
            durationMs: adjustedDuration,
          }
          appendTrailPoint(vehicleId, waypoints[0], true)
        }

        const seg = entry.activeSegment
        const elapsed = now - seg.startTime
        const t = Math.min(1, elapsed / seg.durationMs)

        let nextPos = seg.waypoints[seg.waypoints.length - 1]
        let targetHeading = entry.currentHeading

        if (seg.totalDist > 0.1) {
          const targetDist = t * seg.totalDist
          let idx = 0
          while (idx < seg.cumDistances.length - 2 && seg.cumDistances[idx + 1] < targetDist) {
            idx++
          }
          const segStartDist = seg.cumDistances[idx]
          const segEndDist = seg.cumDistances[idx + 1]
          const segLen = Math.max(0.0001, segEndDist - segStartDist)
          const localT = Math.min(1, Math.max(0, (targetDist - segStartDist) / segLen))

          const p1 = seg.waypoints[idx]
          const p2 = seg.waypoints[idx + 1]
          nextPos = {
            lat: p1.lat + (p2.lat - p1.lat) * localT,
            lng: p1.lng + (p2.lng - p1.lng) * localT,
          }
          if (haversineMeters(p1.lat, p1.lng, p2.lat, p2.lng) > 0.2) {
            targetHeading = computeBearing(p1.lat, p1.lng, p2.lat, p2.lng)
          }
        }

        entry.currentPos = nextPos
        entry.currentHeading = lerpAngle(entry.currentHeading, targetHeading, 0.2)
        entry.overlay.setPosition(nextPos)

        // Smooth 60fps steering rotation without rebuilding DOM
        const rotEl = entry.overlay.div?.querySelector('.golf-cart-rotator')
        if (rotEl) {
          rotEl.style.transform = `rotate(${Math.round(entry.currentHeading)}deg)`
        }

        // Progressive #22ba66 trail drawn behind the moving vehicle
        appendTrailPoint(vehicleId, nextPos, t >= 1)

        if (activePopupVehicleIdRef.current === vehicleId && activePopupRef.current) {
          activePopupRef.current.setPosition(nextPos)
        }

        if (followVehicleRef.current && mapRef.current) {
          mapRef.current.setCenter(nextPos)
        }

        if (t >= 1) {
          entry.activeSegment = null
          if (entry.queue.length > 0) {
            entry.animFrameId = requestAnimationFrame(step)
          } else {
            entry.animFrameId = null
          }
        } else {
          entry.animFrameId = requestAnimationFrame(step)
        }
      }

      entry.animFrameId = requestAnimationFrame(step)
    }

    // Upsert individual vehicle markers with road-snapped continuous movement
    singleVehicles.forEach(({ v, lat, lon }) => {
      const trail = liveTrailsRef.current.get(v.id)
      if (trail) {
        syncTrailPolylines(trail, map)
      }

      const meta = STATUS_META[v.status] || STATUS_META.offline
      const color = meta.color.startsWith('var')
        ? { online: '#00ff66', idle: '#f5a623', alert: '#ff5c5c', offline: '#5b6572' }[v.status] || '#5b6572'
        : meta.color

      const trackedHeading = prevPositionsRef.current.get(v.id)?.heading
      const initialHeading = v.heading !== undefined
        ? v.heading
        : trackedHeading !== undefined
          ? trackedHeading
          : ((parseInt(String(v.id || '').replace(/\D/g, '') || '1', 10) * 67 + 35) % 360)

      const primaryLabel = showPlate ? (v.plate || v.name) : v.name
      const secondaryLine = showPlate ? `${v.name} · ${v.model}` : `${v.plate} · ${v.model}`

      const battColorHex = v.battery > 50 ? '#00ff66' : v.battery > 20 ? '#f5a623' : '#ff5c5c'
      const battIconSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${battColorHex}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect width="16" height="10" x="2" y="7" rx="2" ry="2"/><line x1="22" x2="22" y1="11" y2="13"/></svg>`

      const tooltipContent = `
        <div class="leaflet-custom-tooltip">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:700;">
            <span>${primaryLabel}</span>
            <span style="font-size:10px;font-family:JetBrains Mono,monospace;color:${color};background:${color}15;padding:1px 5px;border-radius:4px;border:1px solid ${color}30;text-transform:uppercase;">
              ${v.status}
            </span>
          </div>
          <div style="margin-top:3px;font-size:11px;color:#8b96a3;display:flex;align-items:center;gap:4px;">
            <span>${v.model}</span> · <span style="color:#e8edf2;font-family:JetBrains Mono,monospace;">${v.speed > 0 ? `${v.speed} km/h` : 'Stopped'}</span>
          </div>
          <div style="margin-top:6px;display:flex;align-items:center;gap:6px;">
            <span style="display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:4px;background:${battColorHex}15;border:1px solid ${battColorHex}30;font-size:10.5px;font-weight:700;font-family:JetBrains Mono,monospace;color:${battColorHex};">
              ${battIconSvg}
              ${v.battery}%
            </span>
          </div>
        </div>
      `

      const popupContent = `
        <div style="position:relative;">
          <div class="leaflet-custom-popup">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:13px;font-weight:700;color:#f0f4f8;">${primaryLabel}</span>
              <span style="font-size:10px;font-family:JetBrains Mono,monospace;color:${color};background:${color}20;padding:2px 6px;border-radius:4px;border:1px solid ${color}40;text-transform:uppercase;font-weight:700;">
                ${v.status}
              </span>
            </div>
            <div style="margin-top:3px;font-size:11px;color:#8b96a3;font-family:JetBrains Mono,monospace;">
              ${secondaryLine}
            </div>
            <div style="margin-top:8px;display:flex;align-items:center;justify-content:space-between;font-size:11px;">
              <span style="color:#8b96a3;">Speed</span>
              <span style="font-weight:600;color:#f0f4f8;font-family:JetBrains Mono,monospace;">${v.speed > 0 ? `${v.speed} km/h` : 'Stopped'}</span>
            </div>
            <div style="margin-top:6px;display:flex;align-items:center;justify-content:space-between;">
              <span style="color:#8b96a3;font-size:11px;">Battery</span>
              <span style="display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:4px;background:${battColorHex}15;border:1px solid ${battColorHex}30;font-size:10.5px;font-weight:700;font-family:JetBrains Mono,monospace;color:${battColorHex};">
                ${battIconSvg}
                ${v.battery}%
              </span>
            </div>
            <div style="margin-top:10px;padding-top:8px;border-top:1px solid #242a33;">
              <button onclick="window.__selectMapVehicle('${v.id}')" style="width:100%;padding:6px 8px;font-size:11px;font-weight:600;background:#00ff6620;color:#00ff66;border:1px solid #00ff6640;border-radius:6px;cursor:pointer;transition:all 0.2s;text-align:center;">
                View Telemetry Details
              </button>
            </div>
          </div>
          <div style="width:10px;height:10px;background:#12151b;border-right:1px solid #242a33;border-bottom:1px solid #242a33;transform:rotate(45deg);margin:-5px auto 0;"></div>
        </div>
      `

      const existingEntry = vehicleMarkersRef.current.get(v.id)
      if (!existingEntry) {
        const startPos = { lat, lng: lon }
        prevPositionsRef.current.set(v.id, {
          lat,
          lng: lon,
          heading: initialHeading,
        })

        const entry = {
          currentPos: startPos,
          lastQueuedPos: startPos,
          rawHistory: [startPos],
          currentHeading: initialHeading,
          queue: [],
          activeSegment: null,
          animFrameId: null,
          pendingPromise: Promise.resolve(),
          popupContent,
          tooltipContent,
          overlay: null,
        }

        entry.overlay = createHtmlOverlay({
          map,
          position: entry.currentPos,
          html: makeCartMarkerHtml({
            color,
            heading: initialHeading,
            name: primaryLabel,
            mapStyle: activeMapStyle,
          }),
          pane: 'overlayMouseTarget',
          anchorX: 15,
          anchorY: 20,
          zIndex: 10,
          preventMapHits: true,
          onClick: () => {
            clearTooltip()
            clearPopup()
            activePopupVehicleIdRef.current = v.id
            activePopupRef.current = createHtmlOverlay({
              map,
              position: entry.currentPos,
              html: entry.popupContent,
              pane: 'floatPane',
              zIndex: 1100,
              pointerEvents: 'auto',
              preventMapHits: true,
              transform: 'translate(-50%, calc(-100% - 24px))',
            })
          },
          onMouseEnter: () => {
            if (!showVehicleHoverTooltip) return
            clearTooltip()
            activeTooltipRef.current = createHtmlOverlay({
              map,
              position: entry.currentPos,
              html: entry.tooltipContent,
              pane: 'floatPane',
              zIndex: 1000,
              pointerEvents: 'none',
              transform: 'translate(-50%, calc(-100% - 22px))',
            })
          },
          onMouseLeave: () => {
            if (showVehicleHoverTooltip) clearTooltip()
          },
        })

        vehicleMarkersRef.current.set(v.id, entry)
      } else {
        existingEntry.popupContent = popupContent
        existingEntry.tooltipContent = tooltipContent

        if (!existingEntry.activeSegment && !existingEntry.animFrameId) {
          existingEntry.overlay.setHtml(
            makeCartMarkerHtml({
              color,
              heading: existingEntry.currentHeading,
              name: primaryLabel,
              mapStyle: activeMapStyle,
            })
          )
        }

        if (activePopupVehicleIdRef.current === v.id && activePopupRef.current) {
          activePopupRef.current.setHtml(popupContent)
        }

        const fromPos = { ...existingEntry.lastQueuedPos }
        const toPos = { lat, lng: lon }
        const moved =
          Math.abs(fromPos.lat - toPos.lat) > 0.00001 ||
          Math.abs(fromPos.lng - toPos.lng) > 0.00001

        if (moved) {
          existingEntry.lastQueuedPos = toPos
          existingEntry.rawHistory.push(toPos)
          if (existingEntry.rawHistory.length > 8) {
            existingEntry.rawHistory.shift()
          }
          const durationMs = Math.max(1200, Math.min(pollIntervalMs * 0.95, 12000))

          const fromHeading = existingEntry.currentHeading
          const toHeading = v.heading !== undefined
            ? v.heading
            : computeBearing(fromPos.lat, fromPos.lng, toPos.lat, toPos.lng)

          prevPositionsRef.current.set(v.id, {
            lat,
            lng: lon,
            heading: toHeading,
          })

          const historySnapshot = [...existingEntry.rawHistory]
          if (import.meta.env.VITE_OSRM_URL?.trim()) {
            existingEntry.pendingPromise = existingEntry.pendingPromise
              .then(() => fetchOsrmOrHermitePath(historySnapshot, fromPos, toPos, fromHeading, toHeading))
              .then((waypoints) => {
                if (!vehicleMarkersRef.current.has(v.id)) return
                existingEntry.queue.push({ waypoints, durationMs })
                runVehicleQueue(v.id, existingEntry)
              })
          } else {
            const waypoints = buildSmoothCurveFromHistory(
              historySnapshot,
              fromPos,
              toPos,
              fromHeading,
              toHeading
            )
            existingEntry.queue.push({ waypoints, durationMs })
            runVehicleQueue(v.id, existingEntry)
          }
        }
      }
    })

    // Render cluster markers
    clusterGroups.forEach((group) => {
      const avgLat = group.reduce((sum, v) => sum + Number(v.lat), 0) / group.length
      const avgLon = group.reduce((sum, v) => sum + Number(v.lon), 0) / group.length
      const onlineCount = group.filter((v) => v.status === 'online').length
      const idleCount = group.filter((v) => v.status === 'idle').length
      const alertCount = group.filter((v) => v.status === 'alert').length
      const offlineCount = group.filter((v) => v.status === 'offline').length

      const clusterColor = alertCount > 0
        ? '#ff5c5c'
        : onlineCount > 0
          ? '#00ff66'
          : idleCount > 0
            ? '#f5a623'
            : '#7d8896'

      const size = group.length >= 20 ? 44 : group.length >= 10 ? 38 : 34
      const clusterHtml = `
        <div style="width:${size}px;height:${size}px;border-radius:9999px;background:#12151b;border:2px solid ${clusterColor};box-shadow:0 0 0 4px ${clusterColor}28, 0 4px 12px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-family:JetBrains Mono,monospace;font-size:${group.length >= 100 ? '11px' : '12.5px'};font-weight:700;color:${clusterColor};cursor:pointer;">
          ${group.length}
        </div>
      `

      const clusterTooltip = `
        <div class="leaflet-custom-tooltip">
          <div style="font-size:12px;font-weight:700;color:#f0f4f8;">${group.length} Vehicles in Cluster</div>
          <div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:6px;font-size:10.5px;font-family:JetBrains Mono,monospace;">
            ${onlineCount > 0 ? `<span style="color:#00ff66;">${onlineCount} online</span>` : ''}
            ${idleCount > 0 ? `<span style="color:#f5a623;">${idleCount} idle</span>` : ''}
            ${alertCount > 0 ? `<span style="color:#ff5c5c;">${alertCount} alert</span>` : ''}
            ${offlineCount > 0 ? `<span style="color:#8b96a3;">${offlineCount} offline</span>` : ''}
          </div>
          <div style="margin-top:4px;font-size:10px;color:#8b96a3;">Click to zoom in</div>
        </div>
      `

      const clusterMarker = createHtmlOverlay({
        map,
        position: { lat: avgLat, lng: avgLon },
        html: clusterHtml,
        pane: 'overlayMouseTarget',
        anchorX: size / 2,
        anchorY: size / 2,
        zIndex: 20,
        preventMapHits: true,
        onMouseEnter: () => {
          clearTooltip()
          activeTooltipRef.current = createHtmlOverlay({
            map,
            position: { lat: avgLat, lng: avgLon },
            html: clusterTooltip,
            pane: 'floatPane',
            zIndex: 1000,
            pointerEvents: 'none',
            transform: `translate(-50%, calc(-100% - ${Math.round(size / 2) + 4}px))`,
          })
        },
        onMouseLeave: clearTooltip,
        onClick: () => {
          clearTooltip()
          clearPopup()
          const bounds = new gmaps.LatLngBounds()
          group.forEach((v) => bounds.extend({ lat: Number(v.lat), lng: Number(v.lon) }))
          const ne = bounds.getNorthEast()
          const sw = bounds.getSouthWest()
          const hasSpread = Math.abs(ne.lat() - sw.lat()) > 0.0005 || Math.abs(ne.lng() - sw.lng()) > 0.0005
          if (hasSpread) {
            fitBoundsWithMaxZoom(map, bounds, 16)
          } else {
            map.panTo({ lat: avgLat, lng: avgLon })
            map.setZoom(Math.min(18, Math.max(16, currentZoom + 3)))
          }
        },
      })

      clusterMarkersRef.current.push(clusterMarker)
    })
  }, [mapsReady, vehicles, playbackData?.route, activeMapStyle, showPlate, enableClustering, currentZoom, showVehicleHoverTooltip, refreshIntervalSetting])

  // Smoothly erode live trails from the tail side over time (12s TTL)
  useEffect(() => {
    if (!mapsReady) return
    const timer = setInterval(() => {
      if (liveTrailsRef.current.size === 0) return
      const now = Date.now()
      liveTrailsRef.current.forEach((trail, id) => {
        const prevLen = trail.points.length
        trimTrailPoints(trail.points, now)
        if (trail.points.length === 0) {
          setTrailPolylinesMap(trail, null)
          liveTrailsRef.current.delete(id)
        } else if (trail.points.length !== prevLen) {
          syncTrailPolylines(trail, mapRef.current)
        }
      })
    }, 150)
    return () => clearInterval(timer)
  }, [mapsReady])

  // Route Playback on Map Layer Handler
  useEffect(() => {
    if (!mapsReady || !mapRef.current) return
    const gmaps = window.google.maps
    const map = mapRef.current

    const cleanupPlayback = () => {
      if (playbackLayersRef.current) {
        playbackLayersRef.current.underglow?.setMap(null)
        playbackLayersRef.current.plannedLine?.setMap(null)
        playbackLayersRef.current.traveledLine?.setMap(null)
        playbackLayersRef.current.vehicleMarker?.setMap(null)
        playbackLayersRef.current.vehicleTooltip?.setMap(null)
        playbackLayersRef.current = null
      }
    }

    // If playback is stopped, clean up playback layers
    if (!playbackData?.route) {
      pendingPlaybackBoundsRef.current = null
      cleanupPlayback()
      lastPlaybackTripIdRef.current = null
      return
    }

    const { route, currentIndex = 0 } = playbackData
    const currentPoint = route.points[currentIndex] || route.points[0]
    const tripId = route.trip.id || route.trip.tripNumber

    const activeVehicle =
      route.vehicle ||
      vehicles.find((v) => v.id === route.trip?.vehicleId) ||
      vehicles[0]

    let vehicleColor = '#00ff66'
    if (activeVehicle) {
      const meta = STATUS_META[activeVehicle.status] || STATUS_META.offline
      vehicleColor = meta.color?.startsWith('var')
        ? { online: '#00ff66', idle: '#f5a623', alert: '#ff5c5c', offline: '#5b6572' }[activeVehicle.status] || '#5b6572'
        : meta.color || '#00ff66'
    }
    const playbackName = showPlate
      ? (activeVehicle?.plate || activeVehicle?.name || route.trip.tripNumber || '')
      : (activeVehicle?.name || route.trip.tripNumber || '')

    const PLAYBACK_SUBDIVISIONS = 8
    const pathCoords = smoothPolylineWaypoints(route.waypoints || [], PLAYBACK_SUBDIVISIONS)
    const traveledCoords = pathCoords.slice(0, Math.min(pathCoords.length, currentIndex * PLAYBACK_SUBDIVISIONS + 1))
    const currentPos = { lat: currentPoint.lat, lng: currentPoint.lon }
    const playbackTooltipHtml = `
      <div style="font-size:11.5px;padding:4px 8px;background:#12151b;color:#e8edf2;border:1px solid #242a33;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,0.45);white-space:nowrap;">
        <strong>${playbackName}</strong>: ${currentPoint.speed} km/h · ${currentPoint.battery}%
      </div>
    `

    // If new playback route is loaded
    if (!playbackLayersRef.current || lastPlaybackTripIdRef.current !== tripId) {
      cleanupPlayback()
      lastPlaybackTripIdRef.current = tripId

      // 1. Path Underglow
      const underglow = new gmaps.Polyline({
        map,
        path: pathCoords,
        strokeColor: '#00ff66',
        strokeWeight: 9,
        strokeOpacity: 0.18,
        zIndex: 1,
      })

      // 2. Base Planned Route Line (dashed sky blue)
      const plannedLine = new gmaps.Polyline({
        map,
        path: pathCoords,
        strokeOpacity: 0,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 0.45,
              strokeColor: '#38bdf8',
              strokeWeight: 4,
              scale: 3,
            },
            offset: '0',
            repeat: '14px',
          },
        ],
        zIndex: 2,
      })

      // 3. Traveled Line (solid high-contrast neon green)
      const traveledLine = new gmaps.Polyline({
        map,
        path: traveledCoords,
        strokeColor: '#00ff66',
        strokeWeight: 5,
        strokeOpacity: 0.95,
        zIndex: 3,
      })

      // 4. Playback Vehicle Marker
      const playbackHeading = currentPoint.heading ?? 0
      const vehicleMarker = createHtmlOverlay({
        map,
        position: currentPos,
        html: makeCartMarkerHtml({
          color: vehicleColor,
          heading: playbackHeading,
          name: playbackName,
          mapStyle: activeMapStyle,
        }),
        pane: 'overlayMouseTarget',
        anchorX: 15,
        anchorY: 20,
        zIndex: 30,
      })

      const vehicleTooltip = createHtmlOverlay({
        map,
        position: currentPos,
        html: playbackTooltipHtml,
        pane: 'floatPane',
        zIndex: 1000,
        pointerEvents: 'none',
        transform: 'translate(-50%, calc(-100% - 22px))',
      })

      playbackLayersRef.current = {
        underglow,
        plannedLine,
        traveledLine,
        vehicleMarker,
        vehicleTooltip,
      }

      // Auto-fit bounds to display the entire route in the viewport
      gmaps.event.trigger(map, 'resize')
      const routeBounds = new gmaps.LatLngBounds()
      pathCoords.forEach((pt) => routeBounds.extend(pt))
      const container = containerRef.current
      if (container && container.clientWidth > 0 && container.clientHeight > 0) {
        pendingPlaybackBoundsRef.current = null
        fitBoundsWithMaxZoom(map, routeBounds, 16)
      } else {
        pendingPlaybackBoundsRef.current = routeBounds
      }
    } else {
      // Fast incremental updates during playback ticks / scrub
      const layers = playbackLayersRef.current
      if (layers.traveledLine) {
        layers.traveledLine.setPath(traveledCoords)
      }
      if (layers.vehicleMarker) {
        layers.vehicleMarker.setPosition(currentPos)
        const playbackHeading = currentPoint.heading ?? 0
        layers.vehicleMarker.setHtml(
          makeCartMarkerHtml({
            color: vehicleColor,
            heading: playbackHeading,
            name: playbackName,
            mapStyle: activeMapStyle,
          })
        )
      }
      if (layers.vehicleTooltip) {
        layers.vehicleTooltip.setPosition(currentPos)
        layers.vehicleTooltip.setHtml(playbackTooltipHtml)
      }
      if (followVehicleRef.current) {
        map.panTo(currentPos)
      }
    }
  }, [mapsReady, playbackData, activeMapStyle, vehicles, showPlate])

  useEffect(() => {
    const handler = (e) => {
      if (overlayRef.current && !overlayRef.current.contains(e.target)) {
        setActive(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    if (!mapRef.current) return
    mapRef.current.setOptions({
      scrollwheel: active,
      gestureHandling: active ? 'greedy' : 'cooperative',
    })
  }, [active])

  if (mapsStatus === 'missing-key' || mapsStatus === 'error') {
    return (
      <div style={{ height }} className="flex flex-col items-center justify-center gap-2 rounded-xl border border-line bg-panel-2 p-6 text-center">
        <span className="font-display text-sm font-semibold text-hi">
          {mapsStatus === 'missing-key' ? 'Google Maps API Key Missing' : 'Failed to Load Google Maps'}
        </span>
        <span className="text-xs text-dim max-w-md">
          {mapsStatus === 'missing-key'
            ? 'Set VITE_MAP_API_KEY in your .env file to initialize the map.'
            : (errorMessage || 'Check your VITE_MAP_API_KEY configuration and network connection.')}
        </span>
        {mapsStatus === 'error' && (
          <button
            type="button"
            onClick={retryMaps}
            className="mt-1 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-hi hover:border-accent/40 hover:bg-hover transition-colors cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    )
  }

  if (!mapsReady) {
    return (
      <div style={{ height }} className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-panel-2 p-6 animate-pulse">
        <div className="h-8 w-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
        <div className="flex flex-col items-center gap-1">
          <span className="font-display text-sm font-semibold text-hi">Initializing Map Engine</span>
          <span className="text-xs text-dim">Loading Google Maps…</span>
        </div>
      </div>
    )
  }

  return (
    <div ref={overlayRef} style={{ height, position: 'relative' }} className="w-full" onClick={() => setActive(true)}>
      <style>{`
        .gm-style .gm-style-iw-c { background: transparent !important; box-shadow: none !important; padding: 0 !important; }
        .gm-style .gm-style-cc { opacity: 0.65; }
      `}</style>

      <div
        ref={containerRef}
        role="region"
        aria-label="Interactive Fleet Tracking Map"
        style={{ width: '100%', height: '100%', zIndex: 1, background: '#080a0d' }}
        className="rounded-xl overflow-hidden"
      />

      {/* Floating Bottom Fleet Status Legend Overlay (hidden during active playback to give room for player) */}
      {!hideLegend && !playbackData?.route && (
        <div className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-10 flex w-fit max-w-[calc(100%-3.75rem)] sm:max-w-[calc(100%-4.5rem)] flex-wrap items-center gap-x-2 gap-y-1 sm:gap-3 rounded-lg sm:rounded-xl border border-line/80 bg-panel-2/85 px-2 py-1 sm:px-3.5 sm:py-2 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-medium text-hi whitespace-nowrap">
            <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-accent shrink-0" />
            <span>Online (<strong className="font-mono tabular-nums">{statusCounts.online}</strong>)</span>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-medium text-hi whitespace-nowrap">
            <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-amber shrink-0" />
            <span>Idle (<strong className="font-mono tabular-nums">{statusCounts.idle}</strong>)</span>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-medium text-hi whitespace-nowrap">
            <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-red shrink-0" />
            <span>Alert (<strong className="font-mono tabular-nums">{statusCounts.alert}</strong>)</span>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-medium text-hi whitespace-nowrap">
            <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-gray shrink-0" />
            <span>Offline (<strong className="font-mono tabular-nums">{statusCounts.offline}</strong>)</span>
          </div>
        </div>
      )}

      {!active && (
        <div
          aria-label="Activate map scroll zoom"
          style={{
            position: 'absolute', inset: 0, zIndex: 5,
            background: 'transparent', cursor: 'pointer',
          }}
        />
      )}
    </div>
  )
}
