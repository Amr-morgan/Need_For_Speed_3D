import { GAME_CONFIG as C } from '../config.js';
import { loadHighScore, saveHighScore } from '../core/storage.js';
import { clamp } from '../core/utils.js';

const NITRO_KEYS = ['Space', 'ShiftLeft', 'ShiftRight'];

export function createGameManager(callbacks = {}) {
  const state = {
    status: 'MENU', // MENU | PLAYING | PAUSED | GAMEOVER
    currentSpeed: C.BASE_SPEED,
    baseSpeed: C.BASE_SPEED,
    isNitroActive: false,
    nitro: C.NITRO_MAX,
    score: 0,
    coins: 0,
    distance: 0,
    time: 0,
    highScore: loadHighScore(),
    isNewRecord: false,
  };

  // Nitro key is read here because main.js calls update(dt) without the input object.
  let nitroKey = false;
  window.addEventListener('keydown', (e) => {
    if (NITRO_KEYS.includes(e.code)) nitroKey = true;
  });
  window.addEventListener('keyup', (e) => {
    if (NITRO_KEYS.includes(e.code)) nitroKey = false;
  });
  window.addEventListener('blur', () => { nitroKey = false; });

  function reset() {
    Object.assign(state, {
      currentSpeed: C.BASE_SPEED, baseSpeed: C.BASE_SPEED, isNitroActive: false,
      nitro: C.NITRO_MAX, score: 0, coins: 0, distance: 0, time: 0, isNewRecord: false,
    });
  }

  return {
    state,
    startGame() { reset(); state.status = 'PLAYING'; callbacks.onStart?.(); },
    pauseGame() { if (state.status !== 'PLAYING') return; state.status = 'PAUSED'; callbacks.onPause?.(); },
    resumeGame() { if (state.status !== 'PAUSED') return; state.status = 'PLAYING'; callbacks.onResume?.(); },
    endGame() {
      if (state.status !== 'PLAYING') return;
      state.status = 'GAMEOVER';
      state.isNitroActive = false;
      state.score = Math.floor(state.score);
      if (state.score > state.highScore) {
        state.highScore = state.score;
        state.isNewRecord = true;
        saveHighScore(state.highScore);
      }
      callbacks.onGameOver?.(state);
    },
    restartGame() { this.startGame(); },
    collectCoin() {
      state.coins += 1;
      state.score += C.COIN_SCORE_VALUE;
      state.nitro = clamp(state.nitro + C.NITRO_COIN_BONUS, 0, C.NITRO_MAX);
    },
    update(dt) {
      if (state.status !== 'PLAYING') return;
      state.time += dt;

      state.baseSpeed = clamp(state.baseSpeed + C.SPEED_PROGRESSION_RATE * dt, C.BASE_SPEED, C.MAX_SPEED);

      const canNitro = state.isNitroActive ? state.nitro > 0 : state.nitro >= C.NITRO_MIN_THRESHOLD;
      state.isNitroActive = nitroKey && canNitro;
      state.nitro = clamp(
        state.nitro + (state.isNitroActive ? -C.NITRO_DRAIN_RATE : C.NITRO_RECHARGE_RATE) * dt,
        0, C.NITRO_MAX
      );

      const target = state.baseSpeed * (state.isNitroActive ? C.NITRO_MULTIPLIER : 1);
      const rate = target > state.currentSpeed ? C.ACCELERATION_RATE : C.BRAKE_RATE;
      const step = rate * dt;
      state.currentSpeed += clamp(target - state.currentSpeed, -step, step);

      const dDist = state.currentSpeed * dt;
      state.distance += dDist;
      state.score += dDist * C.DISTANCE_SCORE_MULTIPLIER;
    },
  };
}
