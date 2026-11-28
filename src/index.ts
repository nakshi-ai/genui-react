/**
 * @nakshi/genui-react — React bindings for @nakshi/genui.
 *
 * `<Answer>` draws a streamed answer: Markdown by your renderer, each block by
 * your view, finished items while a block is still being written. `useBlock`
 * is the same logic for one block, for hosts with their own layout.
 */
export { Answer, answerText, type AnswerProps, type BlockViewProps, type BlockViews } from './answer';
export { useBlock, type BlockDrawing, type BlockStatus } from './use-block';
export {
  BlockStateProvider,
  BlockUseProvider,
  BlockScopeProvider,
  MarkdownProvider,
  localBlockState,
  memoryBlockState,
  useBlockReporter,
  useBlockState,
  useMarkdown,
  type BlockStateStore,
  type BlockUse,
  type RenderMarkdown,
} from './context';
