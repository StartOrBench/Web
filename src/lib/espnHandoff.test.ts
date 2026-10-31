// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildBookmarklet,
  clearHandoff,
  handoffScript,
  peekHandoff,
  readHandoff,
  stashHandoff,
} from './espnHandoff'

const ORIGIN = 'https://sob.example'
const SWID = '{ABCDEF01-2345-6789-ABCD-EF0123456789}'
// Real espn_s2 values are already percent-encoded in the cookie jar and must round-trip untouched.
const S2 = 'AEBx%2Fy%2Bz%3D%3D'

/** Runs the ESPN-side script against fake page globals and reports what it did. */
function runOnEspn(
  script: string,
  cookie: string,
  search = '?leagueId=42&seasonId=2026',
) {
  const location = { search, href: '' }
  const alert = vi.fn()
  const completion = vi.fn()
  new Function('document', 'location', 'alert', 'completion', script)(
    { cookie },
    location,
    alert,
    completion,
  )
  return { href: location.href, alert, completion }
}

const signedIn = `country=us; SWID=${SWID}; espn_s2=${S2}; region=ccpa`

describe('handoffScript', () => {
  it('never contains a literal # (Shortcuts on iOS 17+ reject it)', () => {
    expect(handoffScript(ORIGIN, 'shortcut')).not.toContain('#')
    expect(buildBookmarklet(ORIGIN)).not.toContain('#')
  })

  it('round-trips the cookies and league id into a hand-off', () => {
    const { href, alert } = runOnEspn(
      handoffScript(ORIGIN, 'bookmarklet'),
      signedIn,
    )
    expect(alert).not.toHaveBeenCalled()
    const [page, hash] = href.split('#')
    expect(page).toBe(`${ORIGIN}/import-league`)
    expect(readHandoff(`#${hash}`)).toEqual({
      swid: SWID,
      espnS2: S2,
      leagueId: '42',
    })
  })

  it('leaves the league id empty off a league page', () => {
    const { href } = runOnEspn(
      handoffScript(ORIGIN, 'bookmarklet'),
      signedIn,
      '',
    )
    expect(readHandoff(href.slice(href.indexOf('#')))?.leagueId).toBeNull()
  })

  it('alerts and stays put when signed out of ESPN', () => {
    const { href, alert } = runOnEspn(
      handoffScript(ORIGIN, 'bookmarklet'),
      `SWID=${SWID}`,
    )
    expect(href).toBe('')
    expect(alert).toHaveBeenCalledOnce()
  })

  it('reports through completion() when run as a Shortcut', () => {
    const failed = runOnEspn(handoffScript(ORIGIN, 'shortcut'), 'country=us')
    expect(failed.completion).toHaveBeenCalledWith(
      expect.stringContaining('Sign in'),
    )
    const ok = runOnEspn(handoffScript(ORIGIN, 'shortcut'), signedIn)
    expect(ok.completion).toHaveBeenCalledWith('')
    expect(ok.href).toContain('/import-league#espn&')
  })
})

describe('readHandoff', () => {
  it('ignores unrelated fragments', () => {
    expect(readHandoff('')).toBeNull()
    expect(readHandoff('#section-2')).toBeNull()
  })

  it('rejects a malformed SWID or a missing espn_s2', () => {
    expect(readHandoff('#espn&swid=nope&s2=abc')).toBeNull()
    expect(readHandoff(`#espn&swid=${encodeURIComponent(SWID)}&s2=`)).toBeNull()
  })

  it('drops a non-numeric league id but keeps the cookies', () => {
    expect(
      readHandoff(`#espn&swid=${encodeURIComponent(SWID)}&s2=abc&league=x1`),
    ).toEqual({ swid: SWID, espnS2: 'abc', leagueId: null })
  })
})

describe('stash', () => {
  afterEach(() => clearHandoff())

  it('keeps a hand-off for the tab until cleared', () => {
    const handoff = { swid: SWID, espnS2: S2, leagueId: '42' }
    stashHandoff(handoff)
    expect(peekHandoff()).toEqual(handoff)
    clearHandoff()
    expect(peekHandoff()).toBeNull()
  })

  it('treats corrupt storage as nothing stashed', () => {
    sessionStorage.setItem('sob.espnHandoff', '{not json')
    expect(peekHandoff()).toBeNull()
  })
})
