'use strict';

// Duration (ms) for every LP adjustment animation — tune to match the sound file
const LP_ADJUST_DURATION = 1500;

// =========================================================
// State
// =========================================================

const state = {
  players: [
    { lp: 8000, displayLP: 8000, animFrame: null },
    { lp: 8000, displayLP: 8000, animFrame: null },
  ],
  startingLP: 8000,
  modal: {
    activePlayer: null,
    input: '',
  },
  avatars: [null, null], // selected avatar id per player
};

// =========================================================
// Audio
// =========================================================

const countUpSound = new Audio('public/sounds/life-points.mp3');

// =========================================================
// Element references
// =========================================================

const els = {
  p1Value:    document.getElementById('p1-value'),
  p2Value:    document.getElementById('p2-value'),
  p1Panel:    document.getElementById('player1-panel'),
  p2Panel:    document.getElementById('player2-panel'),
  newDuelBtn: document.getElementById('new-duel-btn'),
  lpOptions:  document.querySelectorAll('.lp-option'),
  adjBtns:    document.querySelectorAll('.adj-btn[data-delta]'),
  customBtns: document.querySelectorAll('.adj-btn.custom'),
  modal:      document.getElementById('custom-modal'),
  preview:    document.getElementById('modal-preview'),
  numBtns:    document.querySelectorAll('.num-btn'),
  applyDmg:   document.getElementById('apply-damage'),
  applyHeal:  document.getElementById('apply-heal'),
  cancelBtn:  document.getElementById('modal-cancel'),
};

const playerEls = [
  { value: els.p1Value, panel: els.p1Panel },
  { value: els.p2Value, panel: els.p2Panel },
];

// =========================================================
// LP display helpers
// =========================================================

function formatLP(lp) {
  return String(Math.max(0, lp)).padStart(4, '0');
}

function renderLP(playerIdx) {
  playerEls[playerIdx].value.textContent = formatLP(state.players[playerIdx].lp);
  updateZeroState(playerIdx);
}

function updateZeroState(playerIdx) {
  const panel = playerEls[playerIdx].panel;
  if (state.players[playerIdx].lp <= 0) {
    panel.classList.add('zero-lp');
  } else {
    panel.classList.remove('zero-lp');
  }
}

// =========================================================
// Count-up animation
// =========================================================

function animateCountUp(playerIdx, from, to, duration = 1300) {
  const player = state.players[playerIdx];
  const el = playerEls[playerIdx].value;

  // Cancel any in-flight animation
  if (player.animFrame) {
    cancelAnimationFrame(player.animFrame);
    player.animFrame = null;
  }

  const startTime = performance.now();

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // Ease-out cubic
    const t = 1 - Math.pow(1 - progress, 3);
    const value = Math.round(from + (to - from) * t);
    player.displayLP = value;
    el.textContent = formatLP(value);

    if (progress < 1) {
      player.animFrame = requestAnimationFrame(step);
    } else {
      player.animFrame = null;
      player.displayLP = to;
      el.textContent = formatLP(to);
      updateZeroState(playerIdx);
    }
  }

  player.animFrame = requestAnimationFrame(step);
}

// =========================================================
// LP adjustment
// =========================================================

function adjustLP(playerIdx, delta) {
  const player = state.players[playerIdx];
  const el = playerEls[playerIdx].value;

  // Animate from wherever the digits currently are (handles mid-animation interrupts)
  const fromDisplay = player.displayLP;
  player.lp = Math.max(0, Math.min(99999, player.lp + delta));

  const duration = LP_ADJUST_DURATION;

  // Play count sound from the 1s mark (restart if already playing)
  countUpSound.currentTime = 1;
  countUpSound.play().catch(() => {});

  // Tint digits red while dealing damage, bright green while healing
  el.classList.remove('animating-damage', 'animating-heal');
  el.classList.add(delta < 0 ? 'animating-damage' : 'animating-heal');
  setTimeout(() => el.classList.remove('animating-damage', 'animating-heal'), LP_ADJUST_DURATION + 150);

  animateCountUp(playerIdx, fromDisplay, player.lp, duration);
}

// =========================================================
// New Duel
// =========================================================

function startNewDuel() {
  state.players.forEach((player, idx) => {
    if (player.animFrame) {
      cancelAnimationFrame(player.animFrame);
      player.animFrame = null;
    }
    player.lp = state.startingLP;
    player.displayLP = 0;
    playerEls[idx].panel.classList.remove('zero-lp');
    playerEls[idx].value.classList.remove('animating-damage', 'animating-heal');
    playerEls[idx].value.textContent = '0000';
  });

  // Play the count-up sound, restarting if already playing
  countUpSound.currentTime = 1;
  countUpSound.play().catch(() => {}); // silently ignore autoplay policy

  // Stagger the count-up slightly for visual interest
  setTimeout(() => animateCountUp(0, 0, state.startingLP, 1300), 80);
  setTimeout(() => animateCountUp(1, 0, state.startingLP, 1300), 180);
}

// =========================================================
// Custom amount modal
// =========================================================

function openModal(playerIdx) {
  state.modal.activePlayer = playerIdx;
  state.modal.input = '';
  updateModalPreview();
  els.modal.classList.remove('hidden');
}

function closeModal() {
  els.modal.classList.add('hidden');
}

function updateModalPreview() {
  const { input } = state.modal;
  els.preview.textContent = input === '' ? '-----' : input.padStart(5, '0');
}

function applyModal(sign) {
  const { activePlayer, input } = state.modal;
  if (input !== '' && activePlayer !== null) {
    adjustLP(activePlayer, sign * parseInt(input, 10));
  }
  closeModal();
}

// =========================================================
// Event listeners
// =========================================================

// Starting LP selection
els.lpOptions.forEach(btn => {
  btn.addEventListener('click', () => {
    els.lpOptions.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.startingLP = parseInt(btn.dataset.lp, 10);
  });
});

// New Duel button → open avatar picker
els.newDuelBtn.addEventListener('click', openAvatarModal);

// Quick adjust buttons
els.adjBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    adjustLP(parseInt(btn.dataset.player, 10), parseInt(btn.dataset.delta, 10));
  });
});

// Custom ± buttons
els.customBtns.forEach(btn => {
  btn.addEventListener('click', () => openModal(parseInt(btn.dataset.player, 10)));
});

// Numpad
els.numBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.val;
    const input = state.modal.input;
    if (val === 'clear') {
      state.modal.input = '';
    } else if (val === 'back') {
      state.modal.input = input.slice(0, -1);
    } else if (input.length < 5) {
      // Prevent leading zeros
      if (input === '' && val === '0') return;
      state.modal.input = input + val;
    }
    updateModalPreview();
  });
});

els.applyDmg.addEventListener('click',  () => applyModal(-1));
els.applyHeal.addEventListener('click', () => applyModal(+1));
els.cancelBtn.addEventListener('click', closeModal);

// Tap overlay backdrop to dismiss
els.modal.addEventListener('click', e => {
  if (e.target === els.modal) closeModal();
});

// =========================================================
// Avatar selection modal
// =========================================================

const avatarModalEl   = document.getElementById('avatar-modal');
const avatarStartBtn  = document.getElementById('avatar-start-btn');
const avatarCancelBtn = document.getElementById('avatar-cancel-btn');
const avatarP1Label   = document.getElementById('avatar-p1-label');
const avatarP2Label   = document.getElementById('avatar-p2-label');
const playerLabelEls  = [
  document.getElementById('p1-label'),
  document.getElementById('p2-label'),
];

function openAvatarModal() {
  // Reflect current player names in the modal column headers
  avatarP1Label.textContent = playerLabelEls[0].textContent.trim() || 'PLAYER 1';
  avatarP2Label.textContent = playerLabelEls[1].textContent.trim() || 'PLAYER 2';

  refreshAvatarCards();
  refreshStartBtn();
  avatarModalEl.classList.remove('hidden');
}

function closeAvatarModal() {
  avatarModalEl.classList.add('hidden');
}

function refreshAvatarCards() {
  document.querySelectorAll('.avatar-card').forEach(card => {
    const playerIdx = parseInt(card.dataset.player);
    const otherIdx  = 1 - playerIdx;
    const takenByOther = state.avatars[otherIdx] === card.dataset.id;

    card.classList.toggle('selected', state.avatars[playerIdx] === card.dataset.id);
    card.classList.toggle('taken', takenByOther);
    card.disabled = takenByOther;
  });
}

function refreshStartBtn() {
  avatarStartBtn.disabled = state.avatars[0] === null || state.avatars[1] === null;
}

// Avatar card taps
document.querySelectorAll('.avatar-card').forEach(card => {
  card.addEventListener('click', () => {
    const playerIdx = parseInt(card.dataset.player);
    const otherIdx  = 1 - playerIdx;

    // If the other player had this avatar, clear their pick
    if (state.avatars[otherIdx] === card.dataset.id) {
      state.avatars[otherIdx] = null;
    }

    state.avatars[playerIdx] = card.dataset.id;
    refreshAvatarCards();
    refreshStartBtn();
  });
});

// START DUEL — apply names then kick off the duel
avatarStartBtn.addEventListener('click', () => {
  state.avatars.forEach((avatarId, idx) => {
    if (avatarId) {
      playerLabelEls[idx].textContent = document.querySelector(
        `.avatar-card[data-player="${idx}"][data-id="${avatarId}"]`
      ).dataset.name;
    }
  });
  closeAvatarModal();
  startNewDuel();
});

avatarCancelBtn.addEventListener('click', closeAvatarModal);

// =========================================================
// Editable player labels
// =========================================================

document.querySelectorAll('.player-label').forEach(el => {
  // Enter confirms the edit rather than inserting a newline
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      el.blur();
    }
  });
});

// =========================================================
// Init
// =========================================================

// Show avatar picker on first load rather than starting blind
openAvatarModal();
