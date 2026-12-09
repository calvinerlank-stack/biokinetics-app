// Anatomical Front + Back Muscle Heatmap SVG generator.
// Highlights primary muscles in vivid coral-red (#ef4444) and secondary muscles in warm amber (#f59e0b).

export const MUSCLE_GROUPS = [
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'chest', label: 'Chest' },
  { id: 'abs', label: 'Core / Abs' },
  { id: 'obliques', label: 'Obliques' },
  { id: 'hip_flexors', label: 'Hip Flexors' },
  { id: 'quads', label: 'Quadriceps' },
  { id: 'adductors', label: 'Inner Thigh' },
  { id: 'upper_back', label: 'Upper Back' },
  { id: 'lower_back', label: 'Lower Back' },
  { id: 'glutes_max', label: 'Glutes (Maximus)' },
  { id: 'glutes_med', label: 'Glutes (Medius / Side)' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'calves', label: 'Calves' },
  { id: 'triceps', label: 'Triceps' }
];

function fillFor(muscleId, primarySet, secondarySet) {
  if (primarySet.has(muscleId)) {
    return 'fill="#ef4444" fill-opacity="0.88" stroke="#dc2626" stroke-width="1"';
  }
  if (secondarySet.has(muscleId)) {
    return 'fill="#f59e0b" fill-opacity="0.72" stroke="#d97706" stroke-width="0.9"';
  }
  return 'fill="currentColor" fill-opacity="0.13" stroke="currentColor" stroke-opacity="0.16" stroke-width="0.7"';
}

export function renderMuscleHeatmapSvg(primaryMuscles = [], secondaryMuscles = [], { compact = false } = {}) {
  const pSet = new Set(primaryMuscles || []);
  const sSet = new Set(secondaryMuscles || []);
  const f = (id) => fillFor(id, pSet, sSet);

  const legend = compact
    ? ''
    : `
      <g transform="translate(0, 178)">
        <circle cx="88" cy="7" r="4.5" fill="#ef4444"/>
        <text x="97" y="10.5" font-size="9.5" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.82">Primary</text>
        <circle cx="158" cy="7" r="4.5" fill="#f59e0b"/>
        <text x="167" y="10.5" font-size="9.5" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.82">Secondary</text>
      </g>
    `;

  const viewHeight = compact ? 176 : 196;

  return `
    <svg viewBox="0 0 280 ${viewHeight}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Target muscle heatmap">
      <!-- FRONT BODY (center x = 72) -->
      <g transform="translate(0, 2)">
        <text x="72" y="11" text-anchor="middle" font-size="9" font-weight="700" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.5">FRONT</text>
        <!-- Head & Neck -->
        <circle cx="72" cy="27" r="9.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-opacity="0.24" stroke-width="1"/>
        <rect x="68" y="36" width="8" height="6" rx="2" fill="currentColor" fill-opacity="0.12"/>

        <!-- Torso silhouette -->
        <path d="M51 44 Q72 40 93 44 L91 88 L88 99 L56 99 L53 88 Z" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>
        <!-- Arms silhouette -->
        <path d="M50 45 L40 68 L36 93 L42 95 L48 72 L53 54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.9"/>
        <path d="M94 45 L104 68 L108 93 L102 95 L96 72 L91 54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.9"/>
        <!-- Legs silhouette -->
        <path d="M56 99 L52 134 L55 166 L64 166 L67 134 L71 104 L73 104 L77 134 L80 166 L89 166 L92 134 L88 99 Z" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>

        <!-- Shoulders (Deltoids) -->
        <path d="M46 47 Q50 42 57 44 L55 54 Q48 55 45 51 Z" ${f('shoulders')}/>
        <path d="M98 47 Q94 42 87 44 L89 54 Q96 55 99 51 Z" ${f('shoulders')}/>

        <!-- Chest -->
        <path d="M58 46 Q65 45 71 48 L71 60 Q62 61 57 56 Z" ${f('chest')}/>
        <path d="M86 46 Q79 45 73 48 L73 60 Q82 61 87 56 Z" ${f('chest')}/>

        <!-- Abs (Core) -->
        <rect x="65" y="61" width="14" height="31" rx="5" ${f('abs')}/>
        <line x1="72" y1="63" x2="72" y2="90" stroke="currentColor" stroke-opacity="0.2" stroke-width="0.7"/>
        <line x1="66" y1="71" x2="78" y2="71" stroke="currentColor" stroke-opacity="0.2" stroke-width="0.7"/>
        <line x1="66" y1="80" x2="78" y2="80" stroke="currentColor" stroke-opacity="0.2" stroke-width="0.7"/>

        <!-- Obliques -->
        <path d="M56 62 L63 63 L63 90 L57 88 Z" ${f('obliques')}/>
        <path d="M88 62 L81 63 L81 90 L87 88 Z" ${f('obliques')}/>

        <!-- Hip Flexors -->
        <path d="M57 92 L67 93 L64 103 L56 100 Z" ${f('hip_flexors')}/>
        <path d="M87 92 L77 93 L80 103 L88 100 Z" ${f('hip_flexors')}/>

        <!-- Adductors -->
        <path d="M67 101 L71 104 L68 124 L64 120 Z" ${f('adductors')}/>
        <path d="M77 101 L73 104 L76 124 L80 120 Z" ${f('adductors')}/>

        <!-- Quadriceps -->
        <path d="M55 103 Q61 101 66 105 L65 132 Q59 134 54 130 Z" ${f('quads')}/>
        <path d="M89 103 Q83 101 78 105 L79 132 Q85 134 90 130 Z" ${f('quads')}/>
      </g>

      <!-- Divider -->
      <line x1="140" y1="18" x2="140" y2="165" stroke="currentColor" stroke-opacity="0.12" stroke-width="1" stroke-dasharray="3 3"/>

      <!-- BACK BODY (center x = 208) -->
      <g transform="translate(0, 2)">
        <text x="208" y="11" text-anchor="middle" font-size="9" font-weight="700" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.5">BACK</text>
        <!-- Head & Neck -->
        <circle cx="208" cy="27" r="9.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-opacity="0.24" stroke-width="1"/>
        <rect x="204" y="36" width="8" height="6" rx="2" fill="currentColor" fill-opacity="0.12"/>

        <!-- Torso silhouette -->
        <path d="M187 44 Q208 40 229 44 L227 88 L225 100 L191 100 L189 88 Z" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>
        <!-- Arms silhouette -->
        <path d="M186 45 L176 68 L172 93 L178 95 L184 72 L189 54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.9"/>
        <path d="M230 45 L240 68 L244 93 L238 95 L232 72 L227 54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.9"/>
        <!-- Legs silhouette -->
        <path d="M192 100 L188 134 L191 166 L200 166 L203 134 L207 105 L209 105 L213 134 L216 166 L225 166 L228 134 L224 100 Z" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>

        <!-- Rear Shoulders -->
        <path d="M182 47 Q186 42 193 44 L191 54 Q184 55 181 51 Z" ${f('shoulders')}/>
        <path d="M234 47 Q230 42 223 44 L225 54 Q232 55 235 51 Z" ${f('shoulders')}/>

        <!-- Triceps -->
        <path d="M180 54 L186 55 L182 71 L177 69 Z" ${f('triceps')}/>
        <path d="M236 54 L230 55 L234 71 L239 69 Z" ${f('triceps')}/>

        <!-- Upper Back -->
        <path d="M194 45 L222 45 L219 72 L197 72 Z" ${f('upper_back')}/>

        <!-- Lower Back (Erectors) -->
        <path d="M198 73 L218 73 L216 90 L200 90 Z" ${f('lower_back')}/>

        <!-- Glutes Medius (upper outer hip) -->
        <path d="M190 89 L199 90 L195 100 L189 97 Z" ${f('glutes_med')}/>
        <path d="M226 89 L217 90 L221 100 L227 97 Z" ${f('glutes_med')}/>

        <!-- Glutes Maximus -->
        <path d="M196 91 L207 91 L207 107 Q197 109 193 102 Z" ${f('glutes_max')}/>
        <path d="M220 91 L209 91 L209 107 Q219 109 223 102 Z" ${f('glutes_max')}/>

        <!-- Hamstrings -->
        <path d="M192 108 Q199 109 205 108 L203 134 Q196 136 190 132 Z" ${f('hamstrings')}/>
        <path d="M224 108 Q217 109 211 108 L213 134 Q220 136 226 132 Z" ${f('hamstrings')}/>

        <!-- Calves -->
        <path d="M191 138 Q197 136 202 139 L199 159 Q195 161 192 158 Z" ${f('calves')}/>
        <path d="M225 138 Q219 136 214 139 L217 159 Q221 161 224 158 Z" ${f('calves')}/>
      </g>

      ${legend}
    </svg>
  `;
}
