// Optional: activate with Husky if pre-commit auto-fix is desired.
module.exports = {
  '*.{ts,tsx,js,cjs}': ['eslint --fix --max-warnings=0', 'prettier --write'],
  '*.{json,yml,yaml,md,sql}': ['prettier --write'],
};
