import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { generateSchemas } from "../scripts/generate-schemas.js";

describe("generated schemas", () => {
  it("match every committed schema byte for byte", async () => {
    for (const [name, generated] of Object.entries(generateSchemas())) {
      await expect(readFile(resolve("schemas", name), "utf8")).resolves.toBe(generated);
    }
  });
});
