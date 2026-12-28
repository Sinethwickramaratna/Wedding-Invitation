import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { arrivalConfig as config } from '../../config/arrivalConfig'
import { artwork, decodeArtwork } from './artwork'
import { createComposition } from './composeFrame'

export interface ArrivalSceneProps {
  onComplete: () => void
  onSkip?: () => void
}

export function ArrivalScene({ onComplete, onSkip }: ArrivalSceneProps) {
  const artRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const skipRef = useRef<() => void>(() => {})
  const callbacks = useRef({ onComplete, onSkip })
  const [finished, setFinished] = useState(false)

  useLayoutEffect(() => { callbacks.current = { onComplete, onSkip } }, [onComplete, onSkip])

  useEffect(() => {
    const art = artRef.current!
    const button = buttonRef.current!
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let active = true
    let timer: number
    let observer: ResizeObserver | undefined
    let timeline: gsap.core.Timeline | undefined

    function cleanup() {
      active = false
      clearTimeout(timer)
      observer?.disconnect()
      timeline?.kill()
      window.removeEventListener('keydown', onKey)
      preference.removeEventListener('change', onPreference)
      skipRef.current = () => {}
    }
    function finish(skipped = false) {
      if (!active) return
      cleanup()
      setFinished(true)
      try {
        if (skipped) callbacks.current.onSkip?.()
      } finally {
        callbacks.current.onComplete()
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') finish(true)
    }
    function onPreference() {
      if (preference.matches) finish()
    }
    skipRef.current = () => finish(true)
    window.addEventListener('keydown', onKey)
    preference.addEventListener('change', onPreference)

    async function start() {
      // Strict Mode disposes its first effect before this microtask runs.
      if (!active) return
      timer = window.setTimeout(() => finish(), config.loadTimeoutMs)
      await decodeArtwork(art.clientWidth < art.clientHeight)
      if (!active) return
      clearTimeout(timer)
      art.innerHTML = artwork
      const scene = createComposition(art.querySelector('svg')!)
      const clock = { seconds: preference.matches ? config.arrival : 0 }
      function resize(width: number, height: number) {
        if (width <= 0 || height <= 0) return
        scene.resize(width, height)
        scene.render(clock.seconds)
      }
      resize(art.clientWidth, art.clientHeight)
      observer = new ResizeObserver(([entry]) => resize(entry.contentRect.width, entry.contentRect.height))
      observer.observe(art)
      art.style.visibility = 'visible'

      if (preference.matches) {
        // Let guests see the invitation and couple as a still illustration.
        timer = window.setTimeout(() => finish(), config.pause * 1000)
        return
      }
      const driveEnd = config.arrival + config.pause + config.departure
      timeline = gsap.timeline({ onComplete: () => finish() })
      timeline.to(clock, {
        seconds: driveEnd, duration: driveEnd, ease: 'none',
        onUpdate: () => scene.render(clock.seconds),
      })
      timeline.to([art, button], { opacity: 0, duration: config.transition, ease: 'sine.inOut' })
    }
    queueMicrotask(() => { void start().catch(() => finish()) })
    return cleanup
  }, [])

  if (finished) return null
  return (
    <section className="arrival" aria-label="Wedding invitation">
      <h1 className="sr-only">You are invited to our glamorous day</h1>
      <div className="arrival-art" ref={artRef} aria-hidden="true" />
      <button ref={buttonRef} className="skip-intro" onClick={() => skipRef.current()}>
        <span>
          Skip Intro
          <svg aria-hidden="true" viewBox="0 0 18 12" width="16" height="12" fill="none">
            <path d="M1 6h15m-5-4.5L16 6l-5 4.5" stroke="currentColor" strokeWidth="1.3"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
    </section>
  )
}
