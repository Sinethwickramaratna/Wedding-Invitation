import { useEffect, useRef, useState } from 'react'
import './gallery.css'

const base = import.meta.env.BASE_URL + 'gallery/'
const photos = [
  [4, 'Walking together under a stone arch on graduation day', -9, 45],
  [6, 'Sharing a smile over a bouquet', 5, 40],
  [5, 'Standing back to back on a tree-lined road', -4, 60],
  [8, 'Dressed up in blue and burgundy', 9, 20],
  [1, 'A selfie by the boats', 6, 50],
  [2, 'On a wooden walkway through the mangroves', -7, 68],
  [13, 'A hug against a golden wall', 3, 50],
  [12, 'Barefoot by the rocks on the beach', -5, 80],
  [10, 'A selfie on the forest path', 8, 50],
  [3, 'Celebrating graduation with a diploma', -6, 0],
  [9, 'Holding a framed birthday gift', 8, 35],
  [11, 'A selfie at a reception', -8, 50],
  [16, 'Together beneath woven lamps', 4, 65],
  [7, 'A selfie in front of a brick wall', -4, 50],
  [14, 'Smiling by the water', 6, 50],
  [17, 'Resting together at a table', -7, 60],
  [15, 'Smiling cheek to cheek', 5, 50],
] as const

export function PhotoGallery() {
  const deck = useRef<HTMLUListElement>(null)
  const viewer = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState<number | null>(null)
  const swipe = useRef<number | null>(null)

  useEffect(() => {
    const list = deck.current!
    const aisle = list.closest('.aisle')!
    const slots = Array.from(list.querySelectorAll('li'))
    // Measure the stationary slots so each scroll position has the same pose in either direction.
    function update() {
      const bottom = aisle.getBoundingClientRect().bottom
      const range = aisle.clientHeight * .36
      const travel = slots.map(slot => {
        const { top, height } = slot.getBoundingClientRect()
        const progress = (bottom - top) / Math.min(height * 1.3, range)
        return Math.max(0, Math.min(1, 1 - progress)) ** 3
      })
      slots.forEach((slot, i) => slot.style.setProperty('--travel', String(travel[i])))
    }
    const observer = new ResizeObserver(update)
    observer.observe(aisle)
    observer.observe(list)
    aisle.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      observer.disconnect()
      aisle.removeEventListener('scroll', update)
    }
  }, [])

  function step(direction: number) {
    setIndex(i => i === null ? null : (i + direction + photos.length) % photos.length)
  }

  return (
    <section className="photo-gallery" aria-labelledby="gallery-title">
      <h2 id="gallery-title">Our Memories</h2>
      <p>Tap a photo to see it in full</p>
      <ul ref={deck} className="photo-deck">
        {photos.map(([id, description, angle, focus], i) => (
          <li key={id}>
            <button aria-haspopup="dialog" style={{ rotate: angle + 'deg' }}
              onFocus={e => {
                const slot = e.currentTarget.parentElement!
                if (e.currentTarget.matches(':focus-visible') && Number(slot.style.getPropertyValue('--travel')) > .01) {
                  slot.scrollIntoView({ block: 'center' })
                }
              }}
              onClick={() => {
                setIndex(i)
                viewer.current?.showModal()
              }}>
              <img src={base + 'thumbs/' + id + '.jpg'} alt={description}
                onLoad={e => e.currentTarget.classList.add('loaded')}
                onError={e => e.currentTarget.classList.add('loaded')}
                fetchPriority="low" decoding="async" style={{ objectPosition: '50% ' + focus + '%' }} />
            </button>
          </li>
        ))}
      </ul>
      <dialog className="photo-viewer" ref={viewer} aria-label="Sithumina and Nethmi’s photos"
        onClose={() => setIndex(null)}
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            step(e.key === 'ArrowLeft' ? -1 : 1)
          }
        }}>
        <button className="photo-close" aria-label="Close photo" onClick={() => viewer.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
        </button>
        {index !== null && <>
          <svg className="viewer-flower left" viewBox="0 0 320 300" aria-hidden="true"><use href="#portrait-corner" /></svg>
          <svg className="viewer-flower right" viewBox="0 0 320 300" aria-hidden="true"><use href="#portrait-corner" /></svg>
          <div className="viewer-title" aria-hidden="true">Our Memories</div>
          <img key={index} src={base + photos[index][0] + '.jpg'} alt={photos[index][1]}
            onLoad={e => e.currentTarget.classList.add('ready')}
            onError={e => {
              const image = e.currentTarget
              if (!image.src.includes('/thumbs/')) image.src = base + 'thumbs/' + photos[index][0] + '.jpg'
            }}
            onTouchStart={e => { swipe.current = e.touches.length === 1 ? e.touches[0].clientX : null }}
            onTouchEnd={e => {
              if (swipe.current === null) return
              const dx = e.changedTouches[0].clientX - swipe.current
              if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1)
              swipe.current = null
            }} />
          <div className="photo-nav">
            <button aria-label="Previous photo" onClick={() => step(-1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m7-7-7 7 7 7" /></svg>
            </button>
            <span aria-live="polite">{index + 1} / {photos.length}</span>
            <button aria-label="Next photo" onClick={() => step(1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-7-7 7 7-7 7" /></svg>
            </button>
          </div>
        </>}
      </dialog>
    </section>
  )
}
