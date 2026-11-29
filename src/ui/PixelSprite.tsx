import { useEffect, useRef } from 'preact/hooks';
import { drawLayers, type Layer } from '../sprites/sprites.ts';

interface Props {
  layers: readonly Layer[];
  /** Logical size in sprite pixels. */
  w: number;
  h: number;
  scale: number;
  label?: string;
  class?: string;
}

/** A canvas that draws stacked sprite layers at a whole-number scale. */
export function PixelSprite({ layers, w, h, scale, label, class: cls }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w * scale, h * scale);
    drawLayers(ctx, layers, scale);
  }, [layers, w, h, scale]);
  return (
    <canvas
      ref={ref}
      width={w * scale}
      height={h * scale}
      class={`pixel ${cls ?? ''}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    />
  );
}
