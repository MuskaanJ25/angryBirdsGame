import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Target, Bird } from 'lucide-react';

const WORLD_WIDTH = 900;
const WORLD_HEIGHT = 520;
const GROUND_Y = 430;
const SLING = { x: 130, y: 355 };
const BIRD_RADIUS = 20;
const MAX_PULL = 95;

const LEVELS = [
  {
    id: 1,
    name: 'Porch Panic',
    birds: 4,
    blocks: [
      { id: '1-b1', x: 650, y: 370, w: 40, h: 60, hp: 2, material: 'wood' },
      { id: '1-b2', x: 700, y: 370, w: 40, h: 60, hp: 2, material: 'wood' },
      { id: '1-b3', x: 675, y: 325, w: 40, h: 40, hp: 2, material: 'wood' },
      { id: '1-b4', x: 740, y: 360, w: 32, h: 70, hp: 3, material: 'stone' },
      { id: '1-b5', x: 610, y: 360, w: 32, h: 70, hp: 3, material: 'stone' },
    ],
    targets: [
      { id: '1-t1', x: 675, y: 392, r: 17, tone: 'fresh' },
      { id: '1-t2', x: 716, y: 392, r: 17, tone: 'fresh' },
      { id: '1-t3', x: 692, y: 346, r: 17, tone: 'moss' },
    ],
  },
  {
    id: 2,
    name: 'Timber Yard',
    birds: 5,
    blocks: [
      { id: '2-b1', x: 640, y: 370, w: 36, h: 60, hp: 2, material: 'wood' },
      { id: '2-b2', x: 684, y: 370, w: 36, h: 60, hp: 2, material: 'glass' },
      { id: '2-b3', x: 728, y: 370, w: 36, h: 60, hp: 2, material: 'wood' },
      { id: '2-b4', x: 662, y: 330, w: 80, h: 30, hp: 2, material: 'stone' },
      { id: '2-b5', x: 678, y: 290, w: 48, h: 34, hp: 2, material: 'glass' },
      { id: '2-b6', x: 598, y: 355, w: 28, h: 75, hp: 3, material: 'stone' },
    ],
    targets: [
      { id: '2-t1', x: 654, y: 392, r: 16, tone: 'moss' },
      { id: '2-t2', x: 712, y: 392, r: 17, tone: 'fresh' },
      { id: '2-t3', x: 702, y: 306, r: 16, tone: 'olive' },
      { id: '2-t4', x: 742, y: 392, r: 16, tone: 'fresh' },
    ],
  },
  {
    id: 3,
    name: 'Castle Stack',
    birds: 5,
    blocks: [
      { id: '3-b1', x: 620, y: 365, w: 30, h: 65, hp: 3, material: 'stone' },
      { id: '3-b2', x: 658, y: 365, w: 30, h: 65, hp: 2, material: 'wood' },
      { id: '3-b3', x: 696, y: 365, w: 30, h: 65, hp: 3, material: 'stone' },
      { id: '3-b4', x: 734, y: 365, w: 30, h: 65, hp: 2, material: 'wood' },
      { id: '3-b5', x: 635, y: 322, w: 114, h: 28, hp: 2, material: 'glass' },
      { id: '3-b6', x: 650, y: 285, w: 84, h: 30, hp: 3, material: 'stone' },
      { id: '3-b7', x: 665, y: 248, w: 54, h: 30, hp: 2, material: 'wood' },
    ],
    targets: [
      { id: '3-t1', x: 674, y: 394, r: 16, tone: 'olive' },
      { id: '3-t2', x: 711, y: 394, r: 16, tone: 'fresh' },
      { id: '3-t3', x: 692, y: 303, r: 17, tone: 'moss' },
      { id: '3-t4', x: 692, y: 266, r: 15, tone: 'olive' },
    ],
  },
];

const materialStyle = {
  wood: { fill: '#d6a86b', stroke: '#875129' },
  stone: { fill: '#aab3bf', stroke: '#546173' },
  glass: { fill: '#9de7ff', stroke: '#2b93b7' },
};

const toneStyle = {
  fresh: { fill: '#89d34e', stroke: '#2f7f2c' },
  moss: { fill: '#6abc47', stroke: '#2f7f2c' },
  olive: { fill: '#93b93a', stroke: '#496e1f' },
};

const clampPull = (x, y) => {
  const dx = x - SLING.x;
  const dy = y - SLING.y;
  const length = Math.hypot(dx, dy);
  if (length <= MAX_PULL) {
    return { x: Math.min(x, SLING.x + 20), y };
  }
  const nx = dx / length;
  const ny = dy / length;
  return { x: Math.min(SLING.x + nx * MAX_PULL, SLING.x + 20), y: SLING.y + ny * MAX_PULL };
};

const createLevelState = (levelIndex, score, levelBaseScore) => {
  const level = LEVELS[levelIndex];
  return {
    levelIndex,
    level,
    bird: { x: SLING.x, y: SLING.y, vx: 0, vy: 0, launched: false },
    dragging: false,
    birdsRemaining: level.birds,
    score,
    levelBaseScore,
    blocks: level.blocks.map((block) => ({ ...block })),
    targets: level.targets.map((target) => ({ ...target })),
    status: 'aim',
    restFrames: 0,
  };
};

const initialGame = () => createLevelState(0, 0, 0);

const getSvgPoint = (event, svgRef) => {
  const rect = svgRef.current?.getBoundingClientRect();
  if (!rect) return { x: 0, y: 0 };
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
};

const simulate = (prev) => {
  if (prev.dragging || prev.status === 'won' || prev.status === 'lost' || prev.status === 'campaignWon' || !prev.bird.launched) {
    return prev;
  }

  let bird = {
    ...prev.bird,
    vy: prev.bird.vy + 0.34,
    x: prev.bird.x + prev.bird.vx,
    y: prev.bird.y + prev.bird.vy + 0.34,
    vx: prev.bird.vx * 0.996,
  };
  let blocks = [...prev.blocks];
  let targets = [...prev.targets];
  let scoreGain = 0;

  if (bird.y + BIRD_RADIUS >= GROUND_Y) {
    bird.y = GROUND_Y - BIRD_RADIUS;
    if (Math.abs(bird.vy) > 1.1) {
      bird.vy *= -0.46;
      bird.vx *= 0.86;
    } else {
      bird.vy = 0;
      bird.vx *= 0.92;
    }
  }

  if (bird.x - BIRD_RADIUS <= 0 || bird.x + BIRD_RADIUS >= WORLD_WIDTH) {
    bird.vx *= -0.45;
    bird.x = Math.max(BIRD_RADIUS, Math.min(WORLD_WIDTH - BIRD_RADIUS, bird.x));
  }

  blocks = blocks
    .map((block) => {
      const nearestX = Math.max(block.x, Math.min(bird.x, block.x + block.w));
      const nearestY = Math.max(block.y, Math.min(bird.y, block.y + block.h));
      const dx = bird.x - nearestX;
      const dy = bird.y - nearestY;
      const hit = dx * dx + dy * dy <= BIRD_RADIUS * BIRD_RADIUS;
      if (!hit) return block;

      const impactSpeed = Math.hypot(bird.vx, bird.vy);
      if (Math.abs(dx) > Math.abs(dy)) {
        bird.vx *= -0.55;
      } else {
        bird.vy *= -0.55;
      }
      bird.vx *= 0.9;

      const hpLoss = impactSpeed > 9 ? 2 : impactSpeed > 3 ? 1 : 0;
      if (hpLoss === 0) return block;
      const nextHp = block.hp - hpLoss;
      if (nextHp <= 0) {
        scoreGain += block.material === 'stone' ? 170 : block.material === 'glass' ? 100 : 120;
        return null;
      }
      return { ...block, hp: nextHp };
    })
    .filter(Boolean);

  targets = targets.filter((target) => {
    const dx = bird.x - target.x;
    const dy = bird.y - target.y;
    const distance = Math.hypot(dx, dy);
    if (distance > BIRD_RADIUS + target.r) return true;
    const impactSpeed = Math.hypot(bird.vx, bird.vy);
    bird.vx *= 0.72;
    bird.vy *= 0.72;
    if (impactSpeed >= 2.4) {
      scoreGain += 500;
      return false;
    }
    return true;
  });

  if (targets.length === 0) {
    const isLastLevel = prev.levelIndex === LEVELS.length - 1;
    return {
      ...prev,
      bird: { ...bird, vx: 0, vy: 0, launched: false },
      targets,
      blocks,
      score: prev.score + scoreGain + 1000,
      status: isLastLevel ? 'campaignWon' : 'won',
      restFrames: 0,
    };
  }

  const isResting = bird.y >= GROUND_Y - BIRD_RADIUS - 0.01 && Math.abs(bird.vx) < 0.25 && Math.abs(bird.vy) < 0.25;
  const restFrames = isResting ? prev.restFrames + 1 : 0;

  if (restFrames > 26) {
    const birdsRemaining = prev.birdsRemaining - 1;
    if (birdsRemaining <= 0) {
      return {
        ...prev,
        bird: { ...bird, launched: false, vx: 0, vy: 0 },
        score: prev.score + scoreGain,
        birdsRemaining: 0,
        blocks,
        targets,
        status: 'lost',
        restFrames: 0,
      };
    }
    return {
      ...prev,
      bird: { x: SLING.x, y: SLING.y, vx: 0, vy: 0, launched: false },
      birdsRemaining,
      score: prev.score + scoreGain,
      blocks,
      targets,
      status: 'aim',
      restFrames: 0,
    };
  }

  return {
    ...prev,
    bird,
    blocks,
    targets,
    score: prev.score + scoreGain,
    status: 'flying',
    restFrames,
  };
};

function App() {
  const [game, setGame] = useState(initialGame);
  const svgRef = useRef(null);
  const pointerActiveRef = useRef(false);

  useEffect(() => {
    let frameId = 0;
    const tick = () => {
      setGame((prev) => simulate(prev));
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    if (game.status !== 'won') return;
    const timer = setTimeout(() => {
      setGame((prev) => {
        if (prev.status !== 'won') return prev;
        const nextIndex = prev.levelIndex + 1;
        return createLevelState(nextIndex, prev.score, prev.score);
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [game.status]);

  const bands = useMemo(() => {
    const birdX = game.dragging ? game.bird.x : SLING.x;
    const birdY = game.dragging ? game.bird.y : SLING.y;
    return {
      left: { x1: SLING.x - 18, y1: SLING.y - 30, x2: birdX, y2: birdY },
      right: { x1: SLING.x + 18, y1: SLING.y - 30, x2: birdX, y2: birdY },
    };
  }, [game.dragging, game.bird.x, game.bird.y]);

  const handlePointerDown = (event) => {
    if (game.status !== 'aim' || game.bird.launched) return;
    const point = getSvgPoint(event, svgRef);
    const dx = point.x - game.bird.x;
    const dy = point.y - game.bird.y;
    if (Math.hypot(dx, dy) > BIRD_RADIUS + 18) return;
    pointerActiveRef.current = true;
    const clamped = clampPull(point.x, point.y);
    setGame((prev) => ({
      ...prev,
      dragging: true,
      bird: { ...prev.bird, x: clamped.x, y: clamped.y },
    }));
  };

  const handlePointerMove = (event) => {
    if (!pointerActiveRef.current) return;
    const point = getSvgPoint(event, svgRef);
    const clamped = clampPull(point.x, point.y);
    setGame((prev) => {
      if (!prev.dragging) return prev;
      return {
        ...prev,
        bird: { ...prev.bird, x: clamped.x, y: clamped.y },
      };
    });
  };

  const handlePointerUp = () => {
    if (!pointerActiveRef.current) return;
    pointerActiveRef.current = false;
    setGame((prev) => {
      if (!prev.dragging) return prev;
      const vx = (SLING.x - prev.bird.x) * 0.22;
      const vy = (SLING.y - prev.bird.y) * 0.22;
      const tinyPull = Math.hypot(vx, vy) < 1.2;
      if (tinyPull) {
        return {
          ...prev,
          dragging: false,
          bird: { ...prev.bird, x: SLING.x, y: SLING.y, vx: 0, vy: 0 },
        };
      }
      return {
        ...prev,
        dragging: false,
        status: 'flying',
        bird: { ...prev.bird, vx, vy, launched: true },
      };
    });
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-sky-300 via-sky-100 to-meadow-200 px-4 py-5 text-slate-900 sm:px-5">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-3xl bg-white/75 p-4 shadow-lg backdrop-blur-sm"
        >
          <h1 className="text-3xl font-extrabold tracking-tight text-sling-700">Bird Barrage</h1>
          <p className="mt-2 text-base text-slate-700">
            Pull, aim, and launch your bird to knock down structures and clear every target.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGame(initialGame())}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-full bg-sling-500 px-5 py-2 text-base font-semibold text-white shadow-md transition hover:brightness-110 active:scale-[0.98]"
            >
              <RotateCcw className="h-5 w-5" />
              Restart
            </button>
            <span className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 text-base font-semibold text-sling-700 shadow">
              Level {game.level.id}: {game.level.name}
            </span>
            <span className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 text-base font-semibold text-sling-700 shadow">
              <Bird className="mr-2 h-5 w-5" />
              Birds: {game.birdsRemaining}
            </span>
            <span className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 text-base font-semibold text-sling-700 shadow">
              <Target className="mr-2 h-5 w-5" />
              Score: {game.score}
            </span>
          </div>
        </motion.header>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-sky-500 to-sky-300 shadow-2xl"
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
            className="w-full touch-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3f9cf6" />
                <stop offset="100%" stopColor="#9edcff" />
              </linearGradient>
              <linearGradient id="woodGradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#bf8b5d" />
                <stop offset="100%" stopColor="#7b4b2a" />
              </linearGradient>
              <linearGradient id="groundGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#95dc72" />
                <stop offset="100%" stopColor="#4c9e3d" />
              </linearGradient>
            </defs>

            <rect x="0" y="0" width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="url(#sky)" />
            <rect x="0" y={GROUND_Y} width={WORLD_WIDTH} height={WORLD_HEIGHT - GROUND_Y} fill="url(#groundGradient)" />

            <ellipse cx="130" cy={GROUND_Y + 8} rx="60" ry="20" fill="#4b8f35" opacity="0.8" />

            <rect x={SLING.x - 11} y={SLING.y - 88} width="22" height="92" rx="10" fill="url(#woodGradient)" />
            <rect x={SLING.x - 40} y={SLING.y + 2} width="80" height="20" rx="10" fill="#774526" />

            <line {...bands.left} stroke="#3f2010" strokeWidth="8" strokeLinecap="round" />
            <line {...bands.right} stroke="#3f2010" strokeWidth="8" strokeLinecap="round" />

            {game.blocks.map((block) => (
              <g key={block.id}>
                <rect
                  x={block.x}
                  y={block.y}
                  width={block.w}
                  height={block.h}
                  rx="5"
                  fill={materialStyle[block.material].fill}
                  stroke={materialStyle[block.material].stroke}
                  strokeWidth="4"
                />
                {block.hp === 1 && (
                  <line
                    x1={block.x + 7}
                    y1={block.y + 10}
                    x2={block.x + block.w - 7}
                    y2={block.y + block.h - 10}
                    stroke={materialStyle[block.material].stroke}
                    strokeWidth="4"
                  />
                )}
              </g>
            ))}

            {game.targets.map((target) => (
              <g key={target.id}>
                <circle
                  cx={target.x}
                  cy={target.y}
                  r={target.r}
                  fill={toneStyle[target.tone].fill}
                  stroke={toneStyle[target.tone].stroke}
                  strokeWidth="4"
                />
                <circle cx={target.x - 6} cy={target.y - 3} r="2.5" fill="#202020" />
                <circle cx={target.x + 6} cy={target.y - 3} r="2.5" fill="#202020" />
              </g>
            ))}

            <circle cx={game.bird.x} cy={game.bird.y} r={BIRD_RADIUS} fill="#da3737" stroke="#8f1e1e" strokeWidth="5" />
            <circle cx={game.bird.x + 7} cy={game.bird.y - 4} r="3.5" fill="#fff" />
            <circle cx={game.bird.x - 8} cy={game.bird.y - 4} r="3.5" fill="#fff" />
          </svg>

          {(game.status === 'won' || game.status === 'lost' || game.status === 'campaignWon') && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.28 }}
                className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
              >
                <h2 className="text-3xl font-extrabold tracking-tight text-sling-700">
                  {game.status === 'won' ? 'Level Cleared' : game.status === 'campaignWon' ? 'All Levels Cleared' : 'Out of Birds'}
                </h2>
                <p className="mt-2 text-base text-slate-700">
                  {game.status === 'won'
                    ? 'Loading next level...'
                    : game.status === 'campaignWon'
                      ? 'You finished every setup in the campaign.'
                      : 'Try this level again with a new launch angle.'}
                </p>
                {game.status !== 'won' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (game.status === 'campaignWon') {
                        setGame(initialGame());
                        return;
                      }
                      setGame(createLevelState(game.levelIndex, game.levelBaseScore, game.levelBaseScore));
                    }}
                    className="mt-4 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-sling-500 px-6 py-2 text-base font-semibold text-white transition hover:brightness-110 active:scale-[0.98]"
                  >
                    {game.status === 'campaignWon' ? 'Play Again' : 'Retry Level'}
                  </button>
                )}
              </motion.div>
            </div>
          )}
        </motion.section>

        <div className="rounded-2xl bg-white/70 p-4 text-base text-slate-700 shadow-md">
          Drag the red bird, pull opposite the targets, and release. Stronger pull gives more speed.
        </div>
      </div>
    </main>
  );
}

export default App;
