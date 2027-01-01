import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Droplets,
  Flame,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { ApparatusSchematic } from '../components/ApparatusSchematic';
import { SiteFooter } from '../components/SiteFooter';
import { SiteNavbar } from '../components/SiteNavbar';
import { EXPERIMENT_CATALOG } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import { ExperimentType } from '../types/lab';

const LIGHT_TILE =
  'rounded-[22px] bg-[#faf8f2] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.06),0_2px_6px_-2px_oklch(0_0_0/0.04),0_14px_28px_-12px_oklch(0_0_0/0.08)]';

const DARK_TILE =
  'rounded-[22px] bg-[#141416] text-[#faf8f2] border border-transparent [box-shadow:0_0_0_1px_oklch(1_0_0/0.07),0_18px_40px_-16px_oklch(0_0_0/0.32)]';

const WHITE_CONTROL =
  'bg-white hover:bg-[#fcfbf8] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.1),0_1px_2px_0_oklch(0_0_0/0.04)] hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.16),0_2px_4px_0_oklch(0_0_0/0.06)]';

const DISCIPLINE_LABEL: Record<ExperimentType, string> = {
  titration: 'Analytical',
  salt: 'Qualitative',
  crystallization: 'Crystallization',
  distillation: 'Distillation',
};

const CARD_BLURB: Record<ExperimentType, string> = {
  titration: 'Burette titration, live pH curve, and meniscus parallax.',
  salt: 'Flame tests, anion checks, and cation precipitation.',
  crystallization: 'Hot filtration, cooling curves, and seed nucleation.',
  distillation: 'Vigreux column VLE, dew-point tracking, and cuts.',
};

interface FlameCation {
  id: 'cu' | 'na' | 'ca' | 'k';
  symbol: string;
  name: string;
  flameLabel: string;
  peakNm: number;
  hex: string;
  glowRgba: string;
  linesNm: number[];
}

const FLAME_CATIONS: FlameCation[] = [
  {
    id: 'cu',
    symbol: 'Cu²⁺',
    name: 'Copper(II)',
    flameLabel: 'Emerald green',
    peakNm: 515,
    hex: '#22c55e',
    glowRgba: 'rgba(34, 197, 94, 0.34)',
    linesNm: [510, 515, 522, 578],
  },
  {
    id: 'na',
    symbol: 'Na⁺',
    name: 'Sodium',
    flameLabel: 'Golden yellow',
    peakNm: 589,
    hex: '#f59e0b',
    glowRgba: 'rgba(245, 158, 11, 0.36)',
    linesNm: [568, 589, 591],
  },
  {
    id: 'ca',
    symbol: 'Ca²⁺',
    name: 'Calcium',
    flameLabel: 'Brick red',
    peakNm: 622,
    hex: '#ef4444',
    glowRgba: 'rgba(239, 68, 68, 0.34)',
    linesNm: [554, 616, 622, 646],
  },
  {
    id: 'k',
    symbol: 'K⁺',
    name: 'Potassium',
    flameLabel: 'Lilac violet',
    peakNm: 766,
    hex: '#c084fc',
    glowRgba: 'rgba(192, 132, 252, 0.34)',
    linesNm: [404, 694, 742],
  },
];

interface LabModeItem {
  id: 'guided' | 'build' | 'exam';
  label: string;
  headline: string;
  summary: string;
  points: string[];
}

const LAB_MODES: LabModeItem[] = [
  {
    id: 'guided',
    label: 'Guided Lab',
    headline: 'Learn technique step by step',
    summary: 'Follow real-time protocol prompts while your apparatus stays aligned and ready.',
    points: ['Live Socratic hints from bench telemetry', 'Instant meniscus & reagent feedback'],
  },
  {
    id: 'build',
    label: 'Build Rig',
    headline: 'Assemble glassware from scratch',
    summary: 'Stage stands, clamps, burettes, and condensers—then save reusable presets.',
    points: ['Integrity scoring for setup order', 'Reload saved rigs on any workbench'],
  },
  {
    id: 'exam',
    label: 'Unknown Exam',
    headline: 'Graded independent practicals',
    summary: 'Identify unknown samples with exam-safe copilot lockouts and formal dossiers.',
    points: ['Accuracy & technique integrity rubric', 'Downloadable CSV ledger & certificate'],
  },
];

const PARALLAX_ANGLES = [
  { angle: -3.0, label: '-3.0°', readingMl: '24.65 mL', offsetY: -10 },
  { angle: 0.0, label: '0.0° Aligned', readingMl: '24.85 mL', offsetY: 0 },
  { angle: 3.0, label: '+3.0°', readingMl: '25.05 mL', offsetY: 10 },
];

type TileId = 'titration' | 'flame' | 'parallax' | 'copilot' | 'modes';
type CopilotStage = 'question' | 'thinking' | 'bullet1' | 'complete';

const TITRATION_BEATS = [
  { vol: 22.5, waitMs: 1300, drip: false },
  { vol: 23.5, waitMs: 1100, drip: true },
  { vol: 24.5, waitMs: 1100, drip: true },
  { vol: 25.0, waitMs: 1300, drip: true },
  { vol: 25.5, waitMs: 1100, drip: true },
  { vol: 26.5, waitMs: 3600, drip: true },
] as const;

const PARALLAX_SEQUENCE = [
  { idx: 0, waitMs: 1600 },
  { idx: 2, waitMs: 1600 },
  { idx: 1, waitMs: 3600 },
] as const;

const COPILOT_SEQUENCE: ReadonlyArray<{ stage: CopilotStage; waitMs: number }> = [
  { stage: 'question', waitMs: 900 },
  { stage: 'thinking', waitMs: 1350 },
  { stage: 'bullet1', waitMs: 1050 },
  { stage: 'complete', waitMs: 4200 },
];

/** Exact strong acid / strong base charge-balance titration curve: 25.00 mL of 0.100 M HCl + 0.100 M NaOH */
function computeTitrationPh(volMl: number): number {
  const cAcid = 0.1;
  const vAcid = 25.0;
  const cBase = 0.1;
  const totalVol = vAcid + volMl;
  const nH = cAcid * vAcid;
  const nOH = cBase * volMl;
  const excess = (nH - nOH) / totalVol;

  if (Math.abs(excess) < 1e-7) return 7.0;
  if (excess > 0) {
    return Math.min(13.5, Math.max(0.5, -Math.log10(excess)));
  }
  const oh = -excess;
  const pOH = -Math.log10(oh);
  return Math.min(13.5, Math.max(0.5, 14.0 - pOH));
}

function buildCurvePath(maxVolMl: number): string {
  const xStart = 12;
  const xEnd = 198;
  const yTop = 10;
  const yBottom = 112;
  const points: string[] = [];
  const step = 0.5;
  for (let v = 0; v <= maxVolMl + 0.001; v += step) {
    const clampedV = Math.min(40, v);
    const ph = computeTitrationPh(clampedV);
    const x = xStart + (clampedV / 40) * (xEnd - xStart);
    const y = yBottom - ((ph - 0.5) / 13.0) * (yBottom - yTop);
    points.push(`${v === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return points.join(' ');
}

const FULL_CURVE_PATH = buildCurvePath(40);

export const LandingPage: React.FC = () => {
  const { user, enterGuestMode } = useAuth();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();

  const bentoRef = useRef<HTMLDivElement>(null);
  const isBentoInView = useInView(bentoRef, { amount: 0.12 });

  const [titrationVol, setTitrationVol] = useState(24.5);
  const [dropPulseKey, setDropPulseKey] = useState(0);
  const [autoPressDrip, setAutoPressDrip] = useState(false);
  const [activeCationId, setActiveCationId] = useState<FlameCation['id']>('cu');
  const [parallaxIndex, setParallaxIndex] = useState(1);
  const [copilotStage, setCopilotStage] = useState<CopilotStage>('complete');
  const [activeModeId, setActiveModeId] = useState<LabModeItem['id']>('guided');

  const [pausedTiles, setPausedTiles] = useState<Record<TileId, boolean>>({
    titration: false,
    flame: false,
    parallax: false,
    copilot: false,
    modes: false,
  });

  const resumeTimersRef = useRef<Partial<Record<TileId, number>>>({});
  const titrationStepRef = useRef(0);
  const flameStepRef = useRef(0);
  const parallaxStepRef = useRef(0);
  const copilotStepRef = useRef(0);
  const modeStepRef = useRef(0);

  const pauseTile = useCallback((id: TileId) => {
    const existing = resumeTimersRef.current[id];
    if (existing !== undefined) {
      window.clearTimeout(existing);
      delete resumeTimersRef.current[id];
    }
    setPausedTiles((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const scheduleResumeTile = useCallback((id: TileId) => {
    const existing = resumeTimersRef.current[id];
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    resumeTimersRef.current[id] = window.setTimeout(() => {
      delete resumeTimersRef.current[id];
      setPausedTiles((prev) => (prev[id] ? { ...prev, [id]: false } : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    const timers = resumeTimersRef.current;
    return () => {
      (Object.values(timers) as Array<number | undefined>).forEach((t) => {
        if (t !== undefined) window.clearTimeout(t);
      });
    };
  }, []);

  const getTileHandlers = useCallback(
    (id: TileId) => ({
      onMouseEnter: () => pauseTile(id),
      onMouseLeave: () => scheduleResumeTile(id),
      onPointerDown: () => pauseTile(id),
      onFocusCapture: () => pauseTile(id),
      onBlurCapture: (e: React.FocusEvent<HTMLElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          scheduleResumeTile(id);
        }
      },
    }),
    [pauseTile, scheduleResumeTile]
  );

  // Tile 1 autonomous titration cycle (~11s)
  useEffect(() => {
    if (!isBentoInView || prefersReducedMotion || pausedTiles.titration) {
      setAutoPressDrip(false);
      return;
    }

    let stepTimer: number | undefined;
    let pressTimer: number | undefined;
    let cancelled = false;

    const runBeat = () => {
      if (cancelled) return;
      const beat = TITRATION_BEATS[titrationStepRef.current % TITRATION_BEATS.length];
      titrationStepRef.current = (titrationStepRef.current + 1) % TITRATION_BEATS.length;

      setTitrationVol(beat.vol);
      if (beat.drip) {
        setAutoPressDrip(true);
        setDropPulseKey((k) => k + 1);
        pressTimer = window.setTimeout(() => {
          if (!cancelled) setAutoPressDrip(false);
        }, 240);
      }

      stepTimer = window.setTimeout(runBeat, beat.waitMs);
    };

    stepTimer = window.setTimeout(runBeat, 900);

    return () => {
      cancelled = true;
      if (stepTimer !== undefined) window.clearTimeout(stepTimer);
      if (pressTimer !== undefined) window.clearTimeout(pressTimer);
      setAutoPressDrip(false);
    };
  }, [isBentoInView, prefersReducedMotion, pausedTiles.titration]);

  // Tile 2 autonomous flame emission cycle (~10.4s)
  useEffect(() => {
    if (!isBentoInView || prefersReducedMotion || pausedTiles.flame) return;

    let timer: number | undefined;
    let cancelled = false;

    const runStep = () => {
      if (cancelled) return;
      flameStepRef.current = (flameStepRef.current + 1) % FLAME_CATIONS.length;
      setActiveCationId(FLAME_CATIONS[flameStepRef.current].id);
      timer = window.setTimeout(runStep, 2600);
    };

    timer = window.setTimeout(runStep, 1700);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [isBentoInView, prefersReducedMotion, pausedTiles.flame]);

  // Tile 3 autonomous parallax alignment cycle (~8.5s)
  useEffect(() => {
    if (!isBentoInView || prefersReducedMotion || pausedTiles.parallax) return;

    let timer: number | undefined;
    let cancelled = false;

    const runStep = () => {
      if (cancelled) return;
      const beat = PARALLAX_SEQUENCE[parallaxStepRef.current % PARALLAX_SEQUENCE.length];
      parallaxStepRef.current = (parallaxStepRef.current + 1) % PARALLAX_SEQUENCE.length;
      setParallaxIndex(beat.idx);
      timer = window.setTimeout(runStep, beat.waitMs);
    };

    timer = window.setTimeout(runStep, 2300);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [isBentoInView, prefersReducedMotion, pausedTiles.parallax]);

  // Tile 4 autonomous Socratic Copilot stream (~10s)
  useEffect(() => {
    if (!isBentoInView || prefersReducedMotion || pausedTiles.copilot) return;

    let timer: number | undefined;
    let cancelled = false;

    const runStep = () => {
      if (cancelled) return;
      const beat = COPILOT_SEQUENCE[copilotStepRef.current % COPILOT_SEQUENCE.length];
      copilotStepRef.current = (copilotStepRef.current + 1) % COPILOT_SEQUENCE.length;
      setCopilotStage(beat.stage);
      timer = window.setTimeout(runStep, beat.waitMs);
    };

    timer = window.setTimeout(runStep, 2800);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [isBentoInView, prefersReducedMotion, pausedTiles.copilot]);

  // Tile 5 autonomous Study & Exam modes cycle (~9.6s)
  useEffect(() => {
    if (!isBentoInView || prefersReducedMotion || pausedTiles.modes) return;

    let timer: number | undefined;
    let cancelled = false;

    const runStep = () => {
      if (cancelled) return;
      modeStepRef.current = (modeStepRef.current + 1) % LAB_MODES.length;
      setActiveModeId(LAB_MODES[modeStepRef.current].id);
      timer = window.setTimeout(runStep, 3200);
    };

    timer = window.setTimeout(runStep, 2100);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [isBentoInView, prefersReducedMotion, pausedTiles.modes]);

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.slice(1);
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [location.hash, prefersReducedMotion]);

  const currentPh = useMemo(() => computeTitrationPh(titrationVol), [titrationVol]);
  const activeCurvePath = useMemo(() => buildCurvePath(titrationVol), [titrationVol]);
  const markerX = 12 + (titrationVol / 40) * (198 - 12);
  const markerY = 112 - ((currentPh - 0.5) / 13.0) * (112 - 10);

  // Smooth phenolphthalein blush above pH 8.2
  const flaskLiquidColor =
    currentPh >= 9.4
      ? '#ec4899'
      : currentPh >= 8.2
        ? '#f472b6'
        : currentPh >= 7.0
          ? '#fbcfe8'
          : '#bae6fd';
  const flaskLiquidOpacity = currentPh >= 8.2 ? 0.62 : 0.42;

  const activeCation =
    FLAME_CATIONS.find((item) => item.id === activeCationId) ?? FLAME_CATIONS[0];
  const activeParallax = PARALLAX_ANGLES[parallaxIndex];
  const activeMode = LAB_MODES.find((item) => item.id === activeModeId) ?? LAB_MODES[0];

  const handleDrip = () => {
    setTitrationVol((prev) => {
      const next = Number(Math.min(40, prev + 0.5).toFixed(2));
      return next >= 40 ? 20.0 : next;
    });
    setDropPulseKey((k) => k + 1);
  };

  const easeCurve = [0.22, 1, 0.36, 1] as const;

  const heroParent = {
    hidden: prefersReducedMotion ? { opacity: 1 } : {},
    visible: {
      transition: { staggerChildren: prefersReducedMotion ? 0 : 0.07 },
    },
  };

  const heroChild = {
    hidden: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: prefersReducedMotion ? 0 : 0.42, ease: easeCurve },
    },
  };

  const revealProps = (delay = 0) => ({
    initial: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 as const },
    transition: { duration: prefersReducedMotion ? 0 : 0.44, delay, ease: easeCurve },
  });

  return (
    <div className="lab-editorial-shell min-h-dvh bg-[#e8e2d4] text-[#141416] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        {/* Section 1: Asymmetric Editorial Hero */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <motion.div
              className="lg:col-span-6 space-y-6"
              variants={heroParent}
              initial="hidden"
              animate="visible"
            >
              <motion.h1
                variants={heroChild}
                className="text-[34px] sm:text-[50px] xl:text-[54px] font-bold tracking-[-0.035em] leading-[1.06] text-[#141416] text-balance"
              >
                Real chemistry in calm 3D glassware.
              </motion.h1>

              <motion.p
                variants={heroChild}
                className="text-[16px] sm:text-[17px] leading-relaxed text-neutral-700 max-w-lg text-pretty"
              >
                Volumetric titration, qualitative salt analysis, crystallization, and fractional
                distillation—powered by real equilibrium physics and a Socratic lab copilot.
              </motion.p>

              <motion.div
                variants={heroChild}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <Link
                  to="/labs/titration"
                  onClick={() => {
                    if (!user) enterGuestMode();
                  }}
                  className="group h-11 ps-5 pe-4 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[14px] font-semibold inline-flex items-center gap-2 transition-[background-color,transform] active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#e8e2d4] [-webkit-tap-highlight-color:transparent]"
                >
                  <span>Launch Titration Bench</span>
                  <ArrowRight
                    className="w-4 h-4 shrink-0 rtl:-scale-x-100 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                    strokeWidth={2}
                    absoluteStrokeWidth
                  />
                </Link>

                <a
                  href="#experiments"
                  className={`h-11 px-4 rounded-[10px] ${WHITE_CONTROL} text-[14px] font-medium text-[#141416] inline-flex items-center justify-center transition-[background-color,box-shadow,transform] active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
                >
                  Browse experiments
                </a>

                <Link
                  to="/dashboard"
                  className="ms-0 sm:ms-1 py-2 text-[14px] font-semibold text-[#a83208] hover:text-[#8a2705] underline decoration-[#a83208]/40 underline-offset-4 hover:decoration-[#8a2705] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
                >
                  Open dashboard
                </Link>
              </motion.div>

              <motion.p
                variants={heroChild}
                className="text-[13px] text-neutral-600 tabular-nums pt-1"
              >
                4 interactive 3D benches · 0.05 mL burette precision · Zero-install in browser
              </motion.p>
            </motion.div>

            {/* Right framed studio glassware plate with live telemetry strip */}
            <motion.div
              className="lg:col-span-6"
              initial={prefersReducedMotion ? { opacity: 1, scale: 1 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.5, delay: 0.08, ease: easeCurve }}
            >
              <div className="rounded-[24px] bg-[#141416] overflow-hidden relative aspect-[4/3] sm:aspect-[16/11] lg:aspect-[5/4] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.12),0_24px_48px_-16px_oklch(0_0_0/0.28)]">
                <motion.img
                  src="/assets/auth-lab-hero.jpg"
                  alt="Borosilicate titration burette and Erlenmeyer flask on a dark laboratory bench"
                  initial={prefersReducedMotion ? { scale: 1 } : { scale: 1.05 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.9, ease: easeCurve }}
                  className="absolute inset-0 w-full h-full object-cover object-[64%_46%] select-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/75 pointer-events-none"
                />

                <div className="absolute inset-x-4 bottom-4 rounded-[14px] bg-[#141416]/85 backdrop-blur-md border border-white/12 px-4 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[#faf8f2]">
                  <div className="flex items-center gap-2 min-w-0">
                    <motion.span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0"
                      animate={
                        prefersReducedMotion
                          ? { opacity: 1 }
                          : { opacity: [0.55, 1, 0.55], scale: [0.92, 1.15, 0.92] }
                      }
                      transition={
                        prefersReducedMotion
                          ? undefined
                          : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                      }
                    />
                    <span className="text-[13px] font-semibold truncate">
                      Acid-Base Titration
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[12.5px] text-white/80 tabular-nums shrink-0">
                    <span>{titrationVol.toFixed(2)} mL</span>
                    <span className="text-white/35">·</span>
                    <span className="text-[#f26b3a] font-semibold">
                      pH {currentPh.toFixed(2)}
                    </span>
                    <span className="hidden sm:inline text-white/35">·</span>
                    <span className="hidden sm:inline">0.0° Parallax</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Section 2: Interactive 12-Column Capability Bento */}
        <section
          id="methodology"
          className="scroll-mt-16 max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6"
        >
          <motion.div className="space-y-1.5 max-w-2xl" {...revealProps(0)}>
            <h2 className="text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] leading-tight text-[#141416] text-balance">
              Built for real laboratory technique
            </h2>
            <p className="text-[15px] text-neutral-700 leading-relaxed text-pretty">
              Try the live mini-instruments below—every workbench combines physical modeling,
              optical reading, and structured evaluation.
            </p>
          </motion.div>

          <div ref={bentoRef} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tile 1: Interactive Titration Kinetics (7 cols, Dark) */}
            <motion.article
              className={`lg:col-span-7 ${DARK_TILE} p-6 sm:p-7 flex flex-col justify-between gap-5`}
              {...revealProps(0.05)}
              {...getTileHandlers('titration')}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-md">
                  <h3 className="text-[19px] font-bold tracking-[-0.015em] text-[#faf8f2]">
                    Interactive Titration Kinetics
                  </h3>
                  <p className="text-[13.5px] text-white/70 leading-relaxed">
                    Add 0.100 M NaOH to 25.00 mL HCl and watch the charge-balance pH curve cross
                    equivalence.
                  </p>
                </div>

                <div className="flex items-center gap-3 rounded-[12px] bg-white/[0.07] border border-white/10 px-3.5 py-2 tabular-nums shrink-0">
                  <div>
                    <div className="text-[11px] text-white/55">Volume</div>
                    <div className="text-[14px] font-bold text-[#faf8f2]">
                      {titrationVol.toFixed(2)} mL
                    </div>
                  </div>
                  <div className="w-px h-7 bg-white/12" aria-hidden="true" />
                  <div>
                    <div className="text-[11px] text-white/55">pH</div>
                    <div className="text-[14px] font-bold text-[#f26b3a]">
                      {currentPh.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive SVG: Burette + Flask + Live Sigmoid Curve */}
              <div className="rounded-[16px] bg-white/[0.04] border border-white/10 p-4">
                <svg
                  viewBox="0 0 360 132"
                  className="w-full h-36 sm:h-40 overflow-visible"
                  role="img"
                  aria-label={`Live titration curve at ${titrationVol.toFixed(2)} mL with pH ${currentPh.toFixed(2)}`}
                >
                  {/* Mini Burette & Stand */}
                  <line x1="30" y1="8" x2="30" y2="122" stroke="#52525b" strokeWidth="2.5" />
                  <rect x="20" y="120" width="58" height="4" rx="2" fill="#3f3f46" />
                  <line x1="30" y1="30" x2="52" y2="30" stroke="#52525b" strokeWidth="2" />
                  <rect
                    x="48"
                    y="10"
                    width="12"
                    height="56"
                    rx="2"
                    fill="#18181b"
                    stroke="#a1a1aa"
                    strokeWidth="1.2"
                  />
                  <motion.rect
                    x="49.5"
                    width="9"
                    rx="1"
                    fill="#93c5fd"
                    fillOpacity="0.65"
                    animate={{
                      y: 18 + (titrationVol / 40) * 32,
                      height: Math.max(10, 46 - (titrationVol / 40) * 32),
                    }}
                    transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                  />
                  <line x1="47" y1="68" x2="61" y2="68" stroke="#f26b3a" strokeWidth="2" />

                  {/* Animated falling droplet */}
                  <motion.circle
                    key={dropPulseKey}
                    cx="54"
                    r="2.4"
                    fill="#f26b3a"
                    initial={
                      dropPulseKey > 0 && !prefersReducedMotion
                        ? { cy: 73, opacity: 1 }
                        : { cy: 73, opacity: 0 }
                    }
                    animate={
                      dropPulseKey > 0 && !prefersReducedMotion
                        ? { cy: 102, opacity: [1, 1, 0] }
                        : { cy: 73, opacity: 0 }
                    }
                    transition={{ duration: 0.42, ease: 'easeIn' }}
                  />

                  {/* Flask */}
                  <path
                    d="M 48 84 L 60 84 L 74 115 C 75 118 73 120 70 120 L 38 120 C 35 120 33 118 34 115 Z"
                    fill="#18181b"
                    stroke="#a1a1aa"
                    strokeWidth="1.3"
                  />
                  <motion.path
                    d="M 41 103 L 67 103 L 72.5 115 C 73 117 72 119 70 119 L 38 119 C 36 119 35 117 35.5 115 Z"
                    animate={{
                      fill: flaskLiquidColor,
                      fillOpacity: flaskLiquidOpacity,
                    }}
                    transition={{ duration: 0.35 }}
                  />

                  {/* Plot Area */}
                  <g transform="translate(124, 2)">
                    <line x1="12" y1="112" x2="198" y2="112" stroke="#3f3f46" strokeWidth="1.2" />
                    <line x1="12" y1="10" x2="12" y2="112" stroke="#3f3f46" strokeWidth="1.2" />
                    {/* Equivalence dashed guide at 25.0 mL */}
                    <line
                      x1={12 + (25 / 40) * (198 - 12)}
                      y1="10"
                      x2={12 + (25 / 40) * (198 - 12)}
                      y2="112"
                      stroke="#52525b"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={12 + (25 / 40) * (198 - 12)}
                      y="124"
                      textAnchor="middle"
                      fill="#a1a1aa"
                      fontSize="9"
                    >
                      25 mL
                    </text>
                    <text x="12" y="124" fill="#71717a" fontSize="9">
                      0
                    </text>
                    <text x="198" y="124" textAnchor="end" fill="#71717a" fontSize="9">
                      40 mL
                    </text>
                    <text x="6" y="15" textAnchor="end" fill="#71717a" fontSize="9">
                      14
                    </text>
                    <text x="6" y="64" textAnchor="end" fill="#71717a" fontSize="9">
                      7
                    </text>
                    <text x="6" y="112" textAnchor="end" fill="#71717a" fontSize="9">
                      0
                    </text>

                    {/* Full reference curve */}
                    <path
                      d={FULL_CURVE_PATH}
                      fill="none"
                      stroke="rgba(255,255,255,0.18)"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    {/* Active progress curve */}
                    <path
                      d={activeCurvePath}
                      fill="none"
                      stroke="#f26b3a"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    {/* Live marker */}
                    <motion.circle
                      r="5"
                      fill="#faf8f2"
                      stroke="#f26b3a"
                      strokeWidth="2.5"
                      animate={{ cx: markerX, cy: markerY }}
                      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                    />
                  </g>
                </svg>
              </div>

              {/* Interactive Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={0.25}
                  value={titrationVol}
                  onChange={(e) => setTitrationVol(Number(e.target.value))}
                  aria-label="Titration volume in milliliters"
                  className="flex-1 accent-[#f26b3a] cursor-pointer h-2 bg-white/15 rounded-full"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDrip}
                    className={`h-9 px-3 rounded-[9px] bg-[#f26b3a] hover:bg-[#e05a28] text-[#141416] text-[12.5px] font-bold inline-flex items-center gap-1.5 transition-[background-color,transform,box-shadow] active:scale-[0.95] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf8f2] [-webkit-tap-highlight-color:transparent] ${
                      autoPressDrip ? 'scale-[0.95] bg-[#e05a28] ring-2 ring-[#faf8f2]/45' : ''
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5" strokeWidth={2.25} absoluteStrokeWidth />
                    <span>Drip +0.5 mL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTitrationVol(25.0);
                      setDropPulseKey((k) => k + 1);
                    }}
                    className="h-9 px-3 rounded-[9px] bg-white/10 hover:bg-white/15 text-[#faf8f2] text-[12.5px] font-semibold transition-colors active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf8f2] [-webkit-tap-highlight-color:transparent]"
                  >
                    25 mL
                  </button>
                </div>
              </div>
            </motion.article>

            {/* Tile 2: Interactive Flame Spectroscopy (5 cols, Dark) */}
            <motion.article
              className={`lg:col-span-5 ${DARK_TILE} p-6 sm:p-7 flex flex-col justify-between gap-5`}
              {...revealProps(0.1)}
              {...getTileHandlers('flame')}
            >
              <div className="space-y-1">
                <h3 className="text-[19px] font-bold tracking-[-0.015em] text-[#faf8f2]">
                  Flame Emission Spectroscopy
                </h3>
                <p className="text-[13.5px] text-white/70 leading-relaxed">
                  Select a cation to inspect its characteristic flame color and visible emission
                  lines.
                </p>
              </div>

              {/* Stylized animated flame + wavelength readout */}
              <div className="rounded-[16px] bg-white/[0.04] border border-white/10 p-4 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <motion.div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center border border-white/10 shrink-0"
                      animate={{
                        backgroundColor: activeCation.glowRgba,
                        scale: prefersReducedMotion ? 1 : [1, 1.06, 1],
                      }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : {
                              backgroundColor: { duration: 0.35 },
                              scale: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
                            }
                      }
                    >
                      <Flame
                        className="w-6 h-6"
                        style={{ color: activeCation.hex }}
                        strokeWidth={2}
                        absoluteStrokeWidth
                      />
                    </motion.div>
                    <div className="min-w-[126px]">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={activeCation.id}
                          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: easeCurve }}
                        >
                          <p className="text-[15px] font-bold text-[#faf8f2]">
                            {activeCation.name} ({activeCation.symbol})
                          </p>
                          <p className="text-[13px] text-white/70">{activeCation.flameLabel}</p>
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </div>

                  <div className="text-right tabular-nums shrink-0 min-w-[74px]">
                    <div className="text-[11px] text-white/55">Peak</div>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeCation.peakNm}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: easeCurve }}
                        className="text-[18px] font-bold"
                        style={{ color: activeCation.hex }}
                      >
                        {activeCation.peakNm} nm
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>

                {/* Visible spectrum strip 380–750 nm */}
                <div className="space-y-1.5">
                  <div className="relative h-10 rounded-[8px] bg-[#0b0b0d] border border-white/10 overflow-hidden">
                    {activeCation.linesNm.map((nm) => {
                      const pct = Math.min(97, Math.max(3, ((nm - 380) / 370) * 100));
                      return (
                        <motion.span
                          key={`${activeCation.id}-${nm}`}
                          aria-hidden="true"
                          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scaleY: 0.4 }}
                          animate={{ opacity: 1, scaleY: 1 }}
                          transition={{ duration: 0.3, ease: easeCurve }}
                          className="absolute top-0 bottom-0 w-[3px] -translate-x-1/2 rounded-full"
                          style={{
                            left: `${pct}%`,
                            backgroundColor: activeCation.hex,
                            boxShadow: `0 0 10px ${activeCation.hex}`,
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-[11px] text-white/50 tabular-nums">
                    <span>380 nm</span>
                    <span>565 nm</span>
                    <span>750 nm</span>
                  </div>
                </div>
              </div>

              {/* Cation pills with spring layoutId */}
              <div
                role="tablist"
                aria-label="Flame test cations"
                className="grid grid-cols-4 gap-1.5 p-1 rounded-[12px] bg-white/[0.06] border border-white/10"
              >
                {FLAME_CATIONS.map((cation) => {
                  const isActive = cation.id === activeCation.id;
                  return (
                    <button
                      key={cation.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCationId(cation.id)}
                      className={`relative h-9 rounded-[8px] text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf8f2] [-webkit-tap-highlight-color:transparent] ${
                        isActive ? 'text-[#141416]' : 'text-white/75 hover:text-[#faf8f2]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="landing-flame-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-[8px] bg-[#faf8f2]"
                        />
                      )}
                      <span className="relative z-10">{cation.symbol}</span>
                    </button>
                  );
                })}
              </div>
            </motion.article>

            {/* Tile 3: Optical Meniscus & Parallax (4 cols, Light) */}
            <motion.article
              className={`lg:col-span-4 ${LIGHT_TILE} p-6 flex flex-col justify-between gap-4`}
              {...revealProps(0.12)}
              {...getTileHandlers('parallax')}
            >
              <div className="space-y-1">
                <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#141416]">
                  Optical Meniscus Reading
                </h3>
                <p className="text-[13px] text-neutral-600 leading-snug">
                  Level your eye line against the concave meniscus to eliminate parallax error.
                </p>
              </div>

              <div className="rounded-[14px] bg-[#f2ede1] border border-[#e5dfd0] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-[12px] tabular-nums">
                  <span className="font-semibold text-[#141416]">
                    Reading: {activeParallax.readingMl}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-semibold ${
                      activeParallax.angle === 0
                        ? 'bg-[#dcfce7] text-[#166534]'
                        : 'bg-[#fdf2ee] text-[#b8360b]'
                    }`}
                  >
                    {activeParallax.angle === 0 ? 'Zero parallax' : 'Parallax offset'}
                  </span>
                </div>

                <svg viewBox="0 0 220 74" className="w-full h-18" aria-hidden="true">
                  <rect
                    x="32"
                    y="6"
                    width="56"
                    height="62"
                    rx="4"
                    fill="#faf8f2"
                    stroke="#8f8876"
                    strokeWidth="1.4"
                  />
                  {[16, 26, 36, 46, 56].map((y) => (
                    <g key={y}>
                      <line x1="33" y1={y} x2="45" y2={y} stroke="#646055" strokeWidth="1.2" />
                      <line x1="75" y1={y} x2="87" y2={y} stroke="#646055" strokeWidth="1.2" />
                    </g>
                  ))}
                  {/* Concave meniscus liquid */}
                  <path
                    d="M 33 34 Q 60 44 87 34 L 87 67 L 33 67 Z"
                    fill="#bae6fd"
                    fillOpacity="0.65"
                  />
                  <path
                    d="M 33 34 Q 60 44 87 34"
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="1.8"
                  />
                  {/* Moving eye-level sighting line */}
                  <motion.g
                    animate={{ y: activeParallax.offsetY }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                  >
                    <line
                      x1="18"
                      y1="39"
                      x2="194"
                      y2="39"
                      stroke={activeParallax.angle === 0 ? '#15803d' : '#d94813'}
                      strokeWidth="1.8"
                      strokeDasharray="4 3"
                    />
                    <circle
                      cx="198"
                      cy="39"
                      r="5"
                      fill={activeParallax.angle === 0 ? '#15803d' : '#d94813'}
                    />
                  </motion.g>
                </svg>
              </div>

              <div
                role="tablist"
                aria-label="Viewing angle"
                className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#ede8da]"
              >
                {PARALLAX_ANGLES.map((item, idx) => {
                  const isActive = idx === parallaxIndex;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setParallaxIndex(idx)}
                      className={`relative h-8 rounded-[7px] text-[12px] font-semibold transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent] ${
                        isActive ? 'text-[#141416]' : 'text-neutral-600 hover:text-[#141416]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="landing-parallax-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-[7px] bg-white [box-shadow:0_1px_2px_oklch(0_0_0/0.08)]"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.article>

            {/* Tile 4: Socratic AI Lab Copilot (4 cols, Light) */}
            <motion.article
              className={`lg:col-span-4 ${LIGHT_TILE} p-6 flex flex-col justify-between gap-4`}
              {...revealProps(0.16)}
              {...getTileHandlers('copilot')}
            >
              <div className="space-y-1">
                <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#141416]">
                  Socratic Lab Copilot
                </h3>
                <p className="text-[13px] text-neutral-600 leading-snug">
                  Reads live bench state to ask guiding questions instead of giving away answers.
                </p>
              </div>

              <div
                data-ui="copilot-preview"
                className="rounded-[14px] bg-[#f2ede1] border border-[#e5dfd0] p-3.5 space-y-2.5 min-h-[154px] flex flex-col"
              >
                <motion.div
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  className="ms-auto max-w-[88%] rounded-[10px] bg-[#141416] text-[#faf8f2] px-3 py-1.5 text-[12px] leading-snug"
                >
                  Why did pH jump so sharply?
                </motion.div>

                <AnimatePresence mode="wait">
                  {copilotStage === 'thinking' && (
                    <motion.div
                      key="thinking"
                      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: easeCurve }}
                      className="rounded-[10px] bg-white border border-[#e5dfd0] px-3 py-2.5 inline-flex items-center gap-2 text-[12px] text-neutral-600 w-fit"
                    >
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        {[0, 1, 2].map((dot) => (
                          <motion.span
                            key={dot}
                            className="w-1.5 h-1.5 rounded-full bg-[#d94813]"
                            animate={
                              prefersReducedMotion
                                ? { opacity: 0.7 }
                                : { opacity: [0.3, 1, 0.3], y: [0, -2, 0] }
                            }
                            transition={
                              prefersReducedMotion
                                ? undefined
                                : { duration: 0.9, repeat: Infinity, delay: dot * 0.16, ease: 'easeInOut' }
                            }
                          />
                        ))}
                      </span>
                      <span>Reading bench telemetry…</span>
                    </motion.div>
                  )}

                  {(copilotStage === 'bullet1' || copilotStage === 'complete') && (
                    <motion.div
                      key="answer"
                      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: easeCurve }}
                      className="rounded-[10px] bg-white border border-[#e5dfd0] p-2.5 space-y-1.5 text-[12px] leading-snug text-[#141416]"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#a83208]">
                        <Sparkles className="w-3 h-3" strokeWidth={2} absoluteStrokeWidth />
                        <span>Guided hint</span>
                      </div>
                      <ul className="space-y-1 text-neutral-700">
                        <li>• Excess H⁺ drops close to zero near 25 mL.</li>
                        <motion.li
                          initial={false}
                          animate={{
                            opacity: copilotStage === 'complete' ? 1 : 0,
                            y: copilotStage === 'complete' ? 0 : 4,
                          }}
                          transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: easeCurve }}
                        >
                          • One drop can swing pH past 8.2.
                        </motion.li>
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.div
                  initial={false}
                  animate={{
                    opacity: copilotStage === 'complete' ? 1 : 0,
                    y: copilotStage === 'complete' ? 0 : 3,
                  }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: easeCurve }}
                  className="mt-auto inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#dcfce7] text-[#166534] text-[11px] font-semibold w-fit"
                >
                  <Check className="w-3 h-3" strokeWidth={2.25} absoluteStrokeWidth />
                  <span>Ready: Switch to dropwise</span>
                </motion.div>
              </div>

              <Link
                to="/labs/titration"
                onClick={() => {
                  if (!user) enterGuestMode();
                }}
                className={`h-9 ps-3.5 pe-3 rounded-[9px] ${WHITE_CONTROL} text-[13px] font-semibold text-[#141416] hover:text-[#a83208] inline-flex items-center justify-between transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
              >
                <span>Try copilot on the bench</span>
                <ArrowRight className="w-3.5 h-3.5 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
              </Link>
            </motion.article>

            {/* Tile 5: Study & Exam Modes (4 cols, Light) */}
            <motion.article
              className={`lg:col-span-4 ${LIGHT_TILE} p-6 flex flex-col justify-between gap-4`}
              {...revealProps(0.2)}
              {...getTileHandlers('modes')}
            >
              <div className="space-y-1">
                <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#141416]">
                  Study &amp; Exam Modes
                </h3>
                <p className="text-[13px] text-neutral-600 leading-snug">
                  Switch between guided learning, glassware assembly, and graded unknowns.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Laboratory modes"
                className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#ede8da]"
              >
                {LAB_MODES.map((item) => {
                  const isActive = item.id === activeMode.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveModeId(item.id)}
                      className={`relative h-8 rounded-[7px] text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent] ${
                        isActive ? 'text-[#141416]' : 'text-neutral-600 hover:text-[#141416]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="landing-mode-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-[7px] bg-white [box-shadow:0_1px_2px_oklch(0_0_0/0.08)]"
                        />
                      )}
                      <span className="relative z-10">{item.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-[14px] bg-[#f2ede1] border border-[#e5dfd0] p-3.5 min-h-[124px] flex flex-col justify-between">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeMode.id}
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: easeCurve }}
                    className="space-y-2"
                  >
                    <div>
                      <p className="text-[13.5px] font-bold text-[#141416]">
                        {activeMode.headline}
                      </p>
                      <p className="text-[12.5px] text-neutral-600 leading-snug mt-0.5">
                        {activeMode.summary}
                      </p>
                    </div>
                    <ul className="space-y-1 text-[12px] text-[#141416]">
                      {activeMode.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-1.5">
                          <Check
                            className="w-3.5 h-3.5 text-[#15803d] shrink-0"
                            strokeWidth={2.25}
                            absoluteStrokeWidth
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.article>
          </div>
        </section>

        {/* Section 3: 4-Station 3D Workbench Showcase */}
        <section
          id="experiments"
          className="scroll-mt-16 max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6"
        >
          <motion.div
            className="flex flex-wrap items-end justify-between gap-4"
            {...revealProps(0)}
          >
            <div className="space-y-1">
              <h2 className="text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] leading-tight text-[#141416] text-balance">
                Four 3D Chemistry Workbenches
              </h2>
              <p className="text-[15px] text-neutral-700 text-pretty">
                Only the station you open mounts its 3D scene—fast on any laptop.
              </p>
            </div>

            <Link
              to="/dashboard"
              className="group inline-flex items-center gap-1.5 py-1.5 text-[14px] font-semibold text-[#a83208] hover:text-[#8a2705] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
            >
              <span>Open Dashboard</span>
              <ArrowRight
                className="w-4 h-4 shrink-0 rtl:-scale-x-100 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                strokeWidth={2}
                absoluteStrokeWidth
              />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {EXPERIMENT_CATALOG.map((exp, idx) => (
              <motion.article
                key={exp.id}
                className={`${LIGHT_TILE} overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0`}
                {...revealProps(idx * 0.06)}
              >
                <div>
                  <div className="bg-[#f2ede1] border-b border-[#e5dfd0] p-3">
                    <ApparatusSchematic experiment={exp.id} className="w-full h-32" />
                  </div>
                  <div className="p-5 space-y-1.5">
                    <p className="text-[12px] font-medium text-neutral-600">
                      {DISCIPLINE_LABEL[exp.id]}
                    </p>
                    <h3 className="text-[15.5px] font-bold text-[#141416] leading-snug">
                      {exp.title}
                    </h3>
                    <p className="text-[13px] leading-snug text-neutral-600">
                      {CARD_BLURB[exp.id]}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-1">
                  <Link
                    to={exp.route}
                    onClick={() => {
                      if (!user) enterGuestMode();
                    }}
                    className={`group w-full h-10 ps-4 pe-3.5 rounded-[10px] ${WHITE_CONTROL} text-[13.5px] font-semibold text-[#141416] hover:text-[#a83208] inline-flex items-center justify-between transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                  >
                    <span>Launch workbench</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 rtl:-scale-x-100 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                      strokeWidth={2}
                      absoluteStrokeWidth
                    />
                  </Link>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {/* Section 4: Closing CTA Banner */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-4 pb-16">
          <motion.div
            className={`${DARK_TILE} rounded-[24px] p-8 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6`}
            {...revealProps(0.05)}
          >
            <div className="space-y-2 max-w-xl">
              <h2 className="text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] leading-tight text-[#faf8f2] text-balance">
                Ready to step up to the bench?
              </h2>
              <p className="text-[15px] leading-relaxed text-white/75 text-pretty">
                Start any practical right away as a guest, or create an account to save lab runs,
                completion certificates, and custom rigs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/labs/titration"
                onClick={() => {
                  if (!user) enterGuestMode();
                }}
                className="group h-11 ps-5 pe-4 rounded-[10px] bg-[#faf8f2] hover:bg-white text-[#141416] text-[14px] font-semibold inline-flex items-center gap-2 transition-[background-color,transform] active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f26b3a] [-webkit-tap-highlight-color:transparent]"
              >
                <span>Open Titration Bench</span>
                <ArrowRight
                  className="w-4 h-4 shrink-0 rtl:-scale-x-100 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                  strokeWidth={2}
                  absoluteStrokeWidth
                />
              </Link>

              <Link
                to={user ? '/dashboard' : '/register'}
                className="h-11 px-5 rounded-[10px] bg-white/10 hover:bg-white/16 border border-white/15 text-[#faf8f2] text-[14px] font-medium inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf8f2] [-webkit-tap-highlight-color:transparent]"
              >
                {user ? 'Open Dashboard' : 'Create account'}
              </Link>
            </div>
          </motion.div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};
