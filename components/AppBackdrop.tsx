'use client';

import { ShaderBackground } from './ui/shader-background';

/**
 * One living green mesh behind the whole app. Plain surfaces (page, cards, sheets) are
 * translucent, so they all pick up the shader without a WebGL canvas each. A soft scrim
 * keeps text readable over the bright parts of the mesh.
 */
export function AppBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[-1] h-screen overflow-hidden"
      // the large viewport height does not change when phone toolbars slide while scrolling
      style={{
        height: '100lvh',
        contain: 'strict',
        background: 'radial-gradient(90% 60% at 20% 20%, #0e7c5a55, transparent 70%), radial-gradient(80% 60% at 85% 70%, #7ce57733, transparent 70%), #03120e',
      }}
      aria-hidden
    >
      <ShaderBackground className="absolute inset-0" maxPixels={700_000} maxDpr={1.5} />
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
