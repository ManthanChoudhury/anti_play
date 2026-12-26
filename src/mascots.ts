import type { Player } from './types';

export type MascotMood = 'dance' | 'cry' | 'shrug';

/**
 * Generates an expressive animated inline SVG mascot for X (coral) or O (teal).
 * Zero external image files — pure lightweight vector animation.
 */
export function renderMascotSvg(player: Player, mood: MascotMood): string {
  const isX = player === 'X';
  const body = isX ? '#d95a38' : '#1c7f77';
  const bodyDark = isX ? '#a63a1e' : '#115751';
  const bodyLight = isX ? '#ee8263' : '#35a49a';
  const cheek = isX ? '#ffbaa6' : '#8edfd8';

  const markFace = isX
    ? `
      <rect x="25" y="25" width="50" height="48" rx="16" fill="${body}" />
      <rect x="25" y="25" width="50" height="44" rx="16" fill="url(#mg-${player})" />
      <rect x="29" y="28" width="42" height="10" rx="5" fill="rgba(255,255,255,0.22)" />
    `
    : `
      <circle cx="50" cy="49" r="26" fill="${bodyDark}" />
      <circle cx="50" cy="47" r="25" fill="url(#mg-${player})" />
      <ellipse cx="44" cy="34" rx="11" ry="5.5" transform="rotate(-14 44 34)" fill="rgba(255,255,255,0.24)" />
    `;

  const defs = `
    <defs>
      <linearGradient id="mg-${player}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bodyLight}"/>
        <stop offset="100%" stop-color="${body}"/>
      </linearGradient>
    </defs>
  `;

  // Tiny mark badge on belly
  const bellyMark = isX
    ? `<path d="M45 58L55 68M55 58L45 68" stroke="rgba(255,255,255,0.38)" stroke-width="3.2" stroke-linecap="round"/>`
    : `<circle cx="50" cy="63" r="4.5" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="2.8"/>`;

  if (mood === 'dance') {
    return `
      <svg class="mascot-svg mood-dance" viewBox="0 0 100 100" aria-hidden="true">
        ${defs}
        <!-- Sparkles around the winner -->
        <g class="m-sparkles">
          <path class="m-star m-star-1" d="M16 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#e6a82b"/>
          <path class="m-star m-star-2" d="M84 18l1.7 4 4 1.7-4 1.7-1.7 4-1.7-4-4-1.7 4-1.7z" fill="#e6a82b"/>
          <circle class="m-star m-star-3" cx="88" cy="52" r="2.6" fill="${bodyLight}"/>
          <circle class="m-star m-star-4" cx="12" cy="50" r="2.4" fill="${bodyLight}"/>
        </g>

        <!-- Ground shadow -->
        <ellipse class="m-shadow-dance" cx="50" cy="91" rx="22" ry="5" fill="rgba(44,36,29,0.16)"/>

        <g class="m-body-dance">
          <!-- Golden crown -->
          <g class="m-crown">
            <path d="M36 25L39 13L46 21L50 10L54 21L61 13L64 25Z" fill="#f3be3b" stroke="#c98916" stroke-width="2" stroke-linejoin="round"/>
            <circle cx="50" cy="10" r="2.2" fill="#fff5cc"/>
          </g>

          <!-- Happy pumping arms -->
          <path class="m-arm-left" d="M27 50 Q14 38 16 26" fill="none" stroke="${bodyDark}" stroke-width="6.5" stroke-linecap="round"/>
          <path class="m-arm-right" d="M73 50 Q86 38 84 26" fill="none" stroke="${bodyDark}" stroke-width="6.5" stroke-linecap="round"/>

          <!-- Kicking dancing feet -->
          <g class="m-leg-left">
            <path d="M40 72 L34 86" stroke="${bodyDark}" stroke-width="6.5" stroke-linecap="round"/>
            <ellipse cx="31" cy="87" rx="7" ry="4" fill="#2c241d"/>
          </g>
          <g class="m-leg-right">
            <path d="M60 72 L66 86" stroke="${bodyDark}" stroke-width="6.5" stroke-linecap="round"/>
            <ellipse cx="69" cy="87" rx="7" ry="4" fill="#2c241d"/>
          </g>

          <!-- Body -->
          ${markFace}
          ${bellyMark}

          <!-- Rosy cheeks -->
          <ellipse cx="35" cy="49" rx="4.5" ry="2.6" fill="${cheek}" opacity="0.72"/>
          <ellipse cx="65" cy="49" rx="4.5" ry="2.6" fill="${cheek}" opacity="0.72"/>

          <!-- Joyful curved eyes -->
          <path d="M36 43 Q40 37 44 43" fill="none" stroke="#2c241d" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M56 43 Q60 37 64 43" fill="none" stroke="#2c241d" stroke-width="3.4" stroke-linecap="round"/>

          <!-- Big beaming open smile -->
          <path d="M41 50 Q50 61 59 50 Z" fill="#2c241d"/>
          <path d="M45 55 Q50 59 55 55" fill="#f07d6d"/>
        </g>
      </svg>
    `;
  }

  if (mood === 'cry') {
    return `
      <svg class="mascot-svg mood-cry" viewBox="0 0 100 100" aria-hidden="true">
        ${defs}
        <!-- Little rain / sigh cloud above loser -->
        <g class="m-cloud">
          <path d="M34 19a7 7 0 0 1 13-3 6 6 0 0 1 11 2 5 5 0 0 1 5 6H34a5 5 0 0 1 0-5z" fill="#c7d6e2"/>
          <path class="m-rain-1" d="M42 25v5" stroke="#5aa5df" stroke-width="2" stroke-linecap="round"/>
          <path class="m-rain-2" d="M50 26v5" stroke="#5aa5df" stroke-width="2" stroke-linecap="round"/>
          <path class="m-rain-3" d="M58 25v5" stroke="#5aa5df" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- Tear puddles on floor -->
        <ellipse class="m-puddle" cx="30" cy="91" rx="11" ry="3.2" fill="rgba(90,165,223,0.45)"/>
        <ellipse class="m-puddle m-puddle-r" cx="70" cy="91" rx="11" ry="3.2" fill="rgba(90,165,223,0.45)"/>
        <ellipse cx="50" cy="91" rx="20" ry="4.5" fill="rgba(44,36,29,0.14)"/>

        <g class="m-body-cry">
          <!-- Drooping sad arms -->
          <path class="m-arm-droop-l" d="M27 52 Q18 62 20 73" fill="none" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>
          <path class="m-arm-droop-r" d="M73 52 Q82 62 80 73" fill="none" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>

          <!-- Slumped feet -->
          <path d="M41 72 L39 86" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>
          <ellipse cx="37" cy="87" rx="6.5" ry="3.6" fill="#2c241d"/>
          <path d="M59 72 L61 86" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>
          <ellipse cx="63" cy="87" rx="6.5" ry="3.6" fill="#2c241d"/>

          <!-- Body slightly desaturated feel via inner dim -->
          <g class="m-cry-tint">
            ${markFace}
            ${bellyMark}
          </g>

          <!-- Sad quivering eyebrows -->
          <path d="M35 38 L44 35" stroke="#2c241d" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M65 38 L56 35" stroke="#2c241d" stroke-width="2.8" stroke-linecap="round"/>

          <!-- Squinted crying eyes -->
          <path d="M35 44 L43 44" stroke="#2c241d" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M57 44 L65 44" stroke="#2c241d" stroke-width="3.4" stroke-linecap="round"/>

          <!-- Streaming waterfall tears -->
          <rect class="m-stream" x="37" y="45" width="4.2" height="22" rx="2" fill="#63b3ed" opacity="0.72"/>
          <rect class="m-stream" x="58.8" y="45" width="4.2" height="22" rx="2" fill="#63b3ed" opacity="0.72"/>
          <circle class="m-drop m-drop-1" cx="39" cy="49" r="3.4" fill="#7ec8ff"/>
          <circle class="m-drop m-drop-2" cx="61" cy="49" r="3.4" fill="#7ec8ff"/>
          <circle class="m-drop m-drop-3" cx="36" cy="56" r="2.6" fill="#9bd6ff"/>
          <circle class="m-drop m-drop-4" cx="64" cy="56" r="2.6" fill="#9bd6ff"/>

          <!-- Wobbly crying frown -->
          <path class="m-frown" d="M41 58 Q50 48 59 58" fill="none" stroke="#2c241d" stroke-width="3.4" stroke-linecap="round"/>
        </g>
      </svg>
    `;
  }

  // Draw shrug mood
  return `
    <svg class="mascot-svg mood-shrug" viewBox="0 0 100 100" aria-hidden="true">
      ${defs}
      <ellipse cx="50" cy="91" rx="20" ry="4.5" fill="rgba(44,36,29,0.14)"/>
      <g class="m-body-shrug">
        <path d="M27 52 Q16 48 16 41" fill="none" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>
        <path d="M73 52 Q84 48 84 41" fill="none" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>
        <path d="M41 72 L40 86" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="38" cy="87" rx="6.5" ry="3.8" fill="#2c241d"/>
        <path d="M59 72 L60 86" stroke="${bodyDark}" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="62" cy="87" rx="6.5" ry="3.8" fill="#2c241d"/>
        ${markFace}
        ${bellyMark}
        <circle cx="40" cy="43" r="3.4" fill="#2c241d"/>
        <circle cx="60" cy="43" r="3.4" fill="#2c241d"/>
        <path d="M42 54 Q50 52 58 54" fill="none" stroke="#2c241d" stroke-width="3.2" stroke-linecap="round"/>
      </g>
    </svg>
  `;
}
