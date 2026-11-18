import { mergeConfig } from 'vite';
import base from './vite.config.ts';
export default mergeConfig(base, { server: { port: 5180, strictPort: true, fs: { strict: false } }, resolve: { alias: [
  { find: /^@hawa-ghadi\/core\/schemas$/, replacement: 'C:/Users/paras/AppData/Local/Temp/claude/be79d7d075a3ff96/57dc43d5-c61b-47a5-a405-f7b9ab5bc3ea/scratchpad/shim/schemas.ts' },
  { find: /^@hawa-ghadi\/core\/domain$/, replacement: 'C:/Users/paras/AppData/Local/Temp/claude/be79d7d075a3ff96/57dc43d5-c61b-47a5-a405-f7b9ab5bc3ea/scratchpad/shim/domain.ts' },
  { find: /^@hawa-ghadi\/core$/, replacement: 'C:/Users/paras/AppData/Local/Temp/claude/be79d7d075a3ff96/57dc43d5-c61b-47a5-a405-f7b9ab5bc3ea/scratchpad/shim/root.ts' },
] } });
