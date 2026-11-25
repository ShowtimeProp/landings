import nextConfig from "eslint-config-next";

const config = [
  ...nextConfig,
  // Skill de diseño Impeccable (instrucciones para agentes, no es código de la app).
  { ignores: [".agents/**", ".impeccable/**"] },
];

export default config;

