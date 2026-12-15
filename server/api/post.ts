import { createError, defineEventHandler } from 'nuxt/server'

export default defineEventHandler(async (): Promise<Post[]> => {
  try {
    const client = getSanityClient()
    return await client.fetch<Post[]>('*[_type == "post"] | order(_createdAt desc)')
  } catch (error) {
    console.error('Failed to fetch posts from Sanity:', error)
    throw createError({
      status: 500,
      statusText: 'Failed to fetch blog posts'
    })
  }
})
