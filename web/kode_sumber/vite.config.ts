import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' agar folder hasil build bisa diunggah ke mana saja (Static Space Hugging Face, Netlify, GitHub Pages)
export default defineConfig({ plugins: [react()], base: './', worker: { format: 'es' } });
