/**
 * Regenerates content/cadastral.json from Datafordeler (Matriklen2, GraphQL).
 *
 * The map shows a fixed set of parcels, so their geometry is stored as static
 * GeoJSON instead of being fetched at runtime. Run this only when the parcels
 * change:
 *
 *   DATAFORDELER_API_KEY=... npm run fetch:cadastral
 *
 * (or put DATAFORDELER_API_KEY in .env). Datafordeler returns geometry as WKT
 * in EPSG:25832 (ETRS89 / UTM 32N); it is converted here to GeoJSON in
 * EPSG:4326 (lon, lat).
 */
import { writeFile } from 'node:fs/promises'

const PARCELS = [
  { ejerlavskode: 211255, matrikelnummer: '16d' },
  { ejerlavskode: 211255, matrikelnummer: '17a' }
]

const ENDPOINT = 'https://graphql.datafordeler.dk/flexible/v1'
const OUTPUT = new URL('../content/cadastral.json', import.meta.url)

type Position = [number, number]
type Ring = Position[]
type PolygonCoords = Ring[]

interface JordstykkeNode {
  id_lokalId: string
  matrikelnummer: string
  registreretAreal: number | null
  lodfladeRepraesentationJordstykke: {
    nodes: { geometri: { wkt: string } | null }[]
  }
}

interface GraphQLResponse {
  data?: { MAT_Jordstykke?: { nodes: JordstykkeNode[] } }
  errors?: { message: string }[]
}

// --- ETRS89 / UTM zone 32N -> geographic (Krüger series, GRS80) -------------

const A_AXIS = 6378137
const FLATTENING = 1 / 298.257222101
const K0 = 0.9996
const FALSE_EASTING = 500000
const LON0 = (9 * Math.PI) / 180

const n = FLATTENING / (2 - FLATTENING)
const rectifyingRadius = (A_AXIS / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64)
const beta = [
  n / 2 - (2 * n ** 2) / 3 + (37 * n ** 3) / 96,
  n ** 2 / 48 + n ** 3 / 15,
  (17 * n ** 3) / 480
]
const delta = [
  2 * n - (2 * n ** 2) / 3 - 2 * n ** 3,
  (7 * n ** 2) / 3 - (8 * n ** 3) / 5,
  (56 * n ** 3) / 15
]

const round7 = (value: number) => Math.round(value * 1e7) / 1e7

const utm32ToLonLat = ([easting, northing]: Position): Position => {
  const xi = northing / (K0 * rectifyingRadius)
  const eta = (easting - FALSE_EASTING) / (K0 * rectifyingRadius)

  let xiPrime = xi
  let etaPrime = eta
  beta.forEach((b, i) => {
    const j = 2 * (i + 1)
    xiPrime -= b * Math.sin(j * xi) * Math.cosh(j * eta)
    etaPrime -= b * Math.cos(j * xi) * Math.sinh(j * eta)
  })

  const chi = Math.asin(Math.sin(xiPrime) / Math.cosh(etaPrime))
  const lat = delta.reduce((acc, d, i) => acc + d * Math.sin(2 * (i + 1) * chi), chi)
  const lon = LON0 + Math.atan2(Math.sinh(etaPrime), Math.cos(xiPrime))

  return [round7((lon * 180) / Math.PI), round7((lat * 180) / Math.PI)]
}

// --- WKT parsing (POLYGON / MULTIPOLYGON, optional Z) ------------------------

type Nested = number[] | Nested[]

// Recursive descent over "((x y, x y), (x y, ...))": a parenthesised group
// becomes an array, a bare "x y [z]" run becomes one coordinate.
const parseNested = (text: string): Nested => {
  let pos = 0
  const skipSpace = () => {
    while (text[pos] === ' ' || text[pos] === '\n' || text[pos] === '\t') pos++
  }
  const parseValue = (): Nested => {
    skipSpace()
    if (text[pos] !== '(') {
      const start = pos
      while (pos < text.length && text[pos] !== ',' && text[pos] !== ')') pos++
      return text.slice(start, pos).trim().split(/\s+/).map(Number)
    }
    pos++ // '('
    const items: Nested[] = []
    for (;;) {
      items.push(parseValue())
      skipSpace()
      if (text[pos] === ',') {
        pos++
      } else if (text[pos] === ')') {
        pos++
        return items as Nested
      } else {
        throw new Error(`Malformed WKT near position ${pos}`)
      }
    }
  }
  return parseValue()
}

const parseWkt = (wkt: string): PolygonCoords[] => {
  const match = /^\s*(MULTIPOLYGON|POLYGON)\s*(?:Z\s*)?(\(.*\))\s*$/is.exec(wkt)
  if (!match?.[1] || !match[2]) {
    throw new Error(`Unsupported WKT geometry: ${wkt.slice(0, 40)}…`)
  }
  const nested = parseNested(match[2])
  const polygons = (match[1].toUpperCase() === 'POLYGON' ? [nested] : nested) as unknown as number[][][][]
  return polygons.map(rings => rings.map(ring => ring.map(([x, y]) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error('WKT contains a non-numeric coordinate')
    }
    return [x, y] as Position
  })))
}

// Planar area in m² (shoelace) of the projected polygons, minus holes.
const projectedArea = (polygons: PolygonCoords[]) => {
  const ringArea = (ring: Ring) => Math.abs(ring.reduce((sum, [x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length]!
    return sum + x1 * y2 - x2 * y1
  }, 0)) / 2
  return polygons.reduce((total, [outer, ...holes]) =>
    total + (outer ? ringArea(outer) : 0) - holes.reduce((h, ring) => h + ringArea(ring), 0), 0)
}

// --- Datafordeler -------------------------------------------------------------

// Values are inlined as JSON string literals (valid GraphQL string syntax).
const buildQuery = (ejerlavskode: number, matrikelnummer: string, tid: string) => `{
  MAT_Jordstykke(
    first: 10
    virkningstid: ${JSON.stringify(tid)}
    registreringstid: ${JSON.stringify(tid)}
    where: {
      ejerlavLokalId: { eq: ${JSON.stringify(String(ejerlavskode))} }
      matrikelnummer: { eq: ${JSON.stringify(matrikelnummer)} }
    }
  ) {
    nodes {
      id_lokalId
      matrikelnummer
      registreretAreal
      lodfladeRepraesentationJordstykke(first: 10) {
        nodes { geometri { wkt } }
      }
    }
  }
}`

const fetchParcel = async (apiKey: string, ejerlavskode: number, matrikelnummer: string, tid: string) => {
  const url = new URL(ENDPOINT)
  url.searchParams.set('apikey', apiKey)

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: buildQuery(ejerlavskode, matrikelnummer, tid) })
  })
  if (response.status === 401 || response.status === 403) {
    throw new Error(`Datafordeler rejected the API key (HTTP ${response.status})`)
  }
  if (!response.ok) {
    throw new Error(`Datafordeler responded with HTTP ${response.status}: ${await response.text()}`)
  }

  const body = await response.json() as GraphQLResponse
  if (body.errors?.length) {
    throw new Error(`GraphQL errors: ${body.errors.map(e => e.message).join('; ')}`)
  }

  const nodes = body.data?.MAT_Jordstykke?.nodes ?? []
  if (nodes.length !== 1) {
    throw new Error(`Expected exactly 1 parcel for ${ejerlavskode} / ${matrikelnummer}, got ${nodes.length}`)
  }
  return nodes[0]!
}

const main = async () => {
  const apiKey = process.env.DATAFORDELER_API_KEY
  if (!apiKey) {
    throw new Error('Set DATAFORDELER_API_KEY (environment or .env) to a Datafordeler API key')
  }

  const tid = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  const fetchedOn = tid.slice(0, 10)
  const features = []

  for (const { ejerlavskode, matrikelnummer } of PARCELS) {
    const parcel = await fetchParcel(apiKey, ejerlavskode, matrikelnummer, tid)
    const wkts = parcel.lodfladeRepraesentationJordstykke.nodes
      .map(node => node.geometri?.wkt)
      .filter((wkt): wkt is string => Boolean(wkt))
    if (wkts.length === 0) {
      throw new Error(`Parcel ${ejerlavskode} / ${matrikelnummer} has no geometry`)
    }

    const projected = wkts.flatMap(parseWkt)
    const area = projectedArea(projected)
    const registered = parcel.registreretAreal
    console.log(`${ejerlavskode} / ${matrikelnummer}: geometry ${Math.round(area)} m², registered ${registered ?? '?'} m²`)
    if (registered && Math.abs(area - registered) / registered > 0.05) {
      console.warn('  ⚠ geometry area differs from the registered area by more than 5%')
    }

    const polygons = projected.map(rings => rings.map(ring => ring.map(utm32ToLonLat)))
    features.push({
      type: 'Feature',
      properties: {
        name: `Matr.nr. ${parcel.matrikelnummer}`,
        ejerlavskode,
        matrikelnummer: parcel.matrikelnummer,
        registreretAreal: registered,
        kilde: 'Datafordeler, Matriklen2',
        hentet: fetchedOn
      },
      geometry: polygons.length === 1
        ? { type: 'Polygon', coordinates: polygons[0] }
        : { type: 'MultiPolygon', coordinates: polygons }
    })
  }

  await writeFile(OUTPUT, `${JSON.stringify({ type: 'FeatureCollection', features }, null, 2)}\n`)
  console.log(`Wrote ${features.length} parcels to content/cadastral.json`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
