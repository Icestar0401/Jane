/**
 * Tailwind CSS v4 uses a PostCSS plugin and CSS-first configuration.
 * There is deliberately no tailwind.config.ts — see the note in
 * aidlc-docs/construction/unit-1-foundation-and-planning/code/unit-1-summary.md
 */
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
