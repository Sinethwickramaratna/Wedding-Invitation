import { useEffect, useState } from 'react'
import { ArrivalScene } from './components/arrival/ArrivalScene'
import { EntranceScene, preloadVenue } from './components/entrance/EntranceScene'

export default function App() {
  const [complete, setComplete] = useState(false)
  const [prepare, setPrepare] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(preloadVenue, 800)
    const warmup = window.setTimeout(() => setPrepare(true), 2800)
    return () => {
      clearTimeout(id)
      clearTimeout(warmup)
    }
  }, [])
  return (
    <main className="fixed inset-0 grid place-items-center overflow-hidden">
      {(prepare || complete) && <EntranceScene active={complete} />}
      {!complete && <ArrivalScene onComplete={() => setComplete(true)} />}
    </main>
  )
}
