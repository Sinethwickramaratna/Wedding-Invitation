// Pick a single exposure for the visit so the sky never switches mid-animation.
export function lightAt(hour: number) {
  if (hour < 5.5 || hour >= 19) return 'night'
  if (hour < 7 || hour >= 17) return 'golden'
  return 'day'
}

const now = new Date()
export const gardenLight = lightAt(now.getHours() + now.getMinutes() / 60)
