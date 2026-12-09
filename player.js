const audio = document.getElementById('audio-player');
const coverImg = document.getElementById('cover-img');
const titleEl = document.getElementById('track-title');
const artistEl = document.getElementById('track-artist');
const playPauseBtn = document.getElementById('play-pause-btn');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const shuffleBtn = document.getElementById('shuffle-btn');
const loopBtn = document.getElementById('loop-btn');
const seekBar = document.getElementById('seek-bar');
const currentTimeEl = document.getElementById('current-time');
const durationEl = document.getElementById('duration');
const volumeBar = document.getElementById('volume-bar');
const speedSelect = document.getElementById('speed-select');
const playlistEl = document.getElementById('playlist');
const canvas = document.getElementById('visualizer');
const ctx = canvas.getContext('2d');

let tracks = [];
let currentIndex = 0;
let isShuffle = false;
let isLoop = false;

// Web Audio API用変数
let audioCtx = null;
let analyser = null;
let dataArray = null;

// 1. JSONから曲リストを読み込む
async function initPlayer() {
  try {
    const res = await fetch('/tracks.json');
    tracks = await res.json();
    if (tracks.length > 0) {
      renderPlaylist();
      loadTrack(0, false);
    }
  } catch (err) {
    titleEl.textContent = 'プレイリストの読み込みに失敗しました';
    console.error(err);
  }
}

// 2. プレイリストをHTMLに描画（サムネイル付き）
function renderPlaylist() {
  playlistEl.innerHTML = '';
  tracks.forEach((track, index) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <img src="${track.cover || '/media/default-cover.jpg'}" alt="" class="list-thumb">
      <span>${index + 1}. ${track.title}</span>
    `;
    li.addEventListener('click', () => loadTrack(index, true));
    playlistEl.appendChild(li);
  });
}

// 3. 指定したインデックスの曲をセット
function loadTrack(index, autoPlay = true) {
  currentIndex = index;
  const track = tracks[index];
  audio.src = track.url;
  audio.playbackRate = parseFloat(speedSelect.value); // 選択中の再生速度を維持
  coverImg.src = track.cover || '/media/default-cover.jpg';
  titleEl.textContent = track.title;
  artistEl.textContent = track.artist || '';

  document.querySelectorAll('#playlist li').forEach((li, i) => {
    li.classList.toggle('active', i === index);
  });

  if (autoPlay) {
    playAudio();
  } else {
    playPauseBtn.textContent = '▶';
  }
}

// 再生処理（初回再生時にスペクトラムアナライザを初期化）
function playAudio() {
  if (!audioCtx) {
    setupVisualizer();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  audio.play();
  playPauseBtn.textContent = '⏸';
}

// Web Audio APIのセットアップ＆描画ループ
function setupVisualizer() {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaElementSource(audio);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128; // バーの本数に影響（数値が大きいほど細かくなる）

  source.connect(analyser);
  analyser.connect(audioCtx.destination);

  const bufferLength = analyser.frequencyBinCount;
  dataArray = new Uint8Array(bufferLength);

  function draw() {
    requestAnimationFrame(draw);
    analyser.getByteFrequencyData(dataArray);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const barWidth = (canvas.width / bufferLength) * 1.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const barHeight = (dataArray[i] / 255) * canvas.height;
      ctx.fillStyle = '#1db954';
      ctx.fillRect(x, canvas.height - barHeight, barWidth - 2, barHeight);
      x += barWidth;
    }
  }
  draw();
}

// 再生 / 一時停止
playPauseBtn.addEventListener('click', () => {
  if (audio.paused) {
    playAudio();
  } else {
    audio.pause();
    playPauseBtn.textContent = '▶';
  }
});

// 次の曲へ
function playNext() {
  if (isShuffle) {
    let nextIndex;
    do {
      nextIndex = Math.floor(Math.random() * tracks.length);
    } while (tracks.length > 1 && nextIndex === currentIndex);
    loadTrack(nextIndex, true);
  } else {
    const nextIndex = (currentIndex + 1) % tracks.length;
    loadTrack(nextIndex, true);
  }
}

// 前の曲へ
function playPrev() {
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
  } else {
    const prevIndex = (currentIndex - 1 + tracks.length) % tracks.length;
    loadTrack(prevIndex, true);
  }
}

nextBtn.addEventListener('click', playNext);
prevBtn.addEventListener('click', playPrev);

// シャッフル・リピート
shuffleBtn.addEventListener('click', () => {
  isShuffle = !isShuffle;
  shuffleBtn.classList.toggle('active-mode', isShuffle);
});

loopBtn.addEventListener('click', () => {
  isLoop = !isLoop;
  audio.loop = isLoop;
  loopBtn.classList.toggle('active-mode', isLoop);
});

audio.addEventListener('ended', () => {
  if (!isLoop) playNext();
});

// シークバー・時間表示
function formatTime(sec) {
  if (isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

audio.addEventListener('loadedmetadata', () => {
  durationEl.textContent = formatTime(audio.duration);
});

audio.addEventListener('timeupdate', () => {
  if (audio.duration) {
    seekBar.value = (audio.currentTime / audio.duration) * 100;
    currentTimeEl.textContent = formatTime(audio.currentTime);
  }
});

seekBar.addEventListener('input', () => {
  if (audio.duration) {
    audio.currentTime = (seekBar.value / 100) * audio.duration;
  }
});

// 音量調整
volumeBar.addEventListener('input', () => {
  audio.volume = volumeBar.value;
});

// 再生速度の変更
speedSelect.addEventListener('change', () => {
  audio.playbackRate = parseFloat(speedSelect.value);
});

initPlayer();
