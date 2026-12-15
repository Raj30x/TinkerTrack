/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    container: {
      center: true,
      padding: '1.5rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      fontSize: {
        xs: ['0.875rem', { lineHeight: '1.25rem' }],
        sm: ['0.9375rem', { lineHeight: '1.375rem' }],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // Institutional status tokens for laboratory stock / requests
        status: {
          available: {
            bg: 'hsl(var(--status-available-bg))',
            text: 'hsl(var(--status-available-text))',
            border: 'hsl(var(--status-available-border))',
          },
          low: {
            bg: 'hsl(var(--status-low-bg))',
            text: 'hsl(var(--status-low-text))',
            border: 'hsl(var(--status-low-border))',
          },
          out: {
            bg: 'hsl(var(--status-out-bg))',
            text: 'hsl(var(--status-out-text))',
            border: 'hsl(var(--status-out-border))',
          },
          pending: {
            bg: 'hsl(var(--status-pending-bg))',
            text: 'hsl(var(--status-pending-text))',
            border: 'hsl(var(--status-pending-border))',
          },
          approved: {
            bg: 'hsl(var(--status-approved-bg))',
            text: 'hsl(var(--status-approved-text))',
            border: 'hsl(var(--status-approved-border))',
          },
          rejected: {
            bg: 'hsl(var(--status-rejected-bg))',
            text: 'hsl(var(--status-rejected-text))',
            border: 'hsl(var(--status-rejected-border))',
          },
          returned: {
            bg: 'hsl(var(--status-returned-bg))',
            text: 'hsl(var(--status-returned-text))',
            border: 'hsl(var(--status-returned-border))',
          },
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      spacing: {
        4.5: '1.125rem',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
