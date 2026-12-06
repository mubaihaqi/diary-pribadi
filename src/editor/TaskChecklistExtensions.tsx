import { Fragment } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import {
  mergeAttributes,
  Node,
  NodeViewContent,
  NodeViewWrapper,
  type NodeViewProps,
  ReactNodeViewRenderer,
} from '@tiptap/react';
import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import {
  getUncheckedInsertIndex,
  moveChecklistItem,
  reorderChecklistItemsWithIndex,
} from './taskChecklistHelpers';

declare module '@tiptap/react' {
  interface Commands<ReturnType> {
    taskList: {
      toggleTaskList: () => ReturnType;
    };
  }
}

function collectTaskItemElements(listWrapperDom: unknown): HTMLElement[] {
  if (!(listWrapperDom instanceof HTMLElement)) return [];
  const ulEl =
    listWrapperDom.querySelector<HTMLUListElement>('ul[data-type="taskList"]') ?? listWrapperDom;
  const contentContainer = ulEl.querySelector<HTMLElement>('[data-node-view-content-react]') ?? ulEl;

  return Array.from(contentContainer.children)
    .map((child) => {
      if (!(child instanceof HTMLElement)) return null;
      if (child.getAttribute('data-type') === 'taskItem') return child;
      return child.querySelector<HTMLElement>('[data-type="taskItem"]');
    })
    .filter((el): el is HTMLElement => el !== null);
}

function TaskListView({ editor, getPos }: NodeViewProps) {
  const handleAddItem = () => {
    if (!editor.isEditable) return;
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (typeof pos !== 'number') return;

    const listNode = editor.state.doc.nodeAt(pos);
    if (!listNode) return;

    const taskItemType = editor.schema.nodes.taskItem;
    const paragraphType = editor.schema.nodes.paragraph;
    if (!taskItemType || !paragraphType) return;

    const insertIdx = getUncheckedInsertIndex(
      listNode.content.content,
      (child) => Boolean(child.attrs.checked)
    );
    let insertPos = pos + 1;
    for (let i = 0; i < insertIdx; i += 1) {
      insertPos += listNode.child(i).nodeSize;
    }

    const newItem = taskItemType.create({ checked: false }, paragraphType.create());
    const tr = editor.state.tr.insert(insertPos, newItem);
    const cursorPos = Math.min(tr.doc.content.size, insertPos + 2);
    tr.setSelection(TextSelection.create(tr.doc, cursorPos));
    editor.view.dispatch(tr);
    editor.view.focus();
  };

  return (
    <NodeViewWrapper className="my-2">
      <NodeViewContent<'ul'> as="ul" data-type="taskList" className="list-none p-0 m-0" />
      {editor.isEditable && (
        <div contentEditable={false} className="mt-1.5 pl-[26px] select-none">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAddItem}
            data-testid="checklist-add-item-button"
            className="inline-flex items-center gap-2 h-8 px-1.5 rounded-xl text-[14px] font-medium text-on-surface-variant hover:text-on-surface hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <MaterialIcon name="add" className="text-[18px]" />
            <span>Tambah item</span>
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
}

function TaskItemView({ node, updateAttributes, deleteNode, editor, getPos }: NodeViewProps) {
  const checked = Boolean(node.attrs.checked);
  const [isDragging, setIsDragging] = useState(false);

  const toggleChecked = () => {
    if (!editor.isEditable) return;
    const nextChecked = !checked;
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (typeof pos !== 'number') {
      updateAttributes({ checked: nextChecked });
      return;
    }

    const $pos = editor.state.doc.resolve(pos);
    if ($pos.depth < 1) {
      updateAttributes({ checked: nextChecked });
      return;
    }

    const listNode = $pos.parent;
    if (!listNode || listNode.type.name !== 'taskList') {
      updateAttributes({ checked: nextChecked });
      return;
    }

    const currentIndex = $pos.index();
    const listStart = $pos.start();
    const listEnd = $pos.end();

    const { selection } = editor.state;
    let activeChildIndex = -1;
    let offsetWithinChild = 2;
    if (selection.from >= listStart && selection.to <= listEnd) {
      let running = listStart;
      for (let i = 0; i < listNode.childCount; i += 1) {
        const child = listNode.child(i);
        const childEnd = running + child.nodeSize;
        if (selection.from >= running && selection.from <= childEnd) {
          activeChildIndex = i;
          offsetWithinChild = Math.max(2, selection.from - running);
          break;
        }
        running = childEnd;
      }
    }

    const originalChildren = [...listNode.content.content];
    const { items: reordered, targetIndex } = reorderChecklistItemsWithIndex(
      originalChildren,
      currentIndex,
      nextChecked,
      (child) => Boolean(child.attrs.checked),
      (child, checkedState) =>
        child.type.create({ ...child.attrs, checked: checkedState }, child.content, child.marks)
    );

    const tr = editor.state.tr.replaceWith(listStart, listEnd, Fragment.from(reordered));

    if (activeChildIndex !== -1) {
      const newChildIndex =
        activeChildIndex === currentIndex
          ? targetIndex
          : reordered.indexOf(originalChildren[activeChildIndex]);

      if (newChildIndex !== -1) {
        let childStart = listStart;
        for (let i = 0; i < newChildIndex; i += 1) {
          childStart += reordered[i].nodeSize;
        }
        const movedChild = reordered[newChildIndex];
        const clampedPos = Math.min(
          childStart + movedChild.nodeSize - 2,
          Math.max(childStart + 2, childStart + offsetWithinChild)
        );
        tr.setSelection(TextSelection.create(tr.doc, clampedPos));
      }
    }

    editor.view.dispatch(tr);
  };

  const handleDeleteItem = () => {
    if (!editor.isEditable) return;
    deleteNode();
  };

  const handleDragPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!editor.isEditable) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    const startY = e.clientY;
    let moved = false;

    const onPointerMove = (moveEvt: PointerEvent) => {
      if (!moved && Math.abs(moveEvt.clientY - startY) < 6) return;
      if (!moved) {
        moved = true;
        setIsDragging(true);
      }

      const pos = typeof getPos === 'function' ? getPos() : undefined;
      if (typeof pos !== 'number') return;

      const $pos = editor.state.doc.resolve(pos);
      if ($pos.depth < 1) return;
      const listNode = $pos.parent;
      if (!listNode || listNode.type.name !== 'taskList' || listNode.childCount < 2) return;

      const listWrapperDom = editor.view.nodeDOM($pos.before());
      const itemEls = collectTaskItemElements(listWrapperDom);
      if (itemEls.length !== listNode.childCount) return;

      const currentIndex = $pos.index();
      let targetIndex = currentIndex;

      for (let idx = 0; idx < itemEls.length; idx += 1) {
        const rect = itemEls[idx].getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        if (idx < currentIndex && moveEvt.clientY < midY) {
          targetIndex = idx;
          break;
        }
        if (idx > currentIndex && moveEvt.clientY > midY) {
          targetIndex = idx;
        }
      }

      if (targetIndex === currentIndex) return;

      const reordered = moveChecklistItem(listNode.content.content, currentIndex, targetIndex);
      const listStart = $pos.start();
      const listEnd = $pos.end();
      const tr = editor.state.tr.replaceWith(listStart, listEnd, Fragment.from(reordered));
      editor.view.dispatch(tr);
    };

    const cleanup = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  return (
    <NodeViewWrapper
      as="li"
      data-type="taskItem"
      data-checked={checked ? 'true' : 'false'}
      className={`flex items-start gap-2 py-1 rounded-xl transition-colors ${
        isDragging ? 'bg-[var(--sketch-soft)]/85' : ''
      }`}
    >
      {/* Kiri: Drag Handle (=) & Checkbox */}
      <span
        contentEditable={false}
        className="flex items-center gap-1.5 shrink-0 h-[var(--ui-editor-content-lh,28px)] select-none"
      >
        <button
          type="button"
          onPointerDown={handleDragPointerDown}
          disabled={!editor.isEditable}
          aria-label="Geser untuk urutkan item checklist"
          aria-grabbed={isDragging}
          title="Geser untuk urutkan"
          data-testid="checklist-drag-handle"
          className="w-5 h-6 -ml-0.5 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-[var(--sketch-soft)] cursor-grab active:cursor-grabbing touch-none transition-colors disabled:cursor-default disabled:opacity-35"
        >
          <MaterialIcon name="drag_handle" className="text-[18px]" />
        </button>

        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={checked ? 'Tandai item belum selesai' : 'Tandai item selesai'}
          data-testid="checklist-item-checkbox"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleChecked}
          className={`w-[20px] h-[20px] rounded-[6px] border-[1.75px] flex items-center justify-center transition-colors shrink-0 ${
            checked
              ? 'bg-primary border-primary text-on-primary'
              : 'border-outline bg-transparent hover:border-primary'
          }`}
        >
          {checked && <MaterialIcon name="check" className="text-[14px] font-bold" />}
        </button>
      </span>

      {/* Tengah: Area teks item */}
      <NodeViewContent
        className={`flex-1 min-w-0 transition-opacity ${
          checked ? 'line-through text-on-surface-variant opacity-50' : 'text-on-surface'
        }`}
      />

      {/* Ujung kanan: Tombol hapus (x) halus sewarna ikon + */}
      {editor.isEditable && (
        <span
          contentEditable={false}
          className="flex items-center shrink-0 h-[var(--ui-editor-content-lh,28px)] select-none"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleDeleteItem}
            aria-label="Hapus item checklist"
            title="Hapus item"
            data-testid="checklist-delete-item-button"
            className="w-6 h-6 rounded-full flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container transition-colors"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </span>
      )}
    </NodeViewWrapper>
  );
}

export const TaskListExtension = Node.create({
  name: 'taskList',
  group: 'block list',
  content: 'taskItem+',
  priority: 1000,

  parseHTML() {
    return [{ tag: 'ul[data-type="taskList"]', priority: 51 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['ul', mergeAttributes(HTMLAttributes, { 'data-type': 'taskList' }), 0];
  },

  addCommands() {
    return {
      toggleTaskList:
        () =>
        ({ commands }) =>
          commands.toggleList(this.name, 'taskItem'),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(TaskListView);
  },
});

export const TaskItemExtension = Node.create({
  name: 'taskItem',
  content: 'paragraph block*',
  defining: true,
  priority: 1000,

  addAttributes() {
    return {
      checked: {
        default: false,
        keepOnSplit: false,
        parseHTML: (element) => element.getAttribute('data-checked') === 'true',
        renderHTML: (attributes) => ({
          'data-checked': attributes.checked ? 'true' : 'false',
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'li[data-type="taskItem"]', priority: 51 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['li', mergeAttributes(HTMLAttributes, { 'data-type': 'taskItem' }), 0];
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => this.editor.commands.splitListItem(this.name),
      'Shift-Tab': () => this.editor.commands.liftListItem(this.name),
      Backspace: () => {
        const { selection } = this.editor.state;
        const { $from, empty } = selection;
        if (!empty || !this.editor.isActive(this.name)) return false;
        if ($from.parentOffset !== 0 || $from.parent.content.size !== 0) return false;
        return this.editor.commands.liftListItem(this.name);
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(TaskItemView);
  },
});
