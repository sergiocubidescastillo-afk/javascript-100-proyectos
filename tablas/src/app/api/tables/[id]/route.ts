import { errorJson, json, ownerKey, requireViewer } from "@/lib/auth";
import { deleteTable, getTable, httpError, importRows, updateTable } from "@/lib/store";
import { parseCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  const table = await getTable(ownerKey(viewer), id);
  if (!table) return errorJson("Tabla no encontrada", 404);
  return json({ table });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  let body: {
    name?: string;
    emoji?: string;
    description?: string;
    csv?: string;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorJson("JSON inválido", 400);
  }
  try {
    if (typeof body.csv === "string") {
      const table = await importRows(ownerKey(viewer), id, parseCsv(body.csv));
      if (!table) return errorJson("Tabla no encontrada", 404);
      return json({ table });
    }
    const table = await updateTable(ownerKey(viewer), id, body);
    if (!table) return errorJson("Tabla no encontrada", 404);
    return json({ table });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  const ok = await deleteTable(ownerKey(viewer), id);
  if (!ok) return errorJson("Tabla no encontrada", 404);
  return json({ ok: true });
}
