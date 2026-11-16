import React from 'react';
import { motion } from 'motion/react';
import { Layers, Box, CheckCircle2 } from 'lucide-react';

export interface ApparatusItem {
  id: string;
  name: string;
  category: 'Glassware' | 'Hardware' | 'Sensors' | 'Heating';
  spec: string;
  material: string;
  isStaged: boolean;
}

const APPARATUS_MODELS: ApparatusItem[] = [
  {
    id: 'retort_stand',
    name: 'Cast-Iron Retort Stand',
    category: 'Hardware',
    spec: 'Wide 3.8 × 2.6 base · 6.4m Stainless Rod',
    material: 'Cast Iron & High-Tensile Steel',
    isStaged: true,
  },
  {
    id: 'burette',
    name: '50 mL Virtual Burette',
    category: 'Glassware',
    spec: 'Simulated volume control · PTFE-style stopcock',
    material: 'Borosilicate Glass 3.3',
    isStaged: true,
  },
  {
    id: 'erlenmeyer',
    name: '250 mL Erlenmeyer Flask',
    category: 'Glassware',
    spec: 'Conical Body · 25.00 mL Aliquot Capacity',
    material: 'Borosilicate Glass 3.3',
    isStaged: true,
  },
  {
    id: 'ph_electrode',
    name: 'Simulated pH Electrode',
    category: 'Sensors',
    spec: 'Visual electrode model · no sensor measurement',
    material: 'Glass Membrane & Epoxy Body',
    isStaged: true,
  },
  {
    id: 'ph_meter',
    name: 'Calculated pH Display',
    category: 'Sensors',
    spec: 'Activity-model pH · fixed model temperature 25.0°C',
    material: 'Polymer Housing & BNC Socket',
    isStaged: true,
  },
  {
    id: 'magnetic_stirrer',
    name: 'Magnetic Stirring Plate',
    category: 'Hardware',
    spec: '350 RPM Smooth Swirl · PTFE Stir Bar',
    material: 'Cast Iron & PTFE Polymer',
    isStaged: true,
  },
  {
    id: 'liebig_condenser',
    name: 'Liebig Condenser',
    category: 'Glassware',
    spec: '300 mm Water-Jacketed Cooling Tube',
    material: 'Borosilicate Glass 3.3',
    isStaged: false,
  },
  {
    id: 'bunsen_burner',
    name: 'Bunsen Burner',
    category: 'Heating',
    spec: 'Meker-Type Gas Nozzle · Adjustable Collar',
    material: 'Solid Brass & Cast Base',
    isStaged: false,
  },
];

interface ApparatusCatalogProps {
  isOpen: boolean;
  onSelectItem?: (item: ApparatusItem) => void;
}

export const ApparatusCatalog: React.FC<ApparatusCatalogProps> = ({
  isOpen,
  onSelectItem,
}) => {
  if (!isOpen) return null;

  return (
    <motion.aside
      id="apparatus-catalog-drawer"
      aria-label="Apparatus equipment catalog"
      initial={{ x: -280, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -280, opacity: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="lab-panel-contain w-72 bg-[#f5f2e9] technical-border-r border-[#cdc7b5] h-full flex flex-col shrink-0 overflow-y-auto shadow-xl z-20"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#cdc7b5] bg-[#eae5d8] shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-neutral-800" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-900">
              EQUIPMENT MODELS
            </h3>
          </div>
          <span className="text-[9px] font-mono font-bold bg-[#ded8c7] text-neutral-800 px-1.5 py-0.5 rounded border border-[#cdc7b5]">
            {APPARATUS_MODELS.length} MODELS
          </span>
        </div>
        <p className="text-[10px] font-mono text-neutral-600 mt-0.5">
          Laboratory Glassware & Hardware Rig
        </p>
      </div>

      {/* Equipment Models List */}
      <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
        {APPARATUS_MODELS.map((item) => (
          <button
            type="button"
            key={item.id}
            onClick={() => onSelectItem?.(item)}
            className="w-full text-left p-3 rounded-lg border border-[#cdc7b5] bg-white hover:border-neutral-900 hover:shadow-xs transition-all flex flex-col gap-2 cursor-pointer group"
          >
            {/* Top Row: Name and Status */}
            <div className="flex items-start justify-between gap-1.5">
              <div>
                <div className="text-xs font-mono font-bold text-neutral-950 group-hover:text-black">
                  {item.name}
                </div>
                <div className="text-[9px] font-mono font-semibold text-neutral-500 uppercase tracking-wide">
                  {item.category} · {item.material}
                </div>
              </div>

              {item.isStaged ? (
                <span className="flex items-center gap-1 text-[9px] font-mono font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0 border border-emerald-300">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Staged</span>
                </span>
              ) : (
                <span className="text-[9px] font-mono text-neutral-500 bg-[#ede7d8] px-1.5 py-0.5 rounded shrink-0 border border-[#cdc7b5]">
                  Ready
                </span>
              )}
            </div>

            {/* Technical Schematic Graphic */}
            <div className="w-full h-14 bg-[#f8f6f0] rounded border border-[#e5dfce] flex items-center justify-center text-neutral-800 group-hover:scale-102 transition-transform">
              {item.id === 'retort_stand' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <line x1="8" y1="42" x2="40" y2="42" strokeWidth="4" />
                  <line x1="16" y1="42" x2="16" y2="6" strokeWidth="2.5" />
                  <line x1="16" y1="18" x2="34" y2="18" strokeWidth="2" />
                  <rect x="34" y="14" width="6" height="8" rx="2" fill="#262626" />
                </svg>
              )}
              {item.id === 'burette' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <rect x="21" y="4" width="6" height="30" rx="1" />
                  <line x1="22" y1="9" x2="26" y2="9" />
                  <line x1="22" y1="14" x2="26" y2="14" />
                  <line x1="22" y1="19" x2="26" y2="19" />
                  <circle cx="24" cy="37" r="3" fill="#ea580c" />
                  <line x1="24" y1="40" x2="24" y2="46" />
                </svg>
              )}
              {item.id === 'erlenmeyer' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <path d="M 21 6 L 27 6 L 27 14 L 38 38 L 10 38 L 21 14 Z" />
                  <line x1="19" y1="6" x2="29" y2="6" strokeWidth="3" />
                  <path d="M 14 34 L 34 34" stroke="#ea580c" strokeWidth="2" strokeDasharray="2 2" />
                </svg>
              )}
              {item.id === 'ph_electrode' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <rect x="22" y="6" width="4" height="28" rx="1" fill="#1e293b" />
                  <circle cx="24" cy="38" r="4" fill="#38bdf8" />
                  <path d="M 24 6 Q 32 2 38 8" strokeWidth="2" />
                </svg>
              )}
              {item.id === 'ph_meter' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <rect x="10" y="8" width="28" height="32" rx="2" fill="#e2ded4" />
                  <rect x="14" y="12" width="20" height="16" rx="1" fill="#edf3eb" stroke="#1e293b" />
                  <circle cx="18" cy="34" r="2" fill="#0f172a" />
                  <circle cx="24" cy="34" r="2" fill="#0f172a" />
                  <circle cx="30" cy="34" r="2" fill="#0f172a" />
                </svg>
              )}
              {item.id === 'magnetic_stirrer' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <rect x="8" y="24" width="32" height="14" rx="2" fill="#262626" />
                  <circle cx="16" cy="31" r="3" fill="#f8fafc" />
                  <circle cx="32" cy="31" r="3" fill="#38bdf8" />
                  <rect x="18" y="16" width="12" height="4" rx="2" fill="#ffffff" stroke="#94a3b8" />
                </svg>
              )}
              {item.id === 'liebig_condenser' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <rect x="10" y="20" width="28" height="8" rx="1" transform="rotate(-30 24 24)" />
                  <line x1="4" y1="24" x2="44" y2="24" transform="rotate(-30 24 24)" strokeWidth="1.5" />
                </svg>
              )}
              {item.id === 'bunsen_burner' && (
                <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
                  <rect x="14" y="38" width="20" height="4" fill="#262626" />
                  <line x1="24" y1="38" x2="24" y2="18" strokeWidth="4" />
                  <path d="M 24 16 Q 28 8 24 4 Q 20 8 24 16" fill="#38bdf8" stroke="#0284c7" />
                </svg>
              )}
            </div>

            {/* Specification Footnote */}
            <div className="text-[10px] font-mono text-neutral-600 leading-tight">
              {item.spec}
            </div>
          </button>
        ))}
      </div>
    </motion.aside>
  );
};
