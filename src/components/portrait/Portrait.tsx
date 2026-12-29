import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import '@fontsource/great-vibes/latin-400.css'
import { entranceConfig } from '../../config/entranceConfig'
import { preloadFrames } from './frames'
import './portrait.css'

const entrance = 0.65
const duration = 3.5
export const portraitScreens = entrance + duration
export type PortraitHandle = { seek: (screens: number, quiet: boolean) => void }
const [groom, bride] = entranceConfig.wedding.couple.split(' & ')

function ease(value: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function Florals() {
  return (
    <>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="petal-wash" x2="0" y2="1">
            <stop stopColor="#fffcf0"/>
            <stop offset="1" stopColor="#e8ad92"/>
          </linearGradient>
          <g id="portrait-bloom" stroke="#bf8657" strokeWidth=".7">
            {[0, 72, 144, 216, 288].map(a => (
              <g key={a} transform={`rotate(${a})`}>
                <path d="M0 0C-5-6-18-22-8-28Q-4-30 0-27Q4-30 8-28C18-22 5-6 0 0Z" fill="url(#petal-wash)"/>
                <path d="M0 0Q-6-10-5-18M1-2L4-14" fill="none"/>
                <circle cy="-6" r="1.6" fill="#be822f"/>
              </g>
            ))}
            <circle r="3" fill="#d29436"/>
          </g>
          <g id="portrait-sprig" stroke="#ac854b" fill="none" strokeWidth="1.2">
            <path d="M-5 0Q12 17 32 28Q51 40 72 46Q92 52 112 53Q132 54 152 52Q176 49 200 42Q220 35 241 33Q259 32 277 34"/>
            {[ [32,28,5], [72,46,-74], [112,53,12], [152,52,-56], [200,42,25], [241,33,-40], [277,34,8] ].map(([x,y,a],i)=>(
              <g key={x} transform={`translate(${x} ${y}) rotate(${a}) scale(${1.15-i*.09})`}>
                <path d="M0 0Q25-20 54 0Q24 17 0 0Z" fill={i%2 ? '#c6b37a' : '#96a27d'} fillOpacity=".48"/>
                <path d="M0 0Q22-2 45 0"/>
              </g>
            ))}
            <path d="M72 46Q87 57 96 69Q108 82 113 93M96 69l18 5M152 52q33 4 46 32"/>
            <g fill="#d6a459">
              <circle cx="113" cy="93" r="3"/><circle cx="114" cy="74" r="2"/>
              <circle cx="198" cy="84" r="3"/>
            </g>
            <use href="#portrait-bloom" transform="translate(63 45) rotate(25) scale(1.3)"/>
            <use href="#portrait-bloom" transform="translate(161 52) scale(.65)"/>
          </g>
          <g id="portrait-corner">
            <use href="#portrait-sprig"/>
            <use href="#portrait-sprig" transform="translate(0 17) rotate(88) scale(.88 -.88)"/>
          </g>
        </defs>
      </svg>
      {['nw','ne','sw','se'].map(corner => (
        <svg key={corner} className={`portrait-floral ${corner}`} viewBox="0 0 320 300">
          <use href="#portrait-corner"/>
        </svg>
      ))}
    </>
  )
}

function Ornament() {
  return (
    <svg className="portrait-heart" viewBox="0 0 600 520" fill="none" stroke="currentColor">
      <defs>
        <g id="portrait-vine">
          <path d="M27 267Q11 158 36 80"/>
          {/* Place each leaf pair on the stem and rotate it along the tangent. */}
          {[.1, .26, .42, .58, .74].map(t => {
            const x = 27 - 32*t + 41*t*t
            const y = 267 - 218*t + 31*t*t
            const angle = Math.atan2(82*t - 32, 218 - 62*t) * 180 / Math.PI
            return (
              <g key={t} transform={`translate(${x} ${y}) rotate(${angle})`}>
                <path d="M0 0Q-16-7-14-26Q0-17 0 0ZM0 0Q1-16 15-23Q16-8 0 0Z" fill="currentColor" fillOpacity=".18"/>
                <path d="M-10-18L0 0L11-16" strokeWidth=".65"/>
              </g>
            )
          })}
          <use href="#portrait-bloom" transform="translate(36 80) rotate(15) scale(.72)"/>
        </g>
        <path id="portrait-curve" d="M300 490C208 414 46 307 46 166C46 21 223-26 300 105C377-26 554 21 554 166C554 307 392 414 300 490Z"/>
      </defs>
      <use href="#portrait-curve" strokeWidth="2.4" />
      <use href="#portrait-curve" transform="translate(9 8) scale(.97)" />
      <use href="#portrait-vine"/>
      <use href="#portrait-vine" transform="translate(600 0) scale(-1 1)"/>
      <path fill="currentColor" d="M300 21q1 25 16 27q-15 2-16 27q-1-25-16-27q15-2 16-27"/>
    </svg>
  )
}

export function Portrait({ref}: {ref: Ref<PortraitHandle>}) {
  const stage = useRef<HTMLDivElement>(null)
  const man = useRef<HTMLCanvasElement>(null)
  const woman = useRef<HTMLCanvasElement>(null)
  const player = useRef<ReturnType<typeof preloadFrames> | null>(null)
  const position = useRef(0)

  function draw() {
    if (!man.current || !woman.current) return
    player.current?.paint(man.current, 0, position.current)
    player.current?.paint(woman.current, 1, position.current)
  }

  useEffect(() => {
    const sequence = preloadFrames(draw)
    player.current = sequence
    return () => {
      sequence.dispose()
      player.current = null
    }
  }, [])

  useImperativeHandle(ref, () => ({
    seek(screens, quiet) {
      const el = stage.current
      if (!el) return
      const p = Math.max(0, (screens - entrance) / duration)
      const reveal = ease(screens, 0, entrance)
      el.style.visibility = reveal ? 'visible' : 'hidden'
      if (!reveal) return
      el.style.opacity = String(reveal)
      el.style.setProperty('--close', String(quiet ? Number(p >= .6) : ease(p,.15,.85) ** 2))
      el.style.setProperty('--title', String(1 - ease(p,.5,.65)))
      el.style.setProperty('--heart', String(ease(p,.85,.95)))
      el.style.setProperty('--drift', quiet ? '0px' : -p * 96 + 'px')
      position.current = quiet ? (p >= .6 ? 1 : 0) : ease(p,.15,.5) * .5 + ease(p,.5,.85) * .5
      draw()
    },
  }), [])

  return (
    <div className="portrait" ref={stage}>
      <Florals />
      <Ornament />
      <div className="portrait-names">
        {groom}
        <span>&amp;</span>
        {bride}
      </div>
      <canvas ref={man} width="720" height="1254"/>
      <canvas ref={woman} width="720" height="1254"/>
      <div className="portrait-dust">
        {Array.from({length:34},(_,i)=><i key={i} style={{left:(i*37%101)+'%',top:(i*71%109)+'%',width:3+i%5*2}}/>)}
      </div>
    </div>
  )
}

