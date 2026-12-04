import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// BASE_PATH: "/" no dev e "/<nome do repositório>/" no GitHub Pages (definido no workflow).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
})
