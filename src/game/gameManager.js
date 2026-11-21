export function createGameManager(callbacks) {
  const state = { status: 'MENU', currentSpeed: 28, isNitroActive: false, score: 0 };
  return {
    state,
    startGame() { state.status = 'PLAYING'; callbacks.onStart?.(); },
    pauseGame() { state.status = 'PAUSED'; callbacks.onPause?.(); },
    resumeGame() { state.status = 'PLAYING'; callbacks.onResume?.(); },
    endGame() { state.status = 'GAMEOVER'; callbacks.onGameOver?.(state); },
    restartGame() { this.startGame(); },
    update(dt) {}
  };
}