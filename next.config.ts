import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PDF програмата на тура (src/lib/pdf): @react-pdf се зарежда от node_modules, а не се пакетира, а шрифтовете
  // и логото, които чете от диска, трябва да влязат в сървърната версия на сайта
  serverExternalPackages: ['@react-pdf/renderer'],
  outputFileTracingIncludes: {
    '/tour/[id]/programa.pdf': ['./src/assets/fonts/**/*', './public/beliva_logo.png'],
    '/api/admin/tour-pdf': ['./src/assets/fonts/**/*', './public/beliva_logo.png'],
    // Снимките за превю при споделяне (src/lib/shareImage.ts) четат hero снимките, логото и public/og-default.jpg от диска
    '/tour/[id]/og.jpg': ['./public/hero/**/*', './public/beliva_logo.png', './public/og-default.*'],
    '/destinations/[country]/og.jpg': ['./public/hero/**/*', './public/beliva_logo.png', './public/og-default.*'],
    '/blog/[id]/og.jpg': ['./public/hero/**/*', './public/beliva_logo.png', './public/og-default.*'],
  },
  images: {
    // Снимките се смаляват ПРЕДВАРИТЕЛНО, не при посещение: при качване в админа (src/lib/images/server.ts) и при
    // build за тези в public/ (scripts/build-static-images.mjs). Loader-ът само избира готовия файл с нужната ширина.
    // Преди Next ги правеше на сървъра (512 MB) при първото поискване — ~1–1.7 s на снимка, а кешът се губеше при всяко
    // публикуване. Внимание: с custom loader /_next/image е изключен (404), затова loader-ът покрива всички снимки.
    loader: 'custom',
    loaderFile: './src/lib/imageLoader.ts',
    // Ширините в srcset. Loader-ът закръгля нагоре до готовите (src/lib/images/variant-widths.json),
    // затова те съвпадат с тях — така всеки ред в srcset е отделен файл.
    deviceSizes: [640, 828, 1080, 1280, 1920, 2560],
    imageSizes: [64, 128, 256, 384],
    qualities: [40, 70, 75],
  },
  async headers() {
    return [
      {
        // Готовите размери на статичните снимки — името на папката е отпечатък на съдържанието, така че файлът
        // никога не се променя и може да се кешира за година (браузър + CDN на App Hosting).
        source: '/_v/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;