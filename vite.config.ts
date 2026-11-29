import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import federation from '@originjs/vite-plugin-federation'

export default defineConfig({
  plugins: [
    react(),
    dts({
      insertTypesEntry: true,
    }),
    federation({
      name: 'xrift_item_template',
      filename: 'remoteEntry.js',
      exposes: {
        './Item': './src/index.tsx',
      },
      // shared は必ずホストが提供する実体を使う。
      // requiredVersion に狭い範囲を書くと、ホストが更新された時点で
      // アイテム同梱の __federation_shared_*.js へフォールバックするが、
      // その共有チャンクは配信されないためアイテムごと読み込めなくなる。
      // strictVersion は生成される実行時コードから参照されないので効かない。
      shared: {
        react: {
          singleton: true,
          requiredVersion: '*',
        },
        'react-dom': {
          singleton: true,
          requiredVersion: '*',
        },
        'react-dom/client': {
          singleton: true,
        },
        'react/jsx-runtime': {
          singleton: true,
        },
        three: {
          singleton: true,
          requiredVersion: '*',
        },
        'three/addons/loaders/DRACOLoader.js': {
          singleton: true,
          version: '0.0.0',
        },
        // WebGPU 用。ホストの WebGPURenderer と同じ実体を借りる（自前で持つと three.core が二重になる）
        'three/webgpu': {
          singleton: true,
          version: '0.0.0',
        },
        'three/tsl': {
          singleton: true,
          version: '0.0.0',
        },
        '@react-three/fiber': {
          singleton: true,
          requiredVersion: '*',
        },
        '@react-three/rapier': {
          singleton: true,
          requiredVersion: '*',
        },
        '@react-three/drei': {
          singleton: true,
          requiredVersion: '*',
        },
        '@react-three/uikit': {
          singleton: true,
          requiredVersion: '*',
        },
        '@pmndrs/uikit': {
          singleton: true,
          requiredVersion: '*',
        },
        '@xrift/world-components': {
          singleton: true,
          requiredVersion: '*',
        },
      },
    }),
  ],
  build: {
    target: 'esnext',
    minify: false,
    cssCodeSplit: false,
    assetsDir: '',
    // 動的 import の先読み（modulepreload）を出さない。先読みの URL はページ（ホスト）の origin の
    // `/` から組み立てられるので、CDN にあるアイテムのチャンクではなくホストの SPA の HTML を取りに行く
    // （本物の import はチャンクからの相対で CDN から読めるので、先読みは無駄なリクエストになるだけ）
    modulePreload: false,
  },
  resolve: {
    alias: {
      '~': path.resolve(__dirname, './src'),
    },
  },
  define: {
    global: 'globalThis',
  },
})
