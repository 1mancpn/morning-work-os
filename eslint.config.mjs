import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // `_name` marks a value we must accept but don't use (e.g. a callback arg),
      // and `{ secret: _s, ...rest }` is how we strip a field before returning data.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
      // These four rules come from the React Compiler checks. The app does not turn the
      // compiler on, and the flagged code works today (Date.now() in a server render,
      // reading a ref for a drag offset, loading data in useEffect). Keep them visible as
      // warnings so they get cleaned up over time, without blocking `pnpm lint`.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
    },
  },
]);

export default eslintConfig;
