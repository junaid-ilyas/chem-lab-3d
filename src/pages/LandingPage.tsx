import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { ApparatusSchematic } from '../components/ApparatusSchematic';
import { SiteFooter } from '../components/SiteFooter';
import { SiteNavbar } from '../components/SiteNavbar';
import { EXPERIMENT_CATALOG } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import { ExperimentType } from '../types/lab';

const CARD_CATEGORY: Record<ExperimentType, string> = {
  titration: '01 · Analytical',
  salt: '02 · Qualitative',
  crystallization: '03 · Separation',
  distillation: '04 · Separation',
};

const HIGHLIGHTS = [
  {
    value: '4 Stations',
    detail: 'Titration, Salt Analysis, Crystallization, Distillation',
  },
  {
    value: '0.05 mL',
    detail: 'Dropwise burette reading precision',
  },
  {
    value: '380–750 nm',
    detail: 'Visible flame emission spectroscopy',
  },
  {
    value: 'On Demand',
    detail: '3D graphics load only inside a chosen lab',
  },
];

const METHODOLOGY_STEPS = [
  {
    index: '01.',
    title: 'Step-by-Step Guidance',
    body: 'Follow structured workbench prompts while learning a technique, or switch into Unknown Challenge modes for graded independent runs.',
  },
  {
    index: '02.',
    title: 'Single-Lab Loading',
    body: 'Only the practical you open mounts its 3D WebGL scene and chemistry kernel, keeping laptops quiet and responsive.',
  },
  {
    index: '03.',
    title: 'Exportable & Saved Records',
    body: 'Export CSV time-series ledgers and lab dossiers, or sign in to archive scored snapshots directly to MongoDB.',
  },
];

const HERO_CONTAINER_VARIANTS = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const HERO_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 10, filter: 'blur(4px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export const LandingPage: React.FC = () => {
  const { user, enterGuestMode } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.slice(1);
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  return (
    <div className="lab-editorial-shell min-h-dvh bg-[#eae5d8] text-[#141416] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        {/* Hero section */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              className="lg:col-span-6 space-y-5"
              variants={HERO_CONTAINER_VARIANTS}
              initial="hidden"
              animate="visible"
            >
              <motion.p
                variants={HERO_ITEM_VARIANTS}
                className="text-sm font-semibold text-[#d94813]"
              >
                Virtual Chemistry Laboratory
              </motion.p>

              <motion.h1
                variants={HERO_ITEM_VARIANTS}
                className="text-4xl sm:text-[52px] font-bold tracking-[-0.03em] leading-[1.08] text-[#141416] text-balance"
              >
                Practice laboratory chemistry with calm, realistic 3D glassware.
              </motion.h1>

              <motion.p
                variants={HERO_ITEM_VARIANTS}
                className="text-base sm:text-[17px] leading-relaxed text-neutral-700 max-w-xl text-pretty"
              >
                Perform volumetric titrations, qualitative salt tests, crystallization, and thermal
                distillation in a low-glare matte workspace built for long study sessions.
              </motion.p>

              <motion.div
                variants={HERO_ITEM_VARIANTS}
                className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2"
              >
                <a
                  href="#experiments"
                  className="group inline-flex items-center gap-2 ps-5 pe-4.5 py-3 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 active:scale-[0.96] transition-[background-color,transform] duration-150 ease-out"
                >
                  Browse experiments
                  <ArrowRight
                    className="w-4 h-4 shrink-0 rtl:-scale-x-100 transition-transform duration-150 ease-out group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                    strokeWidth={2}
                    absoluteStrokeWidth
                  />
                </a>

                <Link
                  to="/dashboard"
                  className="relative py-2 -my-2 text-sm font-semibold text-neutral-800 underline underline-offset-4 decoration-neutral-400 hover:text-[#d94813] hover:decoration-[#d94813] transition-colors duration-150 ease-out"
                >
                  Open student dashboard
                </Link>
              </motion.div>
            </motion.div>

            {/* Hero schematic window harmonizing with matte lab bench */}
            <motion.div
              className="lg:col-span-6"
              initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.4, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="lab-graph-grid rounded-2xl border border-[#cdc7b5] p-6 sm:p-8">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 flex justify-center">
                    <svg
                      viewBox="0 0 130 220"
                      className="w-32 h-52"
                      role="img"
                      aria-label="Volumetric burette and flask titration apparatus"
                    >
                      <rect x="20" y="198" width="90" height="8" rx="2" fill="#ded8c7" stroke="#646055" strokeWidth="1.4" />
                      <line x1="34" y1="14" x2="34" y2="198" stroke="#646055" strokeWidth="3" />
                      <line x1="34" y1="54" x2="72" y2="54" stroke="#646055" strokeWidth="2.2" />
                      <rect x="66" y="20" width="12" height="104" rx="2" fill="#f5f2e9" stroke="#141416" strokeWidth="1.5" />
                      <rect x="67.5" y="44" width="9" height="78" fill="#dbeafe" />
                      <line x1="65" y1="130" x2="79" y2="130" stroke="#d94813" strokeWidth="2.4" />
                      <circle cx="72" cy="147" r="2.6" fill="#d94813" />
                      <path
                        d="M 65 154 L 79 154 L 94 191 C 95 194 93 197 89 197 L 55 197 C 51 197 49 194 50 191 Z"
                        fill="#f5f2e9"
                        stroke="#141416"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M 55 178 L 89 178 L 93 192 C 93.5 194 92 195.5 89 195.5 L 55 195.5 C 52 195.5 50.5 194 51 192 Z"
                        fill="#fed7aa"
                      />
                    </svg>
                  </div>

                  <div className="sm:col-span-7 space-y-3.5">
                    <div className="rounded-xl bg-[#eae5d8] border border-[#cdc7b5] p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono text-neutral-700">
                        <span>pH Equilibrium Curve</span>
                        <span>25.00 mL</span>
                      </div>
                      <svg viewBox="0 0 210 82" className="w-full h-20" aria-hidden="true">
                        <line x1="12" y1="72" x2="198" y2="72" stroke="#cdc7b5" strokeWidth="1.2" />
                        <line x1="12" y1="10" x2="12" y2="72" stroke="#cdc7b5" strokeWidth="1.2" />
                        <path
                          d="M 16 64 C 66 63, 88 58, 98 40 C 108 22, 132 16, 194 14"
                          fill="none"
                          stroke="#d94813"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                        <circle cx="98" cy="40" r="4" fill="#141416" />
                      </svg>
                    </div>

                    <div className="rounded-xl bg-[#eae5d8] border border-[#cdc7b5] p-4 flex items-center justify-between gap-3">
                      <svg viewBox="0 0 120 46" className="w-28 h-11 shrink-0" aria-hidden="true">
                        <circle cx="20" cy="24" r="12" fill="#fed7aa" stroke="#141416" strokeWidth="1.4" />
                        <polygon points="32,12 86,26 84,32 30,18" fill="#dbeafe" stroke="#141416" strokeWidth="1.2" />
                        <path d="M 92 22 L 98 22 L 105 38 L 85 38 Z" fill="#bae6fd" stroke="#141416" strokeWidth="1.4" />
                      </svg>
                      <div className="min-w-0 text-end font-mono">
                        <div className="text-xs font-bold text-[#141416]">100.0 °C</div>
                        <div className="text-xs text-neutral-600">Coolant Loop</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-column spec strip */}
          <div className="mt-12 rounded-2xl border border-[#cdc7b5] bg-[#cdc7b5] overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px">
            {HIGHLIGHTS.map((item) => (
              <div key={item.value} className="bg-[#f5f2e9] p-5 sm:p-6 space-y-1">
                <div className="text-lg font-bold text-[#141416] tabular-nums">{item.value}</div>
                <p className="text-xs text-neutral-700 leading-relaxed text-pretty">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Available Experiments 4-card grid */}
        <section id="experiments" className="scroll-mt-16 border-t border-[#cdc7b5] bg-[#f5f2e9] py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-[#141416] text-balance">
                  Available Experiments
                </h2>
                <p className="text-sm text-neutral-700 text-pretty">
                  Choose a practical to open its dedicated 3D workbench.
                </p>
              </div>

              <Link
                to="/dashboard"
                className="group inline-flex items-center gap-1.5 py-2 -my-2 text-sm font-semibold text-[#d94813] hover:underline"
              >
                View dashboard &amp; saved runs
                <ArrowRight
                  className="w-3.5 h-3.5 shrink-0 rtl:-scale-x-100 transition-transform duration-150 ease-out group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                  strokeWidth={2}
                  absoluteStrokeWidth
                />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {EXPERIMENT_CATALOG.map((exp) => (
                <article
                  key={exp.id}
                  className="rounded-xl border border-[#cdc7b5] bg-[#eae5d8] overflow-hidden flex flex-col justify-between hover:border-[#141416] transition-[border-color] duration-150 ease-out"
                >
                  <div>
                    <div className="lab-graph-grid border-b border-[#cdc7b5] p-3">
                      <ApparatusSchematic experiment={exp.id} className="w-full h-36" />
                    </div>
                    <div className="p-5 space-y-1.5">
                      <div className="text-xs font-mono text-neutral-600">
                        {CARD_CATEGORY[exp.id]}
                      </div>
                      <h3 className="text-base font-bold text-[#141416] leading-snug text-balance">
                        {exp.title}
                      </h3>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <Link
                      to={exp.route}
                      onClick={() => {
                        if (!user) enterGuestMode();
                      }}
                      className="group relative inline-flex items-center gap-1.5 py-1.5 -my-1.5 text-sm font-semibold text-[#d94813] hover:text-[#b8380b] transition-colors duration-150 ease-out after:absolute after:-inset-y-1.5 after:-inset-x-2"
                    >
                      Open {exp.shortTitle.replace(/^\d+\s+/, '').toLowerCase()} workbench
                      <ArrowRight
                        className="w-3.5 h-3.5 shrink-0 rtl:-scale-x-100 transition-transform duration-150 ease-out group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                        strokeWidth={2}
                        absoluteStrokeWidth
                      />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 3-Column Methodology Strip */}
        <section id="methodology" className="scroll-mt-16 border-t border-[#cdc7b5] bg-[#ded8c7] py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            {METHODOLOGY_STEPS.map((step) => (
              <div key={step.index} className="space-y-2.5">
                <div className="text-xs font-mono text-[#d94813] font-semibold">{step.index}</div>
                <h2 className="text-lg font-bold text-[#141416] text-balance">{step.title}</h2>
                <p className="text-sm text-neutral-800 leading-relaxed text-pretty">{step.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};
