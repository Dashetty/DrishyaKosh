import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next:
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Reference material and installed agent skills, not source:
    'Inspo/**',
    '.agents/**',
    'node_modules/**',
    // Standalone Node helper scripts are checked by other tooling.
    'scripts/*.mjs',
  ]),
]);

export default eslintConfig;
