const pad = (n: number) => String(n).padStart(2, '0');

/** GoFrame gtime layout: local time, "YYYY-MM-DD HH:mm:ss". */
export function formatDateTime(value: Date): string {
  return (
    `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ` +
    `${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`
  );
}

/** For DATE-only columns (`task.start_time`, `task_labor_hour.date`, ...): "YYYY-MM-DD". */
export function formatDateOnly(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 10);
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export function normalizeData(value: unknown): unknown {
  if (value instanceof Date) return formatDateTime(value);
  if (Array.isArray(value)) return value.map(normalizeData);
  if (value && typeof value === 'object' && !Buffer.isBuffer(value)) {
    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(source)) {
      if (item !== undefined) result[key] = normalizeData(item);
    }
    return result;
  }
  return value;
}
