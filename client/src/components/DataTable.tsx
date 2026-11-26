import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search, FilterX } from 'lucide-react';
import { useDebouncedValue } from '../hooks/useTiming';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  sortValue?: (row: T) => number | string;
  searchValue?: (row: T) => string;
  render: (row: T, index: number) => React.ReactNode;
}

interface DataTableProps<T> {
  rows: T[];
  columns: DataTableColumn<T>[];
  getRowKey: (row: T, index: number) => string;
  searchPlaceholder?: string;
  filterOptions?: Array<{ label: string; value: string }>;
  filterPredicate?: (row: T, activeFilter: string) => boolean;
  onRowClick?: (row: T, index: number) => void;
  isRowSelected?: (row: T, index: number) => boolean;
  maxHeight?: number;
  emptyMessage?: string;
}

export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  searchPlaceholder = 'Filter rows...',
  filterOptions,
  filterPredicate,
  onRowClick,
  isRowSelected,
  maxHeight = 350,
  emptyMessage = 'No matching hourly records found.',
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const debouncedSearch = useDebouncedValue(search, 180);

  const processed = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let list = rows.filter((row) => {
      if (activeFilter !== 'all' && filterPredicate && !filterPredicate(row, activeFilter)) {
        return false;
      }
      if (!q) return true;
      return columns.some((col) => {
        const text = col.searchValue ? col.searchValue(row) : '';
        return text.toLowerCase().includes(q);
      });
    });

    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        const getter = col.sortValue;
        list = [...list].sort((a, b) => {
          const va = getter(a);
          const vb = getter(b);
          const cmp =
            typeof va === 'number' && typeof vb === 'number'
              ? va - vb
              : String(va).localeCompare(String(vb));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [rows, columns, debouncedSearch, activeFilter, filterPredicate, sortKey, sortDir]);

  function handleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-2">
        <div className="input-group input-group-sm" style={{ maxWidth: 260 }}>
          <span className="input-group-text bg-white">
            <Search size={13} />
          </span>
          <input
            type="text"
            className="form-control"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={searchPlaceholder}
          />
        </div>

        {filterOptions && filterOptions.length > 0 && (
          <div className="d-flex flex-wrap gap-1 align-items-center">
            <select
              className="form-select form-select-sm"
              style={{ width: 'auto' }}
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              aria-label="Filter rows by status"
            >
              <option value="all">All ({rows.length})</option>
              {filterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {processed.length === 0 ? (
        <div className="p-4 text-center rounded-3 bg-paper-soft border">
          <div className="small text-body-secondary mb-2">{emptyMessage}</div>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
            onClick={() => {
              setSearch('');
              setActiveFilter('all');
            }}
          >
            <FilterX size={13} /> Clear Table Filters
          </button>
        </div>
      ) : (
        <div className="table-responsive" style={{ maxHeight }}>
          <table className="table table-sm table-hover align-middle mb-0 small">
            <thead className="table-light sticky-top">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} scope="col">
                    {col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className="btn btn-link btn-sm p-0 text-decoration-none text-dark fw-bold d-inline-flex align-items-center gap-1"
                      >
                        {col.label}
                        <ArrowUpDown size={11} className="text-body-secondary" />
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {processed.map((row, idx) => {
                const selected = isRowSelected ? isRowSelected(row, idx) : false;
                return (
                  <tr
                    key={getRowKey(row, idx)}
                    onClick={onRowClick ? () => onRowClick(row, idx) : undefined}
                    style={{
                      cursor: onRowClick ? 'pointer' : undefined,
                      backgroundColor: selected
                        ? 'var(--accent-sky-soft)'
                        : undefined,
                    }}
                  >
                    {columns.map((col) => (
                      <td key={col.key}>{col.render(row, idx)}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

