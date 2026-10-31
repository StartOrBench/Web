/**
 * Phone-friendly ESPN import. A bookmarklet (or an iOS Shortcut running the same script) reads the SWID and espn_s2
 * cookies on fantasy.espn.com and opens /import-league with them in the URL fragment, which browsers never send to a
 * server. The import page reads the fragment, wipes it, and parks it in sessionStorage across a sign-in detour.
 */

export interface EspnHandoff {
  swid: string
  espnS2: string
  /** From the ESPN page's `leagueId` query param; null when the script ran off a league page. */
  leagueId: string | null
}

export type HandoffTarget = 'bookmarklet' | 'shortcut'

const STORAGE_KEY = 'sob.espnHandoff'
const SIGN_IN_MESSAGE = 'Sign in at fantasy.espn.com first, then try again.'
const SWID_PATTERN = /^\{?[0-9A-Fa-f-]{36}\}?$/

/**
 * The script that runs on the ESPN page. It never contains a literal "#" (Shortcuts on iOS 17+ refuse scripts that do),
 * so the fragment separator is built with String.fromCharCode(35). Shortcuts also need completion() called: a failure
 * message is returned for the shortcut to show, while the bookmarklet uses alert().
 */
export function handoffScript(origin: string, target: HandoffTarget): string {
  const fail =
    target === 'shortcut'
      ? `completion(${JSON.stringify(SIGN_IN_MESSAGE)})`
      : `alert(${JSON.stringify(SIGN_IN_MESSAGE)})`
  const done = target === 'shortcut' ? ';completion("")' : ''
  return (
    'var c={};' +
    "document.cookie.split('; ').forEach(function(p){var i=p.indexOf('=');c[p.slice(0,i)]=p.slice(i+1)});" +
    `if(!c.SWID||!c.espn_s2){${fail}}else{` +
    "var q=new URLSearchParams({swid:c.SWID,s2:c.espn_s2,league:new URLSearchParams(location.search).get('leagueId')||''});" +
    `location.href=${JSON.stringify(`${origin}/import-league`)}+String.fromCharCode(35)+'espn&'+q${done}}`
  )
}

/** The bookmark address users paste in: the script wrapped so its variables stay off the ESPN page. */
export function buildBookmarklet(origin: string): string {
  return `javascript:(function(){${handoffScript(origin, 'bookmarklet')}})()`
}

/** Parses a fragment the script produced; null for any other fragment or one with unusable cookies. */
export function readHandoff(hash: string): EspnHandoff | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (!params.has('espn')) return null
  const swid = params.get('swid')?.trim() ?? ''
  const espnS2 = params.get('s2')?.trim() ?? ''
  const league = params.get('league')?.trim() ?? ''
  if (!SWID_PATTERN.test(swid) || espnS2 === '') return null
  return { swid, espnS2, leagueId: /^\d+$/.test(league) ? league : null }
}

/** Parks a hand-off for this tab only, so it survives the redirect through /login. */
export function stashHandoff(handoff: EspnHandoff): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(handoff))
  } catch {
    // Storage blocked (private mode, disabled site data): the user just pastes instead.
  }
}

export function peekHandoff(): EspnHandoff | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<EspnHandoff>
    if (typeof parsed.swid !== 'string' || typeof parsed.espnS2 !== 'string')
      return null
    return {
      swid: parsed.swid,
      espnS2: parsed.espnS2,
      leagueId: typeof parsed.leagueId === 'string' ? parsed.leagueId : null,
    }
  } catch {
    return null
  }
}

export function clearHandoff(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was stored if storage is blocked.
  }
}
