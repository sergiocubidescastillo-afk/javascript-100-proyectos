"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, tiempoRelativo } from "@/lib/client";
import { getRecents, rememberTable } from "@/lib/recents";
import { TEMPLATES, type TemplateId } from "@/lib/templates";
import type { TableSummary } from "@/lib/types";

type InstallPrompt = { prompt: () => Promise<void> };

export function HomeClient() {
  const router = useRouter();
  const [tables, setTables] = useState<TableSummary[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState<TemplateId | null>(null);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [template, setTemplate] = useState<TemplateId>("tareas");
  const [install, setInstall] = useState<InstallPrompt | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const ids = getRecents();
      if (ids.length === 0) {
        setTables([]);
        return;
      }
      const tablesRes = await api<{ tables: TableSummary[] }>(
        `/api/tables?ids=${encodeURIComponent(ids.join(","))}`,
      );
      setTables(tablesRes.tables);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstall(event as unknown as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tables;
    return tables.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
    );
  }, [tables, query]);

  async function create(id: TemplateId, name?: string) {
    setCreating(id);
    setError(null);
    try {
      const { table } = await api<{ table: { id: string } }>("/api/tables", {
        method: "POST",
        body: JSON.stringify({ template: id, name }),
      });
      rememberTable(table.id);
      router.push(`/t/${table.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear");
      setCreating(null);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-6 pb-24 sm:px-8 sm:py-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            Pública · Android
          </p>
          <h1 className="font-display text-4xl leading-none sm:text-5xl">Tablas</h1>
          <p className="mt-2 max-w-xl text-[var(--muted)]">
            Trabaja desde el celular: crea una tabla, instálala en Android y comparte el
            enlace. Quien tenga el link puede seguir editando.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {install ? (
            <button
              className="btn btn-ghost"
              onClick={() => void install.prompt()}
              type="button"
            >
              Instalar app
            </button>
          ) : null}
          <button className="btn btn-primary" onClick={() => setOpen(true)} type="button">
            Nueva tabla
          </button>
        </div>
      </header>

      <p className="mb-5 rounded-xl border border-[var(--line)] bg-[#fff6ea] px-4 py-3 text-sm text-[var(--muted)]">
        En Android, abre Chrome → menú ⋮ → <strong>Instalar app</strong> o{" "}
        <strong>Añadir a pantalla de inicio</strong>. Tus tablas de este teléfono se
        listan abajo; el enlace sirve para trabajar desde cualquier lado.
      </p>

      {error ? (
        <p className="mb-5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}

      <div className="mb-6">
        <input
          aria-label="Buscar tablas"
          className="w-full rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 outline-none focus:border-[var(--accent)]"
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar tablas…"
          value={query}
        />
      </div>

      {loading ? (
        <p className="text-[var(--muted)]">Cargando…</p>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((table) => (
            <Link
              className="card group p-5 transition hover:-translate-y-0.5"
              href={`/t/${table.id}`}
              key={table.id}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-3xl" aria-hidden>
                  {table.emoji}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  {tiempoRelativo(table.updatedAt)}
                </span>
              </div>
              <h2 className="mt-3 font-display text-2xl group-hover:text-[var(--accent)]">
                {table.name}
              </h2>
              <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">
                {table.description || "Sin descripción"}
              </p>
              <p className="mt-4 text-sm font-semibold text-[var(--ink)]">
                {table.rowCount} filas · {table.columnCount} columnas
              </p>
            </Link>
          ))}
        </section>
      )}

      {!loading && filtered.length === 0 ? (
        <p className="mt-8 text-center text-[var(--muted)]">
          Aún no hay tablas en este teléfono. Crea una con una plantilla.
        </p>
      ) : null}

      <section className="mt-12">
        <h2 className="font-display text-2xl">Plantillas</h2>
        <p className="mb-4 text-sm text-[var(--muted)]">
          Empieza con una estructura lista para trabajar.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {TEMPLATES.map((item) => (
            <button
              className="card p-4 text-left hover:border-[var(--accent)] disabled:opacity-60"
              disabled={creating !== null}
              key={item.id}
              onClick={() => void create(item.id)}
              type="button"
            >
              <div className="text-2xl">{item.emoji}</div>
              <div className="mt-2 font-semibold">
                {creating === item.id ? "Creando…" : item.name}
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">{item.description}</p>
            </button>
          ))}
        </div>
      </section>

      {open ? (
        <div
          className="fixed inset-0 z-20 flex items-end justify-center bg-black/30 p-4 sm:items-center"
          onClick={() => setOpen(false)}
        >
          <div className="card w-full max-w-lg p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-2xl">Nueva tabla</h2>
            <label className="mt-4 block text-sm font-semibold">Nombre</label>
            <input
              autoFocus
              className="mt-1 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 outline-none focus:border-[var(--accent)]"
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Por ejemplo: Semana 52"
              value={newName}
            />
            <p className="mb-2 mt-4 text-sm font-semibold">Plantilla</p>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((item) => (
                <button
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${
                    template === item.id
                      ? "border-[var(--accent)] bg-[#fff1e6]"
                      : "border-[var(--line)] bg-white"
                  }`}
                  key={item.id}
                  onClick={() => setTemplate(item.id)}
                  type="button"
                >
                  {item.emoji} {item.name}
                </button>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setOpen(false)} type="button">
                Cancelar
              </button>
              <button
                className="btn btn-primary"
                disabled={creating !== null}
                onClick={() => void create(template, newName || undefined)}
                type="button"
              >
                {creating ? "Creando…" : "Crear"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
