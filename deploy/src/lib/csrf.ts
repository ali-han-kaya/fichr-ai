import { NextResponse } from 'next/server'

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0' || hostname === '::1' || hostname === '[::1]'
}

function requestOrigins(request: Request, requestUrl: URL): Set<string> {
  const origins = new Set([requestUrl.origin])

  // Next standalone advertises request.url as 0.0.0.0 even when the browser
  // reaches http://localhost. Only a loopback Host may bridge that local-only gap;
  // arbitrary Host/x-forwarded-* values never enter the allowlist.
  if (isLoopbackHost(requestUrl.hostname)) {
    const host = request.headers.get('host')?.trim()
    if (host) {
      try {
        const hostUrl = new URL(`${requestUrl.protocol}//${host}`)
        if (isLoopbackHost(hostUrl.hostname)) origins.add(hostUrl.origin)
      } catch {
        // Ignore a malformed Host; the request URL remains the source of truth.
      }
    }
  }

  return origins
}

// Browsers send Origin on cross-origin and same-origin POST/PATCH/DELETE requests.
// Requests without Origin (curl, server-to-server) are intentionally allowed; this
// is a CSRF boundary, not authentication. Proxy headers such as x-forwarded-host
// are deliberately not trusted: clients can spoof them and bypass the check.
export function rejectForeignOrigin(request: Request): NextResponse | null {
  const originHeader = request.headers.get('origin')
  if (originHeader === null) return null

  let origin: string
  let requestUrl: URL
  try {
    const parsed = new URL(originHeader)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return forbiddenOriginResponse()
    }
    origin = parsed.origin
    requestUrl = new URL(request.url)
  } catch {
    return forbiddenOriginResponse()
  }

  if (!requestOrigins(request, requestUrl).has(origin)) return forbiddenOriginResponse()
  return null
}

function forbiddenOriginResponse() {
  return NextResponse.json(
    {
      error: 'Yabancı origin reddedildi.',
      code: 'CSRF_ORIGIN_MISMATCH',
    },
    { status: 403, headers: { Vary: 'Origin' } },
  )
}
