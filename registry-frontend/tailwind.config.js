/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // UEW brand — approved §13: "clean and neat", used sparingly for
        // headers/active states/buttons, not overpowering the interface.
        uew: {
          primary: "#2B2B8F",
          accent: "#CC0000",
        },
      },
    },
  },
  plugins: [],
};
