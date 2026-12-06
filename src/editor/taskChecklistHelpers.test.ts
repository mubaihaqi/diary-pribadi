import { describe, expect, it } from 'vitest';
import {
  getUncheckedInsertIndex,
  moveChecklistItem,
  reorderChecklistItemsOnToggle,
  reorderChecklistItemsWithIndex,
} from './taskChecklistHelpers';

interface MockTaskItem {
  id: string;
  checked: boolean;
}

describe('Logika urutan & centang checklist interaktif', () => {
  it('otomatis memindahkan item ke bagian paling bawah saat dicentang', () => {
    const items: MockTaskItem[] = [
      { id: 'belanja', checked: false },
      { id: 'klinik', checked: false },
      { id: 'tugas', checked: false },
    ];

    const afterFirstCheck = reorderChecklistItemsOnToggle(
      items,
      0,
      true,
      (x) => x.checked,
      (x, checked) => ({ ...x, checked })
    );

    expect(afterFirstCheck).toEqual([
      { id: 'klinik', checked: false },
      { id: 'tugas', checked: false },
      { id: 'belanja', checked: true },
    ]);

    const afterSecondCheck = reorderChecklistItemsOnToggle(
      afterFirstCheck,
      0,
      true,
      (x) => x.checked,
      (x, checked) => ({ ...x, checked })
    );

    expect(afterSecondCheck).toEqual([
      { id: 'tugas', checked: false },
      { id: 'belanja', checked: true },
      { id: 'klinik', checked: true },
    ]);

    const res = reorderChecklistItemsWithIndex(
      afterSecondCheck,
      0,
      true,
      (x) => x.checked,
      (x, checked) => ({ ...x, checked })
    );
    expect(res.targetIndex).toBe(2);
    expect(getUncheckedInsertIndex(afterSecondCheck, (x) => x.checked)).toBe(1);
    expect(getUncheckedInsertIndex([{ id: 'a', checked: false }], (x) => x.checked)).toBe(1);
  });

  it('mengembalikan item ke atas item tercentang saat batal centang', () => {
    const items: MockTaskItem[] = [
      { id: 'tugas', checked: false },
      { id: 'belanja', checked: true },
      { id: 'klinik', checked: true },
    ];

    const restored = reorderChecklistItemsOnToggle(
      items,
      2,
      false,
      (x) => x.checked,
      (x, checked) => ({ ...x, checked })
    );

    expect(restored).toEqual([
      { id: 'tugas', checked: false },
      { id: 'klinik', checked: false },
      { id: 'belanja', checked: true },
    ]);
  });

  it('menyusun ulang item dengan drag index naik maupun turun', () => {
    const list = ['A', 'B', 'C', 'D'];
    expect(moveChecklistItem(list, 0, 2)).toEqual(['B', 'C', 'A', 'D']);
    expect(moveChecklistItem(list, 3, 1)).toEqual(['A', 'D', 'B', 'C']);
    expect(moveChecklistItem(list, 1, 1)).toEqual(list);
    expect(moveChecklistItem(list, -1, 2)).toEqual(list);
  });
});
