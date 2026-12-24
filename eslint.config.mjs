import { defineConfig } from "eslint/config";
import next from "eslint-config-next";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import prettier from "eslint-config-prettier";

export default defineConfig([{
    ignores: [
        ".next/**",
        "out/**",
        "node_modules/**",
        "coverage/**",
        "src/lib/content/publication-contract.d.mts"
    ],
}, {
    extends: [...nextCoreWebVitals, ...next, prettier],
}]);
