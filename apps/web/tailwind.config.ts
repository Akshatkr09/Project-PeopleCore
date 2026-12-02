import type { Config } from 'tailwindcss';
const config: Config = { content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'], theme: { extend: { colors: { ink: '#17212f', muted: '#667085', brand: '#3659d9', canvas: '#f5f7fb' }, boxShadow: { soft: '0 8px 28px rgba(20,35,70,.06)' } } }, plugins: [] };
export default config;
