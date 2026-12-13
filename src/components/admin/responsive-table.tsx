
import type { ReactNode } from "react";

export interface TableColumn {
  key: string;
  label: string;
}

export interface TableRow {
  id: string;
  cells: Record<string, ReactNode>;
}

interface ResponsiveTableProps {
  columns: TableColumn[];
  rows: TableRow[];
  emptyMessage?: string;
}

export default function ResponsiveTable({
  columns,
  rows,
  emptyMessage = "Todavía no hay registros.",
}: ResponsiveTableProps) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card px-5 py-12 text-center">
        <p className="font-medium text-foreground">
          {emptyMessage}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Cuando tengas información, aparecerá aquí.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Tabla para computadora */}
      <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/60">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className="px-5 py-4 font-semibold text-foreground"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-muted/30">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className="px-5 py-4 text-foreground"
                    >
                      {row.cells[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tarjetas para celular */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <article
            key={row.id}
            className="space-y-3 rounded-xl border border-border bg-card p-4"
          >
            {columns.map((column, index) => (
              <div
                key={column.key}
                className={
                  index === 0
                    ? "border-b border-border pb-3"
                    : "flex items-start justify-between gap-4"
                }
              >
                <span className="text-sm text-muted-foreground">
                  {column.label}
                </span>

                <div className="text-right text-sm font-medium text-foreground">
                  {row.cells[column.key]}
                </div>
              </div>
            ))}
          </article>
        ))}
      </div>
    </>
  );
}
