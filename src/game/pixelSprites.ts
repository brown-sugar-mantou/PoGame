import type { SpriteKind } from './types';

interface SpriteRecipe {
  grid: string[];
  palette: Record<string, string>;
  scale: number;
}

const RECIPES: Partial<Record<SpriteKind, SpriteRecipe>> = {
  hero_f: {
    scale: 2.6,
    palette: {
      '.': '',
      K: '#090d16',
      H: '#1e293b',
      S: '#f5cfa0',
      C: '#00f0ff',
      R: '#64748b',
      D: '#334155',
      W: '#e2e8f0',
      B: '#475569',
    },
    grid: [
      '....KKKKKK......',
      '...KHHHHHHK.....',
      '..KHHHHHHHHK....',
      '..KHSSSSSSHK....',
      '..KHSKSSKSHK....',
      '...KSSSSSSK.....',
      '..KKRRRRRRKK....',
      '.KDRRCCCCRRDK...',
      '.KDRRRRRRRRDK.W.',
      '..KDRRRRRRDK.WW.',
      '..KDRRBBBRDKWW..',
      '...KDRRRRDKK....',
      '...KDK..KDK.....',
      '...KDK..KDK.....',
      '..KKK....KKK....',
      '................',
    ],
  },
  hero_a: {
    scale: 2.7,
    palette: {
      '.': '',
      K: '#060911',
      H: '#0f172a',
      S: '#f7d5aa',
      C: '#00f0ff',
      G: '#ffd700',
      R: '#1e1b4b',
      D: '#312e81',
      W: '#f8fafc',
    },
    grid: [
      '....KKGGKK......',
      '...KHHHHHHK.....',
      '..KHHHHHHHHK.C..',
      '..KHSSSSSSHK....',
      '..KHSCSSCSHK....',
      '...KSSSSSSK.....',
      '.CKGRRRRRRGKC...',
      '.KDRRCCCCRRDK.G.',
      '.KDRGGRRGGRDKWW.',
      '..KDRRRRRRDKWW..',
      '..KDRGGGGDRKW...',
      '...KDRRRRDK.....',
      '...KDK..KDK.....',
      '..KGGK..KGGK....',
      '..KKK....KKK....',
      '................',
    ],
  },
  hero_god: {
    scale: 2.9,
    palette: {
      '.': '',
      K: '#060911',
      G: '#ffd700',
      Y: '#fef08a',
      C: '#00f0ff',
      W: '#f8fafc',
      S: '#ffe0bd',
      P: '#ff2e63',
    },
    grid: [
      '..GGCCCCCCGG....',
      '.G..KYYYYK..G...',
      '..KWWWWWWWWK....',
      '..KWSSSSSSWK.C..',
      '..KWSCSCSCWK....',
      '...KSSSSSSK.....',
      '.CKGWWWWWWGKC...',
      'KGWGGCCCCGGWGK..',
      'KGWGPWWWWPGWGK..',
      '.KWWGWWWWGWWK...',
      '..KWWGGGGWWK....',
      '..KWWK..KWWK....',
      '..KGGK..KGGK....',
      '..KCCK..KCCK....',
      '..KKK....KKK....',
      '................',
    ],
  },
  slime: {
    scale: 2.3,
    palette: {
      '.': '',
      K: '#081b14',
      G: '#2af598',
      D: '#059669',
      L: '#bbf7d0',
      E: '#ff2e63',
    },
    grid: [
      '................',
      '.....KKKKKK.....',
      '...KKGGGGGGKK...',
      '..KGGLLGGGGGGK..',
      '.KGGLLGGGGGGGGK.',
      '.KGGGGGGGGGGGGK.',
      'KGGGEGGGGGEGGGGK',
      'KGGGEGGGGGEGGGGK',
      'KGGGGGGGGGGGGGGK',
      'KDDDDDDDDDDDDDDK',
      '.KDDDDDDDDDDDDK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  boar: {
    scale: 2.4,
    palette: {
      '.': '',
      K: '#120b09',
      B: '#92400e',
      D: '#5c240a',
      L: '#d97706',
      W: '#f8fafc',
      E: '#ef4444',
    },
    grid: [
      '................',
      '....KKKKKKKK....',
      '..KKBBBBBBBBKK..',
      '.KBBLLBBBBBBBBK.',
      'KBBBBBBBBBBBBBBK',
      'KBBBEBBBBBEBBBBK',
      'KBBWBBBBBBBWBBBK',
      'KDDWWDDDDDWWDDDK',
      '.KDDDDDDDDDDDDK.',
      '.KDK.KDK.KDK.KDK',
      '..K...K...K...K.',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  goblin: {
    scale: 2.4,
    palette: {
      '.': '',
      K: '#090d16',
      G: '#65a30d',
      D: '#3f6212',
      E: '#facc15',
      R: '#991b1b',
      W: '#e2e8f0',
    },
    grid: [
      '................',
      '..KK..KKKK..KK..',
      '.KGGKKGGGGKKGGK.',
      '..KKGGGGGGGGKK..',
      '...KGGEGGEGGK...',
      '...KGGGGGGGGK...',
      '..KKRRRRRRRRKK..',
      '.KDRRRRRRRRRRDK.',
      '..KDRRRRRRRRDKW.',
      '...KDDDDDDDDKWW.',
      '...KDK....KDK...',
      '..KKK......KKK..',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  bomber: {
    scale: 2.4,
    palette: {
      '.': '',
      K: '#090d16',
      G: '#84cc16',
      R: '#ef4444',
      O: '#f97316',
      Y: '#fef08a',
      D: '#1e293b',
    },
    grid: [
      '.......YY.......',
      '......OOR.......',
      '....KKDDDDKK....',
      '...KDDDDDDDDK...',
      '..KGGDDDDDDGGK..',
      '..KGGGGGGGGGGK..',
      '..KGRGGRRGGRGK..',
      '..KGGGGGGGGGGK..',
      '..KRRRRRRRRRRK..',
      '..KRRROOOORRRK..',
      '...KDK....KDK...',
      '..KKK......KKK..',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  skeleton: {
    scale: 2.5,
    palette: {
      '.': '',
      K: '#090d16',
      W: '#e2e8f0',
      S: '#94a3b8',
      P: '#c084fc',
      C: '#38bdf8',
    },
    grid: [
      '....KKKKKKKK....',
      '...KWWWWWWWWK...',
      '..KWWWWWWWWWWK..',
      '..KWWPKWWKPWWK..',
      '..KWWWWKKWWWWK..',
      '...KWSWWWWWSK...',
      '....KKKKKKKK....',
      '..KWWWSWWWSWWK..',
      '..K.KWWWWWWK.K..',
      '....KWKWWKWK.C..',
      '....KWWWWWWKCC..',
      '...KWK....KWK...',
      '...KWK....KWK...',
      '..KKK......KKK..',
      '................',
      '................',
    ],
  },
  necromancer: {
    scale: 2.5,
    palette: {
      '.': '',
      K: '#06050e',
      P: '#7e22ce',
      L: '#c084fc',
      C: '#00f0ff',
      D: '#3b0764',
    },
    grid: [
      '.....KKKKKK.....',
      '...KKPPPPPPKK...',
      '..KPPKKKKKKPPK..',
      '..KPKKCKKCKKPK..',
      '..KPKKKKKKKKPK..',
      '..KPPPPLLLPPPK..',
      '.KDPPPPPPPPPPDK.',
      '.KDPPLPPPPPLPDKC',
      '.KDPPPPPPPPPPDKC',
      '..KDDDDDDDDDDK..',
      '..KDDPDDDDPDDK..',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  disciple: {
    scale: 2.5,
    palette: {
      '.': '',
      K: '#090d16',
      H: '#1e293b',
      S: '#f1c27d',
      B: '#3b82f6',
      W: '#e2e8f0',
      R: '#ef4444',
    },
    grid: [
      '....KKKKKK......',
      '...KHHHHHHK.....',
      '..KHSSSSSSHK....',
      '..KHSKSSKSHK....',
      '...KSSSSSSK.....',
      '..KKWWWWWWKK....',
      '.KBBWWBBWWBBK...',
      '.KBBWWWWWWBBK.R.',
      '..KBBWWWWBBK.RR.',
      '...KBBBBBBK.....',
      '...KBK..KBK.....',
      '..KKK....KKK....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  enforcer: {
    scale: 2.5,
    palette: {
      '.': '',
      K: '#070512',
      P: '#a855f7',
      R: '#ff2e63',
      D: '#4c1d95',
      W: '#f8fafc',
    },
    grid: [
      '....KKKKKKKK....',
      '..KKDDDDDDDDKK..',
      '.KDDPPPPPPPPDDK.',
      '.KDPPRPPPPPRPDK.',
      '.KDPPWPPPPPWPDK.',
      '.KDDPPPPPPPPDDK.',
      '..KDDDDDDDDDDK..',
      '..KDPDDPPDDPDK..',
      '..KDK.KPPK.KDK..',
      '..KK...KK...KK..',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  gold_goblin: {
    scale: 2.5,
    palette: {
      '.': '',
      K: '#140c00',
      G: '#ffd700',
      Y: '#fef08a',
      O: '#f59e0b',
      E: '#00f0ff',
    },
    grid: [
      '....YY....YY....',
      '..KKGGKKKKGGKK..',
      '.KGGGGYYYYGGGGK.',
      '..KGGGEGGEGGGK..',
      '..KGGGGGGGGGGK..',
      '.KOOOGGGGGGOOOK.',
      'KOOYYYYYYYYYYOOK',
      'KOOOGGGGGGGGOOOK',
      '.KOOOOOOOOOOOOK.',
      '..KOGK....KGOK..',
      '..KKK......KKK..',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  boss_slime: {
    scale: 4.2,
    palette: {
      '.': '',
      K: '#071c14',
      G: '#2af598',
      D: '#047857',
      L: '#bbf7d0',
      Y: '#ffd700',
      R: '#ff2e63',
    },
    grid: [
      '....Y..YY..Y....',
      '....YYYYYYYY....',
      '...KKYYYYYYKK...',
      '..KGGGRRRRGGGK..',
      '.KGGLLGYYGLLGGK.',
      'KGGGGGGYYGGGGGGK',
      'KGGGRRGGGGRRGGGK',
      'KGGGRRGGGGRRGGGK',
      'KGGGGGGGGGGGGGGK',
      'KGGDDDDDDDDDDGGK',
      'KDDDDDDDDDDDDDDK',
      '.KDDDDDDDDDDDDK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
      '................',
    ],
  },
  boss_goblin: {
    scale: 4.2,
    palette: {
      '.': '',
      K: '#0f0a06',
      Y: '#ffd700',
      O: '#d97706',
      G: '#65a30d',
      R: '#ff2e63',
      W: '#f8fafc',
    },
    grid: [
      '...Y..YYYY..Y...',
      '...YYYYYYYYYY...',
      '.KKGKKGGGGKKGKK.',
      '..KGGGRGGRGGGK..',
      '..KGGGWGGWGGGK..',
      '.KYYYYRRRRYYYYK.',
      'KYYOYYYYYYYYOYYK',
      'KYYORRRRRRRROYYK',
      'KYYOYYYYYYYYOYYK',
      '.KOOOOYYYYOOOOK.',
      '..KOOK....KOOK..',
      '..KKK......KKK..',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  boss_dragon: {
    scale: 4.6,
    palette: {
      '.': '',
      K: '#070512',
      W: '#e2e8f0',
      S: '#94a3b8',
      P: '#c084fc',
      C: '#00f0ff',
      R: '#ff2e63',
    },
    grid: [
      '.P..KK....KK..P.',
      'P.KWWK....KWWK.P',
      '..KWWWWWWWWWWK..',
      '.KWWPWWWWWWPWWK.',
      'KWWWRPWWWWPRWWWK',
      'KWWWWWWWWWWWWWWK',
      'KWSWWWWWWWWWWWSK',
      '.KWKWWKWWKWWKWK.',
      '..KCCWWWWWWCCK..',
      '.KPPKSSSSSSKPPK.',
      'KPP..KWWWWK..PPK',
      '.....KSSSSK.....',
      '....KWK..KWK....',
      '....KK....KK....',
      '................',
      '................',
    ],
  },
  boss_aotian: {
    scale: 4.3,
    palette: {
      '.': '',
      K: '#090d16',
      W: '#f8fafc',
      G: '#ffd700',
      R: '#ff2e63',
      S: '#f7d5aa',
      H: '#0f172a',
    },
    grid: [
      '....KKGGGGKK....',
      '...KHHHHHHHHK...',
      '..KHHSSSSSSHHK..',
      '..KHSRSSSSSRHK..',
      '...KSSSSSSSSK...',
      '.KKGWWWWWWWWGKK.',
      'KRRGWWGGGGWWGRRK',
      'KRRGWWWWWWWWGRRK',
      '.KWWGGRRRRGGWWK.',
      '..KWWWWWWWWWWK..',
      '..KWWG....GWWK..',
      '..KGGK....KGGK..',
      '..KKK......KKK..',
      '................',
      '................',
      '................',
    ],
  },
  boss_thunder: {
    scale: 4.5,
    palette: {
      '.': '',
      K: '#061224',
      C: '#00f0ff',
      W: '#f8fafc',
      G: '#ffd700',
      B: '#0284c7',
    },
    grid: [
      '..CCGGWWWWGGCC..',
      '.C..KWWWWWWK..C.',
      '..KWWCCGGCCWWK..',
      '.KWWCWCCCCWCWWK.',
      '.KWWCCCCCCCCWWK.',
      '..KBBWWWWWWBBK..',
      'CCKBBWWGGWWBBKCC',
      '.CKBBBBBBBBBBKC.',
      '..KBBCCBBCCBBK..',
      '...KCCCCCCCCK...',
      '..C.KBB..BBK.C..',
      '....KK....KK....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  boss_chaos: {
    scale: 4.8,
    palette: {
      '.': '',
      K: '#06040a',
      R: '#ff2e63',
      G: '#ffd700',
      C: '#00f0ff',
      P: '#7e22ce',
      D: '#1e1033',
    },
    grid: [
      'C.RRGGGGGGGGRR.C',
      '.RPPDDDDDDDDPPR.',
      'RPPDDRGDDGRDDPPR',
      'PPDDDRRGGGRDDDPP',
      'PDDDDDDDDDDDDDDP',
      'PDDDRGCCCCGRDDDP',
      'PPDDDDDDDDDDDDPP',
      '.RPPDDGGGGDDPPR.',
      '..RRPPDDDDPPRR..',
      '.C..RRPPPPRR..C.',
      '....C.RRRR.C....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
};

interface BakedSprite {
  normal: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  width: number;
  height: number;
}

const cache = new Map<SpriteKind, BakedSprite>();

function bake(kind: SpriteKind): BakedSprite {
  const existing = cache.get(kind);
  if (existing) return existing;

  const recipe = RECIPES[kind] ?? RECIPES.slime!;
  const rows = recipe.grid.length;
  const cols = recipe.grid[0].length;
  const px = Math.max(2, Math.round(recipe.scale));
  const width = cols * px;
  const height = rows * px;

  const normal = document.createElement('canvas');
  normal.width = width;
  normal.height = height;
  const nCtx = normal.getContext('2d')!;
  nCtx.imageSmoothingEnabled = false;

  const flash = document.createElement('canvas');
  flash.width = width;
  flash.height = height;
  const fCtx = flash.getContext('2d')!;
  fCtx.imageSmoothingEnabled = false;

  for (let y = 0; y < rows; y++) {
    const row = recipe.grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      const color = recipe.palette[ch];
      if (!color) continue;
      nCtx.fillStyle = color;
      nCtx.fillRect(x * px, y * px, px, px);
      fCtx.fillStyle = '#ffffff';
      fCtx.fillRect(x * px, y * px, px, px);
    }
  }

  const baked = { normal, flash, width, height };
  cache.set(kind, baked);
  return baked;
}

export function getBakedSprite(kind: SpriteKind): BakedSprite {
  return bake(kind);
}

export function getSpriteDataUrl(kind: SpriteKind): string {
  if (typeof document === 'undefined') return '';
  return bake(kind).normal.toDataURL();
}
