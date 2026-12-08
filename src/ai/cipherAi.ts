import { ask } from '@/ai/client';
import { bus } from '@/core/EventBus';
import type { LevelDef, SpawnSpec, ThemeName } from '@/types';
import { seededRandom } from '@/utils/math';
import { validateLevel } from '@/utils/validateLevel';

export interface GeneratedStageResult {
  level: LevelDef;
  source: 'ai' | 'procedural';
}

const AI_LEVEL_SYSTEM = `You design 2D platformer levels for Decodify. Reply with one valid JSON object only, no markdown fences or commentary.
Schema:
{
  "id": "ai-lab",
  "world": 2,
  "name": string,
  "theme": "meadow" | "cave" | "dusk" | "cyber" | "skyline",
  "playerStart": { "x": 2, "y": 11 },
  "legend": { "#": "solid", "=": "oneway", "^": "spike", "S": "spring" },
  "map": string[],
  "objects": [{ "type": string, "x": number, "y": number }],
  "hint": string
}
Rules:
- map must have 15 rows, each exactly 48 characters wide.
- Bottom two rows (13 and 14) must mostly be '#' solid ground; leave gaps <= 3 chars.
- '.' is empty. Only use '.', '#', '=', '^', 'S' in map.
- playerStart must be on an empty '.' tile above solid ground.
- Include exactly one { "type": "goal", "x": 45, "y": 12 } above solid floor.
- Include 6-10 "coin", 3 "data.fragment", 1 "checkpoint", and 2-3 "enemy.walker" or "enemy.drone".`;

function parseJsonObject(text: string): unknown | null {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

/**
 * Asynchronously request reactive NPC lines for the current level and run
 * state. Returns null on any network/timeout/gateway failure so the NPC keeps
 * its authored offline fallback lines.
 */
export async function fetchDynamicNpcLines(
  npcName: string,
  level: LevelDef,
  deaths: number,
): Promise<string[] | null> {
  bus.emit('ai:status', { status: 'thinking', detail: `Syncing ${npcName}` });

  const prompt = [
    `You are ${npcName}, a friendly guide inside the 2D platformer Decodify.`,
    `The player is in stage "${level.name}" (${level.theme ?? 'meadow'} theme) and has ${deaths} deaths so far.`,
    `Write exactly 3 short dialogue lines (max 12 words each) giving playful encouragement or gameplay tips about jumping, Phase Dash (Shift/X), or Cipher Switches.`,
    `One line per line. No numbering, no quotes.`,
  ].join('\n');

  const reply = await ask(prompt, { temperature: 0.75 });
  if (!reply) {
    bus.emit('ai:status', { status: 'offline', detail: 'Offline fallback active' });
    return null;
  }

  const lines = reply
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.\s"']+/, '').replace(/["']+$/, '').trim())
    .filter(Boolean)
    .slice(0, 4);

  if (lines.length === 0) {
    bus.emit('ai:status', { status: 'offline', detail: 'Offline fallback active' });
    return null;
  }

  bus.emit('ai:status', { status: 'online', detail: 'AI dialogue synced' });
  return lines;
}

/**
 * Deterministic, validated procedural fallback stage generator.
 * Guarantees a playable 48x15 level when no LLM gateway is running.
 */
export function buildProceduralCipherLevel(seed: number): LevelDef {
  const rand = seededRandom(seed);
  const width = 48;
  const height = 15;
  const themes: ThemeName[] = ['cyber', 'skyline', 'dusk', 'cave'];
  const theme = themes[Math.abs(seed) % themes.length];

  const grid: string[][] = Array.from({ length: height }, () => Array(width).fill('.'));
  for (let x = 0; x < width; x++) {
    grid[13][x] = '#';
    grid[14][x] = '#';
  }

  // Carve 2 safe chasms (width 2-3) bridged by crumble platforms or springs.
  const objects: SpawnSpec[] = [];
  const gap1 = 14 + Math.floor(rand() * 4);
  const gap2 = 29 + Math.floor(rand() * 4);

  for (const gx of [gap1, gap2]) {
    grid[13][gx] = '.';
    grid[14][gx] = '.';
    grid[13][gx + 1] = '.';
    grid[14][gx + 1] = '.';
    objects.push({ type: 'platform.crumble', x: gx, y: 13 });
    objects.push({ type: 'platform.crumble', x: gx + 1, y: 13 });
  }

  // Elevated one-way platforms with coins and fragments.
  const platA = 8 + Math.floor(rand() * 3);
  const platB = 21 + Math.floor(rand() * 4);
  const platC = 36 + Math.floor(rand() * 4);

  for (let i = 0; i < 4; i++) {
    grid[9][platA + i] = '=';
    grid[7][platB + i] = '=';
    grid[9][platC + i] = '=';
  }

  // Spring before high platform B.
  grid[12][platB - 2] = 'S';

  // Safe spike pair away from spawn & gaps.
  const spikeX = 25;
  if (grid[13][spikeX] === '#' && grid[12][spikeX] === '.') {
    grid[12][spikeX] = '^';
  }

  // Coins
  for (let i = 0; i < 3; i++) {
    objects.push({ type: 'coin', x: platA + i, y: 8 });
    objects.push({ type: 'coin', x: platB + i, y: 6 });
    objects.push({ type: 'coin', x: platC + i, y: 8 });
  }

  // 3 Data Fragments
  objects.push({ type: 'data.fragment', x: platA + 2, y: 5 });
  objects.push({ type: 'data.fragment', x: platB + 2, y: 4 });
  objects.push({ type: 'data.fragment', x: platC + 2, y: 5 });

  // Checkpoint, NPC, Enemies, Goal
  objects.push({ type: 'checkpoint', x: 23, y: 12 });
  objects.push({
    type: 'npc.byte',
    x: 4,
    y: 12,
    name: 'Cipher Bot',
    lines: [
      `Procedural Seed #${seed % 1000} initialized.`,
      'Grab all 3 Data Fragments before reaching the exit!',
    ],
  });
  objects.push({ type: 'enemy.walker', x: 11, y: 12 });
  objects.push({ type: 'enemy.drone', x: gap1, y: 10, dx: 4, dy: 0, speed: 75 });
  objects.push({ type: 'enemy.sentinel', x: 39, y: 12 });
  objects.push({ type: 'goal', x: 45, y: 12 });

  return {
    id: 'ai-lab',
    world: 2,
    name: `Cipher Room #${Math.abs(seed) % 1000}`,
    theme,
    playerStart: { x: 2, y: 12 },
    legend: { '#': 'solid', '=': 'oneway', '^': 'spike', S: 'spring' },
    map: grid.map((row) => row.join('')),
    objects,
    hint: `Procedural Cipher Lab (Seed #${Math.abs(seed) % 1000}) — collect 3 fragments and reach the goal!`,
  };
}

/**
 * Ask the configured OpenAI-compatible /v1 endpoint for a validated LevelDef.
 * Retries once with validator error feedback if malformed; immediately falls
 * back to `buildProceduralCipherLevel(seed)` if the gateway is offline.
 */
export async function generateAiOrFallbackLevel(seed: number): Promise<GeneratedStageResult> {
  const prompt = `Create a fun 48x15 Decodify stage with seed ${seed}. Use theme "cyber" or "skyline", include 3 "data.fragment", 1 "checkpoint", coins, enemies, and 1 "goal".`;

  const firstRaw = await ask(prompt, { system: AI_LEVEL_SYSTEM, temperature: 0.65 });
  if (!firstRaw) {
    return { level: buildProceduralCipherLevel(seed), source: 'procedural' };
  }

  const firstObj = parseJsonObject(firstRaw);
  const firstCheck = validateLevel(firstObj, 'ai-stage');
  if (firstCheck.errors.length === 0) {
    return {
      level: { ...(firstObj as LevelDef), id: 'ai-lab', world: 2 },
      source: 'ai',
    };
  }

  // Retry once with exact validator errors.
  const retryPrompt = `${prompt}\nPrevious JSON had validation errors:\n${firstCheck.errors.join('\n')}\nFix all errors and return valid JSON only.`;
  const secondRaw = await ask(retryPrompt, { system: AI_LEVEL_SYSTEM, temperature: 0.4 });
  if (secondRaw) {
    const secondObj = parseJsonObject(secondRaw);
    const secondCheck = validateLevel(secondObj, 'ai-stage-retry');
    if (secondCheck.errors.length === 0) {
      return {
        level: { ...(secondObj as LevelDef), id: 'ai-lab', world: 2 },
        source: 'ai',
      };
    }
  }

  return { level: buildProceduralCipherLevel(seed), source: 'procedural' };
}

const OFFLINE_HINTS: Record<string, string> = {
  '1-1': 'Use Double Jump + Phase Dash (Shift/X) above the spring to snag all 3 Data Fragments.',
  '1-2': 'Check high above the first one-way ledges and above the spring for hidden Data Fragments.',
  '1-3': 'Ride the spring past the middle pillar, hit Channel A Switch, and drop through to the Laser Gate.',
  '2-1': 'Sentinels flash gold before charging — leap above them and stomp for bonus points!',
  '2-2': 'Decode Channel A on the left upper ledges first, then Channel B above the final vault.',
  '2-3': 'Touch blue Dash Crystals mid-air to refresh both Double Jump and Phase Dash across wide chasms.',
  '2-4': 'In Reactor Zero, chain Dash Crystals over molten gaps and unlock both Channel A & B gates.',
};

/**
 * Context-aware tactical hint (`[H]` during gameplay). Returns a concise
 * AI-tailored hint if online, or a smart stage-specific offline hint.
 */
export async function fetchTacticalHint(
  level: LevelDef,
  deaths: number,
  fragmentsFound: number,
): Promise<{ hint: string; source: 'ai' | 'offline' }> {
  const fallback =
    OFFLINE_HINTS[level.id] ??
    'Chain Double Jump, Wall Jump, and Phase Dash (Shift/X) to reach high Data Fragments!';

  bus.emit('ai:status', { status: 'thinking', detail: 'Analyzing stage' });

  const reply = await ask(
    `Give one concise tactical platforming tip (max 18 words) for Decodify stage "${level.name}" (${level.theme ?? 'meadow'} theme). Player has ${deaths} deaths and ${fragmentsFound}/3 fragments. Mention Phase Dash, Double Jump, or Cipher Switches if helpful.`,
    { temperature: 0.6 },
  );

  if (!reply) {
    bus.emit('ai:status', { status: 'offline', detail: 'Offline hint ready' });
    return { hint: fallback, source: 'offline' };
  }

  bus.emit('ai:status', { status: 'online', detail: 'AI coach synced' });
  return { hint: reply.replace(/^["'\s]+|["'\s]+$/g, ''), source: 'ai' };
}
