import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Uploads are capped by the actions themselves (logos 1 MB, photos 4 MB); leave room for the form.
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;
