function stringSeed(str) {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function buildRouteFromLocations(vehicle, trip, locationPoints = []) {
  if (!trip || !Array.isArray(locationPoints) || locationPoints.length === 0) return null

  const valid = locationPoints.filter(
    (p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))
  )
  if (valid.length === 0) return null

  const startBatt = Number(trip.startBattery) || Number(vehicle?.battery) || 90
  const endBatt = Number(trip.endBattery) || startBatt
  const totalDistFromTrip = parseFloat(trip.distance)

  let cumulativeKm = 0
  const rawDistances = valid.map((p, i) => {
    if (i > 0) {
      cumulativeKm += haversineKm(
        Number(valid[i - 1].lat),
        Number(valid[i - 1].lon),
        Number(p.lat),
        Number(p.lon)
      )
    }
    return cumulativeKm
  })
  const measuredTotalKm = cumulativeKm > 0 ? cumulativeKm : (Number.isFinite(totalDistFromTrip) ? totalDistFromTrip : 0)

  const waypoints = []
  const points = valid.map((p, i) => {
    const lat = Number(Number(p.lat).toFixed(6))
    const lon = Number(Number(p.lon).toFixed(6))
    const t = valid.length > 1 ? i / (valid.length - 1) : 1
    waypoints.push([lat, lon])

    let heading = Number(p.heading)
    if (!Number.isFinite(heading) || (heading === 0 && i < valid.length - 1)) {
      const next = valid[i + 1]
      if (next) {
        const dLon = (Number(next.lon) - lon) * Math.cos(((lat + Number(next.lat)) / 2) * (Math.PI / 180))
        const dLat = Number(next.lat) - lat
        if (dLon !== 0 || dLat !== 0) {
          heading = Math.round((Math.atan2(dLon, dLat) * (180 / Math.PI) + 360) % 360)
        } else {
          heading = 0
        }
      } else {
        heading = 0
      }
    }

    const battery =
      p.battery !== null && p.battery !== undefined && Number.isFinite(Number(p.battery))
        ? Math.round(Number(p.battery))
        : Math.round(startBatt - t * (startBatt - endBatt))

    return {
      index: i,
      lat,
      lon,
      speed: Number.isFinite(Number(p.speed)) ? Math.round(Number(p.speed)) : 0,
      battery,
      distanceKm: rawDistances[i].toFixed(1),
      percent: Math.round(t * 100),
      heading,
      timestamp: p.timestamp || null,
    }
  })

  return {
    vehicle,
    trip,
    waypoints,
    points,
    startPoint: points[0],
    endPoint: points[points.length - 1],
    totalDistanceKm: measuredTotalKm.toFixed ? Number(measuredTotalKm.toFixed(1)) : measuredTotalKm,
    duration: trip.duration,
    isRealGps: true,
  }
}

export function generateTripRoute(vehicle, trip, numPoints = 50) {
  if (!trip) return null

  const baseLat = Number(vehicle?.lat) || 20.5937
  const baseLon = Number(vehicle?.lon) || 78.9629

  const seed = stringSeed(String(trip.id || trip.tripNumber || 'trip_seed'))
  const angle = (seed % 360) * (Math.PI / 180)

  // Trip distance in km
  const tripDistKm = parseFloat(trip.distance) || 12.0
  // Convert distance roughly to coordinate delta (1 deg ~ 111 km)
  const degSpan = Math.min(0.12, Math.max(0.03, (tripDistKm / 111) * 0.9))

  const hasTripCoordinates = [trip.startLat, trip.startLon, trip.endLat, trip.endLon]
    .every((value) => value !== null && value !== undefined && Number.isFinite(Number(value)))
  const startLat = hasTripCoordinates ? Number(trip.startLat) : baseLat - Math.sin(angle) * (degSpan * 0.5)
  const startLon = hasTripCoordinates ? Number(trip.startLon) : baseLon - Math.cos(angle) * (degSpan * 0.5)
  const endLat = hasTripCoordinates ? Number(trip.endLat) : baseLat + Math.sin(angle) * (degSpan * 0.5)
  const endLon = hasTripCoordinates ? Number(trip.endLon) : baseLon + Math.cos(angle) * (degSpan * 0.5)

  const startBatt = Number(trip.startBattery) || 90
  const endBatt = Number(trip.endBattery) || 75
  const avgSpd = parseFloat(trip.avgSpeed) || 30
  const maxSpd = parseFloat(trip.maxSpeed) || Math.round(avgSpd * 1.45)

  const points = []
  const waypoints = []

  // Create smooth bezier-like path with realistic road turn perturbations
  const midPerturbX = Math.sin(seed * 0.17) * (degSpan * 0.35)
  const midPerturbY = Math.cos(seed * 0.23) * (degSpan * 0.35)

  for (let i = 0; i < numPoints; i++) {
    const t = i / (numPoints - 1)

    // Quadratic bezier curve interpolation
    const oneMinusT = 1 - t
    const cLat = (startLat + endLat) / 2 + midPerturbX
    const cLon = (startLon + endLon) / 2 + midPerturbY

    let lat = oneMinusT * oneMinusT * startLat + 2 * oneMinusT * t * cLat + t * t * endLat
    let lon = oneMinusT * oneMinusT * startLon + 2 * oneMinusT * t * cLon + t * t * endLon

    // Small road turn variations (except at endpoints)
    if (i > 0 && i < numPoints - 1) {
      const roadJitter = Math.sin(i * 1.3 + seed) * (degSpan * 0.04)
      lat += roadJitter * Math.cos(angle)
      lon -= roadJitter * Math.sin(angle)
    }

    // Realistic speed profile: slow at start/stop, faster in mid sections
    const speedCurve = Math.sin(t * Math.PI)
    const currentSpeed = Math.round(15 + speedCurve * (avgSpd - 10) + Math.sin(i * 2.1) * 4)
    const clampedSpeed = Math.max(8, Math.min(Math.round(maxSpd), currentSpeed))

    // Battery linear-ish discharge
    const currentBatt = Math.round(startBatt - t * (startBatt - endBatt))
    const currentDist = (t * tripDistKm).toFixed(1)

    points.push({
      index: i,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      speed: clampedSpeed,
      battery: currentBatt,
      distanceKm: currentDist,
      percent: Math.round(t * 100),
    })

    waypoints.push([Number(lat.toFixed(6)), Number(lon.toFixed(6))])
  }

  // Calculate smooth vehicle heading for each point with continuous angle unwrapping for curves
  let prevHeading = 0
  for (let i = 0; i < points.length; i++) {
    if (i < points.length - 1) {
      const p1 = points[i]
      const p2 = points[i + 1]
      const dLon = (p2.lon - p1.lon) * Math.cos(((p1.lat + p2.lat) / 2) * (Math.PI / 180))
      const dLat = p2.lat - p1.lat
      const rawHeading = (Math.atan2(dLon, dLat) * (180 / Math.PI) + 360) % 360
      if (i === 0) {
        prevHeading = rawHeading
      } else {
        // Unwrapping ensures shortest angular path (< 180 deg) when turning across North (0/360 boundary)
        const diff = ((rawHeading - (prevHeading % 360) + 540) % 360) - 180
        prevHeading = prevHeading + diff
      }
      points[i].heading = Math.round(prevHeading)
    } else {
      points[i].heading = points[i - 1]?.heading ?? 0
    }
  }

  return {
    vehicle,
    trip,
    waypoints,
    points,
    startPoint: points[0],
    endPoint: points[points.length - 1],
    totalDistanceKm: tripDistKm,
    duration: trip.duration,
  }
}
