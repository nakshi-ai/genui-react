import { useMemo, useState } from 'react';
import { streamingBlockTitle, type BlockDefinition, type BlockSchema, type Catalog, type ParsedBlockOf } from '@nakshi/genui';

type AnyBlocks = readonly BlockDefinition<string, BlockSchema>[];

/**
 * - `streaming`: the fence is open and its finished items are drawn.
 * - `done`: the finished block.
 * - `salvaged`: the fence closed on a body cut off mid-way; its finished items are drawn.
 * - `waiting`: the fence is open and nothing is drawable yet (show `title`, or a placeholder).
 * - `failed`: the fence closed and the block does not read (show it as text).
 */
export type BlockStatus = 'streaming' | 'done' | 'salvaged' | 'waiting' | 'failed';

export interface BlockDrawing<Parsed> {
  /** What to draw, by one view for every status, so the view is not remounted when the fence closes. */
  readonly block: Parsed | null;
  readonly status: BlockStatus;
  /** While waiting: the block's title once that string has closed, to paint a titled shell early. */
  readonly title: string | null;
}

/** What a block last drew while its fence was open, and the body it was drawn from. */
export interface Drawn<Parsed> {
  readonly type: string;
  readonly body: string;
  readonly block: Parsed;
}

/**
 * The last drawing, if it still belongs to the block in this place: the same
 * type, and a body that continues the one it was drawn from. A place that now
 * holds another block (a new reply, another type, another block of the same
 * type) starts from its placeholder instead of showing the old one's items.
 */
export function stillDrawn<Parsed>(last: Drawn<Parsed> | null, type: string, body: string): Parsed | null {
  return last && last.type === type && body.startsWith(last.body) ? last.block : null;
}

/**
 * One block of a streamed answer, ready to draw. While the fence is open it is
 * the items finished so far; a token that adds nothing drawable keeps what was
 * last drawn, so the block never flickers back to its placeholder.
 */
export function useBlock<Blocks extends AnyBlocks>(
  catalog: Catalog<Blocks>,
  type: string,
  body: string,
  open: boolean,
): BlockDrawing<ParsedBlockOf<Blocks>> {
  type Parsed = ParsedBlockOf<Blocks>;
  const block = useMemo(() => (open ? null : catalog.parse(type, body)), [catalog, type, body, open]);
  const partial = useMemo(() => (open ? catalog.parsePartial(type, body) : null), [catalog, type, body, open]);
  // Fence closed but body incomplete (cut off mid-call): its finished items, never raw JSON.
  const salvaged = useMemo(
    () => (!open && !block ? catalog.parsePartial(type, body) : null),
    [catalog, open, block, type, body],
  );
  const [lastDrawn, setLastDrawn] = useState<Drawn<Parsed> | null>(null);
  if (partial && partial !== lastDrawn?.block) setLastDrawn({ type, body, block: partial });
  const streaming = open ? (partial ?? stillDrawn(lastDrawn, type, body)) : null;
  const title = useMemo(() => (open && !streaming ? streamingBlockTitle(body) : null), [open, streaming, body]);

  if (open && !streaming) return { block: null, status: 'waiting', title };
  const shown = streaming ?? block ?? salvaged;
  if (shown) return { block: shown, status: streaming ? 'streaming' : block ? 'done' : 'salvaged', title: null };
  return { block: null, status: 'failed', title: null };
}
