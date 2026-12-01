const CANONICAL_PRODUCTION_ORIGIN = 'https://valoriainstitute.com'
const CANONICAL_STAGING_ORIGIN = 'https://staging.valoriainstitute.com'

// Staging acceptance marker: canonical callback and confirmation origins are covered.
// Authentication and assessment handoffs must finish on the canonical site
// origin. In particular, never mint confirmation links on the legacy Vercel
// hostname: its cookies are isolated from the production custom domain.
function getValuSiteOrigin(requestUrl) {
  try {
    const request = new URL(requestUrl)
    const hostname = request.hostname.toLowerCase()

    if (hostname === 'staging.valoriainstitute.com') return CANONICAL_STAGING_ORIGIN
    if (hostname === 'valoriainstitute.com' || hostname === 'www.valoriainstitute.com' || hostname === 'valoria-final.vercel.app') {
      return CANONICAL_PRODUCTION_ORIGIN
    }
    if (hostname === 'localhost' || hostname === '127.0.0.1') return request.origin
    return null
  } catch {
    return null
  }
}

module.exports = { getValuSiteOrigin }
