import { defineConfig } from 'vitest/config';
import path from 'path';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: [
      'tests/unit/**/*.test.ts',
      'tests/unit/**/*.test.tsx',
      'src/components/programs/__tests__/**/*.test.ts',
      'src/components/programs/__tests__/**/*.test.tsx',
      'src/components/wallet/__tests__/**/*.test.ts',
      'src/components/wallet/__tests__/**/*.test.tsx',
      'src/components/wallet/types/__tests__/**/*.test.ts',
      'src/components/wallet/types/__tests__/**/*.test.tsx',
      'src/hooks/**/*.test.ts',
      'src/hooks/**/*.test.tsx',
    ],
    globals: false,
    setupFiles: ['./tests/unit/setup.ts'],
    css: false,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
