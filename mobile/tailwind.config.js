/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#FF7A00", // Saffron
        secondary: "#C9A227", // Gold
        dark: "#1A1A1A",
        light: "#F5F5F5",
      },
      borderRadius: {
        '2xl': '24px',
        '3xl': '32px',
      }
    },
  },
  plugins: [],
}
