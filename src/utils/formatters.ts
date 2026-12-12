export function formatWeight(kg: number): string {
  return `${kg.toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} kg`;
}

export function formatPercent(value: number, decimals = 0): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function suggestNextBatchNo(existingBatches: string[]): string {
  let maxNum = 1042;
  for (const b of existingBatches) {
    const match = b.match(/(\d+)/);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `#B-${maxNum + 1}`;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Restricts search input to either letters-only (for Cocoon Type)
 * or digits-only (for Batch ID numbers), matching from the first character.
 */
export function sanitizeTypeOrBatchSearch(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return '';
  if (/^[a-zA-Z]/.test(cleaned)) {
    return cleaned.replace(/[^a-zA-Z]/g, '');
  }
  return cleaned.replace(/[^0-9]/g, '');
}

/**
 * Matches Cocoon Type by letter prefix or Batch ID digits by numeric prefix.
 */
export function matchesTypeOrBatchSearch(
  record: { cocoon_type: string; batch_no: string },
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (/^[0-9]+$/.test(q)) {
    return record.batch_no.replace(/\D/g, '').startsWith(q);
  }
  if (/^[a-z]+$/.test(q)) {
    return record.cocoon_type.toLowerCase().startsWith(q);
  }
  return false;
}
