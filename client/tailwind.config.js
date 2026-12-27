const colors = require('tailwindcss/colors');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Purane pages me 'indigo', 'blue' aur 'gray' naam ki classes hain.
        // Yahan unka rang badalne se poori app ka palette ek saath badal jata hai.
        indigo: colors.teal, // main rang
        blue: colors.cyan, // doosra rang (gradient ke liye)
        gray: colors.slate, // neutral rang
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -12px rgba(15, 118, 110, 0.35)',
      },
    },
  },
  plugins: [],
};