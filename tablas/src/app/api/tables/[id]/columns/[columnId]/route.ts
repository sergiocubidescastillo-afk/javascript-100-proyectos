import { errorJson, json } from "@/lib/auth";
import { isTableId } from "@/lib/ids";
import { deleteColumn, httpError, updateColumn } from "@/lib/store";
import type { SelectOption } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; columnId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const { id, columnId } = await ctx.params;
  if (!isTableId(id) || !isTableId(columnId)) return errorJson("No encontrada", 404);
  let body: { name?: string; type?: string; options?: SelectOption[] } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorJson("JSON inválido", 400);
  }
  try {
    const table = await updateColumn(id, columnId, body);
    if (!table) return errorJson("No encontrada", 404);
    return json({ table });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id, columnId } = await ctx.params;
  if (!isTableId(id) || !isTableId(columnId)) return errorJson("No encontrada", 404);
  try {
    const table = await deleteColumn(id, columnId);
    if (!table) return errorJson("No encontrada", 404);
    return json({ table });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}
