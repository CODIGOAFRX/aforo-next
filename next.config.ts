import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // «Cómo está hecho» lee el plan y los informes al prerenderizar. Se incluyen en la traza por si
  // la página se vuelve a generar en el servidor.
  outputFileTracingIncludes: {
    "/como-esta-hecho": ["./PLAN.md", "./DIRECTRICES.md", "./docs/informes-testing/*.md"],
  },
};

export default nextConfig;
