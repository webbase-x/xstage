import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      injectRegister: "script",
      manifest: {
        name: "WCS Visitor - โรงเรียนวรนารีเฉลิม",
        short_name: "ว.ฉ. Visitor",
        lang: "th",
        display: "standalone",
        theme_color: "#0F2C59",
        background_color: "#F4F7FB",
        start_url: "/",
        icons: [192, 512].map((n) => ({
          src: "/icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
});
