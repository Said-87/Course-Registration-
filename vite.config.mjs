import { defineConfig } from 'vite';
export default defineConfig({
  build: {
    rollupOptions: {
      onwarn(warning, notify) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client'))
          return;
        notify(warning);
      },
    },
  },
});
