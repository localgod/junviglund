<template>
  <UContainer class="py-8">
    <h1 class="sr-only">
      Kort over Junviglund
    </h1>

      <div
        class="h-[80dvh] w-full overflow-hidden rounded-lg shadow-lg"
        role="region"
        aria-label="Interaktivt kort over Junviglund"
      >
        <!-- https://github.com/Gugustinette/Nuxt-Leaflet -->
        <LMap :zoom="zoom" :center="center" :use-global-leaflet="false">
          <LTileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="&copy; <a href='https://www.openstreetmap.org/'>OpenStreetMap</a> contributors"
            layer-type="base"
            name="OpenStreetMap"
          />
          <LGeoJson
            :geojson="combined"
            :options-style="geoStyler"
            :options="{ onEachFeature }"
          />
        </LMap>
      </div>
  </UContainer>
</template>

<script setup lang="ts">
import { LMap, LTileLayer, LGeoJson } from '@vue-leaflet/vue-leaflet'
import type { Layer, PointExpression, StyleFunction } from 'leaflet'

// Import GeoJSON files directly from root content directory
// Using relative paths: app/pages/mapView.vue -> ../../content/
import plantingData from '../../content/planting.json'
import buildingsData from '../../content/buildings.json'
import planningData from '../../content/planning.json'
// TODO(#1365): re-enable once content/cadastral.json has been generated with
// `npm run fetch:cadastral` (needs a Datafordeler API key).
// import cadastralData from '../../content/cadastral.json'

const zoom = 17
const center: PointExpression = [55.4097702, 11.8698327]

// Use imported GeoJSON data
const planting = plantingData as MapFeatureCollection
const buildings = buildingsData as MapFeatureCollection
const planning = planningData as MapFeatureCollection
// Parcel boundaries, regenerated with `npm run fetch:cadastral` (disabled, see #1365)
// const cadastral = cadastralData as MapFeatureCollection

// Combine all features
const combined: MapFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // ...cadastral.features, (disabled, see #1365)
    ...planting.features,
    ...buildings.features,
    ...planning.features
  ]
}

useSeoMeta({
  title: 'Kort',
  description: 'Interaktivt kort over Junviglund med bygninger, beplantning og matrikeldata.'
})

const onEachFeature = (feature: MapFeature, layer: Layer) => {
  if (feature?.properties?.name) {
    const name = feature.properties.name
    const hektar = feature.properties.hektar ?? 'ukendt'
    const sorts = feature.properties.sorts

    if (Array.isArray(sorts)) {
      const listItems = sorts.map((sort: string) => `<li>${sort}</li>`).join('')
      layer.bindPopup(`<h6>${name}</h6> <p>(${hektar} hektar)</p> <ul>${listItems}</ul>`)
    } else {
      layer.bindPopup(`<h6>${name}</h6>`)
    }
  }
}

const geoStyler: StyleFunction = (feature) => {
  const props = feature?.properties
  return {
    color: props?.stroke ?? '#cccccc',
    weight: props?.['stroke-width'] ?? 1,
    opacity: props?.['stroke-opacity'] ?? 1,
    fillOpacity: props?.['fill-opacity'] ?? 0.5,
    fillColor: props?.fill ?? '#cccccc'
  }
}
</script>
