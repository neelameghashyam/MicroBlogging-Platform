import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// Marks components used in JSX as used, so no-unused-vars works without eslint-plugin-react
const jsxUsesVars = {
    create: (context) => ({
        JSXOpeningElement(node) {
            let name = node.name;
            while (name.type === 'JSXMemberExpression') name = name.object;
            if (name.type === 'JSXIdentifier') context.sourceCode.markVariableAsUsed(name.name, node);
        },
    }),
};

export default [
    { ignores: ['build', 'coverage'] },
    js.configs.recommended,
    {
        files: ['**/*.{js,jsx}'],
        languageOptions: {
            globals: { ...globals.browser },
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { 'react-hooks': reactHooks, local: { rules: { 'jsx-uses-vars': jsxUsesVars } } },
        rules: {
            'local/jsx-uses-vars': 'error',
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'error',
            'no-unused-vars': ['error', { caughtErrors: 'none' }],
        },
    },
    { files: ['**/*.test.{js,jsx}', 'src/setupTests.js'], languageOptions: { globals: globals.vitest } },
];
