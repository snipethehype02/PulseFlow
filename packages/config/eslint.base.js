/** @type {import("eslint").Linter.Config} */
module.exports = {
  parser: "@typescript-eslint/parser",
  plugins: ["@typescript-eslint"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/strict-type-checked",
    "plugin:@typescript-eslint/stylistic-type-checked",
  ],
  rules: {
    // Enforce consistent imports
    "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
    // No any
    "@typescript-eslint/no-explicit-any": "error",
    // No unused vars
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    // Require explicit return types on exported functions
    "@typescript-eslint/explicit-module-boundary-types": "warn",
  },
};
