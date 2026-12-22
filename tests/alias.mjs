// Lets node run the app's TypeScript files in tests: "@/x" → src/x.ts, and "./x" → "./x.ts" when needed.
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(`
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
const SRC = ${JSON.stringify(new URL("../src/", import.meta.url).href)};
export async function resolve(spec, ctx, next) {
  let url = spec.startsWith("@/") ? SRC + spec.slice(2) : null;
  if (!url && (spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.includes("/src/")) url = new URL(spec, ctx.parentURL).href;
  if (url) { for (const ext of ["", ".ts", ".tsx", "/index.ts"]) { const u = url + ext; if (existsSync(fileURLToPath(u)) && !u.endsWith("/")) return next(u, ctx); } }
  return next(spec, ctx);
}`));
