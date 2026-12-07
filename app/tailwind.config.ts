export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: '#C2410C', 50: '#faf0ec', 100: '#f5e1d8', 200: '#ebc2b1', 700: '#882e08' }, paper: '#f8fafc' },
      fontFamily: {
        sans: ['var(--font-sans)'],
        hanzi: ['var(--font-hanzi)'],
        pinyin: ['var(--font-pinyin)'],
      },
    },
  },
  plugins: [],
};
