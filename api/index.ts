import { createApp } from '../server/src/app.ts';

/**
 * Điểm vào Vercel Function duy nhất (Node.js runtime, Fluid compute) cho toàn bộ API.
 * `vercel.json` rewrite `/api/:path*` -> `/api`; Vercel giữ nguyên URL gốc trong `request.url`, nên router Hono
 * (mọi route dưới `/api`) thấy đúng `/api/products/...`. Dùng export Web Standard `fetch` (Request -> Response),
 * không cần adapter req/res. Hono tạo một lần cho mỗi instance (kết nối Mongo cache trên globalThis).
 */
const app = createApp();

export default {
  fetch(request: Request) {
    return app.fetch(request);
  },
};
