import js from '@eslint/js';
import tseslint from 'typescript-eslint';
export default tseslint.config({ignores:['dist/**','node_modules/**','reference/**']},js.configs.recommended,...tseslint.configs.recommended,{files:['src/**/*.ts'],rules:{'@typescript-eslint/no-explicit-any':'error'}},{files:['tests/**/*.mjs'],languageOptions:{globals:{process:'readonly',Buffer:'readonly',URL:'readonly',fetch:'readonly'}}});
