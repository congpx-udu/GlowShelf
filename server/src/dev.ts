import { serve } from '@hono/node-server';
import { createApp } from './app';
import { connectDb } from './db';

// Server dev cục bộ: web (Vite, port 5173) proxy /api -> http://localhost:3000.
const port = Number(process.env.PORT ?? 3000);

await connectDb(process.env.MONGODB_URI);
const app = createApp();
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`GlowShelf API: http://localhost:${info.port}`);
});
