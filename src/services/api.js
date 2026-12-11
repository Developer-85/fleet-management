/**
 * Fleet Tracking API Client
 * Wire POST /fleet-tracking/graphql operations for locations, device last info, and timeline
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/fleet-tracking/graphql'

/**
 * Execute a GraphQL request. A failed request returns null so callers can show
 * an empty or error state rather than fabricated telemetry.
 */
export async function fetchGraphQL(query, variables = {}) {
  try {
    const response = await fetch(API_BASE, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables })
    })

    if (!response.ok) {
      throw new Error(`GraphQL query failed: ${response.status} ${response.statusText}`)
    }

    const json = await response.json()
    if (json.errors) {
      throw new Error(json.errors[0]?.message || 'GraphQL error')
    }

    return json.data
  } catch (err) {
    console.warn('[API Client] Request failed:', err.message)
    return null
  }
}

/**
 * Historical Locations GraphQL Operation (Locations)
 * POST /fleet-tracking/graphql
 */
export const LOCATIONS_QUERY = `
  query Locations($deviceId: String!, $startTime: String, $endTime: String) {
    Locations(deviceId: $deviceId, startTime: $startTime, endTime: $endTime) {
      timestamp
      lat
      lon
      speed
      battery
      heading
      locationName
    }
  }
`

export async function fetchHistoricalLocations(deviceId, startTime, endTime) {
  const data = await fetchGraphQL(LOCATIONS_QUERY, { deviceId, startTime, endTime })
  if (data?.Locations) {
    return data.Locations
  }

  return []

  return points
}

/**
 * Timeline Details GraphQL Operation (getTimelineDetailsByIMEI)
 * POST /fleet-tracking/graphql
 */
export const TIMELINE_QUERY = `
  query getTimelineDetailsByIMEI($imei: String!, $limit: Int) {
    getTimelineDetailsByIMEI(imei: $imei, limit: $limit) {
      id
      timestamp
      eventType
      message
      severity
      location
      metadata
    }
  }
`

export async function fetchTimelineDetailsByIMEI(imei, limit = 10) {
  const data = await fetchGraphQL(TIMELINE_QUERY, { imei, limit })
  if (data?.getTimelineDetailsByIMEI) {
    return data.getTimelineDetailsByIMEI
  }

  return []
}
