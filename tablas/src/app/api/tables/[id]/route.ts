import { errorJson, json } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import { isTableId } from "@/lib/ids";
import { deleteTable, getTable, httpError, importRows, updateTable } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

function badId(): Response {
  return errorJson("Tabla no encontrada", 404);
}

export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!isTableId(id)) return badId();
  const table = await getTable(id);
  if (!table) return badId();
  return json({ table });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!isTableId(id)) return badId();
  let body: { name?: string; emoji?: string; description?: string; csv?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorJson("JSON inválido", 400);
  }
  try {
    if (typeof body.csv === "string") {
      const table = await importRows(id, parseCsv(body.csv));
      if (!table) return badId();
      return json({ table });
    }
    const table = await updateTable(id, body);
    if (!table) return badId();
    return json({ table });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!isTableId(id)) return badId();
  const ok = await deleteTable(id);
  if (!ok) return badId();
  return json({ ok: true });
}
