// Distances in metres, rotations in degrees, timeline positions in seconds.
export const entranceConfig = {
  wedding: { couple: 'Sithumina & Nethmi' } as const,
  door: {
    height: 3.6,
    thickness: 0.085,
    angle: 98,
  },
  timing: {
    unlockAt: 0.1,
    unlockDuration: 0.45,
    openAt: 0.5,
    openDuration: 2.65,
    lightAt: 0.8,
    lightDuration: 1.7,
    travelAt: 0.78,
    travelDuration: 4.95,
  },
  camera: { fov: 47, endZ: -3.3 },
  terrace: { endZ: -4.65, scrollScreens: 1.05, damping: 7 },
  ambient: { petals: 55, dust: 110 },
  effects: { petals: true, dust: true },
  audio: { volume: 0.32 },
  mobile: { maxDpr: 1.5, petals: 34, dust: 42 },
}
export type EntranceState = 'loading' | 'idle' | 'unlocking' | 'opening' | 'entering' | 'inside'
export interface EntranceSceneProps {
  active?: boolean
  onReady?: () => void
  onEnterComplete?: () => void
}
