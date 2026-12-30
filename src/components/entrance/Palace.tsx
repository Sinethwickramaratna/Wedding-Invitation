import { useEffect, useRef, useState } from 'react'
import './palace.css'

type Hotel = Awaited<ReturnType<typeof import('./palaceView').createPalace>>

export function Palace() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<Hotel | null>(null)
  const drag = useRef<{ id: number, x: number } | null>(null)
  const [night, setNight] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'lost' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const ready = status === 'ready'

  useEffect(() => {
    const target = canvas.current!
    const mobile = matchMedia('(max-width: 850px), (pointer: coarse) and (max-width: 1100px)').matches
    let disposed = false
    let idle = 0
    const lost = (event: Event) => {
      event.preventDefault()
      setStatus('lost')
    }
    const restored = () => {
      view.current?.restore()
      setStatus('ready')
    }
    target.addEventListener('webglcontextlost',lost)
    target.addEventListener('webglcontextrestored',restored)
    function load() {
      import('./palaceView').then(async ({createPalace}) => {
        if (disposed) return
        const model = await createPalace(target, mobile)
        if (disposed) return model.dispose()
        view.current = model
        setStatus('ready')
      }).catch(() => { if (!disposed) setStatus('error') })
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || disposed) return
      observer.disconnect()
      if (mobile && 'requestIdleCallback' in window) {
        idle = window.requestIdleCallback(load, { timeout: 350 })
      } else load()
    }, { root: target.closest('.aisle'), rootMargin: mobile ? '0px 0px 42% 0px' : '0px 0px 145% 0px' })
    observer.observe(target)
    return () => {
      disposed = true
      if (idle) window.cancelIdleCallback(idle)
      observer.disconnect()
      target.removeEventListener('webglcontextlost',lost)
      target.removeEventListener('webglcontextrestored',restored)
      view.current?.dispose()
      view.current = null
    }
  }, [attempt])

  useEffect(() => {
    if (ready) view.current?.lighting(night)
  }, [night, ready])

  useEffect(() => {
    const target = canvas.current
    if (!ready || !target) return
    let span = 0
    function pinch(event: TouchEvent) {
      if (event.touches.length !== 2) {
        span = 0
        return
      }
      drag.current = null
      const [a,b] = event.touches
      const distance = Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY)
      if (event.cancelable) event.preventDefault()
      if (span && distance) view.current?.zoom(distance / span)
      span = distance
    }
    target.addEventListener('touchstart', pinch, { passive: false })
    target.addEventListener('touchmove', pinch, { passive: false })
    target.addEventListener('touchend', pinch)
    target.addEventListener('touchcancel', pinch)
    return () => {
      target.removeEventListener('touchstart', pinch)
      target.removeEventListener('touchmove', pinch)
      target.removeEventListener('touchend', pinch)
      target.removeEventListener('touchcancel', pinch)
    }
  }, [ready])

  return (
    <section className="palace" aria-label="Hotel Grand Palace">
      <header className="palace-heading">
        <span>Hikkaduwa · Sri Lanka</span>
        <h2>Hotel Grand Palace</h2>
      </header>
      <div className="palace-model">
        {!ready && <img loading="lazy" src={import.meta.env.BASE_URL + 'models/palace.jpg'} alt="Grand Palace Hotel entrance" />}
        <canvas ref={canvas} key={attempt} style={{visibility: ready ? 'visible' : 'hidden'}}
          role="img" aria-label={`Grand Palace Hotel by ${night ? 'night' : 'day'}. Drag horizontally to rotate or pinch to zoom.`}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { id: e.pointerId, x: e.clientX }
          }}
          onPointerMove={e => {
            const start = drag.current
            if (!start || start.id !== e.pointerId) return
            view.current?.rotate((start.x - e.clientX) * Math.PI / Math.min(640,e.currentTarget.clientWidth))
            start.x = e.clientX
          }}
          onLostPointerCapture={() => { drag.current = null }}
        />
      </div>
      <div className="palace-actions">
        <div className="palace-controls">
          {ready ? <>
            <div role="group" aria-label="Hotel lighting">
              <button aria-pressed={!night} onClick={() => setNight(false)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
                Day
              </button>
              <button aria-pressed={night} onClick={() => setNight(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14A9 9 0 0110 3a9 9 0 1011 11Z"/></svg>
                Night
              </button>
            </div>
            <div role="group" aria-label="Hotel view">
              <button aria-label="Zoom out" onClick={() => view.current?.zoom(1/1.25)}>−</button>
              <button aria-label="Rotate left" onClick={() => view.current?.rotate(-Math.PI/8)}>‹</button>
              <button title="Restore the full front view" onClick={() => view.current?.reset()}>Reset view</button>
              <button aria-label="Rotate right" onClick={() => view.current?.rotate(Math.PI/8)}>›</button>
              <button aria-label="Zoom in" onClick={() => view.current?.zoom(1.25)}>+</button>
            </div>
          </> : status === 'error' || status === 'lost' ?
            <button onClick={() => { setStatus('loading'); setAttempt(n => n + 1) }}>Retry 3D view</button> :
            <span role="status">Loading 3D view…</span>}
        </div>
        <a className="palace-location"
          href="https://www.google.com/maps/search/?api=1&query=Hotel+Grand+Palace%2C+Pathana%2C+Hikkaduwa%2C+Sri+Lanka"
          target="_blank" rel="noopener noreferrer" aria-label="View location in Google Maps">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/>
            <circle cx="12" cy="10" r="2.8"/>
          </svg>
          View location
        </a>
      </div>
    </section>
  )
}
