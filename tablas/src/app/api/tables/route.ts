import { errorJson, json } from "@/lib/auth";
import { parseIds } from "@/lib/ids";
import { createFromTemplate, httpError, listTablesByIds } from "@/lib/store";
import type { TemplateId } from "@/lib/templates";
import { LIMITS } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const ids = parseIds(new URL(request.url).searchParams.get("ids"), LIMITS.tables);
  try {
    return json({ tables: await listTablesByIds(ids) });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}

export async function POST(request: Request) {
  let body: { template?: string; name?: string } = {};
  try {
    body = (await request.json()) as { template?: string; name?: string };
  } catch {
    body = {};
  }
  try {
    const table = await createFromTemplate((body.template || "blank") as TemplateId, body.name);
    return json({ table }, 201);
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}
