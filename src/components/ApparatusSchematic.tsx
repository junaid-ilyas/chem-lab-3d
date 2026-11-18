import React from 'react';
import { ExperimentType } from '../types/lab';

interface ApparatusSchematicProps {
  experiment: ExperimentType;
  className?: string;
}

export const ApparatusSchematic: React.FC<ApparatusSchematicProps> = ({
  experiment,
  className = 'w-full h-44',
}) => {
  if (experiment === 'titration') {
    return (
      <svg
        viewBox="0 0 320 176"
        className={className}
        role="img"
        aria-label="Titration burette stand and pH curve schematic"
      >
        {/* Stand base and vertical rod */}
        <rect x="42" y="148" width="64" height="6" rx="2" fill="#e4decb" stroke="#646055" strokeWidth="1.4" />
        <line x1="56" y1="22" x2="56" y2="148" stroke="#646055" strokeWidth="2.5" />
        <line x1="56" y1="48" x2="80" y2="48" stroke="#646055" strokeWidth="2" />

        {/* Burette column & meniscus */}
        <rect x="76" y="22" width="10" height="72" rx="1.5" fill="#fdfcf9" stroke="#141416" strokeWidth="1.4" />
        <rect x="77.5" y="42" width="7" height="50" fill="#dbeafe" />
        <line x1="76" y1="98" x2="86" y2="98" stroke="#d94813" strokeWidth="2" />
        <polygon points="81,100 79,107 83,107" fill="#d94813" />
        <circle cx="81" cy="113" r="2.2" fill="#d97706" />

        {/* Conical Erlenmeyer flask with faint phenolphthalein rose-amber tint */}
        <path
          d="M 76 116 L 86 116 L 97 142 C 98 145 96 147 93 147 L 69 147 C 66 147 64 145 65 142 Z"
          fill="#fdfcf9"
          stroke="#141416"
          strokeWidth="1.5"
        />
        <path d="M 69 135 L 93 135 L 96 143 C 96.5 145 95 146 93 146 L 69 146 C 67 146 65.5 145 66 143 Z" fill="#fed7aa" />

        {/* Paired mini pH equilibrium card */}
        <rect x="136" y="34" width="144" height="96" rx="6" fill="#fdfcf9" stroke="#cdc7b5" strokeWidth="1.4" />
        <line x1="154" y1="112" x2="264" y2="112" stroke="#cdc7b5" strokeWidth="1.2" />
        <line x1="154" y1="50" x2="154" y2="112" stroke="#cdc7b5" strokeWidth="1.2" />
        <path
          d="M 156 104 C 194 103, 206 96, 212 78 C 218 60, 232 54, 262 53"
          fill="none"
          stroke="#d94813"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="212" cy="78" r="3.8" fill="#141416" />
      </svg>
    );
  }

  if (experiment === 'salt') {
    return (
      <svg
        viewBox="0 0 320 176"
        className={className}
        role="img"
        aria-label="Four test-tube qualitative rack and flame emission spectroscopy strip"
      >
        {/* 4-tube rack base */}
        <rect x="44" y="138" width="110" height="8" rx="2" fill="#e4decb" stroke="#646055" strokeWidth="1.4" />
        <rect x="48" y="88" width="102" height="5" rx="1.5" fill="#e4decb" stroke="#646055" strokeWidth="1.2" />

        {/* 4 Test tubes with distinct precipitates */}
        {[
          { x: 58, fill: '#f3f4f6' },
          { x: 82, fill: '#fde68a' },
          { x: 106, fill: '#bfdbfe' },
          { x: 130, fill: '#fecaca' },
        ].map((tube) => (
          <g key={tube.x}>
            <rect x={tube.x} y="66" width="13" height="70" rx="6.5" fill="#fdfcf9" stroke="#141416" strokeWidth="1.3" />
            <rect x={tube.x + 1.5} y="106" width="10" height="28" rx="4.5" fill={tube.fill} />
          </g>
        ))}

        {/* Flame Emission Bar & Bunsen burner */}
        <rect x="182" y="34" width="100" height="22" rx="4" fill="#141416" />
        <line x1="198" y1="38" x2="198" y2="52" stroke="#f59e0b" strokeWidth="2.5" />
        <line x1="216" y1="38" x2="216" y2="52" stroke="#10b981" strokeWidth="2.5" />
        <line x1="238" y1="38" x2="238" y2="52" stroke="#38bdf8" strokeWidth="2.5" />
        <line x1="264" y1="38" x2="264" y2="52" stroke="#f43f5e" strokeWidth="2.5" />

        <path
          d="M 232 66 C 242 82 241 100 232 104 C 223 100 222 82 232 66 Z"
          fill="#d94813"
          fillOpacity="0.25"
          stroke="#d94813"
          strokeWidth="1.5"
        />
        <path
          d="M 232 80 C 237 88 236 99 232 102 C 228 99 227 88 232 80 Z"
          fill="#0284c7"
          fillOpacity="0.6"
        />
        <rect x="226" y="104" width="12" height="36" fill="#9ca3af" stroke="#141416" strokeWidth="1.3" />
        <rect x="216" y="140" width="32" height="6" rx="2" fill="#646055" />
      </svg>
    );
  }

  if (experiment === 'crystallization') {
    return (
      <svg
        viewBox="0 0 320 176"
        className={className}
        role="img"
        aria-label="Beaker dissolution and crystal nucleation on watch glass"
      >
        {/* Dissolution beaker */}
        <path
          d="M 52 54 L 52 136 C 52 140 55 142 59 142 L 101 142 C 105 142 108 140 108 136 L 108 54"
          fill="#fdfcf9"
          stroke="#141416"
          strokeWidth="1.5"
        />
        <line x1="48" y1="54" x2="112" y2="54" stroke="#141416" strokeWidth="1.5" />
        <rect x="54" y="82" width="52" height="58" rx="3" fill="#bae6fd" fillOpacity="0.65" />
        <polygon points="74,132 82,124 90,132 82,138" fill="#0284c7" />

        {/* Transfer arc */}
        <path
          d="M 140 76 C 176 58, 210 66, 234 94"
          fill="none"
          stroke="#646055"
          strokeWidth="1.4"
          strokeDasharray="4 4"
        />

        {/* Buchner / Watch glass dish with harvested copper sulfate crystals */}
        <path d="M 134 126 Q 178 144 222 126 Z" fill="#fdfcf9" stroke="#cdc7b5" strokeWidth="1.4" />
        <polygon points="164,126 176,110 189,124 176,130" fill="#0284c7" />
        <polygon points="182,126 192,115 201,126" fill="#0369a1" />

        {/* Drying watch glass */}
        <path d="M 224 132 Q 254 146 284 132" fill="none" stroke="#141416" strokeWidth="1.5" />
        <polygon points="248,131 255,121 262,131" fill="#d94813" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 176"
      className={className}
      role="img"
      aria-label="Boiling flask, thermometer head, Liebig condenser, and receiving flask"
    >
      {/* Heating mantle */}
      <path d="M 64 114 L 112 114 L 106 146 L 70 146 Z" fill="#d6d1c4" stroke="#646055" strokeWidth="1.4" />
      {/* Round-bottom boiling flask */}
      <circle cx="88" cy="100" r="20" fill="#fdfcf9" stroke="#141416" strokeWidth="1.5" />
      <rect x="83" y="56" width="10" height="26" fill="#fdfcf9" stroke="#141416" strokeWidth="1.5" />
      <path d="M 70 104 C 75 117 101 117 106 104 Z" fill="#fed7aa" />

      {/* Thermometer in still head */}
      <line x1="88" y1="26" x2="88" y2="70" stroke="#d94813" strokeWidth="2.2" />
      <circle cx="88" cy="71" r="3" fill="#d94813" />

      {/* Sloped Liebig Condenser */}
      <polygon points="94,68 228,108 224,119 90,79" fill="#dbeafe" fillOpacity="0.7" stroke="#141416" strokeWidth="1.3" />
      <line x1="92" y1="73" x2="226" y2="114" stroke="#141416" strokeWidth="1.3" />

      {/* Receiving Erlenmeyer flask */}
      <path
        d="M 232 118 L 242 118 L 254 143 C 255 145 253 147 250 147 L 224 147 C 221 147 219 145 220 143 Z"
        fill="#fdfcf9"
        stroke="#141416"
        strokeWidth="1.5"
      />
      <path d="M 224 137 L 250 137 L 253 144 C 253.5 145.5 252 146 250 146 L 224 146 C 222 146 220.5 145.5 221 144 Z" fill="#bae6fd" />
    </svg>
  );
};
