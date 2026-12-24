import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = new URL("../../src/", import.meta.url);

function resolveWithExtension(url) {
  const basePath = fileURLToPath(url);
  if (existsSync(basePath)) return url.href;
  const extension = [".ts", ".tsx", ".js", ".mjs"].find((ext) => existsSync(basePath + ext));
  return extension ? pathToFileURL(basePath + extension).href : null;
}

/**
 * Node runs our .ts files itself, but not the bundler-style paths inside them
 * ("@/lib/x", "./x"). Import this helper first, then load the module with `await import(...)`.
 */
registerHooks({
  resolve(specifier, context, nextResolve) {
    let url = null;
    if (specifier.startsWith("@/")) url = new URL(specifier.slice(2), SRC);
    else if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith(SRC.href)) {
      url = new URL(specifier, context.parentURL);
    }
    const resolved = url && resolveWithExtension(url);
    return resolved ? { url: resolved, shortCircuit: true } : nextResolve(specifier, context);
  }
});
