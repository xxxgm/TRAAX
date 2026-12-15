'use client';

import { ShaderBackground } from './ui/shader-background';

/**
 * One living green mesh behind the whole app. Plain surfaces (page, cards, sheets) are
 * translucent, so they all pick up the shader without a WebGL canvas each. A soft scrim
 * keeps text readable over the bright parts of the mesh.
 */
export function AppBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[-1] overflow-hidden" aria-hidden>
      <ShaderBackground className="absolute inset-0" maxPixels={900_000} maxDpr={1.5} />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 80% at 50% 40%, rgba(5,10,8,.42), rgba(5,10,8,.64) 70%), linear-gradient(180deg, rgba(5,10,8,.15), rgba(5,10,8,.45))',
        }}
      />
    </div>
  );
}
