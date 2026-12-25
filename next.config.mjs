/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep the wedding out of search engines.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};
export default nextConfig;
