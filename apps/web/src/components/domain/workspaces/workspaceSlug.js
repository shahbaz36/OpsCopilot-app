/**
 * Sanitize partial user input into a lowercase alphanumeric + hyphen workspace slug.
 */
export function sanitizeSlugInput(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

/**
 * Finalize a workspace slug by trimming leading and trailing hyphens.
 */
export function finalizeSlug(value) {
  return sanitizeSlugInput(value).replace(/^-+|-+$/g, '')
}
