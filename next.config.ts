import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Disabled so the Yjs WebSocket provider isn't created/destroyed twice in dev
  // (StrictMode double-invokes effects). Production is unaffected.
  reactStrictMode: false,
};

export default nextConfig;
