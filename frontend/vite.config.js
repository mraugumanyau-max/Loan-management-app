import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(), // lets Vite understand React (.jsx files)
    tailwindcss(), // NEW: turns Tailwind classes into real CSS
  ],
});