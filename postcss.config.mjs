/**
 * Tailwind CSS v4 is configured CSS-first (no tailwind.config.js); this PostCSS
 * entry is what lets Next compile the `@theme` / `@utility` directives in
 * src/app/globals.css.
 */
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
