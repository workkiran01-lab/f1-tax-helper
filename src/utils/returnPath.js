// Where to send someone after they sign in. A signed-out visitor who opens a signed-in screen
// (say /chat) is sent to /login; once they sign in they should land on that screen, not Home.
//
// The path comes from router state or, across the Google redirect, from session storage, so it
// is checked before use: only a same-site path is accepted, never another host
// ("//evil.example", "/\evil.example", "https:..."), and never the sign-in screens themselves.
const KEY = 'f1_return_to'
const DEFAULT_PATH = '/home'
const NOT_A_DESTINATION = /^\/(login|auth\/callback)(?:[/?#]|$)/

export function safeReturnPath(value) {
  if (typeof value !== 'string' || value.length > 300) return DEFAULT_PATH
  if (!/^\/(?![/\\])[A-Za-z0-9\-._~/?=&#%+:@!$'()*,;]*$/.test(value)) return DEFAULT_PATH
  if (NOT_A_DESTINATION.test(value)) return DEFAULT_PATH
  return value
}

// The path the route guard recorded, from React Router's location state.
export function returnPathFromState(state) {
  return safeReturnPath(state?.from)
}

// Google sign-in leaves the site and comes back to /auth/callback, which loses router state.
export function rememberReturnPath(path) {
  try {
    sessionStorage.setItem(KEY, safeReturnPath(path))
  } catch {
    // Storage blocked: the student lands on Home, which is the old behaviour.
  }
}

export function takeReturnPath() {
  try {
    const value = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return safeReturnPath(value)
  } catch {
    return DEFAULT_PATH
  }
}
