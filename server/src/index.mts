import { createApp } from './app.js';

// Vercel's Express runtime needs an actual app instance as the default export.
// Keep the long-running local server bootstrapping in index.ts.
const app = createApp();

export default app;
