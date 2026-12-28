/**
 * Ten hand-built walls for Pixel Brick Blaster.
 *
 * Every row is exactly 8 cells wide:
 *   '.'  empty
 *   '#'  1-hit brick
 *   '@'  2-hit steel brick (cracks on the first hit)
 *   'X'  unbreakable steel brick (blocks the ball, never has to be cleared)
 *
 * Speed is the ball's starting speed in logical pixels per second; `shift`
 * rotates the five-colour brick palette so every level gets a fresh look.
 */

export const LEVEL_COLS = 8;

export interface LevelDef {
  name: string;
  speed: number;
  shift: number;
  rows: readonly string[];
}

export const LEVELS: readonly LevelDef[] = [
  {
    name: "Heart Wall",
    speed: 92,
    shift: 0,
    rows: [
      ".##..##.",
      "#@@##@@#",
      "#@####@#",
      ".#@##@#.",
      "..####..",
      "...##...",
    ],
  },
  {
    name: "Invader",
    speed: 96,
    shift: 2,
    rows: [
      "..@..@..",
      "...@@...",
      "..####..",
      ".##@@##.",
      "########",
      "#.####.#",
      "#.#..#.#",
      "...##...",
    ],
  },
  {
    name: "Pyramid",
    speed: 100,
    shift: 1,
    rows: [
      "...##...",
      "..####..",
      ".######.",
      "########",
      "@......@",
      "X......X",
    ],
  },
  {
    name: "Checkerboard",
    speed: 104,
    shift: 4,
    rows: [
      "#.#.#.#.",
      ".#.#.#.#",
      "#@#.#@#.",
      ".#.#.#.#",
      "@.@.@.@.",
    ],
  },
  {
    name: "Castle Gate",
    speed: 108,
    shift: 3,
    rows: [
      "X.####.X",
      "#.#@@#.#",
      "#.#..#.#",
      "#@#..#@#",
      "###..###",
      ".#.@@.#.",
    ],
  },
  {
    name: "Smiley",
    speed: 112,
    shift: 0,
    rows: [
      "..####..",
      ".######.",
      "##@##@##",
      "########",
      "#.####.#",
      "#..##..#",
      ".######.",
    ],
  },
  {
    name: "Hourglass",
    speed: 116,
    shift: 2,
    rows: [
      "X######X",
      ".#....#.",
      ".##@@##.",
      "..@..@..",
      ".##@@##.",
      ".#....#.",
      "X######X",
    ],
  },
  {
    name: "Fortress",
    speed: 118,
    shift: 4,
    rows: [
      "..####..",
      ".#@@@@#.",
      "#@@XX@@#",
      "#@X..X@#",
      "#@@XX@@#",
      ".#@@@@#.",
      "..####..",
    ],
  },
  {
    name: "Skull",
    speed: 120,
    shift: 1,
    rows: [
      "..####..",
      ".#@@@@#.",
      "#@#..#@#",
      "#@#..#@#",
      "#@@##@@#",
      ".#@@@@#.",
      "..#@@#..",
      "...#@#..",
    ],
  },
  {
    name: "Final Blast",
    speed: 124,
    shift: 3,
    rows: [
      "X@####@X",
      "#@#@@#@#",
      "#.#@@#.#",
      "#@#@@#@#",
      "X@####@X",
      ".#.##.#.",
      "..####..",
      "...@@...",
    ],
  },
];

export const LEVEL_COUNT = LEVELS.length;
