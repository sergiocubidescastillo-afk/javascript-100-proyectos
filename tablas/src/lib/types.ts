export const COLUMN_TYPES = [
  "text",
  "number",
  "date",
  "select",
  "status",
  "checkbox",
  "url",
  "email",
] as const;

export type ColumnType = (typeof COLUMN_TYPES)[number];

export type SelectOption = {
  id: string;
  label: string;
  color: "slate" | "amber" | "teal" | "rose" | "sky" | "violet";
};

export type CellValue = string | number | boolean | null;

export type WorkColumn = {
  id: string;
  name: string;
  type: ColumnType;
  options: SelectOption[];
  position: number;
};

export type WorkRow = {
  id: string;
  position: number;
  cells: Record<string, CellValue>;
};

export type WorkTable = {
  id: string;
  name: string;
  emoji: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  columns: WorkColumn[];
  rows: WorkRow[];
};

export type TableSummary = {
  id: string;
  name: string;
  emoji: string;
  description: string;
  rowCount: number;
  columnCount: number;
  updatedAt: string;
};

export const LIMITS = {
  tables: 40,
  totalTables: 4000,
  columns: 30,
  rows: 1500,
  cellChars: 4000,
  nameChars: 80,
};

export const TYPE_LABELS: Record<ColumnType, string> = {
  text: "Texto",
  number: "Número",
  date: "Fecha",
  select: "Selección",
  status: "Estado",
  checkbox: "Casilla",
  url: "Enlace",
  email: "Correo",
};
