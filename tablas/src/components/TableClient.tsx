"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { toCsv } from "@/lib/csv";
import { forgetTable, rememberTable } from "@/lib/recents";
import {
  COLUMN_TYPES,
  TYPE_LABELS,
  type CellValue,
  type ColumnType,
  type WorkColumn,
  type WorkTable,
} from "@/lib/types";

type SaveState = "saved" | "saving" | "error";

function cellText(value: CellValue): string {
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "sí" : "no";
  return String(value);
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    return null;
  }
  return null;
}

export function TableClient({ id }: { id: string }) {
  const router = useRouter();
  const [table, setTable] = useState<WorkTable | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState<{ colId: string; dir: "asc" | "desc" } | null>(null);
  const [save, setSave] = useState<SaveState>("saved");
  const [menu, setMenu] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const nameTimer = useRef<number | null>(null);
  const cellTimers = useRef<Record<string, number>>({});
  const cellDrafts = useRef<Record<string, CellValue>>({});

  const load = useCallback(async () => {
    try {
      const { table: next } = await api<{ table: WorkTable }>(`/api/tables/${id}`);
      setTable(next);
      rememberTable(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function mutate(action: () => Promise<{ table: WorkTable }>) {
    setSave("saving");
    setError(null);
    try {
      const { table: next } = await action();
      setTable(next);
      setSave("saved");
      return next;
    } catch (err) {
      setSave("error");
      setError(err instanceof Error ? err.message : "Error al guardar");
      return null;
    }
  }

  const statusColumn = table?.columns.find((c) => c.type === "status");

  const visibleRows = useMemo(() => {
    if (!table) return [];
    let rows = [...table.rows];
    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter((row) =>
        table.columns.some((col) => cellText(row.cells[col.id]).toLowerCase().includes(q)),
      );
    }
    if (statusColumn && statusFilter !== "all") {
      rows = rows.filter((row) => String(row.cells[statusColumn.id] ?? "") === statusFilter);
    }
    if (sort) {
      const col = table.columns.find((c) => c.id === sort.colId);
      rows.sort((a, b) => {
        const av = a.cells[sort.colId];
        const bv = b.cells[sort.colId];
        let cmp = 0;
        if (col?.type === "number") cmp = Number(av || 0) - Number(bv || 0);
        else if (col?.type === "checkbox") cmp = Number(Boolean(av)) - Number(Boolean(bv));
        else cmp = cellText(av).localeCompare(cellText(bv), "es", { numeric: true });
        return sort.dir === "asc" ? cmp : -cmp;
      });
    }
    return rows;
  }, [table, search, statusFilter, sort, statusColumn]);

  function patchCell(rowId: string, columnId: string, value: CellValue) {
    const key = `${rowId}:${columnId}`;
    cellDrafts.current[key] = value;
    setTable((current) => {
      if (!current) return current;
      return {
        ...current,
        rows: current.rows.map((row) =>
          row.id === rowId ? { ...row, cells: { ...row.cells, [columnId]: value } } : row,
        ),
      };
    });
    if (cellTimers.current[key]) window.clearTimeout(cellTimers.current[key]);
    cellTimers.current[key] = window.setTimeout(() => {
      const next = cellDrafts.current[key];
      delete cellTimers.current[key];
      setSave("saving");
      void api<{ table: WorkTable }>(`/api/tables/${id}/rows/${rowId}`, {
        method: "PATCH",
        body: JSON.stringify({ cells: { [columnId]: next } }),
      })
        .then(() => {
          delete cellDrafts.current[key];
          if (Object.keys(cellTimers.current).length === 0) setSave("saved");
        })
        .catch((err: unknown) => {
          setSave("error");
          setError(err instanceof Error ? err.message : "Error al guardar");
        });
    }, 350);
  }

  function rename(name: string) {
    setTable((current) => (current ? { ...current, name } : current));
    if (nameTimer.current) window.clearTimeout(nameTimer.current);
    nameTimer.current = window.setTimeout(() => {
      void mutate(() =>
        api<{ table: WorkTable }>(`/api/tables/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ name }),
        }),
      );
    }, 400);
  }

  async function addRow() {
    setBusy(true);
    await mutate(() =>
      api<{ table: WorkTable }>(`/api/tables/${id}/rows`, {
        method: "POST",
        body: JSON.stringify({ cells: {} }),
      }),
    );
    setBusy(false);
  }

  async function addColumn(type: ColumnType = "text") {
    setBusy(true);
    await mutate(() =>
      api<{ table: WorkTable }>(`/api/tables/${id}/columns`, {
        method: "POST",
        body: JSON.stringify({ name: "Columna", type }),
      }),
    );
    setBusy(false);
  }

  function exportCsv() {
    if (!table) return;
    const grid = [
      table.columns.map((c) => c.name),
      ...table.rows.map((row) => table.columns.map((c) => cellText(row.cells[c.id]))),
    ];
    const blob = new Blob([toCsv(grid)], { type: "text/csv;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `${table.name}.csv`;
    a.click();
    URL.revokeObjectURL(href);
  }

  async function onImport(file: File) {
    const csv = await file.text();
    await mutate(() =>
      api<{ table: WorkTable }>(`/api/tables/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ csv }),
      }),
    );
  }

  async function shareTable() {
    const url = window.location.href;
    const title = table?.name || "Tablas";
    try {
      if (navigator.share) {
        await navigator.share({ title, text: "Tabla de trabajo", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNotice("Enlace copiado. Quien lo tenga puede editar esta tabla.");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("No se pudo compartir. Copia el enlace de la barra.");
    }
  }

  async function removeTable() {
    if (!table) return;
    if (!window.confirm(`¿Borrar “${table.name}”? Esta acción no se deshace.`)) return;
    setBusy(true);
    try {
      await api(`/api/tables/${id}`, { method: "DELETE" });
      forgetTable(id);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar");
      setBusy(false);
    }
  }

  if (error && !table) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-lg">{error}</p>
        <Link className="btn btn-primary mt-6 inline-flex" href="/">
          Volver
        </Link>
      </main>
    );
  }

  if (!table) {
    return <main className="px-6 py-16 text-[var(--muted)]">Abriendo tabla…</main>;
  }

  const saveLabel = save === "saving" ? "Guardando…" : save === "error" ? "Error al guardar" : "Guardado";

  return (
    <main className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-[var(--line)] bg-[var(--paper)]/90 px-3 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex items-center gap-3">
            <Link className="btn btn-ghost !px-3" href="/">
              ←
            </Link>
            <span className="text-2xl" aria-hidden>
              {table.emoji}
            </span>
            <span className="ml-auto text-xs font-semibold uppercase tracking-wide text-[var(--muted)] sm:hidden">
              {saveLabel}
            </span>
          </div>
          <input
            aria-label="Nombre de la tabla"
            className="font-display w-full min-w-0 flex-1 bg-transparent text-2xl outline-none sm:text-3xl"
            onChange={(e) => rename(e.target.value)}
            value={table.name}
          />
          <span className="hidden text-xs font-semibold uppercase tracking-wide text-[var(--muted)] sm:inline">
            {saveLabel}
          </span>
        </div>
        <div className="mx-auto mt-3 flex max-w-[1400px] flex-wrap items-center gap-2">
          <input
            aria-label="Buscar en la tabla"
            className="min-w-[12rem] flex-1 rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-sm outline-none focus:border-[var(--accent)]"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar en filas…"
            value={search}
          />
          {statusColumn ? (
            <div className="flex flex-wrap gap-1">
              <FilterChip
                active={statusFilter === "all"}
                label="Todas"
                onClick={() => setStatusFilter("all")}
              />
              {statusColumn.options.map((opt) => (
                <FilterChip
                  active={statusFilter === opt.id}
                  key={opt.id}
                  label={opt.label}
                  onClick={() => setStatusFilter(opt.id)}
                />
              ))}
            </div>
          ) : null}
          <button className="btn btn-primary max-sm:hidden" disabled={busy} onClick={() => void addRow()} type="button">
            Nueva fila
          </button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => void addColumn()} type="button">
            Columna
          </button>
          <button className="btn btn-ghost max-sm:hidden" onClick={exportCsv} type="button">
            Exportar CSV
          </button>
          <button className="btn btn-ghost max-sm:hidden" onClick={() => importRef.current?.click()} type="button">
            Importar
          </button>
          <input
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onImport(file);
              e.target.value = "";
            }}
            ref={importRef}
            type="file"
          />
          <button className="btn btn-ghost max-sm:hidden" onClick={() => void shareTable()} type="button">
            Compartir
          </button>
          <button className="btn btn-ghost text-rose-800" disabled={busy} onClick={() => void removeTable()} type="button">
            Borrar
          </button>
        </div>
        {notice ? (
          <p className="mx-auto mt-2 max-w-[1400px] rounded-xl bg-[#d7efe6] px-3 py-2 text-sm text-[#145544]">
            {notice}
          </p>
        ) : null}
      </header>

      {error ? (
        <p className="mx-auto mt-3 w-full max-w-[1400px] px-4 text-sm text-rose-800">{error}</p>
      ) : null}

      <div className="mx-auto w-full max-w-[1400px] flex-1 px-2 py-4 sm:px-6">
        <div className="overflow-auto rounded-2xl border border-[var(--line)] bg-[var(--card)]">
          <table className="sheet">
            <thead>
              <tr>
                <th className="row-index">#</th>
                {table.columns.map((col) => (
                  <th className="relative min-w-[160px] px-2 py-2 text-left" key={col.id}>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        className="flex items-center gap-1 text-left"
                        onClick={() =>
                          setSort((current) =>
                            current?.colId === col.id
                              ? { colId: col.id, dir: current.dir === "asc" ? "desc" : "asc" }
                              : { colId: col.id, dir: "asc" },
                          )
                        }
                        type="button"
                      >
                        {col.name}
                        {sort?.colId === col.id ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
                      </button>
                      <button
                        aria-label={`Opciones de ${col.name}`}
                        className="rounded-md px-1 text-base"
                        onClick={() => setMenu(menu === col.id ? null : col.id)}
                        type="button"
                      >
                        ⋯
                      </button>
                    </div>
                    {menu === col.id ? (
                      <ColumnMenu
                        column={col}
                        onClose={() => setMenu(null)}
                        onDelete={async () => {
                          setMenu(null);
                          await mutate(() =>
                            api<{ table: WorkTable }>(`/api/tables/${id}/columns/${col.id}`, {
                              method: "DELETE",
                            }),
                          );
                        }}
                        onUpdate={async (patch) => {
                          await mutate(() =>
                            api<{ table: WorkTable }>(`/api/tables/${id}/columns/${col.id}`, {
                              method: "PATCH",
                              body: JSON.stringify(patch),
                            }),
                          );
                        }}
                      />
                    ) : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-[var(--muted)]" colSpan={table.columns.length + 1}>
                    No hay filas con ese filtro. Añade una o quita la búsqueda.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, index) => (
                  <tr key={row.id}>
                    <td className="row-index">
                      <button
                        aria-label="Borrar fila"
                        className="h-full w-full py-2 text-[var(--muted)] hover:text-rose-800"
                        onClick={() =>
                          void mutate(() =>
                            api<{ table: WorkTable }>(`/api/tables/${id}/rows/${row.id}`, {
                              method: "DELETE",
                            }),
                          )
                        }
                        title="Borrar fila"
                        type="button"
                      >
                        {index + 1}
                      </button>
                    </td>
                    {table.columns.map((col) => (
                      <td className="h-10 min-w-[160px] p-0" key={col.id}>
                        <Cell
                          column={col}
                          onChange={(value) => patchCell(row.id, col.id, value)}
                          value={row.cells[col.id] ?? ""}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 pb-24 text-sm text-[var(--muted)] sm:pb-6">
          {visibleRows.length} de {table.rows.length} filas. Toca el número de fila para
          borrarla. Comparte el enlace para trabajar desde otro Android.
        </p>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2 border-t border-[var(--line)] bg-[var(--paper)]/95 px-3 py-3 backdrop-blur sm:hidden" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
        <button className="btn btn-primary flex-1" disabled={busy} onClick={() => void addRow()} type="button">
          Nueva fila
        </button>
        <button className="btn btn-ghost flex-1" onClick={() => void shareTable()} type="button">
          Compartir
        </button>
      </div>
    </main>
  );
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`min-h-11 rounded-full px-3 py-2 text-sm font-semibold ${
        active ? "bg-[var(--ink)] text-white" : "bg-[var(--card)] text-[var(--muted)]"
      }`}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

function ColumnMenu({
  column,
  onClose,
  onDelete,
  onUpdate,
}: {
  column: WorkColumn;
  onClose: () => void;
  onDelete: () => Promise<void>;
  onUpdate: (patch: { name?: string; type?: ColumnType }) => Promise<void>;
}) {
  const [name, setName] = useState(column.name);
  return (
    <div className="absolute left-2 top-11 z-20 w-56 rounded-xl border border-[var(--line)] bg-white p-3 text-left font-normal normal-case tracking-normal shadow-lg">
      <label className="text-xs text-[var(--muted)]">Nombre</label>
      <input
        className="mt-1 w-full rounded-lg border border-[var(--line)] px-2 py-1"
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (name.trim() && name !== column.name) void onUpdate({ name });
        }}
        value={name}
      />
      <label className="mt-2 block text-xs text-[var(--muted)]">Tipo</label>
      <select
        className="mt-1 w-full rounded-lg border border-[var(--line)] px-2 py-1"
        onChange={(e) => void onUpdate({ type: e.target.value as ColumnType })}
        value={column.type}
      >
        {COLUMN_TYPES.map((type) => (
          <option key={type} value={type}>
            {TYPE_LABELS[type]}
          </option>
        ))}
      </select>
      <div className="mt-3 flex justify-between">
        <button className="text-sm text-[var(--muted)]" onClick={onClose} type="button">
          Cerrar
        </button>
        <button className="text-sm text-rose-800" onClick={() => void onDelete()} type="button">
          Borrar columna
        </button>
      </div>
    </div>
  );
}

function Cell({
  column,
  value,
  onChange,
}: {
  column: WorkColumn;
  value: CellValue;
  onChange: (value: CellValue) => void;
}) {
  if (column.type === "checkbox") {
    return (
      <label className="flex h-11 items-center justify-center">
        <input
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          type="checkbox"
        />
      </label>
    );
  }
  if (column.type === "select" || column.type === "status") {
    const current = column.options.find((o) => o.id === value);
    return (
      <select
        className={`cell-input ${current ? `pill-${current.color}` : ""}`}
        onChange={(e) => onChange(e.target.value)}
        value={typeof value === "string" ? value : ""}
      >
        <option value="">—</option>
        {column.options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }
  if (column.type === "date") {
    return (
      <input
        className="cell-input"
        onChange={(e) => onChange(e.target.value)}
        type="date"
        value={typeof value === "string" ? value : ""}
      />
    );
  }
  if (column.type === "number") {
    return (
      <input
        className="cell-input text-right"
        inputMode="decimal"
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === "" ? "" : Number(raw));
        }}
        type="number"
        value={value === "" || value == null ? "" : Number(value)}
      />
    );
  }
  if (column.type === "url") {
    const href = typeof value === "string" ? safeHttpUrl(value) : null;
    return (
      <div className="flex h-11 items-center">
        <input
          className="cell-input"
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://"
          value={typeof value === "string" ? value : ""}
        />
        {href ? (
          <a className="pr-2 text-xs text-[var(--accent)]" href={href} rel="noreferrer" target="_blank">
            abrir
          </a>
        ) : null}
      </div>
    );
  }
  return (
    <input
      className="cell-input"
      inputMode={column.type === "email" ? "email" : "text"}
      onChange={(e) => onChange(e.target.value)}
      type={column.type === "email" ? "email" : "text"}
      value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
    />
  );
}

