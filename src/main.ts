import "./styles.css";

type Direction = "up" | "right" | "down" | "left";
type Phase = "start" | "playing" | "paused" | "won" | "lost";
type Faction = "player" | "enemy";
type TileType = "empty" | "brick" | "steel" | "water" | "forest" | "base";

interface Point {
  x: number;
  y: number;
}

interface Rect extends Point {
  w: number;
  h: number;
}

interface Tile {
  type: TileType;
}

interface Level {
  id: number;
  map: string[];
  totalEnemies: number;
  spawnPoints: Point[];
  playerSpawn: Point;
  base: Point;
}

interface GameState {
  phase: Phase;
  score: number;
  level: number;
  lives: number;
  enemiesRemaining: number;
  spawnedEnemies: number;
  baseAlive: boolean;
}

interface Tank {
  id: number;
  faction: Faction;
  x: number;
  y: number;
  dir: Direction;
  speed: number;
  size: number;
  lives: number;
  fireCooldown: number;
  reloadTime: number;
  aiTimer: number;
  shotTimer: number;
  spawnShield: number;
  scoreValue: number;
}

interface Bullet {
  x: number;
  y: number;
  dir: Direction;
  speed: number;
  owner: Faction;
  active: boolean;
  size: number;
}

interface Effect {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

const maybeCanvas = document.querySelector<HTMLCanvasElement>("#game");
if (!maybeCanvas) {
  throw new Error("Canvas element #game was not found.");
}
const canvas: HTMLCanvasElement = maybeCanvas;

const maybeContext = canvas.getContext("2d");
if (!maybeContext) {
  throw new Error("2D canvas context is not available.");
}
const ctx: CanvasRenderingContext2D = maybeContext;

const TILE = 16;
const GRID = 13;
const FIELD_SIZE = TILE * GRID;
const PANEL_WIDTH = 80;
const CANVAS_WIDTH = FIELD_SIZE + PANEL_WIDTH;
const CANVAS_HEIGHT = FIELD_SIZE;
const TANK_SIZE = 14;
const MAX_ACTIVE_ENEMIES = 4;
const MOVE_KEYS = new Map<string, Direction>([
  ["ArrowUp", "up"],
  ["KeyW", "up"],
  ["ArrowRight", "right"],
  ["KeyD", "right"],
  ["ArrowDown", "down"],
  ["KeyS", "down"],
  ["ArrowLeft", "left"],
  ["KeyA", "left"],
]);

const DIR_VECTOR: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

const PIXEL_FONT: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "010", "010", "111"],
  "2": ["111", "001", "001", "111", "100", "100", "111"],
  "3": ["111", "001", "001", "111", "001", "001", "111"],
  "4": ["101", "101", "101", "111", "001", "001", "001"],
  "5": ["111", "100", "100", "111", "001", "001", "111"],
  "6": ["111", "100", "100", "111", "101", "101", "111"],
  "7": ["111", "001", "001", "010", "010", "100", "100"],
  "8": ["111", "101", "101", "111", "101", "101", "111"],
  "9": ["111", "101", "101", "111", "001", "001", "111"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["111", "010", "010", "010", "010", "010", "111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "01010", "00100", "00100", "00100", "01010", "10001"],
  Y: ["10001", "01010", "00100", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
};

const BASE_MAP = [
  "...@.....@...",
  ".##..###..##.",
  ".#...#.#...#.",
  ".#~~~...~~~#.",
  "...##...##...",
  "@..#..%..#..@",
  "...#%%%%%#...",
  ".##...#...##.",
  ".#..@@@..#...",
  "...##...##...",
  ".##..#.#..##.",
  ".....###.....",
  ".....#B#.....",
];

const TILE_BY_CHAR: Record<string, TileType> = {
  ".": "empty",
  "#": "brick",
  "@": "steel",
  "~": "water",
  "%": "forest",
  B: "base",
};

let level = createLevel(1);
let tiles = parseMap(level.map);
let state: GameState = {
  phase: "start",
  score: 0,
  level: 1,
  lives: 3,
  enemiesRemaining: level.totalEnemies,
  spawnedEnemies: 0,
  baseAlive: true,
};

let player = createPlayer(level.playerSpawn);
let enemies: Tank[] = [];
let bullets: Bullet[] = [];
let effects: Effect[] = [];
let keys = new Set<string>();
let preferredDirection: Direction = "up";
let spawnTimer = 0;
let nextId = 1;
let lastTime = performance.now();
let elapsed = 0;
let audioContext: AudioContext | null = null;

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
ctx.imageSmoothingEnabled = false;
fitCanvasToIntegerScale();
window.addEventListener("resize", fitCanvasToIntegerScale);
canvas.focus();

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft", "Space"].includes(event.code)) {
    event.preventDefault();
  }

  const direction = MOVE_KEYS.get(event.code);
  if (direction) {
    keys.add(event.code);
    preferredDirection = direction;
  }

  if (event.code === "Enter") {
    event.preventDefault();
    ensureAudio();
    startOrAdvance();
  }

  if (event.code === "KeyP") {
    togglePause();
  }

  if (event.code === "Space" && state.phase === "playing") {
    ensureAudio();
    fireFromTank(player);
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

canvas.addEventListener("pointerdown", () => {
  canvas.focus();
  ensureAudio();
  if (state.phase === "playing") {
    fireFromTank(player);
  } else {
    startOrAdvance();
  }
});

requestAnimationFrame(loop);

function fitCanvasToIntegerScale() {
  const horizontalGutter = window.innerWidth <= 560 ? 48 : 72;
  const verticalGutter = window.innerWidth <= 560 ? 100 : 132;
  const availableWidth = Math.max(CANVAS_WIDTH, window.innerWidth - horizontalGutter);
  const availableHeight = Math.max(CANVAS_HEIGHT, window.innerHeight - verticalGutter);
  const maxScale = Math.floor(Math.min(availableWidth / CANVAS_WIDTH, availableHeight / CANVAS_HEIGHT, 4));
  const scale = Math.max(1, maxScale);
  canvas.style.width = `${CANVAS_WIDTH * scale}px`;
  canvas.style.height = `${CANVAS_HEIGHT * scale}px`;
}

function loop(now: number) {
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;
  elapsed += dt;

  if (state.phase === "playing") {
    update(dt);
  } else {
    updateEffects(dt);
  }

  render();
  requestAnimationFrame(loop);
}

function update(dt: number) {
  updatePlayer(dt);
  updateEnemies(dt);
  updateSpawner(dt);
  updateBullets(dt);
  updateEffects(dt);

  if (state.enemiesRemaining <= 0 && enemies.length === 0 && state.phase === "playing") {
    state.phase = "won";
    playSound("win");
  }
}

function startOrAdvance() {
  if (state.phase === "start" || state.phase === "lost") {
    state.score = 0;
    state.lives = 3;
    loadStage(1);
    return;
  }

  if (state.phase === "won") {
    loadStage(state.level + 1);
  }
}

function togglePause() {
  if (state.phase === "playing") {
    state.phase = "paused";
    playSound("pause");
    return;
  }

  if (state.phase === "paused") {
    state.phase = "playing";
    playSound("start");
  }
}

function loadStage(stage: number) {
  level = createLevel(stage);
  tiles = parseMap(level.map);
  player = createPlayer(level.playerSpawn);
  enemies = [];
  bullets = [];
  effects = [];
  spawnTimer = 0;
  state = {
    ...state,
    phase: "playing",
    level: stage,
    enemiesRemaining: level.totalEnemies,
    spawnedEnemies: 0,
    baseAlive: true,
  };
  playSound("start");
}

function createLevel(stage: number): Level {
  return {
    id: stage,
    map: BASE_MAP,
    totalEnemies: Math.min(12 + stage * 4, 28),
    spawnPoints: [
      { x: 1, y: 1 },
      { x: 6 * TILE + 1, y: 1 },
      { x: 12 * TILE + 1, y: 1 },
    ],
    playerSpawn: { x: 4 * TILE + 1, y: 12 * TILE + 1 },
    base: { x: 6, y: 12 },
  };
}

function parseMap(map: string[]): Tile[][] {
  return map.map((row) => {
    if (row.length !== GRID) {
      throw new Error(`Level row has ${row.length} columns instead of ${GRID}.`);
    }

    return [...row].map((char) => ({ type: TILE_BY_CHAR[char] ?? "empty" }));
  });
}

function createPlayer(spawn: Point): Tank {
  return {
    id: 0,
    faction: "player",
    x: spawn.x,
    y: spawn.y,
    dir: "up",
    speed: 60,
    size: TANK_SIZE,
    lives: 1,
    fireCooldown: 0,
    reloadTime: 0.38,
    aiTimer: 0,
    shotTimer: 0,
    spawnShield: 2,
    scoreValue: 0,
  };
}

function createEnemy(spawn: Point): Tank {
  const stageBoost = Math.min(state.level * 1.5, 12);
  return {
    id: nextId++,
    faction: "enemy",
    x: spawn.x,
    y: spawn.y,
    dir: "down",
    speed: 34 + stageBoost,
    size: TANK_SIZE,
    lives: state.level > 2 && Math.random() < 0.24 ? 2 : 1,
    fireCooldown: 0.8,
    reloadTime: 0.9,
    aiTimer: 0.2,
    shotTimer: 0.8 + Math.random() * 0.8,
    spawnShield: 0.8,
    scoreValue: 100,
  };
}

function updatePlayer(dt: number) {
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  player.spawnShield = Math.max(0, player.spawnShield - dt);

  const desiredDirection = getActiveDirection();
  if (!desiredDirection) {
    return;
  }

  player.dir = desiredDirection;
  const vector = DIR_VECTOR[desiredDirection];
  moveTank(player, vector.x * player.speed * dt, vector.y * player.speed * dt);
}

function getActiveDirection(): Direction | null {
  if (isDirectionPressed(preferredDirection)) {
    return preferredDirection;
  }

  for (const direction of ["up", "right", "down", "left"] as Direction[]) {
    if (isDirectionPressed(direction)) {
      preferredDirection = direction;
      return direction;
    }
  }

  return null;
}

function isDirectionPressed(direction: Direction) {
  for (const [code, mappedDirection] of MOVE_KEYS) {
    if (mappedDirection === direction && keys.has(code)) {
      return true;
    }
  }

  return false;
}

function updateEnemies(dt: number) {
  for (const enemy of enemies) {
    enemy.fireCooldown = Math.max(0, enemy.fireCooldown - dt);
    enemy.spawnShield = Math.max(0, enemy.spawnShield - dt);
    enemy.aiTimer -= dt;
    enemy.shotTimer -= dt;

    if (enemy.aiTimer <= 0) {
      enemy.dir = chooseEnemyDirection(enemy);
      enemy.aiTimer = 0.45 + Math.random() * 0.9;
    }

    const vector = DIR_VECTOR[enemy.dir];
    const moved = moveTank(enemy, vector.x * enemy.speed * dt, vector.y * enemy.speed * dt);
    if (!moved) {
      enemy.dir = chooseEnemyDirection(enemy);
      enemy.aiTimer = 0.25;
    }

    if (enemy.shotTimer <= 0) {
      if (enemyShouldFire(enemy)) {
        fireFromTank(enemy);
      }
      enemy.shotTimer = 0.5 + Math.random() * 1.1;
    }
  }
}

function chooseEnemyDirection(enemy: Tank): Direction {
  const baseTarget = {
    x: level.base.x * TILE + TILE / 2,
    y: level.base.y * TILE + TILE / 2,
  };
  const playerTarget = { x: player.x + player.size / 2, y: player.y + player.size / 2 };
  const target = Math.random() < 0.62 ? baseTarget : playerTarget;
  const center = { x: enemy.x + enemy.size / 2, y: enemy.y + enemy.size / 2 };
  const horizontal: Direction = target.x > center.x ? "right" : "left";
  const vertical: Direction = target.y > center.y ? "down" : "up";
  const first = Math.abs(target.y - center.y) > Math.abs(target.x - center.x) ? vertical : horizontal;
  const second = first === vertical ? horizontal : vertical;
  const choices: Direction[] = [first, first, second, "down", randomDirection()];
  return choices[Math.floor(Math.random() * choices.length)];
}

function randomDirection(): Direction {
  const directions: Direction[] = ["up", "right", "down", "left"];
  return directions[Math.floor(Math.random() * directions.length)];
}

function enemyShouldFire(enemy: Tank) {
  const enemyCenter = centerOf(tankRect(enemy));
  const playerCenter = centerOf(tankRect(player));
  const baseCenter = {
    x: level.base.x * TILE + TILE / 2,
    y: level.base.y * TILE + TILE / 2,
  };

  const alignedWithPlayer =
    Math.abs(enemyCenter.x - playerCenter.x) < TILE * 0.8 ||
    Math.abs(enemyCenter.y - playerCenter.y) < TILE * 0.8;
  const alignedWithBase =
    Math.abs(enemyCenter.x - baseCenter.x) < TILE * 0.8 ||
    Math.abs(enemyCenter.y - baseCenter.y) < TILE * 0.8;

  return alignedWithPlayer || alignedWithBase || Math.random() < 0.18;
}

function updateSpawner(dt: number) {
  if (state.spawnedEnemies >= level.totalEnemies || enemies.length >= MAX_ACTIVE_ENEMIES) {
    return;
  }

  spawnTimer -= dt;
  if (spawnTimer > 0) {
    return;
  }

  const spawn = level.spawnPoints[state.spawnedEnemies % level.spawnPoints.length];
  const spawnRect: Rect = { x: spawn.x, y: spawn.y, w: TANK_SIZE, h: TANK_SIZE };
  if (!allTanks().some((tank) => rectsOverlap(spawnRect, tankRect(tank)))) {
    enemies.push(createEnemy(spawn));
    state.spawnedEnemies += 1;
    addEffect(spawn.x + 7, spawn.y + 7, "#f6d365", 0.4);
  }

  spawnTimer = 1.1;
}

function updateBullets(dt: number) {
  for (const bullet of bullets) {
    if (!bullet.active) {
      continue;
    }

    const vector = DIR_VECTOR[bullet.dir];
    bullet.x += vector.x * bullet.speed * dt;
    bullet.y += vector.y * bullet.speed * dt;

    if (bullet.x < 0 || bullet.x > FIELD_SIZE || bullet.y < 0 || bullet.y > FIELD_SIZE) {
      bullet.active = false;
      continue;
    }

    handleBulletTileCollision(bullet);
    handleBulletTankCollision(bullet);
  }

  for (let i = 0; i < bullets.length; i += 1) {
    const bullet = bullets[i];
    if (!bullet.active) {
      continue;
    }

    for (let j = i + 1; j < bullets.length; j += 1) {
      const other = bullets[j];
      if (other.active && bullet.owner !== other.owner && rectsOverlap(bulletRect(bullet), bulletRect(other))) {
        bullet.active = false;
        other.active = false;
        addEffect(bullet.x, bullet.y, "#ffffff", 0.15);
        break;
      }
    }
  }

  bullets = bullets.filter((bullet) => bullet.active);
}

function updateEffects(dt: number) {
  for (const effect of effects) {
    effect.life -= dt;
  }

  effects = effects.filter((effect) => effect.life > 0);
}

function fireFromTank(tank: Tank) {
  if (tank.fireCooldown > 0) {
    return;
  }

  if (tank.faction === "player" && bullets.some((bullet) => bullet.owner === "player" && bullet.active)) {
    return;
  }

  const vector = DIR_VECTOR[tank.dir];
  const center = centerOf(tankRect(tank));
  bullets.push({
    x: center.x - 1 + vector.x * 8,
    y: center.y - 1 + vector.y * 8,
    dir: tank.dir,
    speed: tank.faction === "player" ? 128 : 104,
    owner: tank.faction,
    active: true,
    size: 3,
  });
  tank.fireCooldown = tank.reloadTime;
  playSound("shoot");
}

function moveTank(tank: Tank, dx: number, dy: number) {
  const nextX = clamp(tank.x + dx, 0, FIELD_SIZE - tank.size);
  const nextY = clamp(tank.y + dy, 0, FIELD_SIZE - tank.size);
  const nextRect = tankRect(tank, nextX, nextY);

  if (isBlockedForTank(nextRect) || collidesWithTank(tank, nextRect)) {
    return false;
  }

  tank.x = nextX;
  tank.y = nextY;
  return true;
}

function isBlockedForTank(rect: Rect) {
  const startCol = Math.floor(rect.x / TILE);
  const endCol = Math.floor((rect.x + rect.w - 1) / TILE);
  const startRow = Math.floor(rect.y / TILE);
  const endRow = Math.floor((rect.y + rect.h - 1) / TILE);

  for (let row = startRow; row <= endRow; row += 1) {
    for (let col = startCol; col <= endCol; col += 1) {
      if (row < 0 || row >= GRID || col < 0 || col >= GRID) {
        return true;
      }

      const type = tiles[row][col].type;
      if (type === "brick" || type === "steel" || type === "water" || (type === "base" && state.baseAlive)) {
        return true;
      }
    }
  }

  return false;
}

function collidesWithTank(tank: Tank, rect: Rect) {
  return allTanks().some((other) => other.id !== tank.id && rectsOverlap(rect, tankRect(other)));
}

function handleBulletTileCollision(bullet: Bullet) {
  if (!bullet.active) {
    return;
  }

  const center = centerOf(bulletRect(bullet));
  const col = Math.floor(center.x / TILE);
  const row = Math.floor(center.y / TILE);
  if (row < 0 || row >= GRID || col < 0 || col >= GRID) {
    bullet.active = false;
    return;
  }

  const tile = tiles[row][col];
  if (tile.type === "brick") {
    tile.type = "empty";
    bullet.active = false;
    addEffect(col * TILE + TILE / 2, row * TILE + TILE / 2, "#f28c38", 0.25);
    playSound("hit");
  }

  if (tile.type === "steel") {
    bullet.active = false;
    addEffect(center.x, center.y, "#d7d7d7", 0.18);
    playSound("clank");
  }

  if (tile.type === "base" && state.baseAlive) {
    state.baseAlive = false;
    bullet.active = false;
    state.phase = "lost";
    addEffect(col * TILE + TILE / 2, row * TILE + TILE / 2, "#ff4a2e", 0.9);
    playSound("lose");
  }
}

function handleBulletTankCollision(bullet: Bullet) {
  if (!bullet.active) {
    return;
  }

  if (bullet.owner === "player") {
    const target = enemies.find((enemy) => rectsOverlap(bulletRect(bullet), tankRect(enemy)));
    if (!target || target.spawnShield > 0) {
      return;
    }

    target.lives -= 1;
    bullet.active = false;
    addEffect(target.x + target.size / 2, target.y + target.size / 2, "#ffce54", 0.35);

    if (target.lives <= 0) {
      enemies = enemies.filter((enemy) => enemy.id !== target.id);
      state.score += target.scoreValue;
      state.enemiesRemaining -= 1;
      addEffect(target.x + target.size / 2, target.y + target.size / 2, "#ff4a2e", 0.65);
      playSound("boom");
    } else {
      playSound("hit");
    }
    return;
  }

  if (player.spawnShield <= 0 && rectsOverlap(bulletRect(bullet), tankRect(player))) {
    bullet.active = false;
    damagePlayer();
  }
}

function damagePlayer() {
  state.lives -= 1;
  addEffect(player.x + player.size / 2, player.y + player.size / 2, "#ff4a2e", 0.65);

  if (state.lives <= 0) {
    state.phase = "lost";
    playSound("lose");
    return;
  }

  player = createPlayer(level.playerSpawn);
  playSound("boom");
}

function allTanks() {
  return [player, ...enemies];
}

function tankRect(tank: Tank, x = tank.x, y = tank.y): Rect {
  return { x, y, w: tank.size, h: tank.size };
}

function bulletRect(bullet: Bullet): Rect {
  return { x: bullet.x, y: bullet.y, w: bullet.size, h: bullet.size };
}

function centerOf(rect: Rect): Point {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

function rectsOverlap(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function addEffect(x: number, y: number, color: string, maxLife: number) {
  effects.push({ x, y, life: maxLife, maxLife, color });
}

function render() {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawField();
  drawTanks();
  drawBullets();
  drawEffects();
  drawForestCanopy();
  drawPanel();
  drawOverlay();
}

function drawField() {
  ctx.fillStyle = "#171712";
  ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);

  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) {
      const x = col * TILE;
      const y = row * TILE;
      drawGroundTexture(x, y, row, col);
      const type = tiles[row][col].type;

      if (type === "brick") {
        drawBrick(x, y);
      } else if (type === "steel") {
        drawSteel(x, y);
      } else if (type === "water") {
        drawWater(x, y, row, col);
      } else if (type === "base") {
        drawBase(x, y);
      }
    }
  }
}

function drawGroundTexture(x: number, y: number, row: number, col: number) {
  ctx.fillStyle = (row + col) % 2 === 0 ? "#191912" : "#15150f";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "rgba(230, 210, 145, 0.08)";
  if ((row * 3 + col) % 4 === 0) {
    ctx.fillRect(x + 3, y + 12, 2, 1);
  }
  if ((row + col * 2) % 5 === 0) {
    ctx.fillRect(x + 11, y + 4, 1, 2);
  }
}

function drawBrick(x: number, y: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, TILE, TILE);
  ctx.clip();

  ctx.fillStyle = "#7e2f1d";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#c46a38";
  for (let row = 0; row < 4; row += 1) {
    const offset = row % 2 === 0 ? 0 : 4;
    for (let col = -1; col < 3; col += 1) {
      ctx.fillRect(x + offset + col * 8 + 1, y + row * 4 + 1, 6, 2);
    }
  }
  ctx.fillStyle = "#37150e";
  ctx.fillRect(x, y + 3, TILE, 1);
  ctx.fillRect(x, y + 7, TILE, 1);
  ctx.fillRect(x, y + 11, TILE, 1);
  ctx.restore();
}

function drawSteel(x: number, y: number) {
  ctx.fillStyle = "#575d62";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#aeb7b4";
  ctx.fillRect(x + 2, y + 2, 5, 5);
  ctx.fillRect(x + 9, y + 9, 5, 5);
  ctx.fillStyle = "#252a2f";
  ctx.fillRect(x + 8, y + 1, 1, 14);
  ctx.fillRect(x + 1, y + 8, 14, 1);
}

function drawWater(x: number, y: number, row: number, col: number) {
  ctx.fillStyle = "#0e3f57";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#32b0c7";
  const wobble = Math.floor(elapsed * 5 + row + col) % 4;
  ctx.fillRect(x + 2 + wobble, y + 4, 8, 1);
  ctx.fillRect(x + 6 - wobble, y + 10, 8, 1);
  ctx.fillStyle = "#0a2539";
  ctx.fillRect(x, y + 15, TILE, 1);
}

function drawBase(x: number, y: number) {
  if (!state.baseAlive) {
    ctx.fillStyle = "#2b2118";
    ctx.fillRect(x + 2, y + 7, 12, 7);
    ctx.fillStyle = "#9a3b20";
    ctx.fillRect(x + 4, y + 10, 3, 3);
    ctx.fillRect(x + 10, y + 8, 2, 5);
    return;
  }

  ctx.fillStyle = "#3f3a24";
  ctx.fillRect(x + 2, y + 8, 12, 6);
  ctx.fillStyle = "#e0bd54";
  ctx.fillRect(x + 5, y + 3, 6, 7);
  ctx.fillStyle = "#ffe08a";
  ctx.fillRect(x + 7, y + 1, 2, 4);
  ctx.fillStyle = "#171712";
  ctx.fillRect(x + 6, y + 6, 4, 2);
}

function drawForestCanopy() {
  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) {
      if (tiles[row][col].type !== "forest") {
        continue;
      }

      const x = col * TILE;
      const y = row * TILE;
      ctx.fillStyle = "rgba(26, 91, 35, 0.88)";
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = "rgba(89, 184, 76, 0.76)";
      ctx.fillRect(x + 2, y + 2, 4, 4);
      ctx.fillRect(x + 9, y + 3, 5, 3);
      ctx.fillRect(x + 4, y + 10, 7, 4);
      ctx.fillStyle = "rgba(8, 36, 16, 0.72)";
      ctx.fillRect(x + 1, y + 13, 13, 2);
    }
  }
}

function drawTanks() {
  drawTank(player);
  for (const enemy of enemies) {
    drawTank(enemy);
  }
}

function drawTank(tank: Tank) {
  const x = Math.round(tank.x);
  const y = Math.round(tank.y);
  const playerPalette = ["#d9b33d", "#4d7b36", "#fff0a4", "#211b0d"];
  const enemyPalette = tank.lives > 1 ? ["#cfd1ce", "#b13e2f", "#ffffff", "#201313"] : ["#b74a2e", "#5e6872", "#ffd2a0", "#1a1110"];
  const [body, tread, accent, dark] = tank.faction === "player" ? playerPalette : enemyPalette;

  if (tank.spawnShield > 0 && Math.floor(elapsed * 12) % 2 === 0) {
    ctx.strokeStyle = tank.faction === "player" ? "#fff0a4" : "#ffd464";
    ctx.strokeRect(x - 1, y - 1, tank.size + 2, tank.size + 2);
  }

  ctx.fillStyle = "#050505";
  ctx.fillRect(x - 1, y - 1, tank.size + 2, tank.size + 2);

  ctx.fillStyle = tread;
  if (tank.dir === "up" || tank.dir === "down") {
    ctx.fillRect(x, y, 3, 14);
    ctx.fillRect(x + 11, y, 3, 14);
  } else {
    ctx.fillRect(x, y, 14, 3);
    ctx.fillRect(x, y + 11, 14, 3);
  }

  ctx.fillStyle = body;
  ctx.fillRect(x + 3, y + 3, 8, 8);
  ctx.fillStyle = accent;
  ctx.fillRect(x + 5, y + 5, 4, 4);
  ctx.fillStyle = dark;
  ctx.fillRect(x + 6, y + 6, 2, 2);

  ctx.fillStyle = dark;
  if (tank.dir === "up") {
    ctx.fillRect(x + 5, y - 3, 4, 8);
  } else if (tank.dir === "down") {
    ctx.fillRect(x + 5, y + 9, 4, 8);
  } else if (tank.dir === "left") {
    ctx.fillRect(x - 3, y + 5, 8, 4);
  } else {
    ctx.fillRect(x + 9, y + 5, 8, 4);
  }

  ctx.fillStyle = body;
  if (tank.dir === "up") {
    ctx.fillRect(x + 6, y - 2, 2, 7);
  } else if (tank.dir === "down") {
    ctx.fillRect(x + 6, y + 9, 2, 7);
  } else if (tank.dir === "left") {
    ctx.fillRect(x - 2, y + 6, 7, 2);
  } else {
    ctx.fillRect(x + 9, y + 6, 7, 2);
  }
}

function drawBullets() {
  for (const bullet of bullets) {
    ctx.fillStyle = "#050505";
    ctx.fillRect(Math.round(bullet.x) - 1, Math.round(bullet.y) - 1, bullet.size + 2, bullet.size + 2);
    ctx.fillStyle = bullet.owner === "player" ? "#fff4ba" : "#ff6b3a";
    ctx.fillRect(Math.round(bullet.x), Math.round(bullet.y), bullet.size, bullet.size);
  }
}

function drawEffects() {
  for (const effect of effects) {
    const progress = effect.life / effect.maxLife;
    const radius = Math.max(1, Math.floor((1 - progress) * 8));
    ctx.fillStyle = effect.color;
    ctx.fillRect(Math.round(effect.x - radius / 2), Math.round(effect.y - radius / 2), radius, radius);
    ctx.fillStyle = "#fff0a4";
    ctx.fillRect(Math.round(effect.x), Math.round(effect.y), 2, 2);
  }
}

function drawPanel() {
  const panelX = FIELD_SIZE;
  ctx.fillStyle = "#0d0d0b";
  ctx.fillRect(panelX, 0, PANEL_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = "#2e2417";
  ctx.fillRect(panelX, 0, 2, CANVAS_HEIGHT);

  drawPixelText("STAGE", panelX + 10, 10, "#e8d9a7", 8);
  drawPixelText(String(state.level).padStart(2, "0"), panelX + 24, 22, "#ffd464", 10);

  drawPixelText("SCORE", panelX + 10, 42, "#e8d9a7", 8);
  drawPixelText(String(state.score).padStart(6, "0"), panelX + 10, 54, "#ffffff", 8);

  drawPixelText("LIFE", panelX + 10, 76, "#e8d9a7", 8);
  for (let i = 0; i < Math.max(0, state.lives); i += 1) {
    drawMiniTank(panelX + 12 + i * 12, 89, "#d9b33d");
  }

  drawPixelText("ENEMY", panelX + 10, 110, "#e8d9a7", 8);
  const markers = Math.max(0, state.enemiesRemaining);
  for (let i = 0; i < markers; i += 1) {
    const x = panelX + 12 + (i % 5) * 10;
    const y = 123 + Math.floor(i / 5) * 8;
    drawMiniTank(x, y, "#b74a2e");
  }
}

function drawMiniTank(x: number, y: number, color: string) {
  ctx.fillStyle = "#2b2b28";
  ctx.fillRect(x, y, 8, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 1, 4, 4);
  ctx.fillRect(x + 3, y - 1, 2, 3);
}

function drawOverlay() {
  if (state.phase === "playing") {
    return;
  }

  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);

  if (state.phase === "start") {
    drawPixelText("TANK GUARD", 38, 72, "#ffd464", 16);
    drawPixelText("START", 82, 104, "#ffffff", 10);
  }

  if (state.phase === "paused") {
    drawPixelText("PAUSED", 72, 92, "#ffffff", 14);
  }

  if (state.phase === "won") {
    drawPixelText("STAGE CLEAR", 42, 74, "#57c165", 14);
    drawPixelText("START", 82, 106, "#ffffff", 10);
  }

  if (state.phase === "lost") {
    drawPixelText("BASE LOST", 58, 74, "#ff4a2e", 14);
    drawPixelText("START", 82, 106, "#ffffff", 10);
  }
}

function drawPixelText(text: string, x: number, y: number, color: string, size: number) {
  ctx.fillStyle = color;
  const scale = Math.max(1, Math.floor(size / 7));
  let cursorX = x;

  for (const rawChar of text.toUpperCase()) {
    if (rawChar === " ") {
      cursorX += 4 * scale;
      continue;
    }

    const glyph = PIXEL_FONT[rawChar];
    if (!glyph) {
      cursorX += 4 * scale;
      continue;
    }

    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] === "1") {
          ctx.fillRect(cursorX + col * scale, y + row * scale, scale, scale);
        }
      }
    }

    cursorX += (glyph[0].length + 1) * scale;
  }
}

function ensureAudio() {
  if (!audioContext) {
    audioContext = new AudioContext();
  }

  if (audioContext.state === "suspended") {
    void audioContext.resume();
  }
}

function playSound(kind: "shoot" | "hit" | "clank" | "boom" | "start" | "pause" | "win" | "lose") {
  if (!audioContext) {
    return;
  }

  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  const settings = {
    shoot: { frequency: 420, end: 120, duration: 0.08, gain: 0.06, type: "square" as OscillatorType },
    hit: { frequency: 180, end: 90, duration: 0.12, gain: 0.08, type: "sawtooth" as OscillatorType },
    clank: { frequency: 660, end: 330, duration: 0.06, gain: 0.04, type: "square" as OscillatorType },
    boom: { frequency: 90, end: 40, duration: 0.22, gain: 0.11, type: "sawtooth" as OscillatorType },
    start: { frequency: 220, end: 440, duration: 0.15, gain: 0.07, type: "square" as OscillatorType },
    pause: { frequency: 180, end: 180, duration: 0.08, gain: 0.05, type: "triangle" as OscillatorType },
    win: { frequency: 330, end: 660, duration: 0.28, gain: 0.08, type: "triangle" as OscillatorType },
    lose: { frequency: 160, end: 45, duration: 0.42, gain: 0.1, type: "sawtooth" as OscillatorType },
  }[kind];

  oscillator.type = settings.type;
  oscillator.frequency.setValueAtTime(settings.frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(settings.end, now + settings.duration);
  gain.gain.setValueAtTime(settings.gain, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + settings.duration);
  oscillator.start(now);
  oscillator.stop(now + settings.duration);
}
