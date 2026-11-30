import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TourStep } from '@/lib/tourSteps'
import { useTour } from '@/context/TourContext'
import { requestMobileNavOpen } from '@/lib/mobileNav'

// The pipeline that fills a step's target is whatever just rendered it —
// often async data — so this is "how long to wait for it to show up," not a
// fixed delay before rendering.
const POLL_INTERVAL_MS = 100
const POLL_TIMEOUT_MS = 5000

const CARD_WIDTH = 320
const CARD_HEIGHT_ESTIMATE = 150
const CARD_GAP = 12
const SPOTLIGHT_PADDING = 8
const VIEWPORT_MARGIN = 12

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

function measure(el: Element): Rect {
  const r = el.getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

/**
 * A nonzero-size box isn't enough — the mobile drawer's nav links stay in
 * the DOM at full size while closed, just translated past the left edge via
 * CSS transform. This also requires the box to actually overlap the
 * viewport, which a translated-off-screen element doesn't.
 */
function isOnScreen(el: Element): boolean {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < window.innerWidth && r.top < window.innerHeight
}

/**
 * Finds the element matching `data-tour="<target>"`, polling until it mounts
 * (async data, a route transition still settling) or giving up after a
 * timeout — a step whose target never appears (removed/renamed, or
 * conditionally absent) shouldn't stall the tour forever. Once found, stays
 * live via ResizeObserver plus window resize/scroll, so drags and reflows
 * keep the spotlight aligned without a render-loop timer.
 */
function useTourTarget(target: string | null, onMissing: () => void): Rect | null {
  const [rect, setRect] = useState<Rect | null>(null)

  useEffect(() => {
    setRect(null)
    if (!target) return

    let cancelled = false
    let pollTimer: ReturnType<typeof setInterval> | null = null
    let giveUpTimer: ReturnType<typeof setTimeout> | null = null
    let observer: ResizeObserver | null = null
    let el: Element | null = null

    const remeasure = () => {
      if (!el || cancelled) return
      setRect(measure(el))
    }

    const attach = () => {
      if (!el) return
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      remeasure()
      observer = new ResizeObserver(remeasure)
      observer.observe(el)
      window.addEventListener('resize', remeasure)
      window.addEventListener('scroll', remeasure, true)
    }

    const tryFind = (): boolean => {
      // Some targets (nav links, the TeamSwitcher) exist twice — once in the
      // desktop inline nav, once in the mobile drawer — sharing one
      // data-tour id so a step works at any width. Prefer whichever copy is
      // actually on-screen rather than always grabbing the first DOM match.
      const candidates = Array.from(document.querySelectorAll(`[data-tour="${target}"]`))
      el = candidates.find(isOnScreen) ?? null

      if (el) {
        if (pollTimer) clearInterval(pollTimer)
        if (giveUpTimer) clearTimeout(giveUpTimer)
        attach()
        return true
      }

      // The target exists but every copy is off-screen — the mobile drawer
      // case, not "hasn't mounted yet" — so ask it to open instead of
      // waiting out the full timeout. Safe to call every tick: opening an
      // already-open drawer is a no-op.
      if (candidates.length > 0) requestMobileNavOpen()
      return false
    }

    if (!tryFind()) {
      pollTimer = setInterval(() => {
        if (!cancelled) tryFind()
      }, POLL_INTERVAL_MS)
      giveUpTimer = setTimeout(() => {
        if (cancelled) return
        if (pollTimer) clearInterval(pollTimer)
        onMissing()
      }, POLL_TIMEOUT_MS)
    }

    return () => {
      cancelled = true
      if (pollTimer) clearInterval(pollTimer)
      if (giveUpTimer) clearTimeout(giveUpTimer)
      observer?.disconnect()
      window.removeEventListener('resize', remeasure)
      window.removeEventListener('scroll', remeasure, true)
    }
  }, [target, onMissing])

  return rect
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

/**
 * Tries the step's preferred side, then the other three, then gives up and
 * centers the card — the only option left on a viewport too narrow for any
 * side to fit.
 */
function placeCard(spotlight: Rect, preferred?: TourStep['placement']) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const sides: Array<NonNullable<TourStep['placement']>> = ['bottom', 'top', 'right', 'left']
  const order = preferred ? [preferred, ...sides.filter((s) => s !== preferred)] : sides

  for (const side of order) {
    if (side === 'bottom' && spotlight.top + spotlight.height + CARD_GAP + CARD_HEIGHT_ESTIMATE <= vh) {
      return {
        top: spotlight.top + spotlight.height + CARD_GAP,
        left: clamp(spotlight.left, VIEWPORT_MARGIN, vw - CARD_WIDTH - VIEWPORT_MARGIN),
      }
    }
    if (side === 'top' && spotlight.top - CARD_GAP - CARD_HEIGHT_ESTIMATE >= 0) {
      return {
        top: spotlight.top - CARD_GAP - CARD_HEIGHT_ESTIMATE,
        left: clamp(spotlight.left, VIEWPORT_MARGIN, vw - CARD_WIDTH - VIEWPORT_MARGIN),
      }
    }
    if (side === 'right' && spotlight.left + spotlight.width + CARD_GAP + CARD_WIDTH <= vw) {
      return {
        top: clamp(spotlight.top, VIEWPORT_MARGIN, vh - CARD_HEIGHT_ESTIMATE - VIEWPORT_MARGIN),
        left: spotlight.left + spotlight.width + CARD_GAP,
      }
    }
    if (side === 'left' && spotlight.left - CARD_GAP - CARD_WIDTH >= 0) {
      return {
        top: clamp(spotlight.top, VIEWPORT_MARGIN, vh - CARD_HEIGHT_ESTIMATE - VIEWPORT_MARGIN),
        left: spotlight.left - CARD_GAP - CARD_WIDTH,
      }
    }
  }

  return {
    top: Math.max((vh - CARD_HEIGHT_ESTIMATE) / 2, VIEWPORT_MARGIN),
    left: Math.max((vw - CARD_WIDTH) / 2, VIEWPORT_MARGIN),
  }
}

export default function TourOverlay() {
  const { active, currentStep, stepIndex, totalSteps, next, back, skip } = useTour()
  const rect = useTourTarget(active ? currentStep?.target ?? null : null, next)

  // Esc/arrow keys work the same as the on-card buttons, including while
  // still polling for a target (rect === null) — a step that's stalled
  // waiting on something should still be skippable.
  useEffect(() => {
    if (!active) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') skip()
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft' && stepIndex > 0) back()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, stepIndex, next, back, skip])

  if (!active || !currentStep || !rect) return null

  const spotlight: Rect = {
    top: rect.top - SPOTLIGHT_PADDING,
    left: rect.left - SPOTLIGHT_PADDING,
    width: rect.width + SPOTLIGHT_PADDING * 2,
    height: rect.height + SPOTLIGHT_PADDING * 2,
  }
  const card = placeCard(spotlight, currentStep.placement)
  const vw = window.innerWidth
  const vh = window.innerHeight

  // Repositions smoothly between steps on the same page (the common case —
  // most consecutive steps share a route). A cross-route step unmounts this
  // whole tree instead (rect goes to null while the new target is polled
  // for), so there's nothing to animate between two different pages anyway.
  const moveTransition = 'top 250ms ease, left 250ms ease, width 250ms ease, height 250ms ease'

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      {/* Four-box scrim framing the spotlight — unlike a box-shadow "hole",
          each box is a real element, so it actually blocks clicks/scroll on
          the dimmed page while leaving the spotlit area's hit-testing to the
          real component underneath, untouched. */}
      <div
        className="fixed bg-black/60"
        style={{ top: 0, left: 0, width: vw, height: Math.max(spotlight.top, 0), transition: moveTransition }}
      />
      <div
        className="fixed bg-black/60"
        style={{
          top: spotlight.top + spotlight.height,
          left: 0,
          width: vw,
          height: Math.max(vh - (spotlight.top + spotlight.height), 0),
          transition: moveTransition,
        }}
      />
      <div
        className="fixed bg-black/60"
        style={{
          top: spotlight.top,
          left: 0,
          width: Math.max(spotlight.left, 0),
          height: spotlight.height,
          transition: moveTransition,
        }}
      />
      <div
        className="fixed bg-black/60"
        style={{
          top: spotlight.top,
          left: spotlight.left + spotlight.width,
          width: Math.max(vw - (spotlight.left + spotlight.width), 0),
          height: spotlight.height,
          transition: moveTransition,
        }}
      />

      {/* Visual ring only — pointer-events pass through to whatever's beneath. */}
      <div
        className="fixed pointer-events-none rounded-lg ring-2 ring-green-400"
        style={{
          top: spotlight.top,
          left: spotlight.left,
          width: spotlight.width,
          height: spotlight.height,
          transition: moveTransition,
        }}
      />

      <div
        className="fixed bg-gray-800 border border-gray-700 rounded-xl shadow-2xl p-4"
        style={{ top: card.top, left: card.left, width: CARD_WIDTH, transition: moveTransition }}
      >
        <h3 className="font-bold text-white mb-1">{currentStep.title}</h3>
        <p className="text-sm text-gray-300 mb-3">{currentStep.body}</p>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={skip}
            className="text-xs text-gray-400 hover:text-white transition-colors"
          >
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">
              {stepIndex + 1} of {totalSteps}
            </span>
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={back}
                className="text-xs px-2.5 py-1 rounded-md bg-gray-700 hover:bg-gray-600 text-gray-200 transition-colors"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={next}
              className="text-xs px-3 py-1 rounded-md bg-green-600 hover:bg-green-700 text-white font-semibold transition-colors"
            >
              {stepIndex + 1 === totalSteps ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
