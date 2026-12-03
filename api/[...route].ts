import { getRequestListener } from '@hono/node-server';
import { createApp } from '../server/src/app';

// @hono/node-server v2 không còn `/vercel`; `getRequestListener` là adapter (req, res) cho Vercel Node runtime.
export default getRequestListener(createApp().fetch);

export const config = { api: { bodyParser: false } };
