import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

/** How Markdown inside a block (a tab's body, an accordion item) is drawn: the host's renderer. */
export type RenderMarkdown = (markdown: string) => ReactNode;

const plainMarkdown: RenderMarkdown = (markdown) => <span style={{ whiteSpace: 'pre-wrap' }}>{markdown}</span>;

const MarkdownContext = createContext<RenderMarkdown>(plainMarkdown);

export function MarkdownProvider({ render, children }: { render: RenderMarkdown; children: ReactNode }) {
  return <MarkdownContext.Provider value={render}>{children}</MarkdownContext.Provider>;
}

/** The host's Markdown renderer, for views that hold Markdown. Plain text when none was given. */
export function useMarkdown(): RenderMarkdown {
  return useContext(MarkdownContext);
}

/** What a person did to a block: `tick`, `rescale`, `copy`, `open`… Views name their own actions. */
export interface BlockUse {
  readonly type: string;
  readonly action: string;
  /** The block's state key, when the answer has one: which answer and which block. */
  readonly key?: string;
}

const UseContext = createContext<((use: BlockUse) => void) | null>(null);

/** Where block use goes: analytics, a log. Optional. */
export function BlockUseProvider({ onUse, children }: { onUse: (use: BlockUse) => void; children: ReactNode }) {
  return <UseContext.Provider value={onUse}>{children}</UseContext.Provider>;
}

interface BlockScope {
  readonly type: string;
  readonly key?: string;
}

const ScopeContext = createContext<BlockScope | null>(null);

/** Set by `<Answer>` around each block, so views report and remember without passing ids. */
export function BlockScopeProvider({ scope, children }: { scope: BlockScope; children: ReactNode }) {
  return <ScopeContext.Provider value={scope}>{children}</ScopeContext.Provider>;
}

/** Report a use of the block this view draws. A no-op without a `BlockUseProvider`. */
export function useBlockReporter(): (action: string) => void {
  const onUse = useContext(UseContext);
  const scope = useContext(ScopeContext);
  return useCallback(
    (action: string) => {
      if (onUse && scope) onUse({ type: scope.type, action, ...(scope.key ? { key: scope.key } : {}) });
    },
    [onUse, scope],
  );
}

/** Where block state lives between visits: ticks, servings, inputs. */
export interface BlockStateStore {
  get(key: string): unknown;
  /** `undefined` forgets the value. */
  set(key: string, value: unknown): void;
}

/** State kept for this page only. */
export function memoryBlockState(): BlockStateStore {
  const values = new Map<string, unknown>();
  return {
    get: (key) => values.get(key),
    set: (key, value) => {
      if (value === undefined) values.delete(key);
      else values.set(key, value);
    },
  };
}

/** State kept in this browser's localStorage under `prefix`. Falls back to nothing when storage is blocked. */
export function localBlockState(prefix = 'genui:'): BlockStateStore {
  return {
    get(key) {
      try {
        const raw = globalThis.localStorage?.getItem(prefix + key);
        return raw == null ? undefined : JSON.parse(raw);
      } catch {
        return undefined;
      }
    },
    set(key, value) {
      try {
        if (value === undefined) globalThis.localStorage?.removeItem(prefix + key);
        else globalThis.localStorage?.setItem(prefix + key, JSON.stringify(value));
      } catch {
        /* storage blocked or full: the value stays for this view only */
      }
    },
  };
}

const StoreContext = createContext<BlockStateStore | null>(null);

export function BlockStateProvider({ store, children }: { store: BlockStateStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

/**
 * State a person gives a block (`name`: "ticks", "servings"), remembered under
 * the block's key in the nearest `BlockStateProvider`. Plain React state when
 * there is no store or the answer has no state key.
 */
export function useBlockState<T>(name: string, initial: T): [T, (next: T) => void] {
  const store = useContext(StoreContext);
  const scope = useContext(ScopeContext);
  const key = store && scope?.key ? `${scope.key}/${name}` : null;
  const [value, setValue] = useState<T>(() => {
    if (!key || !store) return initial;
    const saved = store.get(key);
    return saved === undefined ? initial : (saved as T);
  });
  const set = useCallback(
    (next: T) => {
      setValue(next);
      if (key && store) store.set(key, next);
    },
    [key, store],
  );
  return [value, set];
}
