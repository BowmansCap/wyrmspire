// The one shared game object. Screens read game.state and call these helpers.
import { loadState, newState, saveState } from './state.js';

export const game = {
  state: null,
  lastTick: 0,
  onChange: () => {},     // set by the UI: called when something visible changed
};

export function initGame() {
  const loaded = loadState();
  game.state = loaded || newState();
  game.isNew = !loaded;
  game.lastTick = Date.now();
  return game;
}

export function replaceState(state) {
  game.state = state;
  game.lastTick = Date.now();
  saveState(state);
  game.onChange();
}

export const save = () => saveState(game.state);
