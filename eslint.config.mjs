import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: ["android/**", ".next/**", "out/**", "cap-shell/**"],
  },
];

export default eslintConfig;
