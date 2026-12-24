import type { NextConfig } from "next";

// AC-21: other websites must not embed Runbook in a frame and trick a click (clickjacking).
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // #17: the Docker image runs the self-contained server with only the files it needs.
  output: "standalone",
  // Safeguard: sources, project documents, local data and env files never belong in the build output.
  outputFileTracingExcludes: {
    "*": ["src/**", "features/**", "docs/**", "tests/**", "scripts/**", "data/**", "backups/**", ".env*"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // PROJ-4 EC-7: pasted images never run as a page or script. Listed last, so this policy
      // replaces the general one for image responses.
      {
        source: "/api/screenshots/:token",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; sandbox; frame-ancestors 'none'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
