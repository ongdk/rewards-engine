import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openApiSpec } from "../openapi/spec.js";

const outputPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../openapi.json",
);

writeFileSync(outputPath, `${JSON.stringify(openApiSpec, null, 2)}\n`);
console.log(`OpenAPI spec written to ${outputPath}`);
