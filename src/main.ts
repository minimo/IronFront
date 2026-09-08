import './style.css';
import { bootGame, type GameStatus } from './game';
import type { Difficulty } from './rules';
import { STAGES, nextStageId, type StageId } from './stages';

const icon = (name: string) => ({
  sound: '<path d="M11 5 6 9H3v6h3l5 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
}[name] ?? '');
const svg = (name: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${icon(name)}</svg>`;
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="shell">
    <header class="masthead">
      <a class="brand" href="./" aria-label="IRON FRONT ホーム"><span class="brand-mark">IF</span><span>IRON FRONT<span class="brand-sub">TACTICAL ARCADE DIVISION</span></span></a>
      <div class="header-right"><span class="online-dot"></span> SINGLE PLAYER <span class="edition">VOL. 01 / 2026</span></div>
    </header>
    <section class="mission-heading"><div><div class="eyebrow"><span>THE FRONTLINE IS CALLING</span><span class="small-line"></span></div><h1>一人で、戦線を変えろ。</h1></div><div class="mission-stamp"><span>OPERATION</span><strong id="operation-name">IRON HARBOR</strong><small>35° 42′ N &nbsp; / &nbsp; 139° 46′ E</small></div></section>
    <section class="game-shell" aria-label="IRON FRONT ゲーム">
      <div class="game-toolbar"><div><span class="live-dot"></span><b id="mission-number">MISSION 01</b><span class="toolbar-divider">/</span><span id="mission-subtitle">錆びた港湾基地</span></div><div class="tools"><button id="sound" aria-label="サウンド切替" aria-pressed="true">${svg('sound')}<span>SOUND ON</span></button><button id="pause" aria-label="一時停止" title="一時停止 (Esc)">${svg('pause')}</button><button id="fullscreen" aria-label="全画面表示">${svg('expand')}</button></div></div>
      <div class="stage" id="stage">
        <div id="game" aria-label="横スクロール2Dアクションゲーム"></div>
        <div class="hud" id="hud"><div class="hud-health"><span class="hud-label">1P / VIPER</span><div id="health">▰ ▰ ▰ ▰ ▰</div></div><div class="hud-weapon"><span class="hud-label" id="weapon">ASSAULT RIFLE</span><strong id="ammo">∞</strong><span class="grenade-count">GRENADE <b id="grenades">06</b></span></div><div class="hud-score"><span class="hud-label">SCORE</span><strong id="score">000000</strong></div></div>
        <div class="boss-hud" id="boss-hud" hidden><span id="boss-name">ARMORED UNIT / GOLIATH</span><div><i id="boss-health"></i></div></div>
        <div class="overlay" id="overlay"><div class="start-content" id="menu-content"><div class="classified"><span></span> BEHIND ENEMY LINES</div><div class="game-title">IRON<br><span>FRONT</span><i id="title-stage">01</i></div><p class="tagline">敵地を突破し、鋼鉄の巨兵を撃破せよ。</p><div class="stage-select"><label for="mission-select">MISSION SELECT</label><select id="mission-select" aria-label="ステージ選択"><option value="1">01 / IRON HARBOR</option><option value="2">02 / EMBER FOUNDRY</option><option value="3">03 / FROST CITADEL</option><option value="4">04 / NEMESIS CORE — FINAL</option></select></div><div class="start-actions"><button class="primary" id="start">出撃する ${svg('arrow')}</button><select id="difficulty" aria-label="難易度"><option value="normal">NORMAL</option><option value="easy">EASY</option></select></div><div class="start-hint"><kbd>ENTER / × / A</kbd> TO DEPLOY <span>HEADPHONES RECOMMENDED</span></div></div><div class="overlay-caption">RUN. GUN. SURVIVE.</div></div>
        <div id="message" class="game-message" role="status"></div>
        <div class="touch-controls" aria-label="タッチ操作"><div><button data-control="left" aria-label="左移動">◀</button><button data-control="right" aria-label="右移動">▶</button><button data-control="up" aria-label="上を狙う">↑</button><button data-control="down" aria-label="しゃがむ・長押しまたは2回押しで伏せる" title="長押し、または素早く2回押すと伏せ。下＋左右で匍匐移動">↓</button></div><div><button data-control="grenade" aria-label="手榴弾">G</button><button data-control="jump" aria-label="ジャンプ">↥</button><button data-control="fire" aria-label="射撃" class="touch-fire">FIRE</button></div></div>
      </div>
      <div class="game-footer"><span><i></i><span id="status-text">STANDING BY</span></span><div class="progress-track"><i id="progress"></i></div><span id="progress-text">SECTOR 01 — 00%</span></div>
    </section>
    <section class="below-game"><div class="controls"><div class="control-item"><div><kbd>A</kbd><kbd>D</kbd><span class="or">/</span><kbd>←</kbd><kbd>→</kbd></div><span>移動</span></div><div class="control-item"><kbd>C</kbd><span>ジャンプ</span></div><div class="control-item"><kbd>S / ↓</kbd><span title="長押し、または250ミリ秒以内に2回押すと伏せ">しゃがむ・長押し／2回で伏せ</span></div><div class="control-item"><div><kbd>J</kbd><span class="or">/</span><kbd>Z</kbd></div><span>射撃・長押しで連射</span></div><div class="control-item"><div><kbd>K</kbd><span class="or">/</span><kbd>X</kbd></div><span>手榴弾</span></div><div class="control-item"><kbd>W / ↑</kbd><span>上向き射撃</span></div><div class="control-item"><kbd>ESC</kbd><span>一時停止</span></div></div><div class="mission-note"><span>FIELD NOTE / 001</span><p id="field-note">補給物資を回収して武装を強化。<br>敵の砲撃はジャンプでかわせ。</p></div></section>
    <section class="controller-guide" aria-label="コントローラー操作">
      <div class="controller-heading"><strong>CONTROLLER / PS4 対応</strong><span id="controller-status" role="status">USB・Bluetoothで接続し、コントローラーのボタンを押してください</span></div>
      <p>左スティック / 方向キー：移動・上を狙う　 ×：ジャンプ　 □ / R2：射撃　 ○ / R1：手榴弾　 OPTIONS：一時停止・再開</p>
      <p>メニューでは × / OPTIONS：出撃・再出撃　 左右：難易度変更　 Xbox系：A＝×、X / RT＝射撃、B / RB＝手榴弾、MENU＝OPTIONS</p>
    </section>
    <footer class="page-footer"><span>IronFront <i>×</i> IRON FRONT</span><span>AN ORIGINAL PIXEL-ART RUN & GUN</span><span id="best">PERSONAL BEST &nbsp; 000000</span></footer>
  </main>`;

const $ = (id: string) => document.getElementById(id)!;
let state: GameStatus = 'loading';
let difficulty: Difficulty = 'normal';
let currentStage: StageId = 1;
function showStage(stageId: StageId) {
  currentStage = stageId;
  const stage = STAGES[stageId];
  $('operation-name').textContent = stage.name;
  $('mission-number').textContent = `MISSION 0${stageId}`;
  $('mission-subtitle').textContent = stage.subtitle;
  $('field-note').innerHTML = stageId === 4 ? '３体の中ボスを倒し、中枢へ。戦闘後の補給を回収。<br>最終ボスは拡散弾・曲射砲・上下レーザーを使用。' : stageId === 1 ? '補給物資を回収して武装を強化。<br>敵の砲撃はジャンプでかわせ。' : stageId === 3 ? '曲射砲は移動して回避。高速飛行機を迎撃せよ。<br>低いレーザーはジャンプ、高いレーザーはしゃがめ。' : '四脚機械にはしゃがみ撃ち。飛行機械は上を狙え。<br>雷撃の予告が出たら、光る床から離れろ。';
  $('boss-name').textContent = `${stageId === 1 ? 'ARMORED' : stageId === 2 ? 'REACTOR' : 'SIEGE'} UNIT / ${stage.bossName}`;
  if ($('title-stage')) $('title-stage').textContent = `0${stageId}`;
}
function confirmResult() {
  if (state === 'cleared') game.nextStage();
  else game.start(difficulty, currentStage);
}
const bestScore = () => { try { return Number(localStorage.getItem('iron-front-best') || 0); } catch { return 0; } };
$('best').textContent = `PERSONAL BEST  ${String(bestScore()).padStart(6, '0')}`;
const game = bootGame({
  onController: frame => {
    const label = frame.name ? `接続中：${frame.name}` : frame.unsupported
      ? 'このコントローラーの配列は未対応です。標準配列で認識されるブラウザで接続してください'
      : 'USB・Bluetoothで接続し、コントローラーのボタンを押してください';
    if ($('controller-status').textContent !== label) $('controller-status').textContent = label;
    if (frame.disconnected) return;
    if (state === 'menu' && (frame.menuLeft || frame.menuRight)) {
      const select = $('difficulty') as HTMLSelectElement;
      select.value = select.value === 'normal' ? 'easy' : 'normal';
    }
    if (frame.pause || (frame.confirm && state !== 'playing')) {
      if (state === 'menu') $('start').click();
      else if (state === 'paused' || state === 'playing') game.pause();
      else if (state === 'cleared' || state === 'won' || state === 'lost') confirmResult();
    }
  },
  onReady: () => { state = 'menu'; $('status-text').textContent = 'STANDING BY'; },
  onHud: data => {
    if (currentStage !== data.stage) showStage(data.stage);
    $('health').innerHTML = Array.from({ length: 5 }, (_, i) => `<span class="${i < data.health ? '' : 'lost'}">▰</span>`).join(' ');
    $('score').textContent = String(data.score).padStart(6, '0');
    $('grenades').textContent = String(data.grenades).padStart(2, '0');
    $('weapon').textContent = data.ammo > 0 ? 'HEAVY MACHINE GUN' : 'ASSAULT RIFLE';
    $('ammo').textContent = data.ammo > 0 ? String(data.ammo) : '∞';
    $('progress').style.width = `${data.progress}%`;
    $('progress-text').textContent = `SECTOR ${data.progress >= 85 ? '03' : data.progress > 40 ? '02' : '01'} — ${String(data.progress).padStart(2, '0')}%`;
    $('boss-name').textContent = data.bossTitle;
    if (data.stage === 4) $('progress-text').textContent = `GATE 0${data.encounter} / 04 — ${String(data.progress).padStart(2, '0')}%`;
    $('boss-hud').hidden = data.bossHealth === null;
    $('boss-health').style.width = `${data.bossHealth ?? 0}%`;
  },
  onMessage: message => { $('message').textContent = message; $('message').classList.toggle('visible', Boolean(message)); },
  onStatus: (next, score, kills, seconds) => {
    state = next;
    $('pause').setAttribute('aria-label', next === 'paused' ? 'ゲーム再開' : '一時停止');
    $('hud').classList.toggle('active', next !== 'menu' && next !== 'loading');
    $('stage').classList.toggle('playing', next === 'playing');
    $('status-text').textContent = ({ loading: 'LOADING', menu: 'STANDING BY', playing: 'OPERATION ACTIVE', paused: 'OPERATION PAUSED', cleared: 'STAGE COMPLETE', won: 'MISSION COMPLETE', lost: 'SIGNAL LOST' })[next];
    if (next === 'playing') { $('overlay').hidden = true; return; }
    if (next === 'menu' || next === 'loading') return;
    $('overlay').hidden = false;
    if (next === 'paused') {
      $('menu-content').innerHTML = '<div class="classified">OPERATION ON HOLD</div><h2 class="result-title">PAUSED</h2><p class="tagline">準備ができたら、戦線へ戻ろう。</p><button class="primary" id="resume">作戦を再開する →</button><button class="secondary" id="restart">最初からやり直す</button>';
      $('resume').onclick = () => game.pause();
      $('restart').onclick = () => game.start(difficulty, currentStage);
    } else {
      const won = next === 'won' || next === 'cleared';
      const cleared = next === 'cleared';
      const following = nextStageId(currentStage);
      if (score > bestScore()) { try { localStorage.setItem('iron-front-best', String(score)); } catch { /* Private mode. */ } }
      $('best').textContent = `PERSONAL BEST  ${String(bestScore()).padStart(6, '0')}`;
      $('menu-content').innerHTML = `<div class="classified">${won ? 'OBJECTIVE SECURED' : 'CONNECTION TERMINATED'}</div><h2 class="result-title">${won ? (cleared ? `STAGE 0${currentStage}<br><em>COMPLETE</em>` : 'ALL MISSIONS<br><em>COMPLETE</em>') : 'MISSION<br><em>FAILED</em>'}</h2><p class="tagline">${cleared ? `${STAGES[currentStage].bossName}の破壊を確認。補給を受け、${following ? STAGES[following].subtitle : '次の作戦'}へ。` : won ? 'NEMESISの停止を確認。敵中枢を破壊、全作戦完了。' : '戦いはまだ終わらない。再出撃しよう。'}</p><div class="result-stats"><div><small>SCORE</small><strong>${String(score).padStart(6, '0')}</strong></div><div><small>ELIMINATED</small><strong>${kills}</strong></div><div><small>TIME</small><strong>${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}</strong></div></div><button class="primary" id="retry">${cleared ? `ステージ${following}へ進む` : "もう一度出撃する"} →</button><button class="secondary" id="back-to-start">ステージ１から出撃する</button>`;
      $('retry').onclick = confirmResult;
      $('back-to-start').onclick = () => game.start(difficulty, 1);
    }
  },
  onError: () => { $('status-text').textContent = 'ASSET LOAD FAILED'; $('message').textContent = '素材の読込に失敗しました。ページを再読み込みしてください。'; $('message').classList.add('visible'); },
});
$('start').onclick = () => { if (state !== 'loading') { difficulty = ($('difficulty') as HTMLSelectElement).value as Difficulty; game.start(difficulty, Number(($('mission-select') as HTMLSelectElement).value) as StageId); } };
$('mission-select').onchange = () => {
  showStage(Number(($('mission-select') as HTMLSelectElement).value) as StageId);
  game.previewStage(currentStage);
  document.querySelector('.tagline')!.textContent = currentStage === 1 ? '敵地を突破し、鋼鉄の巨兵を撃破せよ。' : currentStage === 2 ? '兵器工廠に潜入し、浮遊要塞OVERSEERを破壊せよ。' : currentStage === 3 ? '雪嶺の通信要塞へ。重装甲兵器BASTIONを撃破せよ。' : '３体の守護兵器を突破し、敵中枢NEMESISを破壊せよ。';
};
$('pause').onclick = () => game.pause();
$('sound').onclick = () => { const enabled = game.toggleSound(); $('sound').setAttribute('aria-pressed', String(enabled)); $('sound').querySelector('span')!.textContent = enabled ? 'SOUND ON' : 'SOUND OFF'; };
$('fullscreen').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.querySelector('.game-shell')!.requestFullscreen(); } catch { $('message').textContent = 'このブラウザは全画面表示に対応していません。'; $('message').classList.add('visible'); } };
document.addEventListener('keydown', event => {
  if (event.code === 'Enter' && !event.repeat) {
    if (state === 'menu') $('start').click();
    else if (state === 'paused') game.pause();
    else if (state === 'cleared' || state === 'won' || state === 'lost') confirmResult();
  }
  if (event.code === 'Escape' && !event.repeat) game.pause();
});
document.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button => {
  const control = button.dataset.control!;
  button.onpointerdown = event => { event.preventDefault(); button.setPointerCapture(event.pointerId); game.touch(control, true); };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = () => game.touch(control, false);
});
window.addEventListener('blur', () => game.blur());
document.addEventListener('visibilitychange', () => { if (document.hidden) game.blur(); });
