import { useEffect, useState } from 'react'
import './wedding-date.css'

const date = import.meta.env.VITE_WEDDING_DATE
const startTime = import.meta.env.VITE_WEDDING_START_TIME
const endTime = import.meta.env.VITE_WEDDING_END_TIME
const start = date + 'T' + startTime + ':00+05:30'
const end = date + 'T' + endTime + ':00+05:30'
const wedding = Date.parse(start)
// Keep calendar arithmetic on the Sri Lankan date even for starts before 05:30.
const day = new Date(date + 'T00:00:00Z')
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const valid = Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === date
  && timePattern.test(startTime) && timePattern.test(endTime) && Date.parse(end) > wedding
const zone = { timeZone: 'Asia/Colombo' }
const weekday = day.toLocaleDateString('en-GB', { ...zone, weekday: 'long' })
const displayDate = day.toLocaleDateString('en-GB', { ...zone, dateStyle: 'long' })
const minute = 60_000
const hour = 60 * minute

function displayTime(time: string) {
  const [hours, minutes] = time.split(':')
  const h = Number(hours)
  return (h % 12 || 12) + (minutes === '00' ? '' : ':' + minutes) + (h < 12 ? ' AM' : ' PM')
}

function countdown(now: number) {
  // Count backwards from the wedding, clamping the date in shorter months.
  let months = 0
  let remainder = wedding - now
  while (remainder >= 28 * 24 * hour) {
    const anchor = new Date(day)
    anchor.setUTCMonth(day.getUTCMonth() - months, 0)
    anchor.setUTCDate(Math.min(day.getUTCDate(), anchor.getUTCDate()))
    const previous = wedding - (day.getTime() - anchor.getTime())
    if (previous < now) break
    months++
    remainder = previous - now
  }
  const days = Math.floor(remainder / (24 * hour))
  const hours = Math.floor(remainder / hour) % 24
  const minutes = Math.floor(remainder / minute) % 60
  const seconds = Math.floor(remainder / 1000) % 60
  if (months) return { Months: months, Days: days, Hours: hours }
  if (days) return { Days: days, Hours: hours, Minutes: minutes }
  if (hours) return { Hours: hours, Minutes: minutes, Seconds: seconds }
  return { Minutes: minutes, Seconds: seconds }
}

export function WeddingDate() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number
    function refresh() {
      window.clearTimeout(timer)
      const current = Date.now()
      setNow(current)
      const remaining = wedding - current
      if (remaining > 0) {
        // A calendar month can end one second after a whole-day boundary.
        const wholeDays = Math.ceil(remaining / 1000) % 86400 === 0
        const tick = remaining <= 24 * hour || wholeDays ? 1000 : minute
        timer = window.setTimeout(refresh, remaining % tick || tick)
      }
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  if (!valid) return null
  const values = countdown(Math.floor(now / 1000) * 1000)
  return (
    <section className="wedding-date" aria-labelledby="wedding-day">
      <p className="invitation-family">{weekday}</p>
      <h2 id="wedding-day"><time dateTime={start}>{displayDate}</time></h2>
      <p className="wedding-hours">
        <time dateTime={start}>{displayTime(startTime)}</time> – <time dateTime={end}>{displayTime(endTime)}</time>
      </p>
      <p className="wedding-zone">Sri Lanka time</p>
      {now < wedding && <>
        <p className="countdown-heading">Until we say “I do”</p>
        <div className="wedding-countdown" role="timer" aria-label="Time until the wedding">
          {Object.entries(values).map(([label, value]) => (
            <div key={label}>
              <span>{String(value).padStart(2, '0')}</span>
              {value === 1 ? label.slice(0, -1) : label}
            </div>
          ))}
        </div>
      </>}
    </section>
  )
}
