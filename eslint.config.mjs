import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['dist/', 'coverage/'] },
  js.configs.recommended,
  { rules: { 'no-unused-vars': ['error', { args: 'none' }] } },
  {
    files: ['lib/**/*.js', 'test/**/*.js'],
    languageOptions: { sourceType: 'module', globals: globals.node }
  },
  {
    files: ['bin/contentful-export'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node }
  },
  {
    files: ['test/**/*.js'],
    languageOptions: { globals: globals.jest }
  }
]
