import { createClient, type SanityClient } from '@sanity/client'
import { useRuntimeConfig } from 'nuxt/server'

let client: SanityClient | null = null

/**
 * Get or create a singleton Sanity client instance
 * This prevents creating a new client on every API request
 */
export function getSanityClient(): SanityClient {
  if (!client) {
    const runtimeConfig = useRuntimeConfig()
    
    if (!runtimeConfig.sanityProjectId || !runtimeConfig.sanityDataset) {
      throw new Error('Missing Sanity configuration: SANITY_PROJECT_ID and SANITY_DATASET must be set')
    }
    
    client = createClient({
      projectId: runtimeConfig.sanityProjectId,
      dataset: runtimeConfig.sanityDataset,
      useCdn: true,
      apiVersion: '2024-10-02' // Pinned Sanity API version; bump deliberately and re-test queries
    })
  }
  
  return client
}
