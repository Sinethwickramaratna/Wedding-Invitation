import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: { include: ['three/addons/loaders/GLTFLoader.js', 'three/examples/jsm/loaders/SVGLoader.js'] },
  server: {
    port: 3000,
    host: '0.0.0.0'
  },
})
