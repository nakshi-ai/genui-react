import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { z } from 'zod';
import { createCatalog, defineBlock } from '@nakshi/genui';
import { Answer, type BlockViewProps } from '../answer';
import { BlockStateProvider, memoryBlockState, useBlockState } from '../context';

const step = z.object({ title: z.string().min(1) });
const blocks = [
  defineBlock({
    type: 'steps',
    schema: z.object({ steps: z.array(step).min(2) }),
    stream: { items: z.object({ steps: z.array(step).min(1) }) },
    toText: (b) => b.steps.map((s, i) => `${i + 1}. ${s.title}`).join('\n'),
  }),
  defineBlock({ type: 'chart', schema: z.object({ title: z.string().optional(), values: z.array(z.number()) }) }),
  defineBlock({ type: 'note', schema: z.object({ text: z.string() }) }),
] as const;
const catalog = createCatalog({ prefix: 'demo', blocks, fences: { mermaid: {} } });

function Steps({ data, streaming }: BlockViewProps<{ steps: Array<{ title: string }> }>) {
  return (
    <ol data-streaming={streaming}>
      {data.steps.map((s, i) => (
        <li key={i}>{s.title}</li>
      ))}
    </ol>
  );
}

function Chart({ data }: BlockViewProps<{ values: number[] }>) {
  return <svg data-points={data.values.length} />;
}

const views = { steps: Steps, chart: Chart };
const draw = (text: string, extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(<Answer catalog={catalog} text={text} views={views} {...extra} />);

describe('Answer', () => {
  test('draws Markdown, blocks by their views, and lifted fences', () => {
    const html = draw(
      'Brew it.\n```demo:steps\nsteps(steps: [{title: "Grind"}, {title: "Steep"}])\n```\n```mermaid\ngraph TD\n```\nDone.',
    );
    expect(html).toContain('<p style="white-space:pre-wrap">Brew it.</p>');
    expect(html).toContain('<ol data-streaming="false"><li>Grind</li><li>Steep</li></ol>');
    expect(html).toContain('<pre data-genui-fence="mermaid"><code>graph TD\n</code></pre>');
    expect(html).toContain('Done.');
  });

  test('draws finished items while a block streams, never a half-written one', () => {
    const html = draw('Brew it.\n```demo:steps\nsteps(steps: [{title: "Grind"}, {title: "Ste');
    expect(html).toContain('<ol data-streaming="true"><li>Grind</li></ol>');
    expect(html).not.toContain('Ste<');
  });

  test('shows a titled shell for a block that waits, then the block', () => {
    expect(draw('```demo:chart\nchart(title: "Inflation", values: [9.7')).toContain(
      '<div data-genui-waiting="" aria-busy="true">Inflation</div>',
    );
    expect(draw('```demo:chart\nchart(title: "Inflation", values: [9.7, 9.4])\n```')).toContain('<svg data-points="2">');
  });

  test('writes a block without a view as its text, and a failed one as readable lines', () => {
    expect(draw('```demo:note\n{"text":"Hello"}\n```')).toContain('- Hello');
    const failed = draw('```demo:steps\n{"title":"Kit","steps":[{"label":"Only one"}]}\n```');
    expect(failed).toContain('<div data-genui-failed=""><strong>Kit</strong><ul><li>Only one</li></ul></div>');
  });

  test('passes a custom Markdown renderer to parts', () => {
    const html = draw('Hi **there**.', { renderMarkdown: (md: string) => <em>{md}</em> });
    expect(html).toBe('<em>Hi **there**.</em>');
  });
});

describe('useBlockState', () => {
  function Ticks() {
    const [ticks] = useBlockState<number[]>('ticks', []);
    return <span>{ticks.join(',') || 'none'}</span>;
  }
  const tickCatalog = createCatalog({ prefix: 'demo', blocks: [defineBlock({ type: 'note', schema: z.object({ text: z.string() }) })] });

  test('reads what the store remembers for this answer and block', () => {
    const store = memoryBlockState();
    store.set('msg-1:0/ticks', [0, 2]);
    const html = renderToStaticMarkup(
      <BlockStateProvider store={store}>
        <Answer catalog={tickCatalog} text={'```demo:note\n{"text":"x"}\n```'} views={{ note: Ticks }} stateKey="msg-1" />
      </BlockStateProvider>,
    );
    expect(html).toBe('<span>0,2</span>');
  });

  test('is plain state without a store or a key', () => {
    const html = renderToStaticMarkup(
      <Answer catalog={tickCatalog} text={'```demo:note\n{"text":"x"}\n```'} views={{ note: Ticks }} />,
    );
    expect(html).toBe('<span>none</span>');
  });
});
