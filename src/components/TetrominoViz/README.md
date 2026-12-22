# TetrominoViz

Vendored from the `tetromino-viz` project (commit eba99d5). `core/` is the
framework-free WebGL visualizer; `index.tsx` is the React client component.
Update by copying `src/core` and `src/react/TetrominoViz.tsx` across again, then reapply the one local change: `needsRender()` in
`core/visualizer.ts`, which skips frames that would look the same.
