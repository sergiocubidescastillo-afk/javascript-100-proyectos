import { errorJson, json } from "@/lib/auth";
import { isTableId } from "@/lib/ids";
import { deleteRow, httpError, updateRow } from "@/lib/store";
import type { CellValue } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; rowId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const { id, rowId } = await ctx.params;
  if (!isTableId(id) || !isTableId(rowId)) return errorJson("No encontrada", 404);
  let body: { cells?: Record<string, CellValue> } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorJson("JSON inválido", 400);
  }
  if (!body.cells || typeof body.cells !== "object") {
    return errorJson("Faltan celdas", 400);
  }
  try {
    const table = await updateRow(id, rowId, body.cells);
    if (!table) return errorJson("No encontrada", 404);
    return json({ table });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id, rowId } = await ctx.params;
  if (!isTableId(id) || !isTableId(rowId)) return errorJson("No encontrada", 404);
  const table = await deleteRow(id, rowId);
  if (!table) return errorJson("No encontrada", 404);
  return json({ table });
}
