import React, { useId } from 'react';

interface ApparatusModelPreviewProps {
  id: string;
  /** 'card' inside catalog cards; 'held' when carried in the user's hand during drag. */
  size?: 'card' | 'held';
  className?: string;
}

/**
 * Detailed, studio-shaded 2.5D vector models of every laboratory apparatus piece.
 * Used both inside catalog slot cards and as the standalone free-floating model
 * held in the user's hand while dragging out of the catalog drawer.
 */
export const ApparatusModelPreview: React.FC<ApparatusModelPreviewProps> = ({
  id,
  size = 'card',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradKey = `${id}-${uid}`;
  const dim = size === 'held' ? 'w-28 h-28' : 'w-16 h-16';

  return (
    <svg
      viewBox="0 0 96 96"
      className={`${dim} select-none pointer-events-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`glass-${gradKey}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="28%" stopColor="#e0f2fe" stopOpacity="0.55" />
          <stop offset="72%" stopColor="#bae6fd" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={`metal-${gradKey}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="40%" stopColor="#f8fafc" />
          <stop offset="75%" stopColor="#64748b" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={`iron-${gradKey}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="50%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={`brass-${gradKey}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="45%" stopColor="#fef08a" />
          <stop offset="85%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id={`fluid-blue-${gradKey}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={`fluid-amber-${gradKey}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#d97706" stopOpacity="0.92" />
        </linearGradient>
      </defs>

      {renderEquipmentModel(id, gradKey)}
    </svg>
  );
};

function renderEquipmentModel(id: string, gradKey: string): React.ReactNode {
  switch (id) {
    case 'retort_stand':
      return (
        <g>
          {/* Cast-iron base plate with 3D bevel */}
          <ellipse cx="48" cy="84" rx="34" ry="5" fill="#0f172a" opacity="0.22" />
          <path
            d="M 16 78 L 80 78 L 84 84 L 12 84 Z"
            fill={`url(#iron-${gradKey})`}
            stroke="#0f172a"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="16" y="75" width="64" height="4" rx="1.5" fill="#334155" stroke="#0f172a" strokeWidth="1.2" />
          {/* Boss socket collar */}
          <rect x="27" y="68" width="12" height="8" rx="1.5" fill={`url(#brass-${gradKey})`} stroke="#451a03" strokeWidth="1.2" />
          {/* Stainless vertical support rod */}
          <rect x="30.5" y="10" width="5" height="60" rx="2" fill={`url(#metal-${gradKey})`} stroke="#334155" strokeWidth="1.1" />
          <line x1="32" y1="12" x2="32" y2="68" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
        </g>
      );

    case 'burette_clamp':
      return (
        <g>
          {/* Bosshead block & thumbscrew */}
          <rect x="12" y="37" width="18" height="22" rx="2.5" fill={`url(#iron-${gradKey})`} stroke="#0f172a" strokeWidth="1.4" />
          <rect x="6" y="45" width="7" height="6" rx="1.5" fill={`url(#brass-${gradKey})`} stroke="#451a03" strokeWidth="1.2" />
          <ellipse cx="6" cy="48" rx="2.5" ry="6" fill={`url(#brass-${gradKey})`} stroke="#451a03" strokeWidth="1.2" />
          {/* Horizontal extension shaft */}
          <rect x="30" y="45.5" width="32" height="5" fill={`url(#metal-${gradKey})`} stroke="#334155" strokeWidth="1.1" />
          {/* Dual vinyl-coated 3-prong jaws */}
          <path
            d="M 62 44 C 66 30, 84 30, 86 41"
            fill="none"
            stroke="#b91c1c"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M 62 52 C 66 66, 84 66, 86 55"
            fill="none"
            stroke="#dc2626"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="62" cy="48" r="5" fill={`url(#brass-${gradKey})`} stroke="#451a03" strokeWidth="1.2" />
        </g>
      );

    case 'burette':
      return (
        <g>
          {/* Top funnel rim */}
          <ellipse cx="48" cy="9" rx="7" ry="2.2" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.3" />
          {/* Volumetric glass column */}
          <rect x="42.5" y="9" width="11" height="56" rx="1.5" fill={`url(#glass-${gradKey})`} stroke="#1e293b" strokeWidth="1.4" />
          {/* Aqueous NaOH column & curved meniscus */}
          <rect x="44" y="21" width="8" height="43" fill={`url(#fluid-blue-${gradKey})`} />
          <path d="M 44 21 Q 48 23.5 52 21" fill="none" stroke="#0369a1" strokeWidth="1.5" />
          {/* Specular glass reflection & graduation ticks */}
          <line x1="45" y1="12" x2="45" y2="63" stroke="#ffffff" strokeWidth="1.4" opacity="0.85" />
          {[16, 22, 28, 34, 40, 46, 52, 58].map((y) => (
            <line
              key={y}
              x1="48"
              y1={y}
              x2={y % 12 === 4 ? '53' : '51'}
              y2={y}
              stroke="#0f172a"
              strokeWidth="1.1"
            />
          ))}
          {/* PTFE Stopcock valve assembly */}
          <rect x="40" y="65" width="16" height="7" rx="2" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.2" />
          <rect x="33" y="66" width="8" height="5" rx="1.5" fill="#ea580c" stroke="#9a3412" strokeWidth="1.1" />
          <rect x="55" y="64" width="6" height="9" rx="2" fill="#d94813" stroke="#7c2d12" strokeWidth="1.1" />
          {/* Capillary jet tip & hanging droplet */}
          <path d="M 45.5 72 L 50.5 72 L 49 84 L 47 84 Z" fill={`url(#glass-${gradKey})`} stroke="#1e293b" strokeWidth="1.2" />
          <circle cx="48" cy="88" r="2.6" fill="#38bdf8" stroke="#0284c7" strokeWidth="0.9" />
        </g>
      );

    case 'erlenmeyer':
      return (
        <g>
          {/* Magnetic stir plate console base */}
          <rect x="18" y="74" width="60" height="12" rx="3" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
          <rect x="22" y="71.5" width="52" height="3.5" rx="1.5" fill="#475569" stroke="#1e293b" strokeWidth="1.1" />
          <circle cx="30" cy="80" r="3" fill="#d94813" />
          <circle cx="64" cy="80" r="3" fill="#0f172a" />
          {/* Conical 250 mL Erlenmeyer flask */}
          <path
            d="M 41 16 L 55 16 L 55 30 L 74 67 C 75.5 70 73.5 72 70 72 L 26 72 C 22.5 72 20.5 70 22 67 L 41 30 Z"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Analyte solution with phenolphthalein rose-pink swirl & PTFE stir bar */}
          <path
            d="M 31 53 L 65 53 L 72 67 C 73 69.5 71.5 70.5 69 70.5 L 27 70.5 C 24.5 70.5 23 69.5 24 67 Z"
            fill="#f472b6"
            fillOpacity="0.55"
          />
          <ellipse cx="48" cy="53" rx="17" ry="2.6" fill="#f9a8d4" fillOpacity="0.7" />
          <rect x="42" y="66.5" width="12" height="3.2" rx="1.6" fill="#ffffff" stroke="#475569" strokeWidth="1" />
          {/* Rolled neck lip & glass highlight */}
          <ellipse cx="48" cy="16" rx="8.5" ry="2.2" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.4" />
          <path d="M 43 20 L 43 30 L 28 63" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        </g>
      );

    case 'ph_electrode':
      return (
        <g>
          {/* BNC coaxial lead arch */}
          <path d="M 48 16 C 48 6, 74 6, 78 24" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
          {/* Electrode epoxy cap & body */}
          <rect x="41" y="16" width="14" height="10" rx="2" fill="#0f172a" stroke="#0f172a" strokeWidth="1.2" />
          <rect x="43" y="26" width="10" height="44" rx="1.5" fill={`url(#iron-${gradKey})`} stroke="#0f172a" strokeWidth="1.3" />
          {/* Internal Ag/AgCl reference junction window */}
          <rect x="45" y="42" width="6" height="22" rx="1" fill="#e0f2fe" opacity="0.8" />
          <line x1="48" y1="28" x2="48" y2="66" stroke="#94a3b8" strokeWidth="1.2" />
          {/* Sensing hydrated glass membrane bulb */}
          <circle cx="48" cy="76" r="7" fill="#38bdf8" fillOpacity="0.88" stroke="#0284c7" strokeWidth="1.5" />
          <circle cx="45.5" cy="73.5" r="2.2" fill="#ffffff" opacity="0.85" />
        </g>
      );

    case 'ph_meter':
      return (
        <g>
          {/* Benchtop meter polymer chassis */}
          <rect x="18" y="14" width="60" height="68" rx="6" fill="#e5e0d3" stroke="#1e293b" strokeWidth="1.6" />
          <rect x="22" y="18" width="52" height="60" rx="4" fill="#f5f2e9" stroke="#cdc7b5" strokeWidth="1.2" />
          {/* Backlit LCD screen */}
          <rect x="26" y="23" width="44" height="28" rx="3" fill="#d9f99d" stroke="#1e293b" strokeWidth="1.4" />
          <text x="48" y="42" textAnchor="middle" fontSize="14" fontFamily="monospace" fontWeight="bold" fill="#14532d">
            7.00
          </text>
          <text x="64" y="31" textAnchor="end" fontSize="6" fontFamily="monospace" fontWeight="bold" fill="#166534">
            pH
          </text>
          {/* Tactile calibration buttons */}
          <circle cx="34" cy="64" r="5" fill="#1e293b" />
          <circle cx="48" cy="64" r="5" fill="#d94813" />
          <circle cx="62" cy="64" r="5" fill="#1e293b" />
        </g>
      );

    case 'tube_rack':
      return (
        <g>
          {/* Hardwood rack pillars & top/bottom rails */}
          <rect x="12" y="26" width="4" height="54" rx="1" fill="#a16207" stroke="#451a03" strokeWidth="1.2" />
          <rect x="80" y="26" width="4" height="54" rx="1" fill="#a16207" stroke="#451a03" strokeWidth="1.2" />
          <rect x="10" y="42" width="76" height="6" rx="1.5" fill="#ca8a04" stroke="#451a03" strokeWidth="1.3" />
          {/* 4 Borosilicate test tubes with distinct salt precipitates */}
          {[
            { x: 20, color: '#f8fafc' },
            { x: 35, color: '#fde047' },
            { x: 50, color: '#38bdf8' },
            { x: 65, color: '#f87171' },
          ].map((tube) => (
            <g key={tube.x}>
              <rect
                x={tube.x}
                y="18"
                width="11"
                height="56"
                rx="5.5"
                fill={`url(#glass-${gradKey})`}
                stroke="#1e293b"
                strokeWidth="1.3"
              />
              <path
                d={`M ${tube.x + 1.5} 48 L ${tube.x + 9.5} 48 L ${tube.x + 9.5} 68 A 4 4 0 0 1 ${tube.x + 1.5} 68 Z`}
                fill={tube.color}
                fillOpacity="0.88"
              />
              <ellipse cx={tube.x + 5.5} cy="18" rx="6.2" ry="1.6" fill="#ffffff" stroke="#1e293b" strokeWidth="1.1" />
              <line x1={tube.x + 3} y1="22" x2={tube.x + 3} y2="66" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
            </g>
          ))}
          <rect x="8" y="74" width="80" height="8" rx="2" fill="#b45309" stroke="#451a03" strokeWidth="1.4" />
        </g>
      );

    case 'watch_glass':
      return (
        <g>
          <ellipse cx="48" cy="66" rx="34" ry="7" fill="#0f172a" opacity="0.18" />
          {/* Concave borosilicate watch glass dish */}
          <path
            d="M 12 52 Q 48 76 84 52 Q 48 62 12 52 Z"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.5"
          />
          <ellipse cx="48" cy="52" rx="36" ry="9" fill="#e0f2fe" fillOpacity="0.45" stroke="#1e293b" strokeWidth="1.4" />
          {/* Crystalline salt mound & HCl drop */}
          <polygon points="36,54 46,42 56,54" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.1" />
          <polygon points="46,55 54,45 62,55" fill="#0284c7" stroke="#075985" strokeWidth="1.1" />
          <ellipse cx="32" cy="53" rx="6" ry="2.2" fill="#bae6fd" />
        </g>
      );

    case 'bunsen_burner':
      return (
        <g>
          {/* Cast base & gas inlet spigot */}
          <ellipse cx="48" cy="83" rx="24" ry="5" fill={`url(#iron-${gradKey})`} stroke="#0f172a" strokeWidth="1.4" />
          <path d="M 32 82 L 38 72 L 58 72 L 64 82 Z" fill={`url(#iron-${gradKey})`} stroke="#0f172a" strokeWidth="1.3" />
          <rect x="20" y="68" width="16" height="5" rx="2" fill={`url(#brass-${gradKey})`} stroke="#451a03" strokeWidth="1.1" />
          {/* Brass barrel & rotating air collar */}
          <rect x="43" y="34" width="10" height="38" rx="1" fill={`url(#metal-${gradKey})`} stroke="#1e293b" strokeWidth="1.3" />
          <rect x="41" y="61" width="14" height="10" rx="1.5" fill={`url(#brass-${gradKey})`} stroke="#451a03" strokeWidth="1.3" />
          <rect x="45.5" y="63.5" width="5" height="5" rx="1" fill="#0f172a" />
          {/* Roaring double-cone blue Bunsen flame */}
          <path
            d="M 48 6 C 59 17, 57 30, 48 34 C 39 30, 37 17, 48 6 Z"
            fill="#38bdf8"
            fillOpacity="0.55"
            stroke="#0284c7"
            strokeWidth="1.3"
          />
          <path d="M 48 17 C 53 23, 52 31, 48 34 C 44 31, 43 23, 48 17 Z" fill="#67e8f9" />
        </g>
      );

    case 'nichrome_wand':
      return (
        <g>
          {/* Insulated grip handle */}
          <path
            d="M 14 78 L 42 50"
            stroke="#1e293b"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 15 77 L 41 51"
            stroke="#d94813"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Platinum-nichrome alloy wire shaft */}
          <line x1="42" y1="50" x2="71" y2="21" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
          {/* Terminal flame loop with glowing salt bead */}
          <circle cx="76" cy="16" r="7" fill="none" stroke="#e2e8f0" strokeWidth="2.6" />
          <circle cx="76" cy="16" r="4.5" fill="#10b981" stroke="#047857" strokeWidth="1" />
        </g>
      );

    case 'reagent_dropper':
      return (
        <g>
          {/* Silicone orange squeeze bulb */}
          <ellipse cx="48" cy="21" rx="11" ry="13" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.5" />
          <ellipse cx="44" cy="17" rx="3.5" ry="5" fill="#fdba74" opacity="0.65" />
          <rect x="41" y="31" width="14" height="5" rx="1.5" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.2" />
          {/* Tapered borosilicate capillary pipette */}
          <path
            d="M 43 36 L 53 36 L 50 74 L 46 74 Z"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.4"
          />
          <path d="M 44.5 48 L 51.5 48 L 49.5 72 L 46.5 72 Z" fill={`url(#fluid-blue-${gradKey})`} />
          <line x1="45" y1="38" x2="46.8" y2="71" stroke="#ffffff" strokeWidth="1.3" opacity="0.85" />
          {/* Falling reagent drop */}
          <path d="M 48 78 C 51 82, 51 86, 48 86 C 45 86, 45 82, 48 78 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1" />
        </g>
      );

    case 'tripod_gauze':
      return (
        <g>
          {/* Ceramic center wire gauze mat */}
          <ellipse cx="48" cy="24" rx="28" ry="6" fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" />
          <ellipse cx="48" cy="24" rx="17" ry="3.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          {/* Cast iron tripod ring */}
          <ellipse cx="48" cy="27" rx="26" ry="5.5" fill="none" stroke="#1e293b" strokeWidth="3.5" />
          {/* Three splayed stainless steel legs */}
          <line x1="25" y1="28" x2="15" y2="82" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="71" y1="28" x2="81" y2="82" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="48" y1="32" x2="48" y2="84" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );

    case 'dissolution_beaker':
      return (
        <g>
          {/* 250 mL graduated borosilicate beaker */}
          <path
            d="M 22 18 L 25 18 L 25 76 C 25 80 28 82 32 82 L 64 82 C 68 82 71 80 71 76 L 71 18 L 74 18"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Rich copper sulfate mother liquor & nucleated triclinic crystals */}
          <path
            d="M 26.5 40 L 69.5 40 L 69.5 76 C 69.5 79 67 80.5 64 80.5 L 32 80.5 C 29 80.5 26.5 79 26.5 76 Z"
            fill={`url(#fluid-blue-${gradKey})`}
          />
          <ellipse cx="48" cy="40" rx="21.5" ry="3.5" fill="#38bdf8" />
          <polygon points="35,79 42,69 49,79" fill="#0369a1" stroke="#e0f2fe" strokeWidth="0.8" />
          <polygon points="46,79 54,67 61,79" fill="#075985" stroke="#e0f2fe" strokeWidth="0.8" />
          {/* Top rim & graduation markings */}
          <ellipse cx="48" cy="18" rx="24" ry="3.5" fill="#f8fafc" fillOpacity="0.6" stroke="#1e293b" strokeWidth="1.4" />
          {[32, 44, 56, 68].map((y) => (
            <line key={y} x1="56" y1={y} x2="65" y2={y} stroke="#ffffff" strokeWidth="1.3" opacity="0.85" />
          ))}
          <line x1="29" y1="22" x2="29" y2="76" stroke="#ffffff" strokeWidth="2" opacity="0.8" />
        </g>
      );

    case 'ice_bath':
      return (
        <g>
          {/* Insulated cooling basin */}
          <path
            d="M 14 38 L 82 38 L 75 74 C 74 78 70 80 65 80 L 31 80 C 26 80 22 78 21 74 Z"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.6"
          />
          <path
            d="M 18 48 L 78 48 L 73 73 C 72 76 69 78 65 78 L 31 78 C 27 78 24 76 23 73 Z"
            fill="#bae6fd"
            fillOpacity="0.8"
          />
          {/* Floating translucent crushed ice cubes */}
          <rect x="25" y="45" width="12" height="10" rx="2" transform="rotate(-12 31 50)" fill="#ffffff" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="43" y="43" width="13" height="11" rx="2" transform="rotate(8 49 48)" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.2" />
          <rect x="59" y="46" width="11" height="10" rx="2" transform="rotate(-6 64 51)" fill="#ffffff" stroke="#38bdf8" strokeWidth="1.2" />
          <ellipse cx="48" cy="38" rx="34" ry="4.5" fill="#e0f2fe" fillOpacity="0.5" stroke="#1e293b" strokeWidth="1.4" />
        </g>
      );

    case 'buchner_funnel':
      return (
        <g>
          {/* Glazed white porcelain Büchner funnel top */}
          <rect x="30" y="12" width="36" height="14" rx="2" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.5" />
          <polygon points="30,26 66,26 53,38 43,38" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
          {/* Rubber vacuum bung collar */}
          <rect x="40" y="37" width="16" height="7" rx="1.5" fill="#1e293b" />
          {/* Heavy-wall vacuum filter flask & sidearm barb */}
          <path
            d="M 42 44 L 54 44 L 54 52 L 72 79 C 73.5 82 71.5 84 68 84 L 28 84 C 24.5 84 22.5 82 24 79 L 42 52 Z"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.6"
          />
          <path d="M 54 49 L 70 49 L 78 58" fill="none" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
          <path
            d="M 29 72 L 67 72 L 71 80 C 71.5 81.5 70 82.5 68 82.5 L 28 82.5 C 26 82.5 24.5 81.5 25 80 Z"
            fill={`url(#fluid-blue-${gradKey})`}
          />
        </g>
      );

    case 'analytical_balance':
      return (
        <g>
          {/* Transparent glass draft-shield chamber */}
          <rect x="22" y="16" width="52" height="38" rx="2" fill={`url(#glass-${gradKey})`} stroke="#475569" strokeWidth="1.3" />
          {/* Stainless weighing pan & blue crystal crop */}
          <rect x="32" y="45" width="32" height="3" rx="1" fill={`url(#metal-${gradKey})`} stroke="#1e293b" strokeWidth="1.1" />
          <rect x="46" y="48" width="4" height="6" fill="#475569" />
          <polygon points="40,45 48,36 56,45" fill="#0284c7" stroke="#e0f2fe" strokeWidth="0.9" />
          {/* Aluminum balance base & LCD weight readout */}
          <path d="M 16 54 L 80 54 L 84 80 L 12 80 Z" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.5" />
          <rect x="24" y="61" width="34" height="12" rx="2" fill="#0f172a" stroke="#334155" strokeWidth="1.2" />
          <text x="54" y="70" textAnchor="end" fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill="#38bdf8">
            4.82 g
          </text>
          <circle cx="68" cy="67" r="3.5" fill="#d94813" />
        </g>
      );

    case 'heating_mantle':
      return (
        <g>
          {/* Spun aluminum mantle bowl with glowing nichrome well */}
          <path
            d="M 16 40 L 80 40 L 74 78 C 73 81 70 83 66 83 L 30 83 C 26 83 23 81 22 78 Z"
            fill="#d6d3d1"
            stroke="#1e293b"
            strokeWidth="1.6"
          />
          <path d="M 24 40 A 24 18 0 0 0 72 40 Z" fill="#ea580c" fillOpacity="0.85" stroke="#7c2d12" strokeWidth="1.4" />
          {/* Front control panel & rotary power dial */}
          <rect x="28" y="57" width="40" height="18" rx="2.5" fill="#1e293b" />
          <circle cx="40" cy="66" r="3" fill="#22c55e" />
          <circle cx="56" cy="66" r="5.5" fill="#f8fafc" stroke="#d94813" strokeWidth="2" />
          <line x1="56" y1="66" x2="60" y2="62" stroke="#d94813" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'boiling_flask':
      return (
        <g>
          {/* 24/40 Ground glass joint & blue Keck clip */}
          <rect x="41" y="12" width="14" height="8" rx="1.5" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
          <rect x="39" y="18" width="18" height="4" rx="1.5" fill="#1d4ed8" />
          <rect x="42" y="20" width="12" height="14" fill={`url(#glass-${gradKey})`} stroke="#1e293b" strokeWidth="1.4" />
          {/* 250 mL Round-bottom boiling pot */}
          <circle cx="48" cy="56" r="24" fill={`url(#glass-${gradKey})`} stroke="#1e293b" strokeWidth="1.6" />
          {/* Binary liquid charge & boiling chips */}
          <path d="M 25 58 A 23 23 0 0 0 71 58 Z" fill={`url(#fluid-amber-${gradKey})`} />
          <ellipse cx="48" cy="58" rx="22.5" ry="3.5" fill="#fbbf24" />
          <circle cx="43" cy="73" r="2" fill="#f8fafc" />
          <circle cx="52" cy="74" r="1.8" fill="#f8fafc" />
          <path d="M 31 44 A 20 20 0 0 0 31 68" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
        </g>
      );

    case 'column_assembly':
      return (
        <g>
          {/* Top & bottom 24/40 ground joints */}
          <rect x="40" y="10" width="16" height="7" rx="1.5" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
          <rect x="41" y="77" width="14" height="8" rx="1.5" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
          <rect x="39" y="74" width="18" height="3.5" rx="1.5" fill="#1d4ed8" />
          {/* Vigreux fractionating column body with internal glass indentations */}
          <rect x="41" y="17" width="14" height="58" fill={`url(#glass-${gradKey})`} stroke="#1e293b" strokeWidth="1.5" />
          {[25, 35, 45, 55, 65].map((y) => (
            <g key={y}>
              <line x1="41.5" y1={y} x2="47" y2={y + 4} stroke="#0284c7" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="54.5" y1={y} x2="49" y2={y + 4} stroke="#0284c7" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
          <line x1="43.5" y1="19" x2="43.5" y2="73" stroke="#ffffff" strokeWidth="1.5" opacity="0.85" />
        </g>
      );

    case 'still_head_thermometer':
      return (
        <g>
          {/* Still head vertical tee & angled vapor takeoff sidearm */}
          <path
            d="M 38 28 L 50 28 L 50 46 L 78 64 L 73 72 L 50 57 L 50 82 L 38 82 Z"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Thermometer adapter cap & alcohol/mercury capillary stem */}
          <rect x="39" y="21" width="10" height="7" rx="1.5" fill="#1d4ed8" stroke="#1e293b" strokeWidth="1.2" />
          <rect x="42" y="8" width="4" height="54" rx="2" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.1" />
          <line x1="44" y1="30" x2="44" y2="62" stroke="#dc2626" strokeWidth="2.2" />
          <circle cx="44" cy="64" r="3.8" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
        </g>
      );

    case 'liebig_condenser':
      return (
        <g transform="rotate(24 48 48)">
          {/* Inner vapor tube */}
          <rect x="10" y="44" width="76" height="8" rx="1.5" fill={`url(#glass-${gradKey})`} stroke="#1e293b" strokeWidth="1.3" />
          {/* Counter-current outer water cooling jacket */}
          <rect x="22" y="38" width="52" height="20" rx="3" fill={`url(#fluid-blue-${gradKey})`} stroke="#1e293b" strokeWidth="1.5" />
          <line x1="24" y1="41" x2="72" y2="41" stroke="#ffffff" strokeWidth="1.6" opacity="0.8" />
          {/* Lower inlet & upper outlet hose barbs with blue vinyl hoses */}
          <path d="M 66 58 L 66 72 C 66 78, 72 82, 78 84" fill="none" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M 30 38 L 30 24 C 30 18, 24 14, 18 12" fill="none" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );

    case 'receiver_manifold':
      return (
        <g>
          {/* Cow 3-way distribution adapter */}
          <path
            d="M 43 12 L 53 12 L 53 28 L 74 44 L 68 50 L 52 38 L 52 52 L 44 52 L 44 38 L 28 50 L 22 44 L 43 28 Z"
            fill={`url(#glass-${gradKey})`}
            stroke="#1e293b"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Three receiving cut flasks (Forerun, Heart, Tail) */}
          {[
            { cx: 22, cy: 68, color: '#f59e0b' },
            { cx: 48, cy: 72, color: '#10b981' },
            { cx: 74, cy: 68, color: '#0284c7' },
          ].map((cut) => (
            <g key={cut.cx}>
              <path
                d={`M ${cut.cx - 4} ${cut.cy - 14} L ${cut.cx + 4} ${cut.cy - 14} L ${cut.cx + 11} ${cut.cy + 10} L ${cut.cx - 11} ${cut.cy + 10} Z`}
                fill={`url(#glass-${gradKey})`}
                stroke="#1e293b"
                strokeWidth="1.3"
              />
              <path
                d={`M ${cut.cx - 8} ${cut.cy + 2} L ${cut.cx + 8} ${cut.cy + 2} L ${cut.cx + 10} ${cut.cy + 9} L ${cut.cx - 10} ${cut.cy + 9} Z`}
                fill={cut.color}
                fillOpacity="0.8"
              />
            </g>
          ))}
        </g>
      );

    default:
      return (
        <g>
          <rect x="24" y="20" width="48" height="56" rx="4" fill={`url(#glass-${gradKey})`} stroke="#1e293b" strokeWidth="1.5" />
        </g>
      );
  }
}
