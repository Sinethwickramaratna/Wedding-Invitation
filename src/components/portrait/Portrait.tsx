import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import '@fontsource/great-vibes/latin-400.css'
import { entranceConfig } from '../../config/entranceConfig'
import { preloadFrames, portraitWidth, portraitHeight } from './frames'
import './portrait.css'

export const portraitEntrance = 0.65
const duration = 3.5
export const portraitScreens = portraitEntrance + duration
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

function GoldHeart() {
  return (
    <svg className="portrait-heart" viewBox="0 0 600 520" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="heart-gold" x2="0" y2="1">
          <stop stopColor="#ae6c25"/>
          <stop offset=".17" stopColor="#ebbe65"/>
          <stop offset=".33" stopColor="#ad681e"/>
          <stop offset=".58" stopColor="#e5b359"/>
          <stop offset="1" stopColor="#985121"/>
        </linearGradient>
        <path id="heart-arc" pathLength="1"
          d="M300 105C223-26 46 21 46 166C46 307 208 414 300 490"/>
        <g id="heart-half" stroke="url(#heart-gold)" strokeLinecap="round">
          <use href="#heart-arc" strokeWidth="3" className="heart-stroke"/>
          <use href="#heart-arc" transform="translate(9 10) scale(.97)" className="heart-stroke"/>
          <use href="#heart-arc" transform="translate(-12 -12) scale(1.04)"
            strokeWidth="2.2" strokeDasharray=".0001 .015" opacity=".72"/>
        </g>
        <path id="heart-glint" d="M0-22Q2-2 13 0Q2 2 0 22Q-2 2-13 0Q-2-2 0-22Z"/>
      </defs>
      <use href="#heart-half"/>
      <use href="#heart-half" transform="translate(600 0) scale(-1 1)"/>
      <g fill="url(#heart-gold)" className="heart-crown">
        <use href="#heart-glint" transform="translate(300 47)"/>
        <use href="#heart-glint" transform="translate(279 34) scale(.4)"/>
        <use href="#heart-glint" transform="translate(321 34) scale(.4)"/>
        <circle cx="300" cy="77" r="2.5"/>
      </g>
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
      const p = Math.max(0, (screens - portraitEntrance) / duration)
      const reveal = ease(screens, 0, portraitEntrance)
      el.style.visibility = reveal ? 'visible' : 'hidden'
      if (!reveal) return
      el.style.opacity = String(reveal)
      el.style.setProperty('--close', String(quiet ? Number(p >= .6) : ease(p,.15,.85) ** 2))
      el.style.setProperty('--title', String(1 - ease(p,.5,.65)))
      const heart = quiet ? Number(p >= .85) : ease(p, .76, .95)
      el.style.setProperty('--heart', String(heart))
      el.style.setProperty('--drift', quiet ? '0px' : -p * 96 + 'px')
      position.current = quiet ? (p >= .6 ? 1 : 0) : ease(p,.15,.5) * .5 + ease(p,.5,.85) * .5
      draw()
    },
  }), [])

  return (
    <div className="portrait-stage" ref={stage}>
      <div className="portrait-paper" aria-hidden="true"><Florals /></div>
      <div className="portrait">
        <GoldHeart />
        <div className="portrait-names">
          {groom}
          <span>&amp;</span>
          {bride}
        </div>
        <canvas ref={man} width={portraitWidth} height={portraitHeight}/>
        <canvas ref={woman} width={portraitWidth} height={portraitHeight}/>
        <div className="portrait-dust">
          {Array.from({length:34},(_,i)=><i key={i} style={{left:(i*37%101)+'%',top:(i*71%109)+'%',width:3+i%5*2}}/>)}
        </div>
      </div>
    </div>
  )
}

export function WeddingInvitation() {
  return (
    <section className="wedding-invitation" aria-labelledby="invitation-names">
      <p className="invitation-family">Together with their families</p>
      <h2 id="invitation-names" className="invitation-names">
        {groom} <span>&amp;</span> {bride}
      </h2>
      <p className="invitation-request">
        Request the pleasure of your company at the celebration of their wedding.
      </p>
    </section>
  )
}
