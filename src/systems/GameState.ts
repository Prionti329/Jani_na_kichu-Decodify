import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, score, fragments,
 * elapsed time, deaths, and optional assist mode.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Data fragments collected in the current level. */
  levelFragments = 0;
  totalLevelFragments = 0;
  /** Accumulated level clear time (excluding paused time), ms. */
  levelElapsedMs = 0;
  deaths = 0;
  assistMode = false;
  currentLevelId = '';

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.deaths = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string, totalFragments = 0): void {
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelFragments = 0;
    this.totalLevelFragments = totalFragments;
    this.levelElapsedMs = 0;
  }

  setTotalFragments(total: number): void {
    this.totalLevelFragments = total;
    bus.emit('fragments:changed', {
      collected: this.levelFragments,
      total: this.totalLevelFragments,
    });
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addFragment(): void {
    this.levelFragments += 1;
    this.addScore(100);
    bus.emit('fragments:changed', {
      collected: this.levelFragments,
      total: this.totalLevelFragments,
    });
  }

  addLife(): boolean {
    if (this.lives >= 3) {
      this.addScore(150);
      return false;
    }
    this.lives += 1;
    bus.emit('lives:changed', { lives: this.lives });
    return true;
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.deaths += 1;
    if (this.assistMode) return true;
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  toggleAssistMode(): boolean {
    this.assistMode = !this.assistMode;
    if (this.assistMode && this.lives < 3) {
      this.lives = 3;
      bus.emit('lives:changed', { lives: this.lives });
    }
    return this.assistMode;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelFragments = 0;
    this.totalLevelFragments = 0;
    this.levelElapsedMs = 0;
    this.deaths = 0;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
