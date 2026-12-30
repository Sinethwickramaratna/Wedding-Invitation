import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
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
import { Portrait, WeddingInvitation, portraitEntrance, portraitScreens, type PortraitHandle } from '../portrait/Portrait'
import { warmPortrait } from '../portrait/frames'
import { Palace } from './Palace'
import { PhotoGallery } from './PhotoGallery'
import { WeddingDate } from './WeddingDate'
import { Rsvp } from './Rsvp'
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
  const [hintReady, setHintReady] = useState(false)
  useEffect(() => {
    // Load during the entrance so the hint never switches fonts while visible.
    const showHint = () => setHintReady(true)
    document.fonts.load('400 24px "Great Vibes"', 'Scroll down').then(showHint, showHint)
  }, [])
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
    covered: false,
  }).current
  const aisle = useRef<HTMLDivElement>(null)
  const storyTrack = useRef<HTMLDivElement>(null)
  const portrait = useRef<PortraitHandle>(null)
  const wake = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const element = aisle.current
    const track = storyTrack.current
    if (!element || !track || state !== 'inside') return
    element.focus({ preventScroll: true })
    const compact = matchMedia('(max-width: 850px), (pointer: coarse) and (max-width: 1100px)')
    const portraitStretch = 1.12
    const mobileLength = 1.9
    const mobileRevealEnd = .34 / mobileLength
    const desktopLength = c.terrace.scrollScreens + portraitEntrance + (portraitScreens - portraitEntrance) * portraitStretch
    let distance = 0
    let lastPortrait = -1, lastQuiet = motion.quiet
    function onScroll() {
      if (!element) return
      const t = gsap.utils.clamp(0, 1, element.scrollTop / distance)
      // On phones the text leaves as the portrait arrives. Keep the original
      // portrait frames and their order, with less travel before the first pose.
      const progress = Math.min(1, compact.matches ? t / mobileRevealEnd : t * desktopLength / c.terrace.scrollScreens)
      if (progress !== motion.scroll) {
        motion.scroll = progress
        element.style.setProperty('--progress', String(progress))
      }
      let frame = Math.max(0, t * desktopLength - c.terrace.scrollScreens)
      if (frame > portraitEntrance) frame = portraitEntrance + (frame - portraitEntrance) / portraitStretch
      if (compact.matches) {
        // Skip the still lead-in and trailing hold on phones. Give most of
        // the swipe to the outfit change, turn and heart drawing.
        const reveal = gsap.utils.clamp(0, 1, (progress - .225) / .775)
        const pose = .15 + .81 * (t - mobileRevealEnd) / (1 - mobileRevealEnd)
        frame = t < mobileRevealEnd ? reveal * portraitEntrance
          : portraitEntrance + pose * (portraitScreens - portraitEntrance)
      }
      if (frame !== lastPortrait || lastQuiet !== motion.quiet) portrait.current?.seek(frame, motion.quiet)
      lastPortrait = frame
      lastQuiet = motion.quiet
      const covered = frame >= portraitEntrance
      if (covered !== motion.covered) {
        motion.covered = covered
        if (!covered) wake.current()
      }
    }
    function measure() {
      if (!element || !track) return
      const next = Math.max(1, track.offsetHeight - element.clientHeight)
      // Preserve the same pose on orientation changes, without writing
      // scrollTop when the mobile address bar expands or collapses.
      if (distance && Math.abs(next - distance) > 1) {
        const y = element.scrollTop
        element.scrollTop = y <= distance ? y * next / distance : next + y - distance
      }
      distance = next
      onScroll()
    }
    function layout() {
      if (!track) return
      track.style.height = compact.matches ? `calc(100% + ${mobileLength * 100}svh)` : (1 + desktopLength) * 100 + '%'
      measure()
    }
    layout()
    compact.addEventListener('change', layout)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(track)
    element.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      compact.removeEventListener('change', layout)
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
    warmPortrait()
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
            <Venue active={active} motion={motion} wake={wake} buttons={buttons.current} ready={ready} fail={fail} />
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
          aria-label="Scroll through the lakeside garden, couple portrait, wedding invitation, photos, wedding date, Grand Palace Hotel and RSVP"
          tabIndex={0}
        >
          <h1 className="sr-only">Wedding Invitation</h1>
          <div ref={storyTrack}>
            <div className="aisle-view">
              <Portrait ref={portrait} />
              {hintReady && (
                <span className="scroll-hint" aria-hidden="true">
                  <span>Scroll down</span>
                </span>
              )}
            </div>
          </div>
          <WeddingInvitation />
          <PhotoGallery />
          <WeddingDate />
          <Palace />
          <div className="invitation-closing">
            <p className="invitation-request">Your Presence will make our special day even more memorable.</p>
            <Rsvp />
          </div>
          <footer className="invitation-signature">
            <p>With love</p>
            <p className="closing-initials">
              S
              <svg viewBox="0 0 32 30" role="img" aria-label="heart">
                <path fill="currentColor" d="M16 29C13 25 1 18 1 9C1 0 12 -2 16 7C20 -2 31 0 31 9C31 18 19 25 16 29Z" />
              </svg>
              N
            </p>
          </footer>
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
