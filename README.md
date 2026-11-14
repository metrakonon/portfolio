# Metrakon — Portfolio

Personal portfolio built with React, TypeScript, Vite, Tailwind CSS, and Three.js.

The background is a scroll-driven hillside scene with animated models, valley lights, clouds, and tree interactions. Reduced-motion preferences pause ambient animations.

## Development

Use Node.js 24 or later.

```sh
npm ci
npm run dev
```

## Checks

```sh
npm run build
npm run lint
npm test
```

The build checks TypeScript and generates the production site in `dist`. Run `npm run preview` to preview it locally. Scene tests check camera framing, model grounding, lighting placement, and interactions.

## Source and assets

- `src/components/portfolio/` contains the page sections and navigation.
- `src/components/portfolio/scene/` contains the Three.js scene and shaders.
- `public/image/scene.png` is the valley backdrop.
- `public/scene/scene.glb` contains the car, character, tree, and character animation.
- `public/fonts/` contains Caveat and its license.
