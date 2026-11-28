import { Fragment, memo, useMemo, type ComponentType, type ReactNode } from 'react';
import {
  linesText,
  looseBlockText,
  type BlockDefinition,
  type BlockSchema,
  type BlockTypeOf,
  type Catalog,
  type ParsedBlockOf,
} from '@nakshi/genui';
import { BlockScopeProvider, MarkdownProvider, useMarkdown, type RenderMarkdown } from './context';
import { useBlock } from './use-block';

type AnyBlocks = readonly BlockDefinition<string, BlockSchema>[];

export interface BlockViewProps<Data = unknown> {
  readonly data: Data;
  readonly type: string;
  /** True while the fence is still being written: `data` holds the finished items so far. */
  readonly streaming: boolean;
}

/** A view per block type. A type without one is drawn as its text. */
export type BlockViews<Blocks extends AnyBlocks> = {
  readonly [T in BlockTypeOf<Blocks>]?: ComponentType<BlockViewProps<Extract<ParsedBlockOf<Blocks>, { type: T }>['data']>>;
};

export interface AnswerProps<Blocks extends AnyBlocks> {
  readonly catalog: Catalog<Blocks>;
  /** The answer so far: re-render with more text as it streams. */
  readonly text: string;
  readonly views: BlockViews<Blocks>;
  /** Draws a Markdown part, and Markdown inside blocks. Default: plain text. Pass your Markdown renderer. */
  readonly renderMarkdown?: RenderMarkdown;
  /** Draws a lifted fence that is not a block (the catalog's `fences`). Default: a code block. */
  readonly renderFence?: (fence: { lang: string; body: string; open: boolean }) => ReactNode;
  /** A block whose fence is open with nothing drawable yet. Default: its title, else "Writing…". */
  readonly renderWaiting?: (block: { type: string; title: string | null }) => ReactNode;
  /** A finished block that does not read. Default: its readable lines, else nothing. */
  readonly renderFailed?: (block: { type: string; body: string }) => ReactNode;
  /** Names this answer (a message id) for block state and use reports. */
  readonly stateKey?: string;
}

const plainMarkdown: RenderMarkdown = (markdown) => <p style={{ whiteSpace: 'pre-wrap' }}>{markdown.trim()}</p>;

function defaultFence(fence: { lang: string; body: string }): ReactNode {
  return (
    <pre data-genui-fence={fence.lang}>
      <code>{fence.body}</code>
    </pre>
  );
}

function defaultWaiting(block: { title: string | null }): ReactNode {
  return (
    <div data-genui-waiting="" aria-busy="true">
      {block.title ?? 'Writing…'}
    </div>
  );
}

function defaultFailed(block: { body: string }): ReactNode {
  const loose = looseBlockText(block.body);
  if (!loose) return null;
  return (
    <div data-genui-failed="">
      {loose.title ? <strong>{loose.title}</strong> : null}
      {loose.lines.length > 0 ? (
        <ul>
          {loose.lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

interface BlockPartProps {
  readonly catalog: Catalog<AnyBlocks>;
  readonly type: string;
  readonly body: string;
  readonly open: boolean;
  readonly view: ComponentType<BlockViewProps> | undefined;
  readonly stateKey: string | undefined;
  readonly renderWaiting: AnswerProps<AnyBlocks>['renderWaiting'];
  readonly renderFailed: AnswerProps<AnyBlocks>['renderFailed'];
}

/**
 * One block. Memoized: its props are strings and flags, so a finished block
 * does not redraw on every token while the rest of the answer streams in.
 */
const BlockPart = memo(function BlockPart({ catalog, type, body, open, view: View, stateKey, renderWaiting, renderFailed }: BlockPartProps) {
  const drawing = useBlock(catalog, type, body, open);
  const renderMarkdown = useMarkdown();
  if (drawing.status === 'waiting') return <>{(renderWaiting ?? defaultWaiting)({ type, title: drawing.title })}</>;
  if (drawing.block) {
    if (!View) return <>{renderMarkdown(catalog.blockText(drawing.block))}</>;
    return (
      <BlockScopeProvider scope={{ type, ...(stateKey ? { key: stateKey } : {}) }}>
        <View data={drawing.block.data} type={type} streaming={drawing.status === 'streaming'} />
      </BlockScopeProvider>
    );
  }
  return <>{(renderFailed ?? defaultFailed)({ type, body })}</>;
});

/**
 * A streamed answer: Markdown as the host draws it, each block by its view,
 * finished items while a block is still being written. Parts keep their place
 * as text arrives, so nothing is remounted mid-stream.
 */
export function Answer<Blocks extends AnyBlocks>(props: AnswerProps<Blocks>) {
  const { catalog, text, views, stateKey } = props;
  const parts = useMemo(() => catalog.split(text), [catalog, text]);
  const renderMarkdown = props.renderMarkdown ?? plainMarkdown;
  return (
    <MarkdownProvider render={renderMarkdown}>
      {parts.map((part, index) => {
        const key = `part-${index}`;
        if (part.kind === 'markdown') return part.text.trim() ? <Fragment key={key}>{renderMarkdown(part.text)}</Fragment> : null;
        if (part.kind === 'fence') return <Fragment key={key}>{(props.renderFence ?? defaultFence)(part)}</Fragment>;
        return (
          <BlockPart
            key={key}
            catalog={catalog as unknown as Catalog<AnyBlocks>}
            type={part.type}
            body={part.body}
            open={part.open}
            view={(views as Record<string, ComponentType<BlockViewProps> | undefined>)[part.type]}
            stateKey={stateKey ? `${stateKey}:${index}` : undefined}
            renderWaiting={props.renderWaiting}
            renderFailed={props.renderFailed}
          />
        );
      })}
    </MarkdownProvider>
  );
}

/** The answer as plain text, for a copy button or a text-only channel. */
export function answerText<Blocks extends AnyBlocks>(catalog: Catalog<Blocks>, text: string): string {
  return catalog.toText(text);
}

export { linesText };
