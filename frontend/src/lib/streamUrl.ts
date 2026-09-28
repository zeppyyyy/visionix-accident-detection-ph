export interface ParsedStreamUrl {
  scheme:   'rtsp' | 'http'
  host:     string
  port:     number | null
  username: string
  password: string
  path:     string
}

const safeDecode = (s: string): string => {
  try { return decodeURIComponent(s) } catch { return s }
}

/**
 * Split a pasted camera URL into form fields. Credentials end at the LAST '@' before the first '/',
 * so an unencoded '@' in the password is tolerated. Returns null when it cannot be understood.
 */
export const parseStreamUrl = (input: string): ParsedStreamUrl | null => {
  const raw = input.trim()
  if (!raw) return null
  const m = /^([A-Za-z][A-Za-z0-9+.-]*):\/\//.exec(raw)
  const scheme = (m ? m[1] : 'rtsp').toLowerCase()
  if (scheme !== 'rtsp' && scheme !== 'http' && scheme !== 'https') return null
  const rest = m ? raw.slice(m[0].length) : raw

  const slash = rest.indexOf('/')
  const authority = slash === -1 ? rest : rest.slice(0, slash)
  const path = slash === -1 ? '/' : rest.slice(slash)

  const at = authority.lastIndexOf('@')
  const userinfo = at === -1 ? '' : authority.slice(0, at)
  const hostport = at === -1 ? authority : authority.slice(at + 1)
  const colon = userinfo.indexOf(':')
  const username = safeDecode(colon === -1 ? userinfo : userinfo.slice(0, colon))
  const password = colon === -1 ? '' : safeDecode(userinfo.slice(colon + 1))

  let host = hostport
  let port: number | null = null
  if (hostport.startsWith('[')) {
    const end = hostport.indexOf(']')
    if (end === -1) return null
    host = hostport.slice(1, end)
    const tail = hostport.slice(end + 1)
    if (tail) {
      if (!/^:\d+$/.test(tail)) return null
      port = Number(tail.slice(1))
    }
  } else if ((hostport.match(/:/g) ?? []).length === 1) {
    const [h, p] = hostport.split(':')
    if (!/^\d+$/.test(p)) return null
    host = h
    port = Number(p)
  }
  if (!host) return null
  if (port !== null && (port < 1 || port > 65535)) return null

  return { scheme: scheme === 'rtsp' ? 'rtsp' : 'http', host, port, username, password, path }
}
