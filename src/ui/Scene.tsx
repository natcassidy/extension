import { useMemo } from 'preact/hooks';
import type { Food } from '../content/schema.ts';
import { skills } from '../content/data.ts';
import { EGG, EGG_CRACKS, FOOD_SPRITES, NEST, crackLayer } from '../sprites/sprites.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface Props {
  cracks: number;
  caption: string;
  foods: Record<Food, number>;
  /** Changes on every answer, which restarts the wobble animation. */
  wobbleKey: number;
}

const SCENE_W = 24;
const SCENE_H = 22;

export function Scene({ cracks, caption, foods, wobbleKey }: Props) {
  const layers = useMemo(
    () => [
      { sprite: EGG, x: 4, y: 0 },
      { sprite: crackLayer(cracks), x: 4, y: 0 },
      { sprite: NEST, x: 0, y: SCENE_H - NEST.h },
    ],
    [cracks],
  );
  const wobble = 4 + (cracks / EGG_CRACKS.length) * 6;

  return (
    <section class="panel scene-panel" aria-label="Pip's perch">
      <div class="scene">
        <svg
          class="scene-bg"
          viewBox="0 0 96 76"
          preserveAspectRatio="xMidYMid slice"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <rect x="8" y="22" width="14" height="3" fill="#FFF1E8" />
          <rect x="5" y="25" width="20" height="3" fill="#FFF1E8" />
          <rect x="70" y="28" width="12" height="3" fill="#FFF1E8" />
          <rect x="67" y="31" width="18" height="3" fill="#FFF1E8" />
          <rect x="0" y="66" width="96" height="10" fill="#008751" />
          <rect x="0" y="64" width="96" height="2" fill="#00E436" />
          <rect x="10" y="58" width="80" height="4" fill="#AB5236" />
          <rect x="10" y="62" width="80" height="1" fill="#5F574F" />
          <rect x="76" y="52" width="3" height="6" fill="#AB5236" />
          <rect x="79" y="50" width="5" height="3" fill="#00E436" />
        </svg>
        <p class="caption" aria-live="polite">
          {caption}
        </p>
        <div class="egg-spot">
          <div key={wobbleKey} class={wobbleKey > 0 ? 'wobble' : ''} style={{ '--wobble': wobble }}>
            <PixelSprite
              layers={layers}
              w={SCENE_W}
              h={SCENE_H}
              scale={8}
              label={cracks === 0 ? 'An egg in a nest' : `An egg in a nest with ${cracks} crack${cracks > 1 ? 's' : ''}`}
            />
          </div>
        </div>
      </div>

      <div class="pantry">
        <h2 class="label">Pantry</h2>
        <ul class="pantry-grid">
          {skills.map((s) => {
            const n = foods[s.food];
            return (
              <li key={s.id} title={`${s.foodLabel} from ${s.label} cards`}>
                <div class={`food-tile ${n > 0 ? 'fed' : ''}`}>
                  <PixelSprite layers={[{ sprite: FOOD_SPRITES[s.food], x: 0, y: 0 }]} w={8} h={8} scale={4} />
                  <span class="count">{n}</span>
                </div>
                <span>
                  {s.label.toUpperCase()}
                  <span class="sr-only">
                    : {n} {s.foodLabel.toLowerCase()}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
