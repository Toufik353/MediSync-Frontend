import * as React from 'react'
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Permission } from '@/shared/api/types'
import { useCan } from '@/shared/hooks/useCan'
import { cn } from '@/shared/lib/utils'
import { Button, Skeleton } from './primitives'
import { EmptyState } from './domain'

/** Columns may declare a permission; the column is not rendered for roles without it. */
export type PermColumn<T> = ColumnDef<T, unknown> & { perm?: Permission }

export function DataTable<T>({
  columns,
  data,
  loading,
  empty,
  onRowClick,
  page,
  pageSize,
  total,
  onPageChange,
  rowClassName,
}: {
  columns: PermColumn<T>[]
  data: T[] | undefined
  loading?: boolean
  empty?: React.ReactNode
  onRowClick?: (row: T) => void
  page?: number
  pageSize?: number
  total?: number
  onPageChange?: (p: number) => void
  rowClassName?: (row: T) => string | undefined
}) {
  const can = useCan()
  const visible = React.useMemo(() => columns.filter((c) => !c.perm || can(c.perm)), [columns, can])
  const table = useReactTable({
    data: data ?? [],
    columns: visible,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  })
  const pages = total && pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1

  return (
    <div className="overflow-hidden rounded-lg border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className="px-3 py-2.5 font-medium">
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t">
                    {visible.map((_c, j) => (
                      <td key={j} className="px-3 py-3">
                        <Skeleton className="h-4" />
                      </td>
                    ))}
                  </tr>
                ))
              : table.getRowModel().rows.map((r) => (
                  <tr
                    key={r.id}
                    className={cn(
                      'border-t transition-colors',
                      onRowClick && 'cursor-pointer hover:bg-muted/50',
                      rowClassName?.(r.original),
                    )}
                    onClick={() => onRowClick?.(r.original)}
                    tabIndex={onRowClick ? 0 : undefined}
                    onKeyDown={(e) => e.key === 'Enter' && onRowClick?.(r.original)}
                  >
                    {r.getVisibleCells().map((c) => (
                      <td key={c.id} className="px-3 py-2.5 align-middle">
                        {flexRender(c.column.columnDef.cell, c.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!loading && !data?.length && (
        <div className="p-4">{empty ?? <EmptyState title="Nothing here yet" />}</div>
      )}
      {onPageChange && total !== undefined && total > (pageSize ?? 0) && (
        <div className="flex items-center justify-between border-t px-3 py-2 text-sm text-muted-foreground">
          <span>
            Page {page} of {pages} · {total} total
          </span>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous page"
              disabled={(page ?? 1) <= 1}
              onClick={() => onPageChange((page ?? 1) - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next page"
              disabled={(page ?? 1) >= pages}
              onClick={() => onPageChange((page ?? 1) + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
