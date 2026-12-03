// Built-in crisp biomechanical SVG diagrams for prescribed exercises and custom presets.
// Every diagram uses a consistent 320x200 viewBox and theme-friendly CSS variables/colors.

export const DIAGRAM_PRESETS = [
  {
    id: 'goblet-squat',
    label: 'Squat / Hinge',
    category: 'Lower Body',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Goblet Squat diagram">
      <line x1="28" y1="172" x2="292" y2="172" stroke="currentColor" stroke-opacity="0.22" stroke-width="2" stroke-linecap="round"/>
      <!-- Standing ghost -->
      <g opacity="0.24" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="4 4">
        <circle cx="96" cy="44" r="13"/>
        <path d="M96 58 L96 106 L88 140 L86 170 M96 106 L106 140 L108 170"/>
        <path d="M96 72 L116 86 L124 78"/>
      </g>
      <!-- Squat position -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="196" cy="74" r="14" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M192 89 L180 128"/>
        <!-- Thighs & shins -->
        <path d="M180 128 L224 132 L218 170"/>
        <path d="M180 128 L208 136 L202 170" opacity="0.6"/>
        <!-- Arms holding weight -->
        <path d="M190 96 L214 106 L220 96"/>
      </g>
      <!-- Kettlebell / Dumbbell -->
      <rect x="216" y="86" width="16" height="20" rx="5" fill="#f59e0b"/>
      <path d="M219 86 C219 78, 229 78, 229 86" fill="none" stroke="#f59e0b" stroke-width="3"/>
      <!-- Motion arrow -->
      <path d="M138 78 Q156 96 156 122" fill="none" stroke="#14b8a6" stroke-width="2.5" stroke-dasharray="4 3"/>
      <polygon points="156,128 151,118 161,118" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Chest tall • Knees track over toes</text>
    </svg>`
  },
  {
    id: 'glute-bridge',
    label: 'Glute Bridge',
    category: 'Lower Body',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Glute Bridge diagram">
      <line x1="24" y1="164" x2="296" y2="164" stroke="currentColor" stroke-opacity="0.22" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Mat -->
      <rect x="44" y="159" width="232" height="6" rx="3" fill="#0d9488" fill-opacity="0.25"/>
      <!-- Lowered ghost -->
      <path d="M90 150 L158 152 L208 122 L226 156" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="4" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Elevated bridge -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="74" cy="144" r="12" fill="#14b8a6" fill-opacity="0.18"/>
        <!-- Upper back to hips to knees to feet -->
        <path d="M88 150 L114 148 L178 106 L220 120 L232 158"/>
        <!-- Arm flat on floor -->
        <path d="M112 150 L156 154" stroke-width="4"/>
      </g>
      <!-- Target hip highlight -->
      <circle cx="176" cy="108" r="11" fill="#f59e0b" fill-opacity="0.28" stroke="#f59e0b" stroke-width="2"/>
      <!-- Upward arrow -->
      <path d="M174 146 L174 123" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="174,117 169,126 179,126" fill="#14b8a6"/>
      <text x="160" y="190" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Drive through heels • Squeeze glutes at top</text>
    </svg>`
  },
  {
    id: 'bird-dog',
    label: 'Bird-Dog',
    category: 'Core',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bird-Dog diagram">
      <line x1="24" y1="164" x2="296" y2="164" stroke="currentColor" stroke-opacity="0.22" stroke-width="2" stroke-linecap="round"/>
      <!-- Neutral spine quadruped -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="198" cy="84" r="12" fill="#14b8a6" fill-opacity="0.18"/>
        <!-- Torso -->
        <path d="M186 96 L116 102"/>
        <!-- Support arm & leg -->
        <path d="M182 98 L184 158"/>
        <path d="M116 102 L114 134 L100 158"/>
        <!-- Extended opposite arm & leg -->
        <path d="M186 96 L254 88" stroke="#14b8a6"/>
        <path d="M116 102 L52 96" stroke="#14b8a6"/>
      </g>
      <!-- Core brace ring -->
      <ellipse cx="150" cy="100" rx="18" ry="8" fill="#f59e0b" fill-opacity="0.22" stroke="#f59e0b" stroke-width="2"/>
      <!-- Extension arrows -->
      <path d="M262 87 L278 85" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="284,84 274,80 275,90" fill="#14b8a6"/>
      <path d="M44 95 L28 93" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="22,92 32,88 31,98" fill="#14b8a6"/>
      <text x="160" y="190" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Hips level • Reach long without arching back</text>
    </svg>`
  },
  {
    id: 'band-external-rotation',
    label: 'Shoulder Rotation',
    category: 'Mobility / Rehab',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Shoulder External Rotation diagram">
      <line x1="28" y1="172" x2="292" y2="172" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <!-- Anchor pole -->
      <rect x="52" y="42" width="8" height="130" rx="4" fill="currentColor" fill-opacity="0.28"/>
      <!-- Resistance band -->
      <line x1="60" y1="96" x2="226" y2="96" stroke="#f59e0b" stroke-width="3.5" stroke-dasharray="6 3"/>
      <!-- Person -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="176" cy="46" r="13" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M176 60 L176 116 L166 168 M176 116 L188 168"/>
        <!-- Upper arm tucked at side, forearm rotating outward -->
        <path d="M176 74 L176 102 L226 96"/>
      </g>
      <!-- Towel roll under elbow -->
      <circle cx="170" cy="96" r="6" fill="#14b8a6" fill-opacity="0.45"/>
      <!-- Rotation arc -->
      <path d="M202 114 A 28 28 0 0 0 232 90" fill="none" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="234,84 226,91 235,95" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Elbow pinned to side • Controlled rotation</text>
    </svg>`
  },
  {
    id: 'scapular-wall-slide',
    label: 'Wall Slides',
    category: 'Mobility / Rehab',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scapular Wall Slide diagram">
      <!-- Wall line -->
      <rect x="208" y="20" width="12" height="154" rx="3" fill="currentColor" fill-opacity="0.18"/>
      <line x1="28" y1="174" x2="292" y2="174" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <!-- Ghost arms overhead -->
      <path d="M188 68 L206 36" stroke="currentColor" stroke-opacity="0.26" stroke-width="4" stroke-dasharray="4 4" stroke-linecap="round"/>
      <!-- Standing against wall -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="184" cy="48" r="13" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M186 62 L188 118 L178 170 M188 118 L194 170"/>
        <!-- Bent arm sliding on wall -->
        <path d="M186 76 L206 86 L206 54"/>
      </g>
      <!-- Vertical slide arrows -->
      <path d="M234 92 L234 44" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="234,38 229,47 239,47" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Ribs down • Forearms stay flat on wall</text>
    </svg>`
  },
  {
    id: 'lat-pulldown',
    label: 'Lat Pulldown',
    category: 'Upper Body',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lat Pulldown diagram">
      <!-- Machine frame & bench -->
      <path d="M158 20 L158 172 M130 20 L190 20" stroke="currentColor" stroke-opacity="0.28" stroke-width="4" stroke-linecap="round"/>
      <rect x="128" y="128" width="54" height="10" rx="4" fill="currentColor" fill-opacity="0.25"/>
      <line x1="158" y1="22" x2="158" y2="54" stroke="#f59e0b" stroke-width="2.5"/>
      <!-- Pull bar -->
      <line x1="112" y1="54" x2="204" y2="54" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
      <!-- Seated lifter -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="158" cy="76" r="12" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M158 90 L156 128 L122 132 L120 170"/>
        <!-- Arms reaching up to bar -->
        <path d="M156 96 L124 78 L118 54"/>
        <path d="M158 96 L190 78 L198 54"/>
      </g>
      <!-- Downward pull arrows -->
      <path d="M98 56 L98 88" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="98,94 93,85 103,85" fill="#14b8a6"/>
      <path d="M218 56 L218 88" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="218,94 213,85 223,85" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Shoulders down • Pull elbows to pockets</text>
    </svg>`
  },
  {
    id: 'cable-row',
    label: 'Seated Row',
    category: 'Upper Body',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Seated Row diagram">
      <line x1="24" y1="168" x2="296" y2="168" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <!-- Cable anchor & bench -->
      <rect x="44" y="56" width="12" height="112" rx="4" fill="currentColor" fill-opacity="0.25"/>
      <rect x="148" y="132" width="76" height="10" rx="4" fill="currentColor" fill-opacity="0.25"/>
      <!-- Cable -->
      <line x1="56" y1="96" x2="156" y2="96" stroke="#f59e0b" stroke-width="3"/>
      <!-- Lifter -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="192" cy="64" r="13" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M192 78 L194 130 L132 136 L118 164"/>
        <!-- Pulled arm -->
        <path d="M190 88 L214 106 L158 96"/>
      </g>
      <!-- Pull arrow -->
      <path d="M120 82 L152 82" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="158,82 149,77 149,87" fill="#14b8a6"/>
      <text x="160" y="190" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Squeeze shoulder blades • Avoid shrugging</text>
    </svg>`
  },
  {
    id: 'rdl',
    label: 'Hip Hinge / RDL',
    category: 'Lower Body',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Romanian Deadlift diagram">
      <line x1="28" y1="172" x2="292" y2="172" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <!-- Ghost upright -->
      <path d="M104 46 M104 60 L104 114 L102 170" stroke="currentColor" stroke-opacity="0.22" stroke-width="4" stroke-dasharray="4 4" stroke-linecap="round"/>
      <!-- Hinged position -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="212" cy="76" r="13" fill="#14b8a6" fill-opacity="0.18"/>
        <!-- Flat hinged torso -->
        <path d="M200 84 L144 108"/>
        <!-- Slightly bent legs -->
        <path d="M144 108 L156 140 L152 170"/>
        <!-- Arms hanging vertically with dumbbells -->
        <path d="M190 88 L188 136"/>
      </g>
      <!-- Dumbbell -->
      <rect x="176" y="135" width="24" height="9" rx="4" fill="#f59e0b"/>
      <!-- Hinge arrow back -->
      <path d="M168 98 L138 98" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="132,98 141,93 141,103" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Push hips back • Neutral spine • Weights close</text>
    </svg>`
  },
  {
    id: 'step-up',
    label: 'Step-Up',
    category: 'Lower Body',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Controlled Step-Up diagram">
      <line x1="24" y1="172" x2="296" y2="172" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <!-- Step box -->
      <rect x="148" y="132" width="76" height="40" rx="5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-opacity="0.25" stroke-width="2"/>
      <!-- Lifter stepping up -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="170" cy="40" r="13" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M170 54 L168 100"/>
        <!-- Lead leg on box -->
        <path d="M168 100 L186 108 L184 132"/>
        <!-- Trail leg extending -->
        <path d="M168 100 L132 138 L120 170"/>
        <!-- Arms balanced -->
        <path d="M168 68 L188 86 M168 68 L148 88"/>
      </g>
      <!-- Upward arrow -->
      <path d="M236 122 L236 74" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="236,68 231,77 241,77" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Drive through top heel • Control the descent</text>
    </svg>`
  },
  {
    id: 'calf-raise',
    label: 'Calf Raise',
    category: 'Lower Body',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Calf Raise diagram">
      <line x1="28" y1="172" x2="292" y2="172" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <!-- Step edge -->
      <rect x="118" y="152" width="64" height="20" rx="3" fill="currentColor" fill-opacity="0.18"/>
      <!-- Figure on toes -->
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="158" cy="38" r="13" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M158 52 L158 102 L162 136 L172 152"/>
        <!-- Raised heel -->
        <path d="M158 136 L152 146" stroke="#f59e0b"/>
        <!-- Support hand lightly on rail -->
        <path d="M158 66 L196 76"/>
      </g>
      <line x1="200" y1="62" x2="200" y2="172" stroke="currentColor" stroke-opacity="0.25" stroke-width="4" stroke-linecap="round"/>
      <!-- Up/down arrow -->
      <path d="M122 128 L122 96" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="122,90 117,99 127,99" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Full pause at top • Slow 3-sec lower</text>
    </svg>`
  },
  {
    id: 'dead-bug',
    label: 'Dead Bug',
    category: 'Core',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dead Bug diagram">
      <line x1="24" y1="164" x2="296" y2="164" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <rect x="44" y="158" width="232" height="6" rx="3" fill="#0d9488" fill-opacity="0.25"/>
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="82" cy="144" r="12" fill="#14b8a6" fill-opacity="0.18"/>
        <!-- Flat back on floor -->
        <path d="M96 150 L180 150"/>
        <!-- Raised arm & opposite bent knee -->
        <path d="M114 148 L114 100"/>
        <path d="M180 150 L180 112 L212 112"/>
        <!-- Lowered opposite arm & leg -->
        <path d="M114 148 L64 134" stroke="#14b8a6"/>
        <path d="M180 150 L248 138" stroke="#14b8a6"/>
      </g>
      <!-- Lower back anchor indicator -->
      <circle cx="148" cy="152" r="9" fill="#f59e0b" fill-opacity="0.28" stroke="#f59e0b" stroke-width="2"/>
      <text x="160" y="190" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Lower back gently pressed to mat • Exhale</text>
    </svg>`
  },
  {
    id: 'pallof-press',
    label: 'Pallof Press',
    category: 'Core',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pallof Press diagram">
      <line x1="28" y1="172" x2="292" y2="172" stroke="currentColor" stroke-opacity="0.22" stroke-width="2"/>
      <rect x="52" y="38" width="8" height="134" rx="4" fill="currentColor" fill-opacity="0.25"/>
      <!-- Band/cable -->
      <line x1="60" y1="92" x2="218" y2="92" stroke="#f59e0b" stroke-width="3.5" stroke-dasharray="5 3"/>
      <g stroke="#0d9488" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="164" cy="46" r="13" fill="#14b8a6" fill-opacity="0.18"/>
        <path d="M164 60 L164 116 L150 170 M164 116 L180 170"/>
        <!-- Arms pressed straight out -->
        <path d="M164 78 L218 92"/>
      </g>
      <!-- Press arrow -->
      <path d="M182 108 L216 108" stroke="#14b8a6" stroke-width="2.5"/>
      <polygon points="222,108 213,103 213,113" fill="#14b8a6"/>
      <text x="160" y="191" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Resist torso twist • Press straight from chest</text>
    </svg>`
  },
  {
    id: 'generic-motion',
    label: 'General Rehab',
    category: 'General',
    svg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="General Exercise diagram">
      <circle cx="160" cy="96" r="56" fill="#0d9488" fill-opacity="0.12" stroke="#0d9488" stroke-opacity="0.3" stroke-width="2"/>
      <polyline points="92,102 128,102 146,64 170,132 190,88 204,102 228,102" fill="none" stroke="#0d9488" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="146" cy="48" r="5" fill="#f59e0b"/>
      <text x="160" y="180" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.65">Controlled tempo • Pain-free range of motion</text>
    </svg>`
  }
];

export function getDiagramSvg(diagramId) {
  const found = DIAGRAM_PRESETS.find(d => d.id === diagramId);
  return found ? found.svg : DIAGRAM_PRESETS[DIAGRAM_PRESETS.length - 1].svg;
}
