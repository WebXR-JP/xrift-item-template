# XRift Item Template

React Three Fiber で 3D アイテムを作成するための XRift アイテムテンプレートです。

## セットアップ

```bash
npm install
npm run dev
```

## ビルド

```bash
npm run build
```

## Shared 依存関係

このテンプレートは [Module Federation](https://module-federation.io/) を使用しており、以下の依存関係はホストアプリケーション（xrift-frontend）と共有されます。アイテムのバンドルにはインライン化されず、shared チャンクとして分離されます。

| パッケージ | バージョン |
| --- | --- |
| `react` | ^19.0.0 |
| `react-dom` | ^19.0.0 |
| `react/jsx-runtime` | - |
| `three` | ^0.187.0 |
| `three/addons` | ^0.187.0 |
| `three/webgpu` | ^0.187.0 |
| `three/tsl` | ^0.187.0 |
| `@react-three/fiber` | ^9.3.0 |
| `@react-three/rapier` | ^2.1.0 |
| `@react-three/drei` | ^10.7.3 |
| `@react-three/uikit` | ^1.0.0 |
| `@pmndrs/uikit` | ^1.0.0 |
| `@xrift/world-components` | ^0.41.0 |

### `three/addons` について

`three/addons` は shared 依存として利用可能です。`DRACOLoader` や `GLTFLoader` など Three.js のアドオンモジュールを使用する場合は、`three/addons/*` からインポートしてください。

```tsx
// OK: shared チャンクとして分離される
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
```

これにより、アドオンモジュールがアイテムチャンクにインライン化されることを防ぎます。インライン化された場合、`@xrift/code-security` によって `new Worker()` などが critical 違反として検出される問題が発生します。

## 対応するエンジンの版

XRift ではワールドごとに、ワールドを動かすエンジンの版（`v1` / `v2`）が決まります。v1 と v2 ではホストから共有される `@react-three/fiber` などの版が違うため、アイテムはどちらの版で動くかを `xrift.json` の `item.supportedEngines` で宣言します。

```json
{
  "item": {
    "supportedEngines": ["v2"]
  }
}
```

| 値 | 意味 |
| --- | --- |
| `["v1"]` | v1 のワールドだけで使う（未設定のときはこれと同じ） |
| `["v2"]` | v2 のワールドだけで使う。WebGPURenderer（`three/webgpu` の NodeMaterial や TSL）を前提にしたアイテムはこちら |
| `["v1", "v2"]` | 両方で使う。両方の版の共有依存で動くことを確かめたアイテム |

宣言していない版のワールドにも置けますが、動く保証はありません。置く人には置くときに、入室した人には読み込む前に「非対応」の警告を出し、それぞれが自分の責任で読み込むかを決めます（ワールドの `xrift.json` の `world.items` で組み込んだものは、ワールドの作者の責任として警告だけで読み込みます）。動くことを確かめた版は `supportedEngines` に足してください。

### `three/webgpu`・`three/tsl` の読み込み方

`three/webgpu` と `three/tsl` は shared 依存です。ホストの `WebGPURenderer` と同じ実体を借りるので、**静的 import** で書いてください。

```tsx
// OK: ホストの three/webgpu・three/tsl を借りる
import { color, mix, normalWorld } from 'three/tsl'
import { MeshStandardNodeMaterial } from 'three/webgpu'
```

**落とし穴: `import('three/webgpu')` と動的 import を直接書かない。** `@originjs/vite-plugin-federation` は動的 import を共有に置き換えないため、アイテムが同梱した `__federation_shared_three/webgpu-*.js` と `three.core-*.js` を読みに行きます。three が二重になり、ホストの `WebGPURenderer` とクラスが食い違って正しく描けません。

```tsx
// NG: アイテム同梱の three.core を読む（three が二重になる）
const { MeshStandardNodeMaterial } = await import('three/webgpu')
```

WebGL でも動く両対応のアイテムで、WebGPU 用の素材だけを WebGPU のときに遅延読み込みしたいときは、`three/webgpu`・`three/tsl` を静的 import するファイルを別に作り、**そのファイルを**動的 import します。

```ts
// src/nodeMaterial.ts — three/webgpu・three/tsl はここで静的 import する
import type { Material } from 'three'
import { color, mix, normalWorld } from 'three/tsl'
import { MeshStandardNodeMaterial } from 'three/webgpu'

export const createNodeMaterial = (): Material => {
  const m = new MeshStandardNodeMaterial({ metalness: 0.4, roughness: 0.3 })
  m.colorNode = mix(color('#ffb300'), color('#ff4081'), normalWorld.y.mul(0.5).add(0.5))
  return m
}
```

```tsx
// src/Item.tsx — WebGPU のときだけ上のファイルを読む
import { useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { type Material, MeshStandardMaterial } from 'three'

export const Item = () => {
  const gl = useThree((state) => state.gl) as unknown as { isWebGPURenderer?: boolean }
  const [material, setMaterial] = useState<Material>(
    () => new MeshStandardMaterial({ color: '#ffb300' }),
  )

  useEffect(() => {
    if (!gl.isWebGPURenderer) return
    let cancelled = false
    import('./nodeMaterial').then(({ createNodeMaterial }) => {
      if (!cancelled) setMaterial(createNodeMaterial())
    })
    return () => {
      cancelled = true
    }
  }, [gl])

  return (
    <mesh material={material}>
      <torusKnotGeometry args={[0.22, 0.08, 96, 16]} />
    </mesh>
  )
}
```

`vite.config.ts` の `build.modulePreload: false` は消さないでください。Vite は動的 import の前にチャンクを先読み（modulepreload）しますが、先読みの URL はページ（ホスト）の origin の `/` から組み立てられるため、CDN にあるアイテムのチャンクではなく、ホストの `/nodeMaterial-*.js` を取りに行って HTML が返ります。

ビルド後、アイテムのチャンク（`dist/__federation_expose_Item-*.js` と遅延読み込みするチャンク）が `importShared('three/webgpu')`・`importShared('three/tsl')` で読んでいて、同梱の `__federation_shared_three*` や `three.core-*.js` を直接 import していないことを確かめてください。次のコマンドで何も出なければ大丈夫です（ファイル名が出たら、そのファイルが同梱の three を読んでいます）。

```bash
grep -lE "import\(.\./(__federation_shared_three|three\.core-)|from .\./(__federation_shared_three|three\.core-)" dist/*.js | grep -v "^dist/__federation_shared_"
```
