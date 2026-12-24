import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import { reactRefresh } from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const REACT = ['react', 'react/*', 'react-dom', 'react-dom/*', 'zustand/react', 'zustand/react/*']
const DOM_GLOBALS = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'requestAnimationFrame',
  'cancelAnimationFrame',
]

/**
 * Forbids `layer` from importing the given layers (and, optionally, packages).
 * @param {string} layer
 * @param {string[]} forbidden
 * @param {string[]} packages
 */
function boundary(layer, forbidden, packages = []) {
  return {
    files: [`src/${layer}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [...forbidden.map((name) => `**/${name}/**`), ...packages],
              message: `src/${layer} must not depend on this. See "Architecture" in CLAUDE.md.`,
            },
          ],
        },
      ],
    },
  }
}

export default defineConfig(
  globalIgnores([
    'dist',
    'coverage',
    'playwright-report',
    'test-results',
    'docs/prototype',
    '.claude',
    '.agents',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite(),
      jsxA11y.flatConfigs.strict,
    ],
  },

  // Pure layers: no React and no DOM.
  boundary('engine', ['app', 'game', 'i18n', 'layout', 'scene', 'ui'], [...REACT, 'zustand']),
  boundary('layout', ['app', 'game', 'i18n', 'scene', 'ui'], [...REACT, 'zustand']),
  {
    files: ['src/{engine,layout,pen}/**/*.ts'],
    rules: { 'no-restricted-globals': ['error', ...DOM_GLOBALS] },
  },

  // ui -> game -> engine. The scene only listens to the events that game publishes.
  boundary('game', ['app', 'i18n', 'scene', 'settings', 'ui']),
  boundary('sound', ['app', 'engine', 'game', 'i18n', 'layout', 'scene', 'settings', 'ui'], REACT),
  boundary('settings', ['app', 'game', 'layout', 'scene', 'ui'], REACT),
  boundary('scene', ['app', 'i18n', 'settings', 'ui'], REACT),
  boundary('pen', ['app', 'game', 'i18n', 'scene', 'settings', 'sound', 'ui'], REACT),
  boundary('ui', ['app', 'scene']),
)
