// Vercel Function: /api/status (logic lives in server/core.js, shared with the local server)
import { vercelHandler } from '../server/core.js';

export const GET = vercelHandler('status');
