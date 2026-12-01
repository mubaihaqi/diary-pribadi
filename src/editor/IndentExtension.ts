import { Extension, type CommandProps } from '@tiptap/react';

export interface IndentOptions {
  types: string[];
  minLevel: number;
  maxLevel: number;
}

declare module '@tiptap/react' {
  interface Commands<ReturnType> {
    indent: {
      indent: () => ReturnType;
      outdent: () => ReturnType;
    };
  }
}

export const IndentExtension = Extension.create<IndentOptions>({
  name: 'indent',

  addOptions() {
    return {
      types: ['paragraph', 'heading', 'blockquote'],
      minLevel: 0,
      maxLevel: 6,
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => {
              const raw = element.getAttribute('data-indent');
              const parsed = raw ? Number.parseInt(raw, 10) : 0;
              return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
            },
            renderHTML: (attributes) => {
              const level = typeof attributes.indent === 'number' ? attributes.indent : 0;
              if (level <= 0) return {};
              return { 'data-indent': String(level) };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    const updateIndent =
      (delta: 1 | -1) =>
      ({ tr, state, dispatch }: CommandProps) => {
        const { selection } = state;
        let changed = false;

        tr.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
          if (!this.options.types.includes(node.type.name)) return;
          const current = typeof node.attrs.indent === 'number' ? node.attrs.indent : 0;
          const next = Math.max(
            this.options.minLevel,
            Math.min(this.options.maxLevel, current + delta)
          );
          if (next !== current) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
            changed = true;
          }
        });

        if (changed && dispatch) {
          dispatch(tr);
        }
        return changed;
      };

    return {
      indent: () => updateIndent(1),
      outdent: () => updateIndent(-1),
    };
  },

  addKeyboardShortcuts() {
    return {
      Tab: () => this.editor.commands.indent(),
      'Shift-Tab': () => this.editor.commands.outdent(),
    };
  },
});
