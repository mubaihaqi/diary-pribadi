export interface ReorderToggleResult<T> {
  items: T[];
  targetIndex: number;
}

/**
 * Menghitung array baru serta posisi indeks tujuan ketika status centang item checklist diubah.
 * - Saat dicentang (`nextChecked = true`): item otomatis turun ke bagian paling bawah daftar.
 * - Saat batal dicentang (`nextChecked = false`): item kembali ke area belum selesai (sebelum item tercentang pertama).
 */
export function reorderChecklistItemsWithIndex<T>(
  items: readonly T[],
  fromIndex: number,
  nextChecked: boolean,
  isChecked: (item: T) => boolean,
  withCheckedState: (item: T, checked: boolean) => T
): ReorderToggleResult<T> {
  if (fromIndex < 0 || fromIndex >= items.length) {
    return { items: [...items], targetIndex: fromIndex };
  }

  const remaining = [...items];
  const [target] = remaining.splice(fromIndex, 1);
  const updated = withCheckedState(target, nextChecked);

  let targetIndex: number;
  if (nextChecked) {
    targetIndex = remaining.length;
  } else {
    const firstCheckedIdx = remaining.findIndex((item) => isChecked(item));
    targetIndex = firstCheckedIdx === -1 ? remaining.length : firstCheckedIdx;
  }

  remaining.splice(targetIndex, 0, updated);
  return { items: remaining, targetIndex };
}

export function reorderChecklistItemsOnToggle<T>(
  items: readonly T[],
  fromIndex: number,
  nextChecked: boolean,
  isChecked: (item: T) => boolean,
  withCheckedState: (item: T, checked: boolean) => T
): T[] {
  return reorderChecklistItemsWithIndex(
    items,
    fromIndex,
    nextChecked,
    isChecked,
    withCheckedState
  ).items;
}

/**
 * Menentukan indeks sisipan item baru saat mengetuk "+ Tambah item"
 * agar item baru masuk di bawah item belum selesai, tetapi tetap di atas item yang sudah dicentang.
 */
export function getUncheckedInsertIndex<T>(
  items: readonly T[],
  isChecked: (item: T) => boolean
): number {
  const firstCheckedIdx = items.findIndex((item) => isChecked(item));
  return firstCheckedIdx === -1 ? items.length : firstCheckedIdx;
}

/**
 * Memindahkan item checklist dari `fromIndex` ke `toIndex` (digunakan oleh drag handle).
 */
export function moveChecklistItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
