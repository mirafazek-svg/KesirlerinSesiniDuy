// --- SPA ROUTING LOGIC ---
const navHome = document.getElementById('nav-home');
const navLab = document.getElementById('nav-lab');
const homeView = document.getElementById('home-view');
const labView = document.getElementById('lab-view');
const goToLabBtn = document.getElementById('go-to-lab-btn');

function switchView(view) {
    if (view === 'home') {
        homeView.classList.add('active');
        labView.classList.remove('active');
        navHome.classList.add('active');
        navLab.classList.remove('active');
    } else if (view === 'lab') {
        labView.classList.add('active');
        homeView.classList.remove('active');
        navLab.classList.add('active');
        navHome.classList.remove('active');
    }
}

navHome.addEventListener('click', () => switchView('home'));
navLab.addEventListener('click', () => switchView('lab'));
goToLabBtn.addEventListener('click', () => switchView('lab'));

// --- AUDIO CONTEXT & STATE ---
let audioCtx;
let masterGainNode;
let whiteNoiseBuffer;

let sequence = []; 
let isPlaying = false;
let currentEighthsTotal = 0; 

// 1 Tam = 400px genişliğinde olacak şekilde temel referans
const BASE_WIDTH_PX = 400;

// DOM Elements
const rhythmDisplay = document.getElementById('rhythm-display');
const rhythmContainer = document.getElementById('rhythm-container');
const statTotal = document.getElementById('stat-total');
const statCount = document.getElementById('stat-count');
const tempoSlider = document.getElementById('tempo-slider');
const tempoVal = document.getElementById('tempo-val');
const instrumentSelect = document.getElementById('instrument-select');
const playBtn = document.getElementById('play-btn');
const clearBtn = document.getElementById('clear-btn');
const noteBtns = document.querySelectorAll('.note-btn');

// --- AUDIO INITIALIZATION ---
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        // Ses seviyesini çok gür yapmak için GainNode (Kural 1)
        masterGainNode = audioCtx.createGain();
        masterGainNode.gain.value = 3.5; // Gür ses!
        masterGainNode.connect(audioCtx.destination);
        
        createNoiseBuffer();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function createNoiseBuffer() {
    const bufferSize = audioCtx.sampleRate * 2;
    whiteNoiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = whiteNoiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
    }
}

// --- EVENT LISTENERS ---
tempoSlider.addEventListener('input', (e) => {
    tempoVal.textContent = e.target.value;
});

noteBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        if (isPlaying) return;
        
        const valueInEighths = parseInt(btn.getAttribute('data-value'));
        const label = btn.getAttribute('data-label');
        
        // Rengi değer üzerinden belirle
        let colorClass = '';
        if (valueInEighths === 8) colorClass = 'tam';
        else if (valueInEighths === 4) colorClass = 'yarim';
        else if (valueInEighths === 2) colorClass = 'ceyrek';
        else if (valueInEighths === 1) colorClass = 'sekizlik';
        
        addNote(valueInEighths, label, colorClass);
    });
});

clearBtn.addEventListener('click', () => {
    if (isPlaying) return;
    sequence = [];
    currentEighthsTotal = 0;
    updateUI();
});

// SEQUENCER (Sıralı Oynatıcı)
playBtn.addEventListener('click', async () => {
    if (sequence.length === 0 || isPlaying) return;
    
    initAudio();
    isPlaying = true;
    playBtn.textContent = '⏳ Çalıyor...';
    playBtn.style.opacity = '0.7';

    const instrument = instrumentSelect.value;
    const baseTempoMs = parseInt(tempoSlider.value);

    // Tüm notaları sırayla, aralıksız çal
    for (let i = 0; i < sequence.length; i++) {
        const note = sequence[i];
        
        // Matematiksel süre
        const durationMs = (note.eighths / 8) * baseTempoMs;
        const durationSec = durationMs / 1000;

        const block = document.getElementById(`note-${i}`);
        
        // Animasyon ve renk efekti eklensin
        block.classList.add('playing');
        
        // Renk sınıfına göre box-shadow glow rengini uyarla
        const computedStyle = window.getComputedStyle(block);
        const bgColor = computedStyle.backgroundColor;
        block.style.color = bgColor; // shadow için currentcolor kullanılıyor css'te

        // Ses motorunu tetikle
        playSound(instrument, durationSec);

        // KESİN SÜRE BEKLEMESİ (Senkronizasyon)
        await sleep(durationMs);

        // Animasyonu kaldır
        block.style.color = 'white';
        block.classList.remove('playing');
    }

    isPlaying = false;
    playBtn.innerHTML = '▶ Oynat';
    playBtn.style.opacity = '1';
});

// --- CORE FUNCTIONS ---
function addNote(eighths, label, colorClass) {
    sequence.push({ eighths, label, colorClass });
    currentEighthsTotal += eighths;
    updateUI();
}

function updateUI() {
    rhythmDisplay.innerHTML = '';
    
    sequence.forEach((note, index) => {
        const block = document.createElement('div');
        block.className = `note-block ${note.colorClass}`;
        block.id = `note-${index}`;
        block.textContent = note.label;
        
        // Orantılı Genişlik Hesaplama
        const blockWidth = (note.eighths / 8) * BASE_WIDTH_PX;
        block.style.width = `${blockWidth}px`;
        
        rhythmDisplay.appendChild(block);
    });

    // Otomatik Sağa Kaydırma (Sınırsız Ekleme İçin)
    rhythmContainer.scrollLeft = rhythmContainer.scrollWidth;

    // Badge İstatistikleri
    statCount.textContent = sequence.length;
    statTotal.textContent = formatFraction(currentEighthsTotal);
}

function formatFraction(totalEighths) {
    if (totalEighths === 0) return '0';
    
    const whole = Math.floor(totalEighths / 8);
    const remainder = totalEighths % 8;
    
    if (remainder === 0) {
        return `${whole}`;
    }
    
    let fracStr = '';
    if (remainder === 4) fracStr = '1/2';
    else if (remainder === 2) fracStr = '1/4';
    else if (remainder === 6) fracStr = '3/4';
    else fracStr = `${remainder}/8`;
    
    if (whole > 0) {
        return `${whole} + ${fracStr}`;
    }
    return fracStr;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// --- SYNTHESIZER SOUND ENGINE (Vanilla JS) ---
function playSound(instrument, durationSec) {
    const t = audioCtx.currentTime;
    
    if (instrument === 'bardak') {
        // Plastik Bardak: Tok bas, hızlı sönen sine
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(40, t + 0.1);
        
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(1.5, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2); 
        
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start(t);
        osc.stop(t + 0.25);
        
    } else if (instrument === 'siklatma') {
        // Parmak Şıklatma: White noise + bandpass
        if (!whiteNoiseBuffer) return;
        
        const noiseSource = audioCtx.createBufferSource();
        noiseSource.buffer = whiteNoiseBuffer;
        
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(3000, t);
        
        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(2.0, t + 0.005); 
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05); 
        
        noiseSource.connect(filter);
        filter.connect(gain);
        gain.connect(masterGainNode);
        
        noiseSource.start(t);
        noiseSource.stop(t + 0.1);
        
    } else if (instrument === 'vurmali') {
        // Vurmalı Çalgı: Rezonanslı tınlama
        const osc1 = audioCtx.createOscillator(); 
        const osc2 = audioCtx.createOscillator(); 
        const gain = audioCtx.createGain();
        
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(300, t);
        osc1.frequency.exponentialRampToValueAtTime(100, t + 0.4);
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(800, t);
        osc2.frequency.exponentialRampToValueAtTime(200, t + 0.3);
        
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(1.2, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5); 
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(masterGainNode);
        
        osc1.start(t);
        osc2.start(t);
        osc1.stop(t + 0.6);
        osc2.stop(t + 0.6);
    }
}
