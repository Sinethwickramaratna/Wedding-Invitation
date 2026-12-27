// Distances in metres, rotations in degrees, timeline positions in seconds.
export const entranceConfig = {
  wedding: { groomInitial: '', brideInitial: '', couple: 'Sithumina & Nethmi' } as const,
  door: {
    width: 1.25,
    height: 3.6,
    thickness: 0.085,
    angle: 98,
    handleHeight: 1.29,
    handleRotation: 32,
  },
  timing: {
    unlockAt: 0.1,
    unlockDuration: 0.45,
    openAt: 0.5,
    openDuration: 2.65,
    lightAt: 0.8,
    lightDuration: 1.7,
    travelAt: 1.4,
    travelDuration: 4.1,
  },
  camera: {
    start: [0, 1.65, 6.3],
    end: [0, 1.72, -5.25],
    fov: 52,
    eyeTarget: 2.38,
    idleIntensity: 0.004,
  },
  terrace: { endZ: -12.6, pitch: -0.012, scrollScreens: 2.35, damping: 7 },
  materials: {
    ivory: '#fff8ec',
    panel: '#f7ead5',
    gold: '#c8a96b',
    antique: '#a67c38',
    goldMetalness: 0.83,
    goldRoughness: 0.27,
  },
  lighting: { sun: 2.15, sky: 0.82, environment: 0.43, garden: 1.15, exposure: 0.83 },
  ambient: { shimmerInterval: 5.2, petals: 55, dust: 110, flowerMovement: 0.002, flameFlicker: 0.035 },
  effects: {
    petals: true,
    dust: true,
    sunlight: true,
    candles: true,
    flowers: true,
    shadows: true,
    shimmer: true,
    camera: true,
  },
  audio: { volume: 0.32 },
  mobile: { lift: 0.038, maxDpr: 1.4, shadowSize: 1024, petals: 34, dust: 42 },
}
export type EntranceState = 'loading' | 'idle' | 'unlocking' | 'opening' | 'entering' | 'inside'
export interface EntranceSceneProps {
  active?: boolean
  onReady?: () => void
  onEnterComplete?: () => void
}
