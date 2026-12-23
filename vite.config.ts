import { defineConfig } from 'vitest/config';
import dts from 'vite-plugin-dts';
import { resolve } from 'path';
import { readFileSync, readdirSync, mkdirSync, copyFileSync } from 'fs';

const packageJson = JSON.parse(readFileSync('./package.json', 'utf-8'));
const isPackageBuild = process.env.BUILD_MODE === 'package';

// Plugin to remove .ts extensions from imports
const removeTsExtensions = () => {
  return {
    name: 'remove-ts-extensions',
    transform(code: string, id: string) {
      if (id.endsWith('.ts') || id.endsWith('.tsx')) {
        // Replace imports with .ts extensions (both ./ and ../ relative paths)
        return code.replace(
          /from\s+['"](\.\.[/][^'"]+|\.\/[^'"]+)\.ts['"]/g,
          'from "$1"'
        );
      }
      return code;
    }
  };
};

// Copy the map data that the demo pages fetch at run time into dist-demo
const copyDemoData = () => {
  return {
    name: 'copy-demo-data',
    apply: 'build' as const,
    closeBundle() {
      if (isPackageBuild) return;
      const sets: [string, RegExp][] = [
        ['tests/compiled', /_v[23]\.json$/],
        ['tests/mapdata', /\.json$/],
      ];
      for (const [dir, pattern] of sets) {
        const outDir = resolve(__dirname, 'dist-demo', dir);
        mkdirSync(outDir, { recursive: true });
        for (const name of readdirSync(resolve(__dirname, dir))) {
          if (pattern.test(name)) copyFileSync(resolve(__dirname, dir, name), resolve(outDir, name));
        }
      }
    }
  };
};

export default defineConfig({
  base: isPackageBuild ? '/' : './',
  build: isPackageBuild ? {
    outDir: 'dist',
    emptyOutDir: true,
    copyPublicDir: false,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      formats: ['es', 'umd'],
      name: 'maplat_transform',
      fileName: (format) => {
        switch (format) {
          case 'es':
            return 'maplat_transform.js';
          case 'umd':
            return 'maplat_transform.umd.js';
          default:
            return 'maplat_transform.js';
        }
      }
    }
  } : {
    outDir: 'dist-demo',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index:    resolve(__dirname, 'index.html'),
        singlemap: resolve(__dirname, 'demo/singlemap.html'),
        submaps:   resolve(__dirname, 'demo/submaps.html'),
        mapsync:   resolve(__dirname, 'demo/mapsync.html'),
        viewpoint: resolve(__dirname, 'demo/viewpoint.html'),
      },
    },
  },
  server: {
    open: '/',
  },
  plugins: [
    removeTsExtensions(),
    copyDemoData(),
    dts({
      outDir: 'dist',
      exclude: ['tests', 'demo', 'node_modules'],
      bundleTypes: true,
      tsconfigPath: './tsconfig.json',
      logLevel: 'silent'
    })
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts']
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src')
    }
  },
  define: {
    'import.meta.env.APP_VERSION': JSON.stringify(packageJson.version)
  }
});