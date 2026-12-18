/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: { "/api/analyze": ["./public/sample/**"] },
};
export default nextConfig;
