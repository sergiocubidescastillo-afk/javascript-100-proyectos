import { sql } from "./db";
import { getTemplate, type Template, type TemplateId } from "./templates";
import {
  COLUMN_TYPES,
  LIMITS,
  type CellValue,
  type ColumnType,
  type SelectOption,
  type TableSummary,
  type WorkColumn,
  type WorkRow,
  type WorkTable,
} from "./types";

type TableRow = {
  id: string;
  owner_sub: string;
  name: string;
  emoji: string;
  description: string;
  created_at: Date | string;
  updated_at: Date | string;
};

type ColumnRow = {
  id: string;
  table_id: string;
  name: string;
  type: string;
  options: SelectOption[] | string;
  position: number;
};

type DataRow = {
  id: string;
  table_id: string;
  position: number;
  cells: Record<string, CellValue> | string;
  created_at: Date | string;
};

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function parseJson<T>(value: T | string, fallback: T): T {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function mapColumn(row: ColumnRow): WorkColumn {
  const type = COLUMN_TYPES.includes(row.type as ColumnType)
    ? (row.type as ColumnType)
    : "text";
  return {
    id: row.id,
    name: row.name,
    type,
    options: parseJson<SelectOption[]>(row.options, []),
    position: row.position,
  };
}

function mapRow(row: DataRow): WorkRow {
  return {
    id: row.id,
    position: row.position,
    cells: parseJson<Record<string, CellValue>>(row.cells, {}),
  };
}

function clipName(name: string): string {
  return name.trim().slice(0, LIMITS.nameChars) || "Sin nombre";
}

function clipCell(value: CellValue): CellValue {
  if (typeof value === "string") return value.slice(0, LIMITS.cellChars);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value;
  if (value == null) return "";
  return String(value).slice(0, LIMITS.cellChars);
}

async function touch(tableId: string): Promise<void> {
  await sql("update work_tables set updated_at = now() where id = $1", [tableId]);
}

async function ownedTable(owner: string, id: string): Promise<TableRow | null> {
  const rows = await sql<TableRow>(
    "select * from work_tables where id = $1 and owner_sub = $2",
    [id, owner],
  );
  return rows[0] ?? null;
}

export async function listTables(owner: string): Promise<TableSummary[]> {
  const tables = await sql<TableRow>(
    "select * from work_tables where owner_sub = $1 order by updated_at desc",
    [owner],
  );
  if (tables.length === 0) {
    const seeded = await createFromTemplate(owner, "tareas", "Tareas de la semana");
    return [
      {
        id: seeded.id,
        name: seeded.name,
        emoji: seeded.emoji,
        description: seeded.description,
        rowCount: seeded.rows.length,
        columnCount: seeded.columns.length,
        updatedAt: seeded.updatedAt,
      },
    ];
  }
  const summaries: TableSummary[] = [];
  for (const table of tables) {
    const [{ n: rowCount }] = await sql<{ n: number | string }>(
      "select count(*)::int as n from work_rows where table_id = $1",
      [table.id],
    );
    const [{ n: columnCount }] = await sql<{ n: number | string }>(
      "select count(*)::int as n from work_columns where table_id = $1",
      [table.id],
    );
    summaries.push({
      id: table.id,
      name: table.name,
      emoji: table.emoji,
      description: table.description,
      rowCount: Number(rowCount),
      columnCount: Number(columnCount),
      updatedAt: iso(table.updated_at),
    });
  }
  return summaries;
}

export async function getTable(owner: string, id: string): Promise<WorkTable | null> {
  const table = await ownedTable(owner, id);
  if (!table) return null;
  const columns = (
    await sql<ColumnRow>(
      "select * from work_columns where table_id = $1 order by position asc",
      [id],
    )
  ).map(mapColumn);
  const rows = (
    await sql<DataRow>(
      "select * from work_rows where table_id = $1 order by position asc",
      [id],
    )
  ).map(mapRow);
  return {
    id: table.id,
    name: table.name,
    emoji: table.emoji,
    description: table.description,
    createdAt: iso(table.created_at),
    updatedAt: iso(table.updated_at),
    columns,
    rows,
  };
}

export async function createFromTemplate(
  owner: string,
  templateId: TemplateId | string,
  name?: string,
): Promise<WorkTable> {
  const [{ n }] = await sql<{ n: number | string }>(
    "select count(*)::int as n from work_tables where owner_sub = $1",
    [owner],
  );
  if (Number(n) >= LIMITS.tables) {
    throw Object.assign(new Error("Límite de tablas alcanzado"), { status: 400 });
  }
  const template: Template = getTemplate(templateId) ?? getTemplate("blank")!;
  const id = crypto.randomUUID();
  const tableName = clipName(name || template.name);
  await sql(
    "insert into work_tables (id, owner_sub, name, emoji, description) values ($1, $2, $3, $4, $5)",
    [id, owner, tableName, template.emoji, template.description],
  );
  const columns: WorkColumn[] = [];
  for (const [index, col] of template.columns.entries()) {
    const colId = crypto.randomUUID();
    const options = col.options ?? [];
    await sql(
      "insert into work_columns (id, table_id, name, type, options, position) values ($1, $2, $3, $4, $5::jsonb, $6)",
      [colId, id, col.name, col.type, JSON.stringify(options), index],
    );
    columns.push({ id: colId, name: col.name, type: col.type, options, position: index });
  }
  const nameToId = Object.fromEntries(columns.map((c) => [c.name, c.id]));
  const rows: WorkRow[] = [];
  for (const [index, sample] of template.sampleRows.entries()) {
    const cells: Record<string, CellValue> = {};
    for (const [key, value] of Object.entries(sample)) {
      const colId = nameToId[key];
      if (colId) cells[colId] = clipCell(value);
    }
    const rowId = crypto.randomUUID();
    await sql(
      "insert into work_rows (id, table_id, position, cells) values ($1, $2, $3, $4::jsonb)",
      [rowId, id, index, JSON.stringify(cells)],
    );
    rows.push({ id: rowId, position: index, cells });
  }
  const created = await getTable(owner, id);
  if (!created) throw new Error("No se pudo crear la tabla");
  return created;
}

export async function updateTable(
  owner: string,
  id: string,
  patch: { name?: string; emoji?: string; description?: string },
): Promise<WorkTable | null> {
  const table = await ownedTable(owner, id);
  if (!table) return null;
  const name = patch.name != null ? clipName(patch.name) : table.name;
  const emoji =
    patch.emoji != null ? patch.emoji.trim().slice(0, 8) || "📋" : table.emoji;
  const description =
    patch.description != null
      ? patch.description.trim().slice(0, 200)
      : table.description;
  await sql(
    "update work_tables set name = $1, emoji = $2, description = $3, updated_at = now() where id = $4",
    [name, emoji, description, id],
  );
  return getTable(owner, id);
}

export async function deleteTable(owner: string, id: string): Promise<boolean> {
  const table = await ownedTable(owner, id);
  if (!table) return false;
  await sql("delete from work_tables where id = $1", [id]);
  return true;
}

export async function addColumn(
  owner: string,
  tableId: string,
  input: { name?: string; type?: string; options?: SelectOption[] },
): Promise<WorkTable | null> {
  const table = await ownedTable(owner, tableId);
  if (!table) return null;
  const [{ n }] = await sql<{ n: number | string }>(
    "select count(*)::int as n from work_columns where table_id = $1",
    [tableId],
  );
  if (Number(n) >= LIMITS.columns) {
    throw Object.assign(new Error("Límite de columnas alcanzado"), { status: 400 });
  }
  const type: ColumnType = COLUMN_TYPES.includes(input.type as ColumnType)
    ? (input.type as ColumnType)
    : "text";
  const options =
    input.options && input.options.length > 0
      ? input.options
      : type === "status"
        ? [
            { id: "todo", label: "Por hacer", color: "slate" as const },
            { id: "doing", label: "En curso", color: "amber" as const },
            { id: "done", label: "Hecho", color: "teal" as const },
          ]
        : type === "select"
          ? [
              { id: "a", label: "Opción A", color: "sky" as const },
              { id: "b", label: "Opción B", color: "violet" as const },
            ]
          : [];
  const [{ max }] = await sql<{ max: number | string | null }>(
    "select max(position) as max from work_columns where table_id = $1",
    [tableId],
  );
  const position = Number(max ?? -1) + 1;
  await sql(
    "insert into work_columns (id, table_id, name, type, options, position) values ($1, $2, $3, $4, $5::jsonb, $6)",
    [
      crypto.randomUUID(),
      tableId,
      clipName(input.name || "Columna"),
      type,
      JSON.stringify(options),
      position,
    ],
  );
  await touch(tableId);
  return getTable(owner, tableId);
}

export async function updateColumn(
  owner: string,
  tableId: string,
  columnId: string,
  patch: { name?: string; type?: string; options?: SelectOption[] },
): Promise<WorkTable | null> {
  const table = await ownedTable(owner, tableId);
  if (!table) return null;
  const columns = await sql<ColumnRow>(
    "select * from work_columns where id = $1 and table_id = $2",
    [columnId, tableId],
  );
  const current = columns[0];
  if (!current) return null;
  const name = patch.name != null ? clipName(patch.name) : current.name;
  const type: ColumnType = COLUMN_TYPES.includes((patch.type ?? current.type) as ColumnType)
    ? ((patch.type ?? current.type) as ColumnType)
    : "text";
  const options =
    patch.options != null ? patch.options : parseJson<SelectOption[]>(current.options, []);
  await sql(
    "update work_columns set name = $1, type = $2, options = $3::jsonb where id = $4",
    [name, type, JSON.stringify(options), columnId],
  );
  await touch(tableId);
  return getTable(owner, tableId);
}

export async function deleteColumn(
  owner: string,
  tableId: string,
  columnId: string,
): Promise<WorkTable | null> {
  const table = await ownedTable(owner, tableId);
  if (!table) return null;
  const [{ n }] = await sql<{ n: number | string }>(
    "select count(*)::int as n from work_columns where table_id = $1",
    [tableId],
  );
  if (Number(n) <= 1) {
    throw Object.assign(new Error("La tabla necesita al menos una columna"), { status: 400 });
  }
  await sql("delete from work_columns where id = $1 and table_id = $2", [columnId, tableId]);
  await touch(tableId);
  return getTable(owner, tableId);
}

export async function addRow(
  owner: string,
  tableId: string,
  cells: Record<string, CellValue> = {},
): Promise<WorkTable | null> {
  const table = await ownedTable(owner, tableId);
  if (!table) return null;
  const [{ n }] = await sql<{ n: number | string }>(
    "select count(*)::int as n from work_rows where table_id = $1",
    [tableId],
  );
  if (Number(n) >= LIMITS.rows) {
    throw Object.assign(new Error("Límite de filas alcanzado"), { status: 400 });
  }
  const [{ max }] = await sql<{ max: number | string | null }>(
    "select max(position) as max from work_rows where table_id = $1",
    [tableId],
  );
  const clipped: Record<string, CellValue> = {};
  for (const [key, value] of Object.entries(cells)) clipped[key] = clipCell(value);
  await sql(
    "insert into work_rows (id, table_id, position, cells) values ($1, $2, $3, $4::jsonb)",
    [crypto.randomUUID(), tableId, Number(max ?? -1) + 1, JSON.stringify(clipped)],
  );
  await touch(tableId);
  return getTable(owner, tableId);
}

export async function updateRow(
  owner: string,
  tableId: string,
  rowId: string,
  cells: Record<string, CellValue>,
): Promise<WorkTable | null> {
  const table = await ownedTable(owner, tableId);
  if (!table) return null;
  const rows = await sql<DataRow>(
    "select * from work_rows where id = $1 and table_id = $2",
    [rowId, tableId],
  );
  const current = rows[0];
  if (!current) return null;
  const merged = parseJson<Record<string, CellValue>>(current.cells, {});
  for (const [key, value] of Object.entries(cells)) merged[key] = clipCell(value);
  await sql("update work_rows set cells = $1::jsonb where id = $2", [
    JSON.stringify(merged),
    rowId,
  ]);
  await touch(tableId);
  return getTable(owner, tableId);
}

export async function deleteRow(
  owner: string,
  tableId: string,
  rowId: string,
): Promise<WorkTable | null> {
  const table = await ownedTable(owner, tableId);
  if (!table) return null;
  await sql("delete from work_rows where id = $1 and table_id = $2", [rowId, tableId]);
  await touch(tableId);
  return getTable(owner, tableId);
}

export async function importRows(
  owner: string,
  tableId: string,
  grid: string[][],
): Promise<WorkTable | null> {
  const table = await getTable(owner, tableId);
  if (!table) return null;
  if (grid.length < 2) {
    throw Object.assign(new Error("El CSV no tiene filas de datos"), { status: 400 });
  }
  const headers = grid[0].map((h) => h.trim());
  const data = grid.slice(1).filter((row) => row.some((c) => c.trim() !== ""));
  const remaining = LIMITS.rows - table.rows.length;
  if (data.length > remaining) {
    throw Object.assign(new Error(`Solo caben ${remaining} filas más`), { status: 400 });
  }
  const columns = [...table.columns];
  const headerToId: (string | null)[] = [];
  for (const header of headers) {
    if (!header) {
      headerToId.push(null);
      continue;
    }
    const existing = columns.find(
      (c) => c.name.toLowerCase() === header.toLowerCase(),
    );
    if (existing) {
      headerToId.push(existing.id);
      continue;
    }
    if (columns.length >= LIMITS.columns) {
      headerToId.push(null);
      continue;
    }
    const created = await addColumn(owner, tableId, { name: header, type: "text" });
    const col = created?.columns.find(
      (c) => c.name.toLowerCase() === header.toLowerCase(),
    );
    if (col) {
      columns.push(col);
      headerToId.push(col.id);
    } else {
      headerToId.push(null);
    }
  }
  const [{ max }] = await sql<{ max: number | string | null }>(
    "select max(position) as max from work_rows where table_id = $1",
    [tableId],
  );
  let position = Number(max ?? -1);
  for (const line of data) {
    const cells: Record<string, CellValue> = {};
    line.forEach((value, i) => {
      const colId = headerToId[i];
      if (colId) cells[colId] = clipCell(value);
    });
    position += 1;
    await sql(
      "insert into work_rows (id, table_id, position, cells) values ($1, $2, $3, $4::jsonb)",
      [crypto.randomUUID(), tableId, position, JSON.stringify(cells)],
    );
  }
  await touch(tableId);
  return getTable(owner, tableId);
}

export function httpError(error: unknown): { message: string; status: number } {
  if (error && typeof error === "object" && "status" in error && "message" in error) {
    return {
      message: String((error as { message: unknown }).message),
      status: Number((error as { status: unknown }).status) || 500,
    };
  }
  return { message: "Error interno", status: 500 };
}
