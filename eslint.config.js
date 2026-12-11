// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

/**
 * Functions whose results differ in the last bits between JavaScript engines
 * (V8 vs JavaScriptCore), or that are non-deterministic. Simulation code must
 * use src/core/dmath.ts and src/core/rng.ts instead, so that a ball simulated
 * on an iPhone and on a laptop gives the identical result (replays, multiplayer).
 */
const NON_DETERMINISTIC_MATH = [
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2',
  'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
  'exp', 'expm1', 'log', 'log1p', 'log2', 'log10', 'pow', 'cbrt', 'hypot', 'random',
].map((property) => ({
  object: 'Math',
  property,
  message: 'Simulation code must be deterministic: use src/core/dmath.ts (or rng.ts for randomness).',
}));

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'test-results/**', 'playwright-report/**', 'tools/out/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },
  {
    // Deterministic zone: everything that decides what happens in a match.
    files: ['src/core/**/*.ts', 'src/sim/**/*.ts'],
    ignores: ['src/core/dmath.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-properties': ['error', ...NON_DETERMINISTIC_MATH,
        { object: 'Date', property: 'now', message: 'No wall-clock time in simulation code; use sim ticks.' },
        { object: 'performance', property: 'now', message: 'No wall-clock time in simulation code; use sim ticks.' },
      ],
      'no-restricted-syntax': ['error',
        { selector: "BinaryExpression[operator='**']", message: 'Use dmath.pow or explicit multiplication in simulation code.' },
        { selector: "AssignmentExpression[operator='**=']", message: 'Use dmath.pow or explicit multiplication in simulation code.' },
      ],
      'no-restricted-globals': ['error',
        { name: 'window', message: 'Simulation code must run without a DOM (headless, Node, workers).' },
        { name: 'document', message: 'Simulation code must run without a DOM (headless, Node, workers).' },
      ],
    },
  },
  {
    // Art and data must also run in Node (contact sheets, validation), so no DOM there.
    files: ['src/art/**/*.ts', 'src/data/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error',
        { name: 'window', message: 'Art/data must run without a DOM (they are used by Node tools).' },
        { name: 'document', message: 'Art/data must run without a DOM (they are used by Node tools).' },
      ],
    },
  },
);
