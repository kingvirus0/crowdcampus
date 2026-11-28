/** @type {import('next').NextConfig} */
const nextConfig = {
  // A stray lockfile in $HOME makes Next guess the wrong workspace root.
  outputFileTracingRoot: import.meta.dirname,
};

export default nextConfig;
