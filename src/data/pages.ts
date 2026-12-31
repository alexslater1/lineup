// The most rows Supabase returns at once
const PAGE_SIZE = 1000;

/**
 * Every row of a query that could have more than one request returns. The
 * query needs a fixed order, so that no row is missed or repeated.
 */
export async function loadPages<T>(
  loadRange: (first: number, last: number) => PromiseLike<{ data: T[] }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data } = await loadRange(rows.length, rows.length + PAGE_SIZE - 1);
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}
