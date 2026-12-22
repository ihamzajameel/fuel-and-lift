// "Blow-dry straight" in three illustrated steps. Drawn on a light panel in both themes so dark hair stays readable.
const C = {
  bg: '#e9eef4',
  skin: '#e3b591',
  skinShade: '#cf9c76',
  line: '#8a5f43',
  hair: '#3b2416',
  side: '#54382a',
  strand: '#7a5238',
  ink: '#1e2733',
  tool: '#2b3543',
  toolLight: '#4b5a6e',
  warm: '#ea6a12',
  cold: '#1c7ed6',
};

/** Side profile facing right. The fringe is drawn per step, on top of this. */
function Head() {
  return (
    <g>
      {/* neck, face */}
      <path
        d="M150 132 C160 139 164 148 165 158 C165 163 164 166 166 169 L180 190 C182 194 180 197 175 198 L171 199 C172 202 175 204 175 207 C175 209 173 210 171 211 C174 213 174 216 171 218 C170 221 172 223 172 228 C172 237 164 243 154 243 C144 243 135 239 128 234 C129 250 132 264 136 282 L72 282 C75 262 74 244 70 226 L70 150 Z"
        fill={C.skin}
      />
      <path d="M128 234 C118 228 111 220 107 210 C110 228 116 240 130 250 C129 244 128 239 128 234 Z" fill={C.skinShade} opacity=".7" />
      {/* eye, brow, mouth */}
      <path d="M148 157 C153 153 159 153 163 155" fill="none" stroke={C.hair} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M152 168 C155 165 160 165 163 168" fill="none" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M162 211 C166 212 169 211 171 211" fill="none" stroke={C.line} strokeWidth="2" strokeLinecap="round" />
      {/* short sides and back */}
      <path
        d="M151 134 C146 146 143 156 142 168 L137 192 C134 190 132 184 131 176 C127 168 116 166 112 175 C109 184 112 196 108 206 C102 220 88 228 70 228 C56 204 52 160 74 130 C98 104 138 110 151 134 Z"
        fill={C.side}
      />
      {/* ear */}
      <path d="M113 178 C113 168 128 166 130 178 C131 188 126 200 119 201 C113 201 113 188 113 178 Z" fill={C.skin} stroke={C.skinShade} strokeWidth="1.6" />
      <path d="M118 180 C120 175 126 176 126 182 C125 187 122 189 121 193" fill="none" stroke={C.skinShade} strokeWidth="1.8" strokeLinecap="round" />
      {/* longer top, swept across */}
      <path d="M153 136 C158 112 142 90 112 87 C80 84 54 104 51 138 C50 150 53 160 58 167 C78 146 112 134 153 136 Z" fill={C.hair} />
      <path d="M60 150 C76 124 106 112 144 118 M58 138 C72 112 102 98 136 104 M68 120 C82 104 102 96 120 95" fill="none" stroke={C.strand} strokeWidth="2" strokeLinecap="round" opacity=".75" />
    </g>
  );
}

/** Small round brush seen from its end: bristles all around, handle coming forward. */
function Brush({ x, y, turn = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(.8)`}>
      <g transform={`rotate(${turn})`} stroke={C.ink} strokeWidth="1.7" strokeLinecap="round">
        {Array.from({ length: 30 }, (_, i) => {
          const a = (i * Math.PI) / 15;
          return <line key={i} x1={Math.cos(a) * 14} y1={Math.sin(a) * 14} x2={Math.cos(a) * 24} y2={Math.sin(a) * 24} />;
        })}
      </g>
      <circle r="16.5" fill="#14181f" />
      <circle r="11.5" fill={C.tool} />
      <path d="M-5.5 6 L6 -5.5 L51 41 C55 46 48 54 42 50 Z" fill="#14181f" />
      <path d="M4 3 L41 41" stroke={C.toolLight} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

/** Hair dryer. Its nozzle tip sits at (x, y) and points 45° down toward the tips. */
function Dryer({ x, y, cool }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(45) scale(.92)`}>
      <path d="M-70 -14 L-66 -62 C-65 -70 -46 -70 -46 -62 L-46 -14 Z" fill={C.tool} />
      <rect x="-61" y="-50" width="9" height="13" rx="3" fill={cool ? '#4dabf7' : C.toolLight} />
      <path d="M-88 -19 C-96 -12 -96 12 -88 19 L-40 17 L-30 12 L-30 -12 L-40 -17 Z" fill={C.tool} strokeLinejoin="round" />
      <path d="M-86 -9 V9 M-80 -11 V11 M-74 -11 V11" stroke={C.toolLight} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M-32 -12 L-8 -7 L0 -9 L0 9 L-8 7 L-32 12 Z" fill="#14181f" />
    </g>
  );
}

function Arrow({ d, color, w = 4, id }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" markerEnd={`url(#${id})`} />;
}

const Marker = ({ id, color }) => (
  <marker id={id} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto-start-reverse">
    <path d="M1 1 L9 5 L1 9 Z" fill={color} stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
  </marker>
);

function Label({ x, y, lines, color = C.ink, anchor = 'start', to }) {
  return (
    <g>
      {to && <path d={to} stroke={C.ink} strokeWidth="1.4" opacity=".5" fill="none" />}
      <text x={x} y={y} fontSize="14.5" fontWeight="650" fill={color} textAnchor={anchor}>
        {lines.map((t, i) => (
          <tspan key={t} x={x} dy={i ? 17 : 0}>
            {t}
          </tspan>
        ))}
      </text>
    </g>
  );
}

const Strands = ({ d }) => <path d={d} fill="none" stroke={C.strand} strokeWidth="1.9" strokeLinecap="round" opacity=".85" />;

function Panel({ label, top = -38, children }) {
  return (
    <svg viewBox={`30 ${top} 320 ${252 - top}`} role="img" aria-label={label} className="block w-full rounded-xl" style={{ background: C.bg }}>
      {children}
    </svg>
  );
}

function StepBrush() {
  return (
    <Panel top={30} label="Side view: a small round brush sits under the middle of the front fringe, with the wavy hair resting on top of it.">
      <Head />
      <Brush x={190} y={128} />
      {/* fringe: over the brush, ends still wavy */}
      <path
        d="M112 88 C138 74 172 79 197 91 C211 98 215 109 223 112 C231 115 236 107 245 109 C241 114 240 121 231 123 C237 126 238 133 246 136 C236 142 222 137 215 126 C209 116 199 110 187 110 C171 109 160 120 152 138 C140 128 120 106 112 88 Z"
        fill={C.hair}
      />
      <Strands d="M126 92 C150 83 178 87 199 98 C213 106 217 119 233 118 M138 104 C156 93 178 93 196 101 C209 108 215 124 234 133 M130 88 C154 79 182 83 202 95" />
      <Label x={236} y={62} lines={['Hair rests', 'on top']} to="M232 68 L206 88" />
      <Label x={236} y={206} lines={['Brush under', 'mid-lengths']} to="M233 198 L196 152" />
    </Panel>
  );
}

function StepAir() {
  return (
    <Panel label="Side view: the dryer is above the brush with its nozzle angled 45 degrees down. Warm air flows from root to tip while the brush pulls the ends straight.">
      <defs>
        <Marker id="hair-warm" color={C.warm} />
        <Marker id="hair-pull" color={C.ink} />
      </defs>
      <Head />
      <Brush x={195} y={147} />
      <path d="M112 88 C142 75 180 86 204 109 C221 126 229 147 232 173 C226 174 220 173 215 170 C214 153 207 138 195 130 C181 121 164 122 152 138 C140 128 120 106 112 88 Z" fill={C.hair} />
      <Strands d="M126 93 C154 84 184 96 204 116 C219 132 225 151 227 169 M138 105 C160 95 184 104 200 121 C212 134 219 150 221 168 M130 88 C158 80 188 91 208 113" />
      <Dryer x={180} y={68} />
      <Arrow id="hair-warm" color={C.warm} d="M193 77 C204 83 213 91 220 100" />
      <Arrow id="hair-warm" color={C.warm} d="M229 111 C235 120 240 130 243 141" />
      <Arrow id="hair-warm" color={C.warm} d="M247 153 C249 162 250 171 250 181" />
      <Arrow id="hair-pull" color={C.ink} w={3} d="M202 184 C207 195 215 203 226 208" />
      <Label x={224} y={14} lines={['Nozzle', '45° down']} to="M220 20 L188 58" />
      <Label x={256} y={106} lines={['Warm air,', 'root to tip']} color="#b84a04" />
      <Label x={238} y={214} lines={['Brush pulls', 'ends straight']} />
    </Panel>
  );
}

function StepCool() {
  return (
    <Panel label="Side view: the brush twists slightly inward at the hair tips while cold air from the dryer sets the straightened ends so they don't flip outward.">
      <defs>
        <Marker id="hair-cold" color={C.cold} />
        <Marker id="hair-twist" color={C.ink} />
      </defs>
      <Head />
      <Brush x={203} y={164} turn={8} />
      <path d="M112 88 C142 75 183 85 208 109 C227 128 236 150 231 171 C227 184 217 191 203 191 C210 184 215 177 216 167 C217 151 208 137 195 129 C181 120 164 122 152 138 C140 128 120 106 112 88 Z" fill={C.hair} />
      <Strands d="M126 93 C154 84 187 95 208 117 C223 133 230 152 226 169 C223 179 217 185 211 187 M138 105 C160 95 186 103 203 120 C216 134 223 151 221 167 M130 88 C158 80 191 90 213 114" />
      <Dryer x={180} y={68} cool />
      <Arrow id="hair-cold" color={C.cold} d="M193 77 C204 83 213 91 221 100" />
      <Arrow id="hair-cold" color={C.cold} d="M231 111 C238 120 243 130 246 141" />
      <Arrow id="hair-cold" color={C.cold} d="M249 153 C250 163 249 173 246 183" />
      <Arrow id="hair-twist" color={C.ink} w={3} d="M224 214 C209 219 193 212 185 196" />
      <Label x={224} y={14} lines={['Cool Shot', 'button on']} to="M220 14 L196 6" />
      <Label x={258} y={106} lines={['Cold air,', '20 seconds']} color="#1561ab" />
      <Label x={256} y={214} lines={['Twist in', 'at the tips']} />
    </Panel>
  );
}

const STEPS = [
  { title: 'Brush placement', text: 'Slide the round brush under the mid-lengths of your fringe so the hair rests on top.', Art: StepBrush },
  { title: 'Downward airflow', text: 'Nozzle above the brush, 45° down. Follow the brush from root to tip as it pulls the wavy ends straight.', Art: StepAir },
  { title: 'Cool Shot lock', text: "Twist the brush slightly inward at the tips and hold Cool Shot for 20 s, so the ends don't flip out.", Art: StepCool },
];

export default function BlowDryGuide() {
  return (
    <ol className="space-y-5">
      {STEPS.map(({ title, text, Art }, i) => (
        <li key={title}>
          <Art />
          <p className="mt-2.5 font-semibold">
            <span className="text-muted">Step {i + 1}</span> {title}
          </p>
          <p className="mt-0.5 text-sm leading-snug text-muted">{text}</p>
        </li>
      ))}
    </ol>
  );
}
