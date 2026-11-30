import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const SITE_ORIGIN = 'https://studypomodoro.id.vn'

const ROUTE_SEO_META: Record<
  string,
  { title: string; description: string; heading: string; intro: string }
> = {
  about: {
    title: 'Giới thiệu StudyPomodoro – Đồng Hồ Pomodoro & Hướng Dẫn Cài Đặt',
    description:
      'Tìm hiểu về phương pháp Pomodoro, tính năng StudyPomodoro, hướng dẫn cài đặt ứng dụng PWA trên máy tính và điện thoại, FAQ.',
    heading: 'Giới thiệu StudyPomodoro – Đồng Hồ Pomodoro Học Tập & Hướng Dẫn Cài Đặt',
    intro:
      'StudyPomodoro là ứng dụng đồng hồ Pomodoro trực tuyến miễn phí dành cho học sinh, sinh viên và người đi làm. Tích hợp 9 bản nhạc Lofi, luồng livestream tập trung 24/7, quản lý ghi chú và hỗ trợ cài đặt PWA hoạt động ngoại tuyến trên mọi thiết bị.',
  },
  contact: {
    title: 'Liên Hệ & Hỗ Trợ – StudyPomodoro',
    description:
      'Thông tin liên hệ chính thức của StudyPomodoro, email hỗ trợ kỹ thuật, kênh phản hồi và đóng góp phát triển ứng dụng.',
    heading: 'Liên Hệ & Hỗ Trợ Kỹ Thuật – StudyPomodoro',
    intro:
      'Gửi phản hồi, báo lỗi hoặc đề xuất tính năng mới cho đội ngũ phát triển StudyPomodoro qua email hieulq.23itb@vku.udn.vn. Mọi đóng góp đều giúp ứng dụng học tập tập trung tốt hơn mỗi ngày.',
  },
  privacy: {
    title: 'Chính Sách Bảo Mật – StudyPomodoro',
    description:
      'Chính sách bảo mật quyền riêng tư của StudyPomodoro. Cam kết 100% không thu thập dữ liệu cá nhân, lưu trữ an toàn trên thiết bị.',
    heading: 'Chính Sách Bảo Mật & Quyền Riêng Tư – StudyPomodoro',
    intro:
      'StudyPomodoro áp dụng kiến trúc Local-First: toàn bộ lịch sử phiên học, cài đặt đồng hồ, giao diện và danh sách việc cần làm được lưu trực tiếp trên thiết bị của bạn mà không cần đăng nhập hay chia sẻ dữ liệu cá nhân.',
  },
}

// Emit flat route HTML files (about.html, contact.html, privacy.html) with exact self-referencing
// canonical & hreflang tags so Googlebot sees the right canonical before JS executes.
function emitRouteHtmlPlugin(): Plugin {
  return {
    name: 'emit-route-seo-html',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist')
      const basePath = path.join(distDir, 'index.html')
      if (!fs.existsSync(basePath)) return
      const baseHtml = fs.readFileSync(basePath, 'utf8')

      for (const [slug, meta] of Object.entries(ROUTE_SEO_META)) {
        const routeUrl = `${SITE_ORIGIN}/${slug}`
        const html = baseHtml
          .replace(/<title>[^<]*<\/title>/, `<title>${meta.title}</title>`)
          .replace(
            /<meta name="description" content="[^"]*" \/>/,
            `<meta name="description" content="${meta.description}" />`
          )
          .replace(
            /<link rel="canonical" href="[^"]*" \/>/,
            `<link rel="canonical" href="${routeUrl}" />`
          )
          .replace(
            /<link rel="alternate" hreflang="vi" href="[^"]*" \/>/,
            `<link rel="alternate" hreflang="vi" href="${routeUrl}" />`
          )
          .replace(
            /<link rel="alternate" hreflang="en" href="[^"]*" \/>/,
            `<link rel="alternate" hreflang="en" href="${routeUrl}" />`
          )
          .replace(
            /<link rel="alternate" hreflang="x-default" href="[^"]*" \/>/,
            `<link rel="alternate" hreflang="x-default" href="${routeUrl}" />`
          )
          .replace(
            /<meta property="og:title" content="[^"]*" \/>/,
            `<meta property="og:title" content="${meta.title}" />`
          )
          .replace(
            /<meta property="og:description" content="[^"]*" \/>/,
            `<meta property="og:description" content="${meta.description}" />`
          )
          .replace(
            /<meta property="og:url" content="[^"]*" \/>/,
            `<meta property="og:url" content="${routeUrl}" />`
          )
          .replace(
            /<meta name="twitter:title" content="[^"]*" \/>/,
            `<meta name="twitter:title" content="${meta.title}" />`
          )
          .replace(
            /<meta name="twitter:description" content="[^"]*" \/>/,
            `<meta name="twitter:description" content="${meta.description}" />`
          )
          .replace(
            /<h1[^>]*>[^<]*<\/h1>/,
            `<h1 style="font-size: 2rem; color: #0f172a; margin-bottom: 12px;">${meta.heading}</h1>`
          )
          .replace(
            /<p style="font-size: 1\.05rem;[^"]*">[\s\S]*?<\/p>/,
            `<p style="font-size: 1.05rem; color: #475569; line-height: 1.6;">${meta.intro}</p>`
          )

        fs.writeFileSync(path.join(distDir, `${slug}.html`), html, 'utf8')
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), emitRouteHtmlPlugin()],
  build: {
    target: 'esnext',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'vendor-three';
          }
          if (
            id.includes('node_modules/react-player') ||
            id.includes('video-element') ||
            id.includes('hls.js') ||
            id.includes('dashjs')
          ) {
            return 'vendor-player';
          }
          if (
            id.includes('node_modules/@ionic/react') ||
            id.includes('node_modules/@ionic/react-router') ||
            id.includes('node_modules/ionicons')
          ) {
            return 'vendor-ionic';
          }
        },
      },
    },
  },
})
