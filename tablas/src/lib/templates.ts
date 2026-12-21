import type { ColumnType, SelectOption } from "./types";

export type TemplateId = "tareas" | "contactos" | "inventario" | "proyectos" | "blank";

export type TemplateColumn = {
  name: string;
  type: ColumnType;
  options?: SelectOption[];
};

export type Template = {
  id: TemplateId;
  name: string;
  emoji: string;
  description: string;
  columns: TemplateColumn[];
  sampleRows: Record<string, string | number | boolean>[];
};

const STATUS: SelectOption[] = [
  { id: "todo", label: "Por hacer", color: "slate" },
  { id: "doing", label: "En curso", color: "amber" },
  { id: "done", label: "Hecho", color: "teal" },
  { id: "blocked", label: "Bloqueado", color: "rose" },
];

const PRIORIDAD: SelectOption[] = [
  { id: "alta", label: "Alta", color: "rose" },
  { id: "media", label: "Media", color: "amber" },
  { id: "baja", label: "Baja", color: "teal" },
];

export const TEMPLATES: Template[] = [
  {
    id: "tareas",
    name: "Tareas",
    emoji: "✅",
    description: "Pendientes, responsables y fechas límite",
    columns: [
      { name: "Tarea", type: "text" },
      { name: "Estado", type: "status", options: STATUS },
      { name: "Prioridad", type: "select", options: PRIORIDAD },
      { name: "Responsable", type: "text" },
      { name: "Fecha", type: "date" },
      { name: "Notas", type: "text" },
    ],
    sampleRows: [
      {
        Tarea: "Enviar propuesta a Norte SAS",
        Estado: "doing",
        Prioridad: "alta",
        Responsable: "Camila",
        Fecha: "2026-12-22",
        Notas: "Esperan la versión 2",
      },
      {
        Tarea: "Revisar facturas de diciembre",
        Estado: "todo",
        Prioridad: "media",
        Responsable: "Sergio",
        Fecha: "2026-12-24",
        Notas: "",
      },
      {
        Tarea: "Llamar al proveedor de papel",
        Estado: "done",
        Prioridad: "baja",
        Responsable: "Ana",
        Fecha: "2026-12-18",
        Notas: "Confirmó entrega el viernes",
      },
      {
        Tarea: "Preparar informe semanal",
        Estado: "doing",
        Prioridad: "alta",
        Responsable: "Sergio",
        Fecha: "2026-12-21",
        Notas: "",
      },
      {
        Tarea: "Actualizar inventario de bodega",
        Estado: "todo",
        Prioridad: "media",
        Responsable: "Luis",
        Fecha: "2026-12-23",
        Notas: "Contar cajas abiertas",
      },
    ],
  },
  {
    id: "contactos",
    name: "Contactos",
    emoji: "📒",
    description: "Clientes, proveedores y gente del día a día",
    columns: [
      { name: "Nombre", type: "text" },
      { name: "Empresa", type: "text" },
      { name: "Correo", type: "email" },
      { name: "Teléfono", type: "text" },
      { name: "Etiqueta", type: "select", options: [
        { id: "cliente", label: "Cliente", color: "teal" },
        { id: "proveedor", label: "Proveedor", color: "amber" },
        { id: "equipo", label: "Equipo", color: "sky" },
      ]},
      { name: "Último contacto", type: "date" },
    ],
    sampleRows: [
      {
        Nombre: "Laura Méndez",
        Empresa: "Norte SAS",
        Correo: "laura@nortesas.co",
        Teléfono: "310 555 0198",
        Etiqueta: "cliente",
        "Último contacto": "2026-12-16",
      },
      {
        Nombre: "Andrés Ríos",
        Empresa: "Papel Andino",
        Correo: "andres@papelandino.com",
        Teléfono: "301 444 2211",
        Etiqueta: "proveedor",
        "Último contacto": "2026-12-18",
      },
    ],
  },
  {
    id: "inventario",
    name: "Inventario",
    emoji: "📦",
    description: "Existencias, ubicación y precios",
    columns: [
      { name: "Artículo", type: "text" },
      { name: "SKU", type: "text" },
      { name: "Cantidad", type: "number" },
      { name: "Ubicación", type: "text" },
      { name: "Estado", type: "status", options: [
        { id: "ok", label: "En stock", color: "teal" },
        { id: "low", label: "Bajo", color: "amber" },
        { id: "out", label: "Agotado", color: "rose" },
      ]},
      { name: "Precio", type: "number" },
    ],
    sampleRows: [
      { Artículo: "Resma carta 75 g", SKU: "PAP-001", Cantidad: 42, Ubicación: "Bodega A", Estado: "ok", Precio: 18900 },
      { Artículo: "Tóner HP 85A", SKU: "TON-085", Cantidad: 3, Ubicación: "Estante 2", Estado: "low", Precio: 145000 },
      { Artículo: "Cinta de embalaje", SKU: "CIN-010", Cantidad: 0, Ubicación: "Bodega B", Estado: "out", Precio: 6500 },
    ],
  },
  {
    id: "proyectos",
    name: "Proyectos",
    emoji: "🗂️",
    description: "Clientes, estado y fechas de entrega",
    columns: [
      { name: "Proyecto", type: "text" },
      { name: "Cliente", type: "text" },
      { name: "Estado", type: "status", options: STATUS },
      { name: "Entrega", type: "date" },
      { name: "Presupuesto", type: "number" },
      { name: "Activo", type: "checkbox" },
    ],
    sampleRows: [
      { Proyecto: "Sitio web Norte SAS", Cliente: "Norte SAS", Estado: "doing", Entrega: "2026-01-15", Presupuesto: 8500000, Activo: true },
      { Proyecto: "Identidad visual café local", Cliente: "Café La Esquina", Estado: "todo", Entrega: "2026-02-01", Presupuesto: 3200000, Activo: true },
    ],
  },
  {
    id: "blank",
    name: "En blanco",
    emoji: "📋",
    description: "Empieza sin columnas predefinidas",
    columns: [{ name: "Nombre", type: "text" }],
    sampleRows: [{ Nombre: "" }, { Nombre: "" }, { Nombre: "" }],
  },
];

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
