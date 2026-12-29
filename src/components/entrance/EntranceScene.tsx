import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { gsap } from 'gsap'
import {
  entranceConfig as c,
  type EntranceState,
  type EntranceSceneProps,
} from '../../config/entranceConfig'
import { gardenLight } from './gardenTime'
import { VenueAudio } from './audio'
import { Portrait, portraitScreens, type PortraitHandle } from '../portrait/Portrait'
import './entrance.css'

const load = async () => {
  const venue = await import('./Venue')
  await venue.decoded
  return venue
}
export function preloadVenue() {
  void load().catch(() => {})
}
const Venue = lazy(load)
class Boundary extends Component<{ children: ReactNode; fail: () => void }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  componentDidCatch() {
    this.props.fail()
  }
  render() {
    return this.state.error ? null : this.props.children
  }
}
export function EntranceScene({ onReady, onEnterComplete, active = true }: EntranceSceneProps) {
  const [state, setState] = useState<EntranceState>('loading')
  const [fallback, setFallback] = useState(false),
    [muted, setMuted] = useState(false)
  const audio = useRef(new VenueAudio()).current
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const motion = useRef({
    scroll: 0,
    open: 0,
    travel: 0,
    light: 0,
    unlock: 0,
    quiet: matchMedia('(prefers-reduced-motion: reduce)').matches,
    hover: false,
    idle: true,
  }).current
  const aisle = useRef<HTMLDivElement>(null)
  const portrait = useRef<PortraitHandle>(null)
  useEffect(() => {
    const element = aisle.current
    if (!element || state !== 'inside') return
    element.focus({ preventScroll: true })
    let screens = 0
    function onScroll() {
      if (!element) return
      screens = element.scrollTop / Math.max(1, element.clientHeight)
      motion.scroll = gsap.utils.clamp(0, 1, screens / c.terrace.scrollScreens)
      element.style.setProperty('--progress', String(motion.scroll))
      const remaining = element.scrollHeight - element.clientHeight - element.scrollTop
      element.style.setProperty('--hint-opacity', String(gsap.utils.clamp(0, 1, (remaining - 1) / 64)))
      portrait.current?.seek(screens - c.terrace.scrollScreens, motion.quiet)
    }
    onScroll()
    const observer = new ResizeObserver(() => {
      element.scrollTop = screens * element.clientHeight
      onScroll()
    })
    observer.observe(element)
    element.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      element.removeEventListener('scroll', onScroll)
    }
  }, [state, motion])
  const timeline = useRef<gsap.core.Timeline | null>(null)
  const readyOnce = useRef(false),
    done = useRef(false)
  const callbacks = useRef({ onReady, onEnterComplete })
  useEffect(() => {
    callbacks.current = { onReady, onEnterComplete }
  }, [onReady, onEnterComplete])
  const ready = useCallback(() => {
    if (!readyOnce.current) {
      readyOnce.current = true
      setState('idle')
      callbacks.current.onReady?.()
    }
  }, [])
  const fail = useCallback(() => {
    buttons.current.forEach((button) => button?.removeAttribute('style'))
    setFallback(true)
    ready()
  }, [ready])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => {
      motion.quiet = media.matches
      if (media.matches) timeline.current?.progress(1)
    }
    media.addEventListener('change', change)
    const timeout = setTimeout(() => {
      if (!readyOnce.current) fail()
    }, 10000)
    return () => {
      clearTimeout(timeout)
      media.removeEventListener('change', change)
      timeline.current?.kill()
      audio.dispose()
    }
  }, [audio, motion, fail])
  function enter() {
    if (!active || state !== 'idle' || !motion.idle) return
    motion.idle = false
    motion.hover = false
    setState('unlocking')
    audio.start()
    const finish = () => {
      if (done.current) return
      done.current = true
      setState('inside')
      callbacks.current.onEnterComplete?.()
    }
    const t = c.timing
    const tl = (timeline.current = gsap.timeline({ onComplete: finish }))
    if (motion.quiet || fallback) {
      audio.unlock()
      audio.enter(0.3)
      tl.set(motion, { open: 1, travel: 1, light: 1, unlock: 1 }, 0.14).call(() => {}, [], 0.33)
      return
    }
    tl.call(() => audio.unlock(), [], t.unlockAt)
      .to(motion, { unlock: 1, duration: t.unlockDuration, ease: 'power2.out' }, t.unlockAt)
      .call(
        () => {
          setState('opening')
          audio.open(t.openDuration)
        },
        [],
        t.openAt,
      )
      .to(motion, { open: 1, duration: t.openDuration, ease: 'sine.inOut' }, t.openAt)
      .to(motion, { light: 1, duration: t.lightDuration, ease: 'sine.inOut' }, t.lightAt)
      .call(
        () => {
          setState('entering')
          audio.enter(t.travelDuration)
        },
        [],
        t.travelAt,
      )
      .to(motion, { travel: 1, duration: t.travelDuration, ease: 'sine.inOut' }, t.travelAt)
  }
  return (
    <section
      className="entrance fixed inset-0 overflow-hidden"
      data-fallback={fallback}
      data-garden={gardenLight}
      data-primed={!active && state === 'idle'}
      data-state={active ? state : 'loading'}
      inert={!active || state === 'loading'}
      aria-label="Wedding venue"
    >
      {fallback && (
        <div className="still" aria-hidden data-inside={state !== 'loading' && state !== 'idle'} />
      )}
      {!fallback && (
        <Boundary fail={fail}>
          <Suspense fallback={null}>
            <Venue active={active} motion={motion} buttons={buttons.current} ready={ready} fail={fail} />
          </Suspense>
        </Boundary>
      )}
      {['left', 'right'].map((side, i) => (
        <button
          key={side}
          className={'knocker ' + side}
          disabled={state !== 'idle'}
          ref={(el) => {
            buttons.current[i] = el
          }}
          aria-label={'Open the wedding doors with the ' + side + ' golden handle'}
          onPointerEnter={() => (motion.hover = true)}
          onPointerLeave={() => (motion.hover = false)}
          onFocus={() => (motion.hover = true)}
          onBlur={() => (motion.hover = false)}
          onClick={enter}
        />
      ))}
      {state === 'inside' && (
        <div
          className="aisle"
          ref={aisle}
          role="region"
          aria-label="Scroll through the lakeside garden and wedding portrait"
          tabIndex={0}
        >
          <h1 className="sr-only">Wedding Invitation</h1>
          <div className="aisle-view" aria-hidden="true">
            <Portrait ref={portrait} />
            <span className="scroll-hint">
              <span>Scroll down</span>
            </span>
          </div>
          <div style={{ height: (c.terrace.scrollScreens + portraitScreens) * 100 + '%' }} />
        </div>
      )}
      <p className="invitation-hint">Tap the golden handle to enter</p>
      <button
        className="sound"
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        onClick={() => {
          audio.mute(!muted)
          setMuted(!muted)
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M3 9h4l5-4v14l-5-4H3z" />
          <path d={muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14'} />
        </svg>
      </button>
    </section>
  )
}
