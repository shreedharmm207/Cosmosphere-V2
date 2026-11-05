/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // High-contrast Editorial Magazine Palette
        canvas: {
          DEFAULT: '#F5F2EB', // Warm soft beige
          subtle: '#EBE7DE',
          muted: '#DFD9CC',
          surface: '#FAF7F2',
        },
        obsidian: {
          DEFAULT: '#181D1A', // Forest obsidian
          subtle: '#1F2622',
          muted: '#28312B',
          surface: '#222B25',
        },
        olive: {
          DEFAULT: '#4A5D4E', // Rich elegant olive green
          light: '#5E7463',
          dark: '#38483B',
          deep: '#29352C',
          tint: '#E8ECE8',
        },
        sage: {
          DEFAULT: '#8FA895', // Muted sage green
          light: '#ADC4B2',
          dark: '#738C79',
          tint: '#222B25',
        },
        charcoal: {
          DEFAULT: '#1A1A1A', // Deep charcoal, never pure black
          muted: '#4A4C47',
          subtle: '#73756F',
          rule: 'rgba(26, 26, 26, 0.12)',
        },
        cream: {
          DEFAULT: '#E6E3DC', // Soft warm cream/off-white
          muted: '#BCB8AC',
          subtle: '#8C897E',
          pure: '#FAF8F4',
          rule: 'rgba(230, 227, 220, 0.12)',
        },
        ochre: {
          DEFAULT: '#A66C38',
          light: '#C78952',
          dark: '#855123',
        },
        // Backward-compatible semantic bridges
        cosmos: {
          dark: '#181D1A',
          card: '#1F2622',
          surface: '#28312B',
          border: 'rgba(143, 168, 149, 0.2)',
          primary: '#4A5D4E',
          accent: '#8FA895',
          glow: '#ADC4B2',
          gold: '#A66C38',
          cyan: '#5E7463',
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'DM Sans', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        tighter: '-0.04em',
        tight: '-0.02em',
        normal: '0',
        wide: '0.04em',
        wider: '0.08em',
        widest: '0.15em',
        editorial: '0.22em',
      },
      lineHeight: {
        'tight-heading': '1.05',
        'snug-heading': '1.15',
      }
    },
  },
  plugins: [],
}