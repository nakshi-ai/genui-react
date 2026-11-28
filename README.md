# `@nakshi/genui-react`

React bindings for [`@nakshi/genui`](https://www.npmjs.com/package/@nakshi/genui). `<Answer>` draws a streamed answer: Markdown by your renderer, each block by your view, and a block's finished items while the rest of it is still being written.

```bash
npm install @nakshi/genui @nakshi/genui-react
```

## Draw an answer

```tsx
import { Answer } from '@nakshi/genui-react';
import ReactMarkdown from 'react-markdown';
import { catalog } from './catalog'; // createCatalog({ prefix: 'ui', blocks: [...] })

function Steps({ data, streaming }) {
  return <ol aria-busy={streaming}>{data.steps.map((s, i) => <li key={i}>{s.title}</li>)}</ol>;
}

export function Reply({ text }: { text: string }) {
  // Re-render with more text as tokens arrive.
  return <Answer catalog={catalog} text={text} views={{ steps: Steps }} renderMarkdown={(md) => <ReactMarkdown>{md}</ReactMarkdown>} />;
}
```

- **Parts keep their place** as text arrives, so nothing remounts mid-stream. A finished block is memoized and does not redraw on every token.
- **While a block streams**, its view gets the finished items and `streaming: true`. A token that adds nothing drawable keeps the last drawing, so a block never flickers back to its placeholder.
- **A block that waits** (one whose `stream` is `whole`, like a chart) shows its title as soon as that string closes, through `renderWaiting`.
- **A type without a view** is written as its text form.
- **A block that fails** to read is shown as its readable lines, never as raw JSON (`renderFailed` to change that).

For pre-built views, see [`@nakshi/genui-blocks`](https://www.npmjs.com/package/@nakshi/genui-blocks).

## One block, your layout

`useBlock(catalog, type, body, open)` is the logic `<Answer>` uses for each block. It returns `{ block, status, title }`, where `status` is `streaming`, `done`, `salvaged` (a fence closed on a cut-off body; its finished items), `waiting` or `failed`.

## State and use

```tsx
import { BlockStateProvider, BlockUseProvider, localBlockState, useBlockState, useBlockReporter } from '@nakshi/genui-react';

<BlockStateProvider store={localBlockState('chat:')}>
  <BlockUseProvider onUse={(use) => analytics.track('block_used', use)}>
    <Answer catalog={catalog} text={text} views={views} stateKey={message.id} />
  </BlockUseProvider>
</BlockStateProvider>;

// Inside a view:
const [ticks, setTicks] = useBlockState<string[]>('ticks', []); // remembered per answer and block
const report = useBlockReporter(); // report('tick')
```

The `store` is yours to implement for server sync: `{ get(key), set(key, value) }`.

## Next.js

The build starts with `"use client"`, so server components can import `<Answer>` directly.

License: Apache-2.0
