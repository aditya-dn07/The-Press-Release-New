/** @type {import('next').NextConfig} */

// API_URL is server-side only (never NEXT_PUBLIC). The browser always calls /api/* on the
// frontend origin, and Next.js forwards it to the backend, so there are no CORS or cookie issues.
const API_URL = process.env.API_URL ?? "http://localhost:4000";

const nextConfig = {
  // A second local dev server (another port) needs its own build folder (TRD section 19).
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Do not generate AGENTS.md files (the project keeps only README, PRD, TRD and API docs).
  agentRules: false,
  // Lets the dev server be opened at http://127.0.0.1:3000 (see TRD section 19, port 3000 note).
  allowedDevOrigins: ["127.0.0.1"],
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
