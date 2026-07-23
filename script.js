/* =========================================================================
   script.js
   Semua interaktivitas website riset poster film:
   1. Toggle Dark/Light Mode (tersimpan di localStorage)
   2. Efek suara UI (Web Audio API) + tombol mute/unmute
   3. Filter kategori/genre
   4. Efek tilt 3D pada poster + modal/lightbox saat poster diklik
   5. Cetak / Simpan PDF per proyek riset
   ========================================================================= */

document.addEventListener('DOMContentLoaded', () => {

  /* ======================================================================
     1. DARK / LIGHT MODE TOGGLE
     ====================================================================== */
  const root = document.documentElement;
  const themeToggleBtn = document.getElementById('theme-toggle');

  // Ambil preferensi tersimpan, atau ikuti preferensi sistem sebagai default
  const savedTheme = localStorage.getItem('site-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
  applyTheme(initialTheme);

  themeToggleBtn.addEventListener('click', () => {
    const current = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    localStorage.setItem('site-theme', next);
    playClickSound();
  });

  function applyTheme(theme){
    if (theme === 'dark'){
      root.setAttribute('data-theme', 'dark');
      themeToggleBtn.setAttribute('aria-pressed', 'true');
    } else {
      root.removeAttribute('data-theme');
      themeToggleBtn.setAttribute('aria-pressed', 'false');
    }
  }

  /* ======================================================================
     2. EFEK SUARA UI (Web Audio API) + MUTE/UNMUTE
     ====================================================================== */
  const soundToggleBtn = document.getElementById('sound-toggle');
  let soundEnabled = localStorage.getItem('site-sound') !== 'off'; // default: aktif
  soundToggleBtn.setAttribute('aria-pressed', soundEnabled ? 'false' : 'true');

  let audioCtx = null;
  function getAudioContext(){
    // AudioContext baru bisa dibuat setelah interaksi pengguna pertama (kebijakan browser)
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  // Nada klik/hover lembut menggunakan oscillator sederhana (tanpa file audio eksternal)
  function playTone(freq, duration, gainValue){
    if (!soundEnabled) return;
    try{
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = gainValue;
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    }catch(e){ /* Web Audio tidak didukung — abaikan secara senyap */ }
  }
  function playClickSound(){ playTone(520, 0.12, 0.05); }
  function playHoverSound(){ playTone(760, 0.08, 0.025); }

  soundToggleBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem('site-sound', soundEnabled ? 'on' : 'off');
    soundToggleBtn.setAttribute('aria-pressed', soundEnabled ? 'false' : 'true');
    if (soundEnabled) playClickSound();
  });

  // Pasang efek suara ke elemen interaktif utama
  document.querySelectorAll('.icon-btn, .filter-btn, .print-btn, .poster-frame, .team-card').forEach(el => {
    el.addEventListener('mouseenter', playHoverSound);
    el.addEventListener('click', playClickSound);
  });

  /* ======================================================================
     3. FILTER / TAB KATEGORI GENRE
     ====================================================================== */
  const filterButtons = document.querySelectorAll('.filter-btn');
  const projectCards = document.querySelectorAll('.project-card');

  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;

      filterButtons.forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');

      projectCards.forEach(card => {
        const match = filter === 'all' || card.dataset.category === filter;
        card.hidden = !match;
      });
    });
  });

  /* ======================================================================
     4. EFEK TILT 3D PADA POSTER + MODAL / LIGHTBOX
     ====================================================================== */
  const posterFrames = document.querySelectorAll('.poster-frame');
  const modalOverlay = document.getElementById('modal-overlay');
  const modalContent = document.getElementById('modal-content');
  const modalCloseBtn = document.getElementById('modal-close');

  posterFrames.forEach(frame => {
    const inner = frame.querySelector('.poster-img, .poster-placeholder');

    // --- Tilt 3D mengikuti posisi kursor ---
    frame.addEventListener('mousemove', (e) => {
      const rect = frame.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;  // -0.5 s/d 0.5
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateX = (y * -12).toFixed(2);
      const rotateY = (x * 14).toFixed(2);
      inner.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.03)`;
    });
    frame.addEventListener('mouseleave', () => {
      inner.style.transform = '';
    });

    // --- Buka modal/lightbox saat poster diklik atau ditekan Enter ---
    const openModal = () => {
      modalContent.innerHTML = ''; // kosongkan isi sebelumnya
      const clone = inner.cloneNode(true);
      clone.style.transform = ''; // reset transform tilt pada salinan
      modalContent.appendChild(clone);
      modalOverlay.classList.add('is-open');
      modalOverlay.setAttribute('aria-hidden', 'false');
    };
    frame.addEventListener('click', openModal);
    frame.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openModal(); }
    });
  });

  function closeModal(){
    modalOverlay.classList.remove('is-open');
    modalOverlay.setAttribute('aria-hidden', 'true');
  }
  modalCloseBtn.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  /* ======================================================================
     5. CETAK / SIMPAN PDF PER PROYEK RISET
     Menggunakan window.print() + CSS @media print.
     Sebelum mencetak, tandai hanya kartu proyek yang dipilih dengan
     class "is-printing" agar hanya bagian itu yang tampil di hasil cetak.
     ====================================================================== */
  const printButtons = document.querySelectorAll('.print-btn');
  printButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const targetCard = document.getElementById(targetId);
      if (!targetCard) return;

      document.body.classList.add('is-printing');
      targetCard.classList.add('is-printing');

      window.print();

      // Bersihkan penanda setelah dialog cetak ditutup
      const cleanup = () => {
        document.body.classList.remove('is-printing');
        targetCard.classList.remove('is-printing');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
    });
  });

});