import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/openapi/route";
import { apiSchemas } from "@/lib/api-schemas";
import { buildSpec, readSpec, serializeSpec, SPEC_PATH } from "@/scripts/generate-openapi";

/**
 * Contract tests that keep the served OpenAPI spec in lockstep with the real
 * API surface. Three drift modes are covered:
 *
 * 1. A route file gains/loses a handler without its @openapi annotation
 *    following (filesystem <-> spec, both directions).
 * 2. An auth-wrapped handler forgets to document its auth failure responses.
 * 3. An annotation is edited without regenerating openapi.yml.
 * 4. A documented body shape is written inline instead of $ref-ing a
 *    lib/api-schemas.ts component, or a $ref'd component is not .parse()d
 *    by the handler that documents it — shapes must come from the zod
 *    schemas the handlers execute.
 */

const API_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Routes intentionally absent from the spec. */
const UNDOCUMENTED_ROUTES = new Set([
  "/api/auth/{auth}", // better-auth catch-all — framework-managed endpoints
  "/api/openapi", // the spec endpoint itself
]);

const HTTP_VERBS = ["GET", "POST", "PUT", "DELETE", "PATCH"] as const;

interface RouteInfo {
  /** OpenAPI-style path, e.g. /api/repo/{slug} */
  specPath: string;
  /** lowercased verb, e.g. get */
  method: string;
  /** How the handler is wrapped, from the route source. */
  auth: "user" | "admin" | "none";
}

/** Walk app/api and derive every exported verb from the route.ts sources. */
function collectRoutes(): RouteInfo[] {
  const routeFiles = fs
    .readdirSync(API_ROOT, { recursive: true, encoding: "utf8" })
    .filter((p) => path.basename(p) === "route.ts")
    .sort();

  const routes: RouteInfo[] = [];
  for (const relFile of routeFiles) {
    const specPath =
      "/api/" +
      path
        .dirname(relFile)
        .split(path.sep)
        .join("/")
        // [slug] -> {slug}, [...auth] -> {auth}
        .replace(/\[(?:\.\.\.)?([^\]]+)\]/g, "{$1}");
    const source = fs.readFileSync(path.join(API_ROOT, relFile), "utf8");

    for (const verb of HTTP_VERBS) {
      const exported = new RegExp(
        `export (?:const ${verb} =|async function ${verb}\\b)`,
      ).test(source);
      if (!exported) continue;

      const auth = new RegExp(`export const ${verb} = withAdminAuth\\(`).test(source)
        ? "admin"
        : new RegExp(`export const ${verb} = withAuth\\(`).test(source)
          ? "user"
          : "none";
      routes.push({ specPath, method: verb.toLowerCase(), auth });
    }
  }
  return routes;
}

async function loadServedSpec() {
  return (await (await GET()).json()) as {
    paths: Record<string, Record<string, { responses?: Record<string, unknown> }>>;
  };
}

describe("OpenAPI spec contract", () => {
  it("documents every implemented route+method, and nothing else", async () => {
    const spec = await loadServedSpec();

    const implemented = collectRoutes()
      .filter((r) => !UNDOCUMENTED_ROUTES.has(r.specPath))
      .map((r) => `${r.method} ${r.specPath}`)
      .sort();

    const documented = Object.entries(spec.paths)
      .flatMap(([specPath, methods]) =>
        Object.keys(methods).map((method) => `${method} ${specPath}`),
      )
      .sort();

    expect(documented).toEqual(implemented);
  });

  it("documents auth failure responses for every auth-wrapped handler", async () => {
    const spec = await loadServedSpec();

    for (const route of collectRoutes()) {
      if (route.auth === "none" || UNDOCUMENTED_ROUTES.has(route.specPath)) continue;

      const operation = spec.paths[route.specPath]?.[route.method];
      const responses = Object.keys(operation?.responses ?? {});
      const label = `${route.method} ${route.specPath}`;

      expect(responses, `${label} is wrapped in withAuth/withAdminAuth but does not document a 401`).toContain("401");
      if (route.auth === "admin") {
        expect(responses, `${label} is wrapped in withAdminAuth but does not document a 403`).toContain("403");
      }
    }
  });

  it("documents every body shape as a $ref to a lib/api-schemas component", async () => {
    const spec = await loadServedSpec();
    const componentNames = new Set(Object.keys(apiSchemas));

    for (const [specPath, methods] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(methods)) {
        const op = operation as {
          requestBody?: { content?: Record<string, { schema?: unknown }> };
          responses?: Record<string, { content?: Record<string, { schema?: unknown }> }>;
        };
        const bodies: Array<[string, unknown]> = [];
        if (op.requestBody?.content?.["application/json"]?.schema) {
          bodies.push(["requestBody", op.requestBody.content["application/json"].schema]);
        }
        for (const [status, response] of Object.entries(op.responses ?? {})) {
          const schema = response.content?.["application/json"]?.schema;
          if (schema) bodies.push([`response ${status}`, schema]);
        }

        for (const [where, schema] of bodies) {
          const s = schema as { $ref?: string; oneOf?: Array<{ $ref?: string }> };
          const refs = s.$ref ? [s.$ref] : (s.oneOf ?? []).map((v) => v.$ref);
          const label = `${method} ${specPath} ${where}`;

          expect(
            refs.length > 0 && refs.every((r) => r !== undefined),
            `${label} declares an inline schema — define it in lib/api-schemas.ts and $ref it instead`,
          ).toBe(true);
          for (const ref of refs) {
            const name = ref!.replace("#/components/schemas/", "");
            expect(
              componentNames.has(name),
              `${label} $refs unknown component ${name}`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it("every $ref'd component is .parse()d by the route that documents it", async () => {
    const spec = await loadServedSpec();

    const routeFiles = fs
      .readdirSync(API_ROOT, { recursive: true, encoding: "utf8" })
      .filter((p) => path.basename(p) === "route.ts");

    for (const relFile of routeFiles) {
      const specPath =
        "/api/" +
        path
          .dirname(relFile)
          .split(path.sep)
          .join("/")
          .replace(/\[(?:\.\.\.)?([^\]]+)\]/g, "{$1}");
      const operations = spec.paths[specPath];
      if (!operations) continue;

      const source = fs.readFileSync(path.join(API_ROOT, relFile), "utf8");
      const refs = new Set(
        JSON.stringify(operations).match(/#\/components\/schemas\/(\w+)/g)?.map((r) =>
          r.replace("#/components/schemas/", ""),
        ) ?? [],
      );

      for (const name of refs) {
        expect(
          source.includes(`${name}.parse(`),
          `${relFile} documents ${name} but never calls ${name}.parse(...) — the handler must validate with the schema it advertises`,
        ).toBe(true);
      }
    }
  });

  it("has no orphaned components — every apiSchemas entry is $ref'd by an operation", async () => {
    const spec = await loadServedSpec();
    const specJson = JSON.stringify(spec.paths);

    for (const name of Object.keys(apiSchemas)) {
      expect(
        specJson.includes(`#/components/schemas/${name}`),
        `apiSchemas.${name} is not referenced by any documented operation — remove it or document the endpoint that uses it`,
      ).toBe(true);
    }
  });

  it("openapi.yml is up to date with the @openapi annotations", () => {
    // If this fails, an annotation changed without regenerating the spec:
    // run `bun run generate:openapi` and commit the result.
    expect(readSpec()).toEqual(buildSpec());
    // Byte-for-byte too, so a hand-edit that round-trips to the same object
    // (reordered keys, stripped banner) still shows up as drift.
    expect(fs.readFileSync(SPEC_PATH, "utf8")).toBe(serializeSpec(buildSpec()));
  });
});
