import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Pre-existing deep-link state sync in the home page is intentional. Keep the
  // rule visible as a warning without editing app code.
  {
    files: ['src/app/page.tsx'],
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Reference material, not source:
    'Inspo/**',
    'node_modules/**',
    // Standalone Node helper scripts are checked by other tooling.
    'scripts/*.mjs',
  ]),
]);

export default eslintConfig;
