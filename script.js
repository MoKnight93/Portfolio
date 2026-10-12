"use strict";

// Phones (480px and below) get the black notice from index.html is shown and nothing here runs.
(() => {
  const narrowScreen = window.matchMedia("(max-width: 480px)");
  if (narrowScreen.matches) {
    narrowScreen.addEventListener("change", (e) => {
      if (!e.matches) location.reload();
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // Shared helpers
  // ---------------------------------------------------------------------------

  // Card colors shared by the Career and Projects sections.
  const PALETTE = ["#495E57", "#7b527a", "#97775a", "#458393", "#704a52"];

  // Picks dark or light text depending on how bright the background is.
  const getTextColor = (hex) => {
    const h = hex.slice(1);
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#141414" : "#FFFDF8";
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

  // Libraries that are only needed by one section are fetched when that section gets close.
  const LIBS = {
    bootstrap:
      "https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.8/js/bootstrap.bundle.min.js",
    swiperJs: "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js",
    swiperCss: "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css",
    emailjs:
      "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js",
  };

  const loaded = new Map();
  const loadOnce = (key, create) => {
    if (!loaded.has(key)) {
      loaded.set(
        key,
        new Promise((resolve, reject) => {
          const el = create();
          el.onload = resolve;
          el.onerror = () => {
            loaded.delete(key);
            reject(new Error("Failed to load " + key));
          };
          document.head.appendChild(el);
        }),
      );
    }
    return loaded.get(key);
  };

  const loadScript = (src) =>
    loadOnce(src, () => {
      const script = document.createElement("script");
      script.src = src;
      return script;
    });

  const loadStyle = (href) =>
    loadOnce(href, () => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      return link;
    });

  // Runs `fn` when the browser has nothing better to do.
  const idle = (fn) =>
    "requestIdleCallback" in window
      ? requestIdleCallback(fn, { timeout: 2000 })
      : setTimeout(fn, 200);

  // Runs `run` once, the first time `el` gets within `margin` of the viewport.
  const whenNear = (el, run, margin = "350px") => {
    if (!("IntersectionObserver" in window)) return run();
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        run();
      },
      { rootMargin: margin },
    );
    observer.observe(el);
  };

  // Draws a white outline around the shape of a PNG (used by stickers and collectibles).
  // Falls back to the plain image if it can't be loaded or the canvas is blocked.
  // Jobs run one at a time, each in its own idle slot, so they never create a long task.
  const contourQueue = [];
  let contourRunning = false;
  const pumpContours = () => {
    if (contourRunning) return;
    const job = contourQueue.shift();
    if (!job) return;
    contourRunning = true;
    const next = () => {
      contourRunning = false;
      pumpContours();
    };
    idle(() => job(next));
  };

  const addContourBorder = (src, size, borderPx, extraPad) =>
    new Promise((resolve) => {
      const job = (done) => {
        const finish = (value) => {
          resolve(value);
          done();
        };
        const img = new Image();
        img.decoding = "async";
        img.onerror = () => finish(src);
        img.onload = () => {
          try {
            const pad = borderPx + extraPad;
            const scale = Math.min(
              (size - pad * 2) / img.width,
              (size - pad * 2) / img.height,
            );
            const dw = img.width * scale;
            const dh = img.height * scale;
            const dx = (size - dw) / 2;
            const dy = (size - dh) / 2;

            const out = document.createElement("canvas");
            out.width = size;
            out.height = size;
            const ctx = out.getContext("2d");

            const tmp = document.createElement("canvas");
            tmp.width = size;
            tmp.height = size;
            const tctx = tmp.getContext("2d");
            tctx.drawImage(img, dx, dy, dw, dh);
            tctx.globalCompositeOperation = "source-in";
            tctx.fillStyle = "#fff";
            tctx.fillRect(0, 0, size, size);

            const steps = 12;
            for (let i = 0; i < steps; i++) {
              const a = (i / steps) * Math.PI * 2;
              ctx.drawImage(tmp, Math.cos(a) * borderPx, Math.sin(a) * borderPx);
            }
            ctx.drawImage(img, dx, dy, dw, dh);
            if (out.toBlob) {
              out.toBlob((blob) => finish(blob ? URL.createObjectURL(blob) : src));
            } else {
              finish(out.toDataURL());
            }
          } catch {
            finish(src);
          }
        };
        img.src = src;
      };
      contourQueue.push(job);
      pumpContours();
    });

  // ---------------------------------------------------------------------------
  // Deferred decoration: Lottie iframes and heavy CSS backgrounds
  // ---------------------------------------------------------------------------
  {
    // Each decorative Lottie iframe is a whole extra page (its own JS + player).
    // They are only started after the page has loaded, and only when near the screen.
    const startLotties = () => {
      document.querySelectorAll("iframe[data-lottie][data-src]").forEach((frame) => {
        whenNear(
          frame,
          () =>
            idle(() => {
              frame.src = frame.dataset.src;
              frame.removeAttribute("data-src");
            }),
          "300px",
        );
      });
    };
    if (document.readyState === "complete") idle(startLotties);
    else window.addEventListener("load", () => idle(startLotties), { once: true });

    // Big background photos are switched on by a class once their section is close.
    [".About .board", ".remarkable"].forEach((selector) => {
      const el = document.querySelector(selector);
      if (el) whenNear(el, () => el.classList.add("bg-ready"), "500px");
    });
  }

  // ---------------------------------------------------------------------------
  // Head Section
  // ---------------------------------------------------------------------------
  {
    const texts = [
      "Software Engineer",
      "Mern Stack Developer",
      "Data Scientist",
      "Data Analyst",
      "Machine Learning Engineer",
      "AI Engineer",
      "Problem Solver",
      "Competitive Programmer",
      "Critical Thinker",
      "Freelancer",
      "Video Editor",
      "Passionate Person",
      "Knowledge Seeker",
    ];

    const typed = document.getElementById("typed-text");
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    (async () => {
      for (let i = 0; ; i = (i + 1) % texts.length) {
        for (const char of texts[i]) {
          await sleep(200);
          typed.textContent += char;
        }
        await sleep(1000);
        while (typed.textContent) {
          await sleep(50);
          typed.textContent = typed.textContent.slice(0, -1);
        }
      }
    })();

    // Scroll progress ring / back-to-top button
    const progressWrap = document.querySelector(".progress-wrap");
    const progressPath = progressWrap.querySelector("path");
    const pathLength = progressPath.getTotalLength();
    progressPath.style.strokeDasharray = `${pathLength} ${pathLength}`;

    let progressQueued = false;
    const updateProgress = () => {
      progressQueued = false;
      const scroll = window.scrollY;
      const height = document.documentElement.scrollHeight - window.innerHeight;
      progressPath.style.strokeDashoffset =
        pathLength - (scroll * pathLength) / height;
      progressWrap.classList.toggle("active-progress", scroll > 50);
    };
    window.addEventListener(
      "scroll",
      () => {
        if (progressQueued) return;
        progressQueued = true;
        requestAnimationFrame(updateProgress);
      },
      { passive: true },
    );
    progressWrap.addEventListener("click", () =>
      window.scrollTo({ top: 0, behavior: "smooth" }),
    );
    requestAnimationFrame(updateProgress);
  }

  // ---------------------------------------------------------------------------
  // Music Player (built when the browser is idle, it is not needed for the first paint)
  // ---------------------------------------------------------------------------
  idle(() => {
    const songs = [
      {
        name: "Billie Jean",
        artist: "Michael Jackson",
        cover:
          "https://pure-music.co.uk/wp-content/uploads/2019/04/Thriller-Album-Cover.png",
        src: "./Assets/Audios/Billie Jean - Michael Jackson.mp3",
      },
      {
        name: "E.T.",
        artist: "Katy Perry",
        cover:
          "https://i1.sndcdn.com/artworks-000169037769-5mo3ib-t1080x1080.jpg",
        src: "./Assets/Audios/E.T. - Katy Perry.mp3",
      },
      {
        name: "Peligrosa",
        artist: "FloyyMenor",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273d0495d03671b5d9a365db8f5",
        src: "./Assets/Audios/FloyyMenor - Peligrosa (Video Oficial).mp3",
      },
      {
        name: "Godzilla",
        artist: "Eminem ft. Juice WRLD",
        cover:
          "https://i1.sndcdn.com/artworks-Lz01ANT1WOPlkpio-HwHc7w-t1080x1080.jpg",
        src: "./Assets/Audios/Godzilla _feat. Juice WRLD_ - Eminem.mp3",
      },
      {
        name: "Heathens",
        artist: "Twenty One Pilots",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2732ca3ba8f334ca5a5f0312efb",
        src: "./Assets/Audios/Heathens - Twenty One Pilots.mp3",
      },
      {
        name: "HOLIDAY",
        artist: "Lil Nas X",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2736771a05f34d77e5fc2bde64c",
        src: "./Assets/Audios/HOLIDAY - Lil Nas X.mp3",
      },
      {
        name: "Hope",
        artist: "XXXTENTACION",
        cover:
          "https://cdn-images.dzcdn.net/images/cover/9b6da786cd3ca8b286a04186b3c9079c/500x500.jpg",
        src: "./Assets/Audios/Hope - XXXTENTACION.mp3",
      },
      {
        name: "Soldiers Eyes",
        artist: "Jack Savoretti",
        cover:
          "https://i.scdn.co/image/ab67616d0000b27319bf288d054797b8ce1dd428",
        src: "./Assets/Audios/Jack Savoretti - Soldiers Eyes (Sons of Anarchy).mp3",
      },
      {
        name: "Algo Como Tu",
        artist: "Kaydy Cain",
        cover:
          "https://i.scdn.co/image/ab67616d0000b27374b027d613b42163780513dc",
        src: "./Assets/Audios/Kaydy Cain - Algo Como Tu (Video Oficial).mp3",
      },
      {
        name: "This Fire Burns",
        artist: "Killswitch Engage",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273cc5bb1a3f809896baf67dba4",
        src: "./Assets/Audios/Killswitch Engage - This Fire Burns (HQ).mp3",
      },
      {
        name: "Life is a Highway",
        artist: "Rascal Flatts",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2732ec371a4817eb63da77b1996",
        src: "./Assets/Audios/Life is a Highway.mp3",
      },
      {
        name: "Industry Baby",
        artist: "Lil Nas X ft. Jack Harlow",
        cover:
          "https://static.wikia.nocookie.net/lilnasx/images/8/89/IndustryBabyAlternative.jpg/revision/latest?cb=20211012102258",
        src: "./Assets/Audios/Lil Nas X - Industry Baby ft. Jack Harlow.mp3",
      },
      {
        name: "Old Town Road",
        artist: "Lil Nas X ft. Billy Ray Cyrus",
        cover:
          "https://media.gq.com/photos/5cdeef0e1f8a4e271cddab8d/1:1/w_689,h_689,c_limit/Old-Town-Road-Video-GQ-2019-051719.jpg",
        src: "./Assets/Audios/Lil Nas X - Old Town Road (Official Video) ft. Billy Ray Cyrus.mp3",
      },
      {
        name: "Lose My Mind",
        artist: "Don Toliver ft. Doja Cat",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273d4c0243b55cdf7394323e710",
        src: "./Assets/Audios/Lose My Mind _feat. Doja Cat_ _From F1_ The Movie_ - Don Toliver.mp3",
      },
      {
        name: "Take What You Want",
        artist: "Post Malone ft. Ozzy Osbourne",
        cover:
          "https://images.genius.com/e5ff99bdbe52cdb142ac91fad7b79a5e.822x822x1.jpg",
        src: "./Assets/Audios/Post Malone - Take What You Want (Audio) ft. Ozzy.mp3",
      },
      {
        name: "Go With The Flow",
        artist: "Queens Of The Stone Age",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2739b62c36a1f8ac00d60f460cc",
        src: "./Assets/Audios/Queens Of The Stone Age - Go With The Flow.mp3",
      },
      {
        name: "Real Gone",
        artist: "Sheryl Crow",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2732ec371a4817eb63da77b1996",
        src: "./Assets/Audios/Real Gone - Sheryl Crow.mp3",
      },
      {
        name: "Where Have You Been",
        artist: "Rihanna",
        cover:
          "https://i.scdn.co/image/ab67616d0000b27323afa210dfbdb55703bb97fd",
        src: "./Assets/Audios/Rihanna - Where Have You Been.mp3",
      },
      {
        name: "rockstar",
        artist: "Post Malone ft. 21 Savage",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273d3884f06c92d826ecd87a319",
        src: "./Assets/Audios/rockstar _feat. 21 Savage_ - Post Malone.mp3",
      },
      {
        name: "Self Control",
        artist: "Laura Branigan",
        cover:
          "https://images.genius.com/7d7357942cd36448ff62324f722413f2.600x599x1.png",
        src: "./Assets/Audios/Self Control - Laura Branigan.mp3",
      },
      {
        name: "Superman",
        artist: "Eminem",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2736ca5c90113b30c3c43ffb8f4",
        src: "./Assets/Audios/Superman - Eminem.mp3",
      },
      {
        name: "THE SCOTTS",
        artist: "THE SCOTTS, Travis Scott, Kid Cudi",
        cover:
          "https://i.scdn.co/image/ab67616d0000b27309db38c6c41528684f6ca6a7",
        src: "./Assets/Audios/THE SCOTTS_ Travis Scott_ Kid Cudi - THE SCOTTS .mp3",
      },
      {
        name: "Save Your Tears",
        artist: "The Weeknd",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273c6af5ffa661a365b77df6ef6",
        src: "./Assets/Audios/The Weeknd - Save Your Tears (Official Audio).mp3",
      },
      {
        name: "Till I Collapse",
        artist: "Eminem",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2736ca5c90113b30c3c43ffb8f4",
        src: "./Assets/Audios/Till I Collapse - Eminem.mp3",
      },
      {
        name: "Too Many Nights",
        artist: "Metro Boomin ft. Don Toliver, Future",
        cover: "https://i1.sndcdn.com/artworks-SHc2jKeSx731-0-t500x500.jpg",
        src: "./Assets/Audios/Too Many Nights _feat. Don Toliver _ with Future_ - Metro Boomin.mp3",
      },
      {
        name: "BUTTERFLY EFFECT",
        artist: "Travis Scott",
        cover:
          "https://i1.sndcdn.com/artworks-AteYKQAUrh4vLE4n-pOmoTA-t1080x1080.jpg",
        src: "./Assets/Audios/Travis Scott - BUTTERFLY EFFECT (Official Music Video).mp3",
      },
      {
        name: "FE!N",
        artist: "Travis Scott ft. Playboi Carti",
        cover:
          "https://i.scdn.co/image/ab67616d00001e02d3b5affd8824b4ed301b7137",
        src: "./Assets/Audios/Travis Scott - FE_N (Official Audio) ft. Playboi Carti.mp3",
      },
      {
        name: "goosebumps",
        artist: "Travis Scott ft. Kendrick Lamar",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2738752a7355996e64709247c53",
        src: "./Assets/Audios/Travis Scott - goosebumps ft. Kendrick Lamar.mp3",
      },
      {
        name: "HIGHEST IN THE ROOM",
        artist: "Travis Scott",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273e42b5fea4ac4c3d6328b622b",
        src: "./Assets/Audios/Travis Scott - HIGHEST IN THE ROOM (Official Music).mp3",
      },
      {
        name: "SICKO MODE",
        artist: "Travis Scott ft. Drake",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273072e9faef2ef7b6db63834a3",
        src: "./Assets/Audios/Travis Scott - SICKO MODE (Official Audio).mp3",
      },
      {
        name: "STARGAZING",
        artist: "Travis Scott",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273daec894c14c0ca42d76eeb32",
        src: "./Assets/Audios/Travis Scott - STARGAZING (Audio).mp3",
      },
      {
        name: "TELESCOPE",
        artist: "TWXN",
        cover:
          "https://i.scdn.co/image/ab67616d0000b273fd23a2820df48e9533a92222",
        src: "./Assets/Audios/TWXN - TELESCOPE (Official Music Video) dir _twxn.mp3",
      },
      {
        name: "Without Me",
        artist: "Eminem",
        cover:
          "https://i.scdn.co/image/ab67616d0000b2736ca5c90113b30c3c43ffb8f4",
        src: "./Assets/Audios/Without Me - Eminem.mp3",
      },
      {
        name: "BAD!",
        artist: "XXXTENTACION",
        cover:
          "https://images.genius.com/8b673f80818e4cc1b975e8d8cd81344c.1000x1000x1.png",
        src: "./Assets/Audios/XXXTENTACION - BAD.mp3",
      },
      {
        name: "MOONLIGHT",
        artist: "XXXTENTACION",
        cover:
          "https://images.genius.com/8b673f80818e4cc1b975e8d8cd81344c.1000x1000x1.png",
        src: "./Assets/Audios/XXXTENTACION - MOONLIGHT.mp3",
      },
    ];

    function formatTime(sec) {
      if (!isFinite(sec) || sec < 0) return "0:00";
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return `${m}:${s.toString().padStart(2, "0")}`;
    }

    const PLAY_ICON =
      '<svg class="ico" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
    const PAUSE_ICON =
      '<svg class="ico" viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
    const VOL_ICON =
      '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 00-2.5-4.03v8.06A4.5 4.5 0 0016.5 12zM14 3.23v2.06c3.39.98 6 4.03 6 7.71s-2.61 6.73-6 7.71v2.06c4.5-1.01 8-5.09 8-9.77s-3.5-8.76-8-9.77z"/>';
    const MUTE_ICON =
      '<path d="M16.5 12A4.5 4.5 0 0014 7.97v2.21l2.45 2.45c.03-.2.05-.42.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0021 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 003.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>';

    const els = {
      fab: document.getElementById("musicFab"),
      fabArt: document.getElementById("fabArt"),
      panel: document.getElementById("musicPanel"),
      panelCover: document.getElementById("panelCover"),
      panelTitle: document.getElementById("panelTitle"),
      panelArtist: document.getElementById("panelArtist"),
      panelList: document.getElementById("panelList"),
      playBtn: document.getElementById("playBtn"),
      prevBtn: document.getElementById("prevBtn"),
      nextBtn: document.getElementById("nextBtn"),
      shuffleBtn: document.getElementById("shuffleBtn"),
      muteBtn: document.getElementById("muteBtn"),
      volIcon: document.getElementById("volIcon"),
      notice: document.getElementById("notice"),
      curTime: document.getElementById("curTime"),
      durTime: document.getElementById("durTime"),
      ptrack: document.getElementById("ptrack"),
      pfill: document.getElementById("pfill"),
      phandle: document.getElementById("phandle"),
      volTrack: document.getElementById("volTrack"),
      volFill: document.getElementById("volFill"),
      volHandle: document.getElementById("volHandle"),
      audio: document.getElementById("audio"),
    };

    let currentIndex = 0;
    let isPlaying = false;
    let volume = 0.85;
    let lastVolume = 0.85;
    let isMuted = false;
    let shuffleMode = false;
    let durations = {};
    let panelOpen = false;

    // ---------- Panel open/close (never touches audio) ----------
    // Album covers are remote images; they are only requested once the panel is first opened.
    let thumbsApplied = false;
    function applyThumbs() {
      if (thumbsApplied) return;
      thumbsApplied = true;
      els.panelList.querySelectorAll(".thumb[data-cover]").forEach((t) => {
        t.style.backgroundImage = `url('${t.dataset.cover}')`;
      });
    }
    function openPanel() {
      panelOpen = true;
      applyThumbs();
      if (!els.panelCover.style.backgroundImage)
        els.panelCover.style.backgroundImage = `url('${songs[currentIndex].cover}')`;
      els.panel.classList.add("open");
      els.fab.setAttribute("aria-expanded", "true");
      prefetchDurations();
    }
    function closePanel() {
      panelOpen = false;
      els.panel.classList.remove("open");
      els.fab.setAttribute("aria-expanded", "false");
    }
    els.fab.addEventListener("click", (e) => {
      e.stopPropagation();
      if (panelOpen) closePanel();
      else openPanel();
    });
    els.panel.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => {
      if (panelOpen) closePanel();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && panelOpen) closePanel();
    });

    // ---------- Playlist ----------
    function renderRows() {
      els.panelList.innerHTML = "";
      songs.forEach((song, i) => {
        const row = document.createElement("div");
        row.className = "track-row";
        row.tabIndex = 0;
        row.dataset.index = i;
        row.innerHTML = `
        <div class="idx-cell">
          <span class="idx-num">${i + 1}</span>
          <span class="idx-icon">${PLAY_ICON}</span>
        </div>
        <div class="track-cell">
          <div class="thumb" data-cover="${song.cover}"></div>
          <div class="track-text">
            <div class="t">${song.name}</div>
            <div class="a">${song.artist}</div>
          </div>
        </div>
        <div class="dur-cell" data-dur>${durations[i] ? formatTime(durations[i]) : "--:--"}</div>
      `;
        row.addEventListener("click", (e) => {
          e.stopPropagation();
          if (i === currentIndex) togglePlay();
          else loadSong(i, true);
        });
        row.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (i === currentIndex) togglePlay();
            else loadSong(i, true);
          }
        });
        els.panelList.appendChild(row);
      });
    }

    function highlightActive() {
      els.panelList.querySelectorAll(".track-row").forEach((row) => {
        const i = Number(row.dataset.index);
        const active = i === currentIndex;
        row.classList.toggle("active", active);
        const icon = row.querySelector(".idx-icon");
        if (active) {
          icon.innerHTML = isPlaying ? PAUSE_ICON : PLAY_ICON;
        } else {
          icon.innerHTML = PLAY_ICON;
        }
      });
    }

    function setPlayIcon(playing) {
      els.playBtn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
      els.playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
      els.fab.classList.toggle("playing", playing);
    }

    function loadSong(index, autoplay, deferMedia) {
      currentIndex = index;
      const song = songs[index];
      els.panelTitle.textContent = song.name;
      els.panelArtist.textContent = song.artist;
      if (!deferMedia || panelOpen) {
        els.panelCover.style.backgroundImage = `url('${song.cover}')`;
      }
      els.fabArt.style.backgroundImage = `url('${song.cover}')`;
      els.fab.classList.add("has-art");
      els.notice.classList.remove("show");
      els.curTime.textContent = "0:00";
      els.durTime.textContent = durations[index]
        ? formatTime(durations[index])
        : "0:00";
      els.pfill.style.width = "0%";
      els.phandle.style.left = "0%";
      highlightActive();

      // First paint of the player: don't touch the network until someone presses play.
      if (!deferMedia) {
        els.audio.src = song.src;
        els.audio.load();
      }
      if (autoplay) play();
      else {
        isPlaying = false;
        setPlayIcon(false);
      }
    }

    function play() {
      els.audio
        .play()
        .then(() => {
          isPlaying = true;
          setPlayIcon(true);
          els.notice.classList.remove("show");
          highlightActive();
        })
        .catch(() => {
          isPlaying = false;
          setPlayIcon(false);
          els.notice.classList.add("show");
          highlightActive();
        });
    }
    function pause() {
      els.audio.pause();
      isPlaying = false;
      setPlayIcon(false);
      highlightActive();
    }
    function togglePlay() {
      if (!els.audio.getAttribute("src")) {
        loadSong(currentIndex, true);
        return;
      }
      if (isPlaying) pause();
      else play();
    }
    function next() {
      if (shuffleMode) {
        shuffleToRandom();
        return;
      }
      loadSong((currentIndex + 1) % songs.length, true);
    }
    function prev() {
      if (shuffleMode) {
        shuffleToRandom();
        return;
      }
      loadSong((currentIndex - 1 + songs.length) % songs.length, true);
    }
    function shuffleToRandom() {
      if (songs.length <= 1) {
        loadSong(currentIndex, true);
        return;
      }
      let r = Math.floor(Math.random() * songs.length);
      if (r === currentIndex) r = (r + 1) % songs.length;
      loadSong(r, true);
    }
    function toggleShuffle() {
      shuffleMode = !shuffleMode;
      els.shuffleBtn.classList.toggle("on", shuffleMode);
      els.shuffleBtn.setAttribute("aria-pressed", String(shuffleMode));
    }

    // ---------- Generic draggable slider (progress + volume) ----------
    function makeSlider(trackEl, fillEl, handleEl, onChange) {
      let dragging = false;
      function pctFromEvent(e) {
        const rect = trackEl.getBoundingClientRect();
        return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      }
      function render(pct) {
        fillEl.style.width = pct * 100 + "%";
        handleEl.style.left = pct * 100 + "%";
      }
      trackEl.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        dragging = true;
        trackEl.classList.add("dragging");
        trackEl.setPointerCapture(e.pointerId);
        const pct = pctFromEvent(e);
        render(pct);
        onChange(pct, false);
      });
      trackEl.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        e.stopPropagation();
        const pct = pctFromEvent(e);
        render(pct);
        onChange(pct, true);
      });
      function end(e) {
        if (!dragging) return;
        dragging = false;
        trackEl.classList.remove("dragging");
        const pct = pctFromEvent(e);
        onChange(pct, false);
      }
      trackEl.addEventListener("pointerup", (e) => {
        e.stopPropagation();
        end(e);
      });
      trackEl.addEventListener("pointercancel", (e) => {
        e.stopPropagation();
        end(e);
      });
    }

    makeSlider(els.ptrack, els.pfill, els.phandle, (pct) => {
      if (isFinite(els.audio.duration) && els.audio.duration > 0) {
        els.audio.currentTime = pct * els.audio.duration;
        els.curTime.textContent = formatTime(els.audio.currentTime);
      }
    });

    makeSlider(els.volTrack, els.volFill, els.volHandle, (pct) => {
      setVolume(pct);
      if (pct > 0) isMuted = false;
      updateVolUI();
    });

    function setVolume(v) {
      volume = Math.min(1, Math.max(0, v));
      els.audio.volume = isMuted ? 0 : volume;
    }
    function updateVolUI() {
      const shown = isMuted ? 0 : volume;
      els.volFill.style.width = shown * 100 + "%";
      els.volHandle.style.left = shown * 100 + "%";
      els.volIcon.innerHTML = isMuted || volume === 0 ? MUTE_ICON : VOL_ICON;
      els.muteBtn.setAttribute("aria-label", isMuted ? "Unmute" : "Mute");
    }
    els.muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (isMuted) {
        isMuted = false;
        setVolume(lastVolume || 0.85);
      } else {
        lastVolume = volume;
        isMuted = true;
        els.audio.volume = 0;
      }
      updateVolUI();
    });
    setVolume(volume);
    updateVolUI();

    // ---------- Audio events ----------
    function onDurationKnown() {
      if (!isFinite(els.audio.duration) || els.audio.duration <= 0) return;
      durations[currentIndex] = els.audio.duration;
      els.durTime.textContent = formatTime(els.audio.duration);
      const durEl = els.panelList.querySelector(
        `.track-row[data-index="${currentIndex}"] [data-dur]`,
      );
      if (durEl) durEl.textContent = formatTime(els.audio.duration);
    }
    els.audio.addEventListener("loadedmetadata", onDurationKnown);
    els.audio.addEventListener("durationchange", onDurationKnown);
    els.audio.addEventListener("canplay", onDurationKnown);
    els.audio.addEventListener("timeupdate", () => {
      els.curTime.textContent = formatTime(els.audio.currentTime);
      if (els.audio.duration && !els.ptrack.classList.contains("dragging")) {
        const pct = (els.audio.currentTime / els.audio.duration) * 100;
        els.pfill.style.width = pct + "%";
        els.phandle.style.left = pct + "%";
      }
    });
    els.audio.addEventListener("ended", next);
    els.audio.addEventListener("error", () => {
      if (els.audio.getAttribute("src")) els.notice.classList.add("show");
    });

    [els.playBtn, els.prevBtn, els.nextBtn, els.shuffleBtn].forEach((btn) => {
      btn.addEventListener("click", (e) => e.stopPropagation());
    });
    els.playBtn.addEventListener("click", togglePlay);
    els.nextBtn.addEventListener("click", next);
    els.prevBtn.addEventListener("click", prev);
    els.shuffleBtn.addEventListener("click", toggleShuffle);

    renderRows();
    loadSong(0, false, true);

    // Quietly fetch duration metadata for every track in the background,
    // without playing anything, so times populate even before you've
    // clicked on a given song. Only starts once the panel is first opened,
    // so visitors who never touch the player never pay this cost.
    let durationsPrefetchStarted = false;
    function prefetchDurations() {
      if (durationsPrefetchStarted) return;
      durationsPrefetchStarted = true;
      let i = 0;
      function loadNext() {
        if (i >= songs.length) return;
        const idx = i++;
        if (durations[idx]) {
          loadNext();
          return;
        }
        const probe = new Audio();
        probe.preload = "metadata";
        probe.src = songs[idx].src;
        const done = () => {
          if (isFinite(probe.duration) && probe.duration > 0) {
            durations[idx] = probe.duration;
            const durEl = els.panelList.querySelector(
              `.track-row[data-index="${idx}"] [data-dur]`,
            );
            if (durEl) durEl.textContent = formatTime(probe.duration);
            if (idx === currentIndex)
              els.durTime.textContent = formatTime(probe.duration);
          }
          probe.removeEventListener("loadedmetadata", done);
          probe.removeEventListener("error", done);
          probe.removeAttribute("src");
          probe.load();
          loadNext();
        };
        probe.addEventListener("loadedmetadata", done, { once: true });
        probe.addEventListener("error", done, { once: true });
      }
      // three probes at a time
      loadNext();
      loadNext();
      loadNext();
    }
  });

  // ---------------------------------------------------------------------------
  // Easter Egg Section
  // ---------------------------------------------------------------------------
  {
    const collectibles = [
      {
        src: "./Assets/Images/Collectibles/93.png",
        sectionClass: ".header",
        left: "90%",
        top: "0%",
      },
      {
        src: "./Assets/Images/Collectibles/helmet.png",
        sectionClass: ".memory",
        left: "18%",
        top: "50%",
      },
      {
        src: "./Assets/Images/Collectibles/soap.png",
        sectionClass: ".About",
        left: "90%",
        top: "100%",
      },
      {
        src: "./Assets/Images/Collectibles/batmanstand.png",
        sectionClass: ".career",
        left: "0%",
        top: "90%",
      },
      {
        src: "./Assets/Images/Collectibles/pirate.png",
        sectionClass: ".treasure",
        left: "83%",
        top: "60%",
      },
      {
        src: "./Assets/Images/Collectibles/cr7.png",
        sectionClass: ".projects",
        left: "50%",
        top: "15%",
      },
      {
        src: "./Assets/Images/Collectibles/bat.png",
        sectionClass: ".tv-screen",
        left: "95%",
        top: "90%",
      },
      {
        src: "./Assets/Images/Collectibles/spidercamera.png",
        sectionClass: ".skills",
        left: "-8%",
        top: "50%",
      },
      {
        src: "./Assets/Images/Collectibles/Dap.png",
        sectionClass: ".comics",
        left: "58%",
        top: "30%",
      },
      {
        src: "./Assets/Images/Collectibles/franky.png",
        sectionClass: ".remarkable",
        left: "95%",
        top: "42%",
      },
      {
        src: "./Assets/Images/Collectibles/mospider.png",
        sectionClass: ".billboard",
        left: "18%",
        top: "42%",
      },
      {
        src: "./Assets/Images/Collectibles/Ronaldo.png",
        sectionClass: ".construction",
        left: "81%",
        top: "80%",
      },
      {
        src: "./Assets/Images/Collectibles/spidercap.png",
        sectionClass: ".footer",
        left: "1%",
        top: "15%",
      },
    ];

    const total = collectibles.length;
    let found = 0;

    const toast = document.getElementById("eastereggToast");
    const toastCount = document.getElementById("eastereggToastCount");
    const completionBadge = document.getElementById("eastereggCompletionBadge");
    let toastTimer;

    const showToast = () => {
      toastCount.textContent = `${found} / ${total}`;
      toast.classList.add("easteregg-show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(
        () => toast.classList.remove("easteregg-show"),
        2000,
      );
    };

    const place = async (item, section) => {
      const el = document.createElement("div");
      el.className = "easteregg-collectible";
      el.style.left = item.left;
      el.style.top = item.top;

      const img = document.createElement("img");
      img.alt = "Hidden collectible";
      img.decoding = "async";
      img.src = await addContourBorder(item.src, 300, 300 * 0.028, 4);
      el.appendChild(img);

      el.addEventListener("click", () => {
        if (el.classList.contains("easteregg-collected")) return;
        el.classList.add("easteregg-collected");
        found++;
        showToast();
        if (found === total) completionBadge.classList.add("easteregg-show");
      });

      section.style.position = section.style.position || "relative";
      section.appendChild(el);
    };

    collectibles.forEach((item) => {
      const section = document.querySelector(item.sectionClass);
      if (section) whenNear(section, () => idle(() => place(item, section)));
    });
  }

  // ---------------------------------------------------------------------------
  // Memory Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector("#cards-grid"), async () => {
      const myPhotos = [
        { url: "./Assets/Images/Photos/20211211_085039.jpg", name: "1" },
        { url: "./Assets/Images/Photos/20220824_121120.jpg", name: "2" },
        { url: "./Assets/Images/Photos/20240723_203511.jpg", name: "3" },
        { url: "./Assets/Images/Photos/20251003_102256.jpg", name: "4" },
        { url: "./Assets/Images/Photos/IMG-20251007-WA0002.jpg", name: "5" },
      ];

      const MISMATCH_DELAY = 1000;
      const MATCH_DELAY = 600;

      const grid = document.getElementById("cards-grid");
      let flippedCards = [];
      let canFlip = true;

      const setState = (card, label) =>
        card.element.setAttribute("aria-label", `Memory card, ${label}`);

      const flipCard = (card) => {
        if (!canFlip || card.flipped || card.matched) return;

        card.flipped = true;
        card.element.classList.add("flipped");
        setState(card, "revealed");
        flippedCards.push(card);
        if (flippedCards.length < 2) return;

        canFlip = false;
        const pair = flippedCards;
        const isMatch = pair[0].name === pair[1].name;

        setTimeout(
          () => {
            pair.forEach((c) => {
              if (isMatch) {
                c.matched = true;
                c.element.classList.add("matched");
              } else {
                c.flipped = false;
                c.element.classList.remove("flipped");
              }
              setState(c, isMatch ? "matched" : "hidden");
            });
            flippedCards = [];
            canFlip = true;
          },
          isMatch ? MATCH_DELAY : MISMATCH_DELAY,
        );
      };

      // Two copies of every photo, Fisher-Yates shuffled
      const deck = myPhotos.flatMap((photo) => [{ ...photo }, { ...photo }]);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }

      deck.forEach((photo) => {
        const element = document.createElement("div");
        element.className = "memory-card";
        element.setAttribute("role", "button");
        element.setAttribute("tabindex", "0");
        element.innerHTML = `
        <div class="card-back"></div>
        <div class="card-front"><img src="${photo.url}" alt="Photo ${photo.name}" loading="lazy"></div>
      `;

        const card = {
          element,
          name: photo.name,
          flipped: false,
          matched: false,
        };
        setState(card, "hidden");

        element.addEventListener("click", () => flipCard(card));
        element.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            flipCard(card);
          }
        });
        grid.appendChild(element);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // About Section
  // ---------------------------------------------------------------------------
  {
    const items = [
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/gettoknowme.png",
        label: "About Me",
        addBorder: true,
        width: 250,
        msg: "Knock, knock! Who's there?",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Mohamed Samir.png",
        label: "My Name is",
        addBorder: true,
        width: 200,
        msg: "Mohamed Samir",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Moknight93.png",
        label: "My Name is",
        addBorder: true,
        width: 200,
        msg: "MoKnight93",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Albert Frankenstein.png",
        label: "My Name is",
        addBorder: true,
        width: 200,
        msg: "Albert Frankenstein",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Port Said.png",
        label: "I'm From",
        width: 150,
        msg: "Port Said, Egypt",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/pyramids.jpg",
        label: "Nationality",
        width: 250,
        msg: "Proud to be Egyptian",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Software Engineer.png",
        label: "I'm",
        addBorder: true,
        width: 200,
        msg: "Software Engineer",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Suez Canal University.png",
        label: "I'm Graduated From",
        addBorder: true,
        width: 200,
        msg: "Suez Canal University, Egypt | 2020–2024",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Faculty.png",
        label: "Faculty of Computers and Information",
        addBorder: true,
        width: 200,
        msg: "Bachelor of Science in Computer Science | Grade: Very Good | Graduation Project: Excellent",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/html.png",
        label: "Web Development",
        addBorder: true,
        width: 150,
        msg: "Frontend using the right side of my brain, backend using the left side. A true Full-Stack Brain.",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/tensorflow.png",
        label: "AI and Machine Learning",
        addBorder: true,
        width: 150,
        msg: "I have a passion for AI and Machine Learning, and I'll keep learning until my AI clone replaces me or I become a chef!",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/donut.png",
        label: "Data Analysis",
        addBorder: true,
        width: 150,
        msg: "Get dataset → Claude work → Get analysis → Get paid. EASY",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/vscode.png",
        label: "Visual Studio Code",
        addBorder: true,
        width: 150,
        msg: "P1 ??? VS Code P2",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Python.png",
        label: "Python",
        addBorder: true,
        width: 150,
        msg: "C1 (Advanced / Effective Operational Proficiency)",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/cpp.png",
        label: "C++",
        addBorder: true,
        width: 150,
        msg: "B2 (Upper-Intermediate)",
      },

      {
        type: "pic",
        src: "./Assets/Images/About-Me/fightclub.jpg",
        label: "Fight Club",
        width: 250,
        msg: "I know this because Tyler knows this",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/deathnote.jpg",
        label: "Death Note",
        width: 250,
        msg: "WHAT DO YOU THINK OF THAT, L? THIS IS MY PERFECT VICTORY! THAT'S RIGHT, I WIN!",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/socialskills.jpg",
        label: "Social Skills !!!",
        addBorder: true,
        width: 250,
        msg: "Yes, because I'm an introvert",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/licence.jpg",
        label: "BIKINI BOTTOM DRIVER LICENSE",
        addBorder: true,
        width: 250,
        msg: "SPONGEBOB SQUAREPANTS, 124 CONCH ST. BIKINI BOTTOM, SEX: M HAIR: YELLOW EYES: BLUE",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/bananaa.png",
        label: "Art Sold for $6.2 Million — Guess What?",
        addBorder: true,
        width: 200,
        msg: "BANANAAAAAAAA",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/ferrari.png",
        label: "Scuderia Ferrari",
        addBorder: true,
        width: 200,
        msg: "F1 royalty with 31 World Titles (16 Constructors', 15 Drivers') and 251 Grand Prix wins—powered by legends like Ascari, Fangio, Lauda, Prost, Schumacher, Alonso, Vettel, and Hamilton.",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/fifapro.jpg",
        label: "FIFPro World11",
        width: 250,
        msg: "Gianluigi Buffon (GK) Dani Alves (RB), Sergio Ramos (CB), Leonardo Bonucci (CB), Marcelo (LB) Toni Kroos (CM), Luka Modrić (CM), Andrés Iniesta (CM) Lionel Messi (RW), Cristiano Ronaldo (ST), Neymar Jr. (LW)",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/palestine.png",
        width: 150,
        msg: "Free Palestine",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/alibi.png",
        label: "Tom Clancy's Rainbow Six® Siege",
        addBorder: true,
        width: 150,
        msg: "+200 hours Total time played - Best Online Tactical Game - Fvck (Valorant, Fuze)",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Spaghetti.jpg",
        label: "Spaghetti",
        width: 250,
        msg: "I know what you're thinking, NO",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/CR7.png",
        label: "CR7",
        addBorder: true,
        width: 200,
        msg: "AND RONALDOOOOOOOOOO! WHAT A GOAL FROM CRISTIANO RONALDO!",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Ali.jpg",
        label: "What's my name? Say my name!",
        width: 250,
        msg: "Cassius Clay is a slave name. I didn't choose it and I don't want it. I am Muhammad Ali, a free name.",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Koshary.jpg",
        label: "Egyptian Koshary",
        width: 250,
        msg: "Another reason to live another day, Another reason to be proud I'm Egyptian, Another reason to be a human being, Another reason to be a happy man.",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Ronaldo.png",
        label: "Young Ronney",
        addBorder: true,
        width: 250,
        msg: "Madeira, Manchester, Madrid, Turin, and Manchester again!, CR7 reunited!",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Kyiv.jpg",
        label: "The Last Day of Summer",
        width: 250,
        msg: "???",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Chef.jpg",
        label: "Anyone can cook!",
        width: 250,
        msg: "If you focus on what you left behind, you will never be able to see what lies ahead.",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/44.jpg",
        label: "Sir Lewis Hamilton",
        width: 150,
        msg: "Being a 7-time World Champion <<< Driving for Ferrari",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/sf.png",
        label: "SF-93",
        addBorder: true,
        width: 200,
        msg: "THIS IS LIKE A MUSHROOM IN MARIO KART, I HAVE THE SEAT FULL OF WATER! LIKE, FULL OF WATER!",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/niki.png",
        label: "Niki Lauda",
        width: 200,
        msg: "2nd Time World Champion, 2nd Most Important Man in Ferrari After Enzo, 2nd Legendary Driver After Michael Schumacher",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/madrid.jpg",
        label: "Once upon a time in Madrid...",
        width: 250,
        msg: "I'm in love with a fairytale Even though it hurts 'Cause I don't care if I lose my mind I'm already cursed",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/pitstop.png",
        label: "Guido",
        addBorder: true,
        width: 200,
        msg: "Pit Stop ???",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/batman.png",
        label: "Batman",
        addBorder: true,
        width: 150,
        msg: "He's a silent guardian. A watchful protector. A Dark Knight.",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Spiderman.png",
        label: "Spiderman",
        addBorder: true,
        width: 150,
        msg: "With Great Power Comes Great Responsibility.",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Bechamel.png",
        label: "Béchamel Ingredients",
        addBorder: true,
        width: 200,
        msg: "Layer of Pasta ➔ Layer of Meat ➔ Layer of Béchamel === Layer of Input Data ➔ Layer of Hidden Nodes ➔ Layer of Output",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/15.jpg",
        label: "SOMOSLOS REYES DE EUROPA",
        width: 250,
        msg: "Historia que tú hiciste Historia por hacer Porque nadie resiste Tus ganas de vencer",
      },
    ];

    const DEFAULT_STICKER_SIZE = 90;
    const DEFAULT_PIC_SIZE = 110;

    const board = document.querySelector(".About #board");
    const itemData = new WeakMap();

    const note = document.createElement("div");
    note.className = "note";
    note.innerHTML = "<b></b><span></span>";
    board.appendChild(note);

    const showNote = (item) => {
      note.querySelector("b").textContent = item.label;
      note.querySelector("span").textContent = item.msg;
      note.classList.add("show");
    };

    // One set of pointer listeners for the whole board (mouse, touch and pen).
    let drag = null;

    board.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".item");
      if (!el) {
        if (e.target === board) note.classList.remove("show");
        return;
      }
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.style.zIndex = 50;
      const rect = el.getBoundingClientRect();
      drag = {
        el,
        startX: e.clientX,
        startY: e.clientY,
        offX: e.clientX - rect.left,
        offY: e.clientY - rect.top,
        moved: false,
      };
    });

    board.addEventListener("pointermove", (e) => {
      if (!drag) return;
      if (
        !drag.moved &&
        Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 3
      )
        return;
      drag.moved = true;

      const rect = board.getBoundingClientRect();
      const elRect = drag.el.getBoundingClientRect();
      const x = ((e.clientX - drag.offX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - drag.offY - rect.top) / rect.height) * 100;
      drag.el.style.left =
        clamp(x, 0, 100 - (elRect.width / rect.width) * 100) + "%";
      drag.el.style.top =
        clamp(y, 0, 100 - (elRect.height / rect.height) * 100) + "%";
    });

    board.addEventListener("pointerup", () => {
      if (drag && !drag.moved) showNote(itemData.get(drag.el));
      drag = null;
    });
    board.addEventListener("pointercancel", () => {
      drag = null;
    });

    const buildItems = () => {
      board.classList.add("bg-ready");
      // Items appear at once with their plain image; outlined versions swap in
      // one by one in the background (queued, never blocking the page).
      items.forEach((it, i) => {
        const el = document.createElement("div");
        el.className = "item " + it.type;
        el.style.width =
          (it.width ||
            (it.type === "sticker" ? DEFAULT_STICKER_SIZE : DEFAULT_PIC_SIZE)) +
          "px";
        // neat stack: every item starts at the same spot; the first item in the list sits on top
        el.style.left = "3%";
        el.style.top = "4%";
        el.style.zIndex = items.length - i;

        if (it.type === "sticker") {
          const img = document.createElement("img");
          img.alt = it.label;
          img.decoding = "async";
          img.loading = "lazy";
          img.src = it.src;
          el.appendChild(img);
          if (it.addBorder) {
            addContourBorder(it.src, 300, 300 * 0.045, 6).then((out) => {
              if (out !== it.src) img.src = out;
            });
          }
        } else {
          el.innerHTML = `<div class="frame"><div class="photo" style="background-image:url('${it.src}')"></div></div>`;
        }

        itemData.set(el, it);
        board.appendChild(el);
      });
    };

    whenNear(board, buildItems, "400px");
  }

  // ---------------------------------------------------------------------------
  // Career Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector(".career"), async () => {
      const dataSets = {
        experience: [
          {
            title: "Microsoft ML Engineer Trainee",
            org: "Digital Egypt Pioneers Initiative (DEPI)",
            location: "Port Said, Egypt",
            dates: "11/2025 – 05/2026",
            bullets: [
              "Architected end-to-end AI solutions, translating raw data pipelines into scalable data science models.",
              "Engineered Machine Learning and Deep Learning models from scratch, applying advanced algorithms for pattern recognition across Computer Vision and Natural Language Processing (NLP).",
              "Implemented MLOps workflows using MLflow and Hugging Face to automate model tracking, versioning, and deployment for production-ready AI systems.",
              "Developed Large Language Model (LLM) solutions utilizing Prompt Engineering and Attention-based models to solve complex linguistic tasks.",
              "Mastered Data Preprocessing & Visualization in Python, ensuring high-quality data integrity for training and fine-tuning transfer learning models.",
            ],
          },
          {
            title: "Deep Learning for CV Trainee",
            org: "National Telecommunication Institute (NTI)",
            location: "Port Said, Egypt",
            dates: "01/2026 – 02/2026",
            bullets: [
              "Developed and implemented Deep Learning models using Neural Networks (ANN) and Convolutional Neural Networks (CNN) for complex pattern recognition.",
              "Mastered Image Processing and Feature Extraction techniques to automate visual data analysis and enhance model accuracy.",
              "Applied advanced architectures including ResNet and DenseNet, utilizing Transfer Learning to optimize deep learning workflows for specialized tasks.",
              "Built end-to-end Computer Vision systems for Image Classification, Object Detection, and Face Recognition/Verification.",
              "Delivered practical, hands-on projects focused on designing and deploying object recognition systems based on modern deep learning techniques.",
            ],
          },
          {
            title: "Data Analysis Trainee",
            org: "National Telecommunication Institute (NTI)",
            location: "Port Said, Egypt",
            dates: "11/2025 – 12/2025",
            bullets: [
              "Gained hands-on experience in data analysis and visualization using Excel (including Power Query), SQL Server, Power BI, and Tableau.",
              "Skilled in Python programming for data manipulation and analysis using NumPy, Pandas, Matplotlib, and Seaborn.",
              "Experienced in data preprocessing, handling, and cleaning to ensure high-quality datasets.",
              "Derived actionable insights and recommendations to support business decisions.",
              "Familiar with data modeling, ERD design, and mapping for structured data management.",
              "Applied data warehousing concepts to efficiently organize and retrieve large datasets.",
              "Focused on transforming raw data into meaningful visualizations for effective communication of results.",
            ],
          },
          {
            title: "AI & ML Trainee",
            org: "NTI–Huawei Egyptian Talents Academy (ETA)",
            location: "Port Said, Egypt",
            dates: "08/2025 – 09/2025",
            bullets: [
              "Completed the HCIA–AI V4.0 program offered by Huawei ICT Academy–Egypt in collaboration with the National Telecommunication Institute (NTI).",
              "Received in-depth training in Artificial Intelligence fundamentals, including machine learning and deep learning.",
              "Gained practical experience with Python programming, data preprocessing, TensorFlow, and model evaluation.",
              "Developed a strong understanding of applying AI technologies to solve real-world problems across various domains.",
            ],
          },
          {
            title: "MERN Stack Developer Trainee",
            org: "Digital Egypt Pioneers Initiative (DEPI)",
            location: "Port Said, Egypt",
            dates: "10/2024 – 04/2025",
            bullets: [
              "Studied and applied MERN stack development with a focus on React front-end development.",
              "Gained hands-on experience with HTML, CSS, Bootstrap, Tailwind CSS, JavaScript, TypeScript, and React.",
              "Explored back-end technologies including Node.js, Express, NoSQL (MongoDB), and RESTful API development.",
              "Implemented Authentication & Authorization and performed API testing using Postman.",
              "Used Git/GitHub for version control and collaboration.",
              "Gained experience in cloud hosting and deployment using Vercel.",
            ],
          },
        ],
        volunteering: [
          {
            title: "Video Editor",
            org: "Trosc",
            location: "Ismailia, Egypt",
            dates: "12/2023 – 06/2024",
            bullets: [
              "Volunteered to create educational content in programming for university students.",
              "Produced and edited videos on Data Structures and Algorithms (DSA) topics, including Heap Sort, to simplify complex concepts and enhance student learning.",
              "Collaborated with the media team to ensure high-quality, engaging video materials.",
            ],
          },
          {
            title: "Graphic Designer",
            org: "Msh Hackers",
            location: "Ismailia, Egypt",
            dates: "10/2020 – 10/2022",
            bullets: [
              "Designed visual content to support educational programming initiatives within the university team.",
              "Created graphics that improved the presentation and clarity of learning materials.",
              "Contributed to the overall quality and appeal of educational resources through creative design solutions.",
            ],
          },
        ],
      };

      const topTabsEl = document.getElementById("top-tabs");
      const roleListEl = document.getElementById("role-list");
      const detailPanelEl = document.getElementById("detail-panel");

      function renderPanel(item) {
        detailPanelEl.innerHTML = `
      <div class="detail-fade">
        <div class="detail-title">${item.title}</div>
        <div class="detail-meta">
          <span class="detail-meta-org">${item.org}</span>
          <span class="detail-meta-sub">${item.dates}</span>
          <span class="detail-meta-sub">${item.location}</span>
        </div>
        <ul class="detail-bullets">
          ${item.bullets.map((b) => `<li>${b}</li>`).join("")}
        </ul>
      </div>
    `;
      }

      function renderRoleList(sectionKey) {
        const data = dataSets[sectionKey];
        roleListEl.innerHTML = "";

        data.forEach((item, index) => {
          const row = document.createElement("button");
          row.type = "button";
          const color = PALETTE[index % PALETTE.length];
          row.className = "role-row" + (index === 0 ? " active" : "");
          row.style.background = color;
          row.style.color = getTextColor(color);
          row.innerHTML = `
        <span class="role-row-title">${item.title}</span>
        <span class="role-row-dates">${item.dates}</span>
      `;
          row.addEventListener("click", () => {
            roleListEl
              .querySelectorAll(".role-row")
              .forEach((r) => r.classList.remove("active"));
            row.classList.add("active");
            renderPanel(item);
          });
          roleListEl.appendChild(row);
        });

        renderPanel(data[0]);
      }

      topTabsEl.querySelectorAll(".top-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          topTabsEl.querySelectorAll(".top-tab").forEach((t) => {
            t.classList.remove("active");
            t.setAttribute("aria-selected", "false");
          });
          tab.classList.add("active");
          tab.setAttribute("aria-selected", "true");
          renderRoleList(tab.dataset.section);
        });
      });

      renderRoleList("experience");
    });
  }

  // ---------------------------------------------------------------------------
  // Treasure Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector(".treasure"), async () => {
      document
        .querySelector(".treasure .coin")
        .addEventListener("click", () => {
          const userInput = prompt("Enter The Treasure Number:");

          if (userInput === null || userInput.trim() === "") {
            alert("Ye slack-jawed sea rat! Spit it out or walk the plank!");
          } else if (userInput === "93") {
            document.querySelector(".treasure .coin").style.filter = "none";

            const tc5 = document.querySelector(".treasure .tc5");
            tc5.style.filter = "none";
            tc5.style.opacity = "1";
            tc5.src = "./Assets/Images/treasure-chest.png";

            alert(
              "By the rottin' guts of Blackbeard, we hit the motherload! Gold, rum, and wenches for all! Now, drink till ye drop!",
            );
          } else {
            alert(
              "By the devil's balls! All that work for this rotten, empty heap?! Worse than a dead man's stench!",
            );
          }
        });

      try {
        await loadScript(LIBS.bootstrap);
      } catch {
        return;
      }

      document
        .querySelectorAll('.treasure [data-bs-toggle="popover"]')
        .forEach((el) => {
          const popover = new bootstrap.Popover(el, {
            trigger: "manual",
            container: "body",
            html: true,
          });
          let hideTimeout;

          const show = () => {
            clearTimeout(hideTimeout);
            popover.show();
          };
          const scheduleHide = () => {
            hideTimeout = setTimeout(() => popover.hide(), 200);
          };

          el.addEventListener("mouseenter", show);
          el.addEventListener("focus", show);
          el.addEventListener("mouseleave", scheduleHide);
          el.addEventListener("blur", scheduleHide);

          // keep it open while the mouse is inside the popover itself
          el.addEventListener("shown.bs.popover", () => {
            const tip = document.getElementById(
              el.getAttribute("aria-describedby"),
            );
            if (!tip) return;
            tip.addEventListener("mouseenter", () => clearTimeout(hideTimeout));
            tip.addEventListener("mouseleave", scheduleHide);
          });
        });
    });
  }

  // ---------------------------------------------------------------------------
  // Projects Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector(".projects"), async () => {
      const projects = [
        {
          id: 0,
          name: "Amazon Electronics Recommendation System",
          tags: ["AI & ML", "Recommendation System"],
          shortDesc:
            "A 9-layer hybrid recommendation engine covering 490,000+ Amazon electronics products.",
          problem:
            "A catalog this large and varied makes simple similarity-based recommendations too slow and too shallow to stay accurate at scale.",
          solution:
            "A hybrid engine that blends graph embeddings, sequence modeling, and matrix factorization into one ranked, sub-millisecond inference pipeline.",
          whatIDid:
            "Documented the system architecture and data flow across LightGCN, SASRec, and ALS/BPR, defined the FAISS HNSW similarity search and LightGBM re-ranking logic, and wrote the Flask/FastAPI deployment guidelines plus the popularity-bias mitigation strategy (IPS debiasing).",
          dates: "Jan 2026 — May 2026",
          live: null,
          source: null,
          tech: [
            "Python",
            "Flask",
            "FastAPI",
            "LightGCN",
            "SASRec",
            "FAISS",
            "LightGBM",
            "Streamlit",
          ],
        },
        {
          id: 1,
          name: "Chest X-Ray (Pneumonia): Image Classification & Captioning",
          tags: ["AI & ML", "Computer Vision", "NLP"],
          shortDesc:
            "A dual-model pipeline that classifies pneumonia in chest X-rays and writes a clinical summary.",
          problem:
            "Reading X-rays for pneumonia and writing a consistent diagnostic note takes time and varies between practitioners.",
          solution:
            "A CNN-Encoder + LSTM-Decoder pipeline that classifies the image and generates a descriptive clinical summary in a single pass.",
          whatIDid:
            "Designed the hybrid CNN/LSTM architecture, applied targeted data augmentation to correct class imbalance, and shipped both a Streamlit prototype and a Flask API, evaluated with precision, recall, and F1-score.",
          dates: "Jan 2026 — Feb 2026",
          live: null,
          source: null,
          tech: [
            "Python",
            "TensorFlow",
            "Keras",
            "Flask",
            "FastAPI",
            "Streamlit",
          ],
        },
        {
          id: 2,
          name: "Telecom Customer Churn Analysis",
          tags: ["Data Analysis", "BI Dashboard"],
          shortDesc:
            "A churn analysis covering 7,043 customers, protecting a $5.47M annual revenue stream.",
          problem:
            "The business had no clear view of which customers were likely to churn, or why, putting recurring revenue at risk.",
          solution:
            "A cleaned, structured dataset behind an interactive Power BI/Tableau dashboard that surfaces the strongest churn drivers.",
          whatIDid:
            "Built the ETL and cleaning routines in SQL and Excel, designed the dashboards, and pinpointed month-to-month contracts and fiber-optic plans as the leading attrition drivers — 69.4% of churned accounts came from fiber plans.",
          dates: "Dec 2025",
          live: null,
          source: null,
          tech: ["SQL Server", "Excel", "Power BI", "Tableau"],
        },
        {
          id: 3,
          name: "Exoplanet Hunting",
          tags: ["AI & ML", "Hackathon"],
          shortDesc:
            "An ML pipeline built at the NASA Space Apps Challenge to detect exoplanets in noisy Kepler data.",
          problem:
            "Raw stellar brightness data from NASA's Kepler telescope is noisy, which makes genuine planetary transits hard to tell apart from cosmic and telemetry artifacts.",
          solution:
            "A denoising convolutional autoencoder paired with a CNN-LSTM classifier and a gradient-boosted ensemble that isolates real transit signals.",
          whatIDid:
            "Designed the autoencoder and CNN-LSTM classifier, combined it with XGBoost and LightGBM in a multi-model ensemble, and validated results with precision-recall, AP, and ROC-AUC under class imbalance.",
          dates: "Oct 2025",
          live: null,
          source: null,
          tech: ["Python", "TensorFlow", "XGBoost", "LightGBM"],
        },
        {
          id: 4,
          name: "Burns Degree Classification",
          tags: ["AI & ML", "Computer Vision"],
          shortDesc:
            "A CNN that classifies burn injury photos into 1st, 2nd, and 3rd-degree burns.",
          problem:
            "Grading burn severity from a photo consistently usually needs trained clinical judgement that isn't always immediately available.",
          solution:
            "A CNN trained on 6,000+ medical images, sharpened with transfer learning, to classify burn severity directly from a photo.",
          whatIDid:
            "Built a custom CNN from scratch (77% accuracy), then improved it to 79% with ResNet50 transfer learning, tuning with EarlyStopping/ReduceLROnPlateau and validating against medical-grade precision and recall.",
          dates: "Sep 2025",
          live: null,
          source: null,
          tech: ["Python", "TensorFlow"],
        },
        {
          id: 5,
          name: "Polaris — Travel Social Platform",
          tags: ["Full-Stack", "Graduation Project"],
          shortDesc:
            "A travel blog and social platform for sharing and discovering travel experiences.",
          problem:
            "Travelers had no single place to document trips and discover other travelers' experiences in a social format.",
          solution:
            "A full MERN social platform with authentication, a responsive Tailwind/Bootstrap interface, and cloud deployment.",
          whatIDid:
            "Built the platform end-to-end on the MERN stack, implemented REST APIs and authentication, and deployed it on Vercel.",
          dates: "Dec 2024 — Apr 2025",
          live: null,
          source: null,
          tech: [
            "HTML",
            "CSS",
            "JavaScript",
            "Tailwind CSS",
            "Bootstrap",
            "React",
            "NodeJS",
            "MongoDB",
            "Express",
            "Vercel",
          ],
        },
        {
          id: 6,
          name: "Nearest Shop",
          tags: ["Full-Stack", "Mobile", "UI/UX", "Graduation Project"],
          shortDesc:
            "A location-based ecosystem matching shopper preferences with local clothing store inventory in real time.",
          problem:
            "Offline clothing retailers had no easy way to reach nearby shoppers whose preferences matched what was already on their shelves.",
          solution:
            "A cross-platform Flutter app for shoppers and a React web platform for shop owners, with a preference chatbot and OCR-based onboarding for personalized recommendations.",
          whatIDid:
            "Engineered the Node/Express/MongoDB backend with OAuth 2.0 and AES-secured HTTPS, integrated Google Cloud Vision OCR and a preference-filtering chatbot, and coordinated sprint delivery across an 8-engineer Agile team.",
          dates: "Dec 2023 — Jun 2024",
          live: "https://nearest-shops.netlify.app/",
          source: null,
          tech: [
            "HTML",
            "CSS",
            "JavaScript",
            "NodeJS",
            "Express",
            "MongoDB",
            "React",
            "Flutter",
            "Figma",
            "Netlify",
          ],
        },
        {
          id: 7,
          name: "Bookie",
          tags: ["Frontend", "Demo"],
          shortDesc:
            "A digital platform for book lovers to explore, read, and share their favorite books.",
          problem:
            "Book lovers lacked a calm, unified space to discover new titles, read summaries, and compare opinions before committing to a book.",
          solution:
            "A serene, interactive reading platform with a rating system that turns solitary reading into a shared, community experience.",
          whatIDid:
            "Designed the interface, built the responsive layout, and implemented the interactive rating and review system from scratch.",
          dates: "Dec 2020",
          live: "https://moknight93.github.io/Bookie/",
          source: null,
          tech: ["HTML", "CSS", "JavaScript"],
        },
        {
          id: 8,
          name: "Finder — Contractors",
          tags: ["Frontend", "Demo"],
          shortDesc:
            "Connects users with local contractors for home projects like cleaning, plumbing, and repairs.",
          problem:
            "Homeowners struggled to find and vet reliable local contractors for repairs, cleaning, and roofing work.",
          solution:
            "A searchable directory of vetted professionals with pricing references, expert advice, and tools that help contractors grow their own business.",
          whatIDid:
            "Built the search and filter logic, structured the listings, and designed the contractor- and homeowner-facing flows.",
          dates: "Dec 2024 — Jan 2025",
          live: "https://finder-contractors.netlify.app/",
          source: null,
          tech: ["HTML", "CSS", "JavaScript"],
        },
        {
          id: 9,
          name: "Finder — Real Estate",
          tags: ["Frontend", "Demo"],
          shortDesc:
            "A user-friendly real estate platform for buying, selling, or renting with advanced search filters.",
          problem:
            "Property seekers had to piece listings together from scattered, often unverified sources with no easy way to compare true costs.",
          solution:
            "A bilingual (Arabic/English) real estate platform with verified listings, cost calculators, and light/dark modes for a seamless search experience.",
          whatIDid:
            "Built the bilingual UI system, implemented light/dark mode, and developed the filtering and cost-calculator tools.",
          dates: "Nov 2024 — Dec 2024",
          live: "https://finder-real-estate.netlify.app/",
          source: null,
          tech: ["HTML", "CSS", "Bootstrap", "JavaScript"],
        },
        {
          id: 10,
          name: "Portfolio",
          tags: ["Portfolio", "Frontend"],
          shortDesc:
            "My personal portfolio — an animated, interactive showcase of my projects, skills, and journey.",
          problem:
            "A plain resume and a static project list don't show personality, interactivity, or the craft that goes into the small details.",
          solution:
            "A fully custom, animated portfolio with a typewriter hero, a scroll progress bar, an interactive certificate carousel, and playful Easter-egg animations throughout.",
          whatIDid:
            "Designed and built the entire site from scratch in vanilla HTML/CSS/JavaScript with Bootstrap — including the custom animations, the certificate viewer with hover popovers, and this interactive projects section itself.",
          dates: "2025 — Present",
          live: "https://moknight93.github.io/Portfolio/",
          source: null,
          tech: ["HTML", "CSS", "JavaScript", "Bootstrap"],
        },
      ];

      const TECH_COLORS = [
        "#F4C544",
        "#F0955A",
        "#A9CC7A",
        "#B3A6EE",
        "#F0A8C0",
        "#8ECAE6",
        "#9FE2BF",
      ];

      const cardsCol = document.getElementById("cardsCol");
      const detailPanel = document.getElementById("detailPanel");
      const filterPillsEl = document.getElementById("filterPills");
      let activeId = 0;
      let currentFilter = "all";

      function allTags() {
        return [...new Set(projects.flatMap((p) => p.tags))];
      }

      function renderFilterPills() {
        const tags = ["all", ...allTags()];
        filterPillsEl.innerHTML = tags
          .map(
            (t) => `
    <button class="filter-pill${t === currentFilter ? " active" : ""}" data-filter="${t}">
      ${t === "all" ? "All" : t}
    </button>
  `,
          )
          .join("");
      }

      function renderCards() {
        cardsCol.innerHTML = "";
        projects
          .filter(
            (p) => currentFilter === "all" || p.tags.includes(currentFilter),
          )
          .forEach((p) => {
            const card = document.createElement("div");
            // p.id (not the list index) so each project keeps its color when filtering
            const color = PALETTE[p.id % PALETTE.length];
            card.className =
              "project-card" + (p.id === activeId ? " active" : "");
            card.style.background = color;
            card.style.color = getTextColor(color);
            card.dataset.id = p.id;
            card.innerHTML = `
        <div class="card-meta">
          <span class="card-index">Project ${String(p.id + 1).padStart(2, "0")}</span>
          <span class="card-tags">${p.tags.map((t) => `<span class="tag-pill">${t}</span>`).join("")}</span>
        </div>
        <div class="card-name">${p.name}</div>
        <p class="card-desc">${p.shortDesc}</p>
      `;
            card.addEventListener("click", () => {
              activeId = p.id;
              renderCards();
              renderDetail();
              // stacked layout (below 992px): the details are above the cards, so bring them into view
              if (window.matchMedia("(max-width: 991px)").matches) {
                detailPanel.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              }
            });
            cardsCol.appendChild(card);
          });
      }

      function renderDetail() {
        const p = projects.find((x) => x.id === activeId);
        if (!p) {
          detailPanel.innerHTML = "";
          return;
        }

        detailPanel.innerHTML = `
    <div class="card-meta">
      <span class="card-index">Project ${String(p.id + 1).padStart(2, "0")}</span>
      <span class="card-tags">${p.tags.map((t) => `<span class="tag-pill">${t}</span>`).join("")}</span>
    </div>
    <div class="detail-title">${p.name}</div>
    <div class="detail-dates">${p.dates}</div>
    <div class="detail-block">
      <h4>The problem</h4>
      <p>${p.problem}</p>
    </div>
    <div class="detail-block">
      <h4>The solution</h4>
      <p>${p.solution}</p>
    </div>
    <div class="detail-block">
      <h4>What I did</h4>
      <p>${p.whatIDid}</p>
    </div>

    <div class="detail-footer">
      <div class="tech-stack">
        ${p.tech
          .map((label, i) => {
            const color = TECH_COLORS[i % TECH_COLORS.length];
            return `<span class="tech-chip" style="border-color:${color};color:${color}">${label}</span>`;
          })
          .join("")}
      </div>
      <div class="action-buttons">
        ${
          p.live
            ? `<a class="action-btn live" href="${p.live}" target="_blank" rel="noopener">Live Demo</a>`
            : `<span class="action-btn live is-disabled">Not published</span>`
        }
        ${
          p.source
            ? `<a class="action-btn source" href="${p.source}" target="_blank" rel="noopener">Source Code</a>`
            : `<span class="action-btn source is-disabled">No Source code</span>`
        }
      </div>
    </div>
  `;
      }

      filterPillsEl.addEventListener("click", (e) => {
        const btn = e.target.closest(".filter-pill");
        if (!btn) return;
        currentFilter = btn.dataset.filter;
        const visible = projects.filter(
          (p) => currentFilter === "all" || p.tags.includes(currentFilter),
        );
        if (!visible.find((p) => p.id === activeId) && visible.length) {
          activeId = visible[0].id;
        }
        renderFilterPills();
        renderCards();
        renderDetail();
      });

      renderFilterPills();
      renderCards();
      renderDetail();
    });
  }

  // ---------------------------------------------------------------------------
  // TV Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector("#tvScreen"), async () => {
      const tvChannels = [
        "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3bzRub29nbTV2c3pyNGg0Z2ZiZHR4Z214bms3NWpjeTIxeHhpMTZuOSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/kHaUMWyVd1hiU/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYjg5MHlnNHRpNzl2Mng4bDJjejZvbDhvdnFuNXowbXM2Y20xeWx2byZlcD12MV9naWZzX3NlYXJjaCZjdD1n/zwPRprvrP4Lm0/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3MnNpNmI4NWIxNmo2d3EwMDQ3ODl0NzRldGxmZHRsNWNndjRmc2phNCZlcD12MV9naWZzX3NlYXJjaCZjdD1n/Y1L0dHsQrUpkv8Org7/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYjgzMnJ4dWluN3dhMnQ4NXlmcjRuaXRwY29zNGFqZmRvNWZzcTV6ciZlcD12MV9naWZzX3NlYXJjaCZjdD1n/nDSlfqf0gn5g4/giphy.gif",
        "https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDJxdnFzZTdmdWo0Njk4YmxuZ3QybWkxaDJ3NXlscXB2dWlqcm1lYSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/MOWPkhRAUbR7i/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYnhxc2VvaDdiZGgxOGIwczkydzU0aTFzcDB6OWJpM2E5aDZzZncxZiZlcD12MV9naWZzX3NlYXJjaCZjdD1n/aF8IHR5OtfvQk/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdoN3c3Y3B6M2plOTZ3MWg1M3luZGtiZzRwaDZ5cGl5b3dxaGZvaCZlcD12MV9naWZzX3NlYXJjaCZjdD1n/rMt21mWOyuxcoLwgwU/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcnVsN3VjNGFsd3U4dTQ3Y3F2a3JncTUwMTF5eGFoeGh0b2R6ZWJuZiZlcD12MV9naWZzX3NlYXJjaCZjdD1n/DRsN032KfVl19CCnqK/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3Z2x5Y3pydmFoNmdyMW55MXlqanVmdWZuem8yODVrcHl2aXAwY2w5NyZlcD12MV9naWZzX3NlYXJjaCZjdD1n/dJo9h2zrdANo1GO3pd/giphy.gif",
        "https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExanNvNHNjbjE0bG05YWVpY213aXI2djFkODh0end1aWhmZnJ1NWV1MiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/avLffXT6HClxIEidov/giphy.gif",
        "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExZ3g3aDkwNmJ1YWJ0aDhkdmJxOXFjMnU4MTZjNHZyb2FnaWlycHJtZyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/oMLJaPmbUnoC4/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDYzbzlpb2lzem1ieTZoYTR3bTBpaHRobXhqZ3F1Nmh0czBnN3AxbSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/aDatXkGQsfgXK/giphy.gif",
        "https://media1.giphy.com/media/v1.Y2lkPTc5MGI3NjExem9zNHNzZjBrdXc5ODJseWk1cXl0aGVsMTVoNGo5aW93cWJzNjdsbSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/1yld7nW3oQ2IyRubUm/giphy.gif",
        "https://64.media.tumblr.com/31491223671803eaf1459c95805c2225/tumblr_puc2j2wa1N1tgo74ho1_1280.gif",
        "https://media3.giphy.com/media/v1.Y2lkPTc5MGI3NjExbXZqcnB3YXpidXE4OGs2YzR1czcwa3VpeHRxNDFocHZ5b29jZ3ZweCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/iiJ870TcI3PZKxatzS/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNjB0cG1zeTEyYWhpaXZhaWtwejE1anB1cnc4aXptNHVwMWw0MXc1ayZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/22kxQ12cxyEww/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZWZlN2owZDl3NmhjMXp0OGNobjR4eTBrOTlzNXhjbHh0b3I3ZzdqbCZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/pVGsAWjzvXcZW4ZBTE/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExb2pnanBnOXFxNHA5ZzBoODZreGZwemo4eWc1and4bTU1djdmdDkxMiZlcD12MV9naWZzX3NlYXJjaCZjdD1n/ckr4W2ppxPBeIF8dx4/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3OTdiZms0MnNpdDZiZnN0bmU4bGM1b2Zvazhub3JwbWdrbGxrd3A3NiZlcD12MV9naWZzX3NlYXJjaCZjdD1n/afPx1UGhOs4d0dvzkI/giphy.gif",
        "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3aTVvZzg0cTJtd2s4cG9lcDJlZnU0ZXQ1NnhzM3d4ZHlhZG5tYmxyZSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/F1ySpBJXLjIU6OfFqE/giphy.gif",
      ];

      const tv = document.getElementById("tvScreen");
      const clock = document.getElementById("clock");
      const date = document.getElementById("date");
      const indicator = document.getElementById("channelIndicator");
      const fadeables = [
        "calendar",
        "playButton",
        "channelControls",
        "channelIndicator",
      ].map((id) => document.getElementById(id));

      const updateClock = () => {
        const now = new Date();
        const hours = now.getHours();
        const minutes = String(now.getMinutes()).padStart(2, "0");
        clock.textContent = `${hours % 12 || 12}:${minutes} ${hours >= 12 ? "PM" : "AM"}`;
        date.textContent = now.toLocaleDateString("en-US", {
          weekday: "short",
          year: "numeric",
          month: "short",
          day: "numeric",
        });
      };
      updateClock();
      setInterval(updateClock, 1000);

      // The overlay (clock, buttons, channel) fades out a second after the TV turns on.
      let hideTimeout;
      const isOn = () => tv.classList.contains("background");
      const showElements = () =>
        fadeables.forEach((el) => el.classList.remove("hidden"));
      const startHideTimer = () => {
        clearTimeout(hideTimeout);
        hideTimeout = setTimeout(
          () => fadeables.forEach((el) => el.classList.add("hidden")),
          1000,
        );
      };

      let currentChannel = 0;
      const setChannel = (index) => {
        tv.style.backgroundImage = `url('${tvChannels[index]}')`;
        indicator.textContent = "CH " + String(index + 1).padStart(2, "0");
        indicator.classList.toggle("active", isOn());
      };

      document.getElementById("tvPower").addEventListener("click", () => {
        tv.classList.toggle("background");
        if (isOn()) {
          setChannel(currentChannel);
          startHideTimer();
        } else {
          tv.style.backgroundImage = "";
          indicator.classList.remove("active");
          showElements();
        }
      });

      tv.querySelectorAll(".channel-btn").forEach((button) => {
        button.addEventListener("click", () => {
          if (!isOn()) return;
          currentChannel =
            (currentChannel + Number(button.dataset.dir) + tvChannels.length) %
            tvChannels.length;
          setChannel(currentChannel);
          showElements();
          startHideTimer();
        });
      });

      tv.addEventListener("mouseenter", () => {
        showElements();
        clearTimeout(hideTimeout);
      });
      tv.addEventListener("mouseleave", () => {
        if (isOn()) startHideTimer();
      });
      // also reveal the overlay on tap (touch screens)
      tv.addEventListener("click", () => {
        showElements();
        if (isOn()) startHideTimer();
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Certificates Section
  // ---------------------------------------------------------------------------
  {
    const CERT_COUNT = 25; // add a certificate: bump this number, add Certificate N.pdf + Certificate N.jpg
    const CERT_DIR = "./Assets/Images/Certificates/";
    const PDF_DIR = "./Assets/Pdf/Certificates/"; // Certificate 1.pdf ... Certificate 25.pdf
    const CERT_EXTS = ["jpg", "jpeg", "png", "webp"]; // tried in this order

    const section = document.querySelector(".certificates");
    const wrapper = section && section.querySelector(".swiper-wrapper");

    if (wrapper) {
      // Build the slides right away (just empty frames) so the carousel has its size;
      // the images themselves are lazy and only download when near the screen.
      for (let n = 1; n <= CERT_COUNT; n++) {
        const slide = document.createElement("div");
        slide.className = "swiper-slide";
        slide.innerHTML = `<div class="cert-card"><div class="cert-thumb-wrap loading"></div></div>`;
        const wrap = slide.querySelector(".cert-thumb-wrap");

        const img = document.createElement("img");
        img.alt = `Certificate ${n}`;
        img.decoding = "async";
        img.loading = "lazy";
        let extIndex = 0;
        const done = () => {
          img.classList.add("loaded");
          wrap.classList.remove("loading");
        };
        img.addEventListener("load", done);
        img.addEventListener("error", () => {
          extIndex++;
          if (extIndex < CERT_EXTS.length) {
            img.src = `${CERT_DIR}Certificate ${n}.${CERT_EXTS[extIndex]}`;
          } else {
            wrap.classList.remove("loading");
            console.warn("Certificate image not found:", n);
          }
        });
        img.src = `${CERT_DIR}Certificate ${n}.${CERT_EXTS[0]}`;
        wrap.appendChild(img);

        slide.querySelector(".cert-card").addEventListener("click", () => {
          window.open(encodeURI(`${PDF_DIR}Certificate ${n}.pdf`), "_blank", "noopener");
        });
        wrapper.appendChild(slide);
      }

      // Swiper itself is only downloaded when this section is close.
      whenNear(section, async () => {
        try {
          await Promise.all([
            loadScript(LIBS.swiperJs),
            loadStyle(LIBS.swiperCss),
          ]);
        } catch {
          console.warn("Swiper did not load, the certificates carousel is unavailable.");
          return;
        }
        let swiper = null;
        try {
          swiper = new Swiper(".certificates .mySwiper", {
            slidesPerView: 1,
            spaceBetween: 20,
            loop: true,
            grabCursor: true,
            keyboard: { enabled: true },
            pagination: {
              el: ".certificates .swiper-pagination",
              clickable: true,
            },
            navigation: {
              nextEl: ".certificates .swiper-button-next",
              prevEl: ".certificates .swiper-button-prev",
            },
            autoplay: {
              delay: 3000,
              disableOnInteraction: false,
              pauseOnMouseEnter: true,
            },
            breakpoints: {
              640: { slidesPerView: 2, spaceBetween: 24 },
              1024: { slidesPerView: 3, spaceBetween: 30 },
            },
          });
        } catch (error) {
          console.error("Swiper initialization failed:", error);
          return;
        }
        // Only autoplay while the carousel is on screen.
        if ("IntersectionObserver" in window) {
          new IntersectionObserver((entries) => {
            if (entries.some((e) => e.isIntersecting)) swiper.autoplay.start();
            else swiper.autoplay.stop();
          }).observe(section);
        }
      }, "300px");
    }
  }

  // ---------------------------------------------------------------------------
  // Comics Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector(".comics"), async () => {
      const range = (a, b) =>
        Array.from({ length: b - a + 1 }, (_, i) => a + i);
      const pageNumbers = [
        1,
        ...range(5, 16),
        ...range(60, 79),
        ...range(81, 100),
      ];
      const pages = pageNumbers.map((n) =>
        encodeURI(
          `./Assets/Images/Spider-Verse - Amazing Spider-Man/${String(n).padStart(4, "0")}.jpg`,
        ),
      );

      const modal = document.querySelector(".comic-modal");
      const modalImg = modal.querySelector(".modal-image");
      const prevBtn = modal.querySelector(".prev");
      const nextBtn = modal.querySelector(".next");
      const countDisplay = modal.querySelector(".image-count");
      const pageBadge = document.querySelector(".poster .pages");

      let currentIndex = 0;
      pageBadge.textContent = `${pages.length} pages`;

      const preload = (i) => {
        new Image().src = pages[(i + pages.length) % pages.length];
      };

      const updateModal = () => {
        modalImg.src = pages[currentIndex];
        countDisplay.textContent = `${currentIndex + 1}/${pages.length}`;
        preload(currentIndex + 1);
        preload(currentIndex - 1);
      };

      const closeModal = () => {
        modal.style.display = "none";
        modalImg.removeAttribute("src");
      };

      document.querySelector(".poster").addEventListener("click", () => {
        currentIndex = 0;
        updateModal();
        modal.style.display = "block";
      });

      modal.querySelector(".close-modal").addEventListener("click", closeModal);
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
      });

      prevBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        currentIndex = (currentIndex - 1 + pages.length) % pages.length;
        updateModal();
      });
      nextBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        currentIndex = (currentIndex + 1) % pages.length;
        updateModal();
      });

      window.addEventListener("keydown", (e) => {
        if (modal.style.display !== "block") return;
        if (e.key === "ArrowLeft") prevBtn.click();
        if (e.key === "ArrowRight") nextBtn.click();
        if (e.key === "Escape") closeModal();
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Game Section
  // ---------------------------------------------------------------------------
  {
    (function () {
      "use strict";

      const CFG = { max: 3, dmgScale: 0.28, spread: 0.6, miss: 0.1, crit: 0.15, critMul: 1.8, armor: 2500 };

      // real teams, a hero can be in several. Only the strongest bonus on a side counts. boost = extra power for 2 / 3 members together
      const SYNERGY = [
        { name: "Fantastic Four", members: ["mrfantastic", "humantorch", "thething"], boost: { 2: 0.04, 3: 0.08 } },
        { name: "Avengers", members: ["captainamerica", "ironman", "thor", "hulk", "hawkeye", "spiderman", "blackpanther", "strange", "wintersoldier"], boost: { 2: 0.03, 3: 0.06 } },
        { name: "West Coast Avengers", members: ["ironman", "hawkeye", "moonknight"], boost: { 2: 0.03, 3: 0.06 } },
        { name: "X-Men", members: ["wolverine", "cyclops", "gambit"], boost: { 2: 0.04, 3: 0.08 } },
        { name: "X-Force", members: ["wolverine", "deadpool"], boost: { 2: 0.04 } },
        { name: "Guardians of the Galaxy", members: ["rocket", "groot"], boost: { 2: 0.04 } },
        { name: "Asgardians", members: ["thor", "loki"], boost: { 2: 0.04 } },
        { name: "Cap & Bucky", members: ["captainamerica", "wintersoldier"], boost: { 2: 0.04 } },
        { name: "Justice League", members: ["batman", "superman", "flash", "greenlantern", "cyborg"], boost: { 2: 0.03, 3: 0.06 } },
        { name: "Teen Titans", members: ["nightwing", "cyborg", "robin"], boost: { 2: 0.04, 3: 0.08 } },
        { name: "Bat Family", members: ["batman", "nightwing", "robin"], boost: { 2: 0.04, 3: 0.08 } },
        { name: "Earthrealm Defenders", members: ["raiden", "liukang", "kunglao", "johnnycage", "kenshi", "scorpion", "subzero"], boost: { 2: 0.03, 3: 0.06 } },
        { name: "Shaolin Monks", members: ["liukang", "kunglao"], boost: { 2: 0.04 } },
      ];

      function synergyOf(team) {
        let best = null;
        SYNERGY.forEach((s) => {
          const n = team.filter((h) => s.members.includes(h.id)).length;
          const b = s.boost[n];
          if (b && (!best || b > best.boost)) best = { name: s.name, boost: b, count: n, size: s.members.length };
        });
        return best;
      }

      // every team the heroes form together (the Team Dex counts all of them)
      function matchesOf(team) {
        const out = [];
        SYNERGY.forEach((s) => {
          const n = team.filter((h) => s.members.includes(h.id)).length;
          if (s.boost[n]) out.push({ name: s.name, boost: s.boost[n], count: n, size: s.members.length });
        });
        return out;
      }

      function powerOf(h) {
        return h.stats.str * 0.55 + h.stats.abl * 0.45;
      }

      function fighter(h, boost) {
        const m = 1 + boost;
        const max = Math.round(h.stats.hp * m);
        return { hero: h, max: max, hp: max, power: powerOf(h) * m, def: h.stats.def * m };
      }

      function strike(x, y, rnd) {
        if (rnd() < CFG.miss) return { dmg: 0, kind: "miss" };
        const crit = rnd() < CFG.crit;
        let d = x.power * CFG.dmgScale * (CFG.armor / (CFG.armor + y.def));
        d *= 1 - CFG.spread / 2 + rnd() * CFG.spread;
        if (crit) d *= CFG.critMul;
        d = Math.max(1, Math.round(d));
        y.hp = Math.max(0, y.hp - d);
        return { dmg: d, kind: crit ? "crit" : "hit" };
      }

      // extraB = extra stat boost for team B on top of its team bonus (used by the harder run levels)
      function simulate(teamA, teamB, rnd, extraB) {
        const sa = synergyOf(teamA), sb = synergyOf(teamB);
        const fa = teamA.map((h) => fighter(h, sa ? sa.boost : 0)), fb = teamB.map((h) => fighter(h, (sb ? sb.boost : 0) + (extraB || 0)));
        const duels = [];
        let ia = 0, ib = 0;
        while (ia < fa.length && ib < fb.length) {
          const a = fa[ia], b = fb[ib], rounds = [];
          while (a.hp > 0 && b.hp > 0) {
            const order = rnd() < 0.5 ? [["a", a, b], ["b", b, a]] : [["b", b, a], ["a", a, b]];
            const round = [];
            for (const [side, x, y] of order) {
              if (a.hp <= 0 || b.hp <= 0) break;
              const r = strike(x, y, rnd);
              round.push({ side: side, dmg: r.dmg, kind: r.kind, hpAfter: y.hp });
            }
            rounds.push(round);
          }
          const winner = a.hp > 0 ? "a" : "b";
          duels.push({ a: ia, b: ib, rounds: rounds, winner: winner, winnerHp: Math.round(((winner === "a" ? a : b).hp / (winner === "a" ? a : b).max) * 100) });
          if (a.hp <= 0) ia++; else ib++;
        }
        return { fa: fa, fb: fb, sa: sa, sb: sb, duels: duels, winner: ia < fa.length ? "a" : "b" };
      }

      // ----- the 10 match run: every few wins the enemy gets bigger and stronger -----
      const RUN = { length: 10 };
      const LEVELS = [
        { from: 1, name: "Normal", boost: 0, min: 1, max: 2 },
        { from: 5, name: "Hard", boost: 0.04, min: 2, max: 3 },
        { from: 7, name: "Harder", boost: 0.07, min: 3, max: 3 },
        { from: 9, name: "Legendary", boost: 0.11, min: 3, max: 3 },
      ];
      const BOSS = { name: "Final Boss", boost: 0.12, min: 3, max: 3, boss: true };

      function levelOf(match) {
        let lv = LEVELS[0];
        LEVELS.forEach((l) => { if (match >= l.from) lv = l; });
        if (match === RUN.length) return BOSS;
        if (match > RUN.length) return { name: "Endless", boost: BOSS.boost + 0.03 * (match - RUN.length), min: 3, max: 3 };
        return lv;
      }

      // the enemy never includes your own heroes. The final boss is the 3 strongest heroes you did not pick.
      function enemyFor(match, mine, rnd) {
        const lv = levelOf(match);
        const pool = HEROES.filter((h) => !mine.includes(h));
        const team = lv.boss
          ? pool.slice().sort((x, y) => powerOf(y) - powerOf(x)).slice(0, 3)
          : pool.slice().sort(() => rnd() - 0.5).slice(0, lv.min + Math.floor(rnd() * (lv.max - lv.min + 1)));
        return { team: team, boost: lv.boost };
      }

      const P = "./Assets/Images/Model Portraits/";
      // id, name, portrait, color, stats.
      // STR = offensive power, ABL = skill and powers, DEF = durability, HP = stamina and regeneration (measured against how strong each one is in the comics, films and games)
      const HEROES = [
        { id: "spiderman", name: "Spider Man", portrait: P + "img_spider-man.png", color: "#0D92F4", stats: { str: 1080, abl: 1130, def: 1000, hp: 1040 } },
        { id: "venom", name: "Venom", portrait: P + "img_venom.png", color: "#5d6b78", stats: { str: 1180, abl: 1080, def: 1120, hp: 1150 } },
        { id: "joker", name: "Joker", portrait: P + "Injustice2TheJokerLastLaugh.webp", color: "#8738ae", stats: { str: 800, abl: 1000, def: 820, hp: 860 } },
        { id: "batman", name: "Batman", portrait: P + "Injustice2BatmanArkhamKnight.webp", color: "#243642", stats: { str: 960, abl: 1130, def: 960, hp: 980 } },
        { id: "thor", name: "Thor", portrait: P + "img_thor.png", color: "#789d40", stats: { str: 1200, abl: 1190, def: 1180, hp: 1200 } },
        { id: "strange", name: "Doctor Strange", portrait: P + "img_doctor-strange.png", color: "#7b2d2d", stats: { str: 1100, abl: 1240, def: 1120, hp: 1080 } },
        { id: "wolverine", name: "Wolverine", portrait: P + "img_deadpool-wolverine.png", color: "#b9b22b", stats: { str: 1060, abl: 1140, def: 1100, hp: 1150 } },
        { id: "deadpool", name: "Deadpool", portrait: P + "img_deadpool.png", color: "#a52b2b", stats: { str: 960, abl: 1070, def: 990, hp: 1150 } },
        { id: "blackpanther", name: "Black Panther", portrait: P + "img_black-panther.png", color: "#3b2a5e", stats: { str: 1040, abl: 1150, def: 1060, hp: 1040 } },
        { id: "hulk", name: "Hulk", portrait: P + "img_bruce-banner.png", color: "#2f7a3a", stats: { str: 1250, abl: 1000, def: 1220, hp: 1250 } },
        { id: "captainamerica", name: "Captain America", portrait: P + "img_captain-america.png", color: "#1b3a6b", stats: { str: 1050, abl: 1090, def: 1120, hp: 1070 } },
        { id: "daredevil", name: "Daredevil", portrait: P + "img_daredevil.png", color: "#7a1414", stats: { str: 960, abl: 1050, def: 940, hp: 970 } },
        { id: "gambit", name: "Gambit", portrait: P + "img_gambit.png", color: "#6a2f4f", stats: { str: 960, abl: 1050, def: 860, hp: 900 } },
        { id: "humantorch", name: "Human Torch", portrait: P + "img_human-torch.png", color: "#d9531e", stats: { str: 1010, abl: 1140, def: 900, hp: 960 } },
        { id: "moonknight", name: "Moon Knight", portrait: P + "img_fist-of-vengeance.png", color: "#9aa1b5", stats: { str: 1020, abl: 1080, def: 1010, hp: 1040 } },
        { id: "mrfantastic", name: "Mr. Fantastic", portrait: P + "img_mister-fantastic.png", color: "#1c5fa8", stats: { str: 1000, abl: 1190, def: 1100, hp: 1060 } },
        { id: "thething", name: "The Thing", portrait: P + "img_the-thing.png", color: "#b5651d", stats: { str: 1180, abl: 900, def: 1200, hp: 1180 } },
        { id: "wintersoldier", name: "Winter Soldier", portrait: P + "img_winter-soldier.png", color: "#3b3f47", stats: { str: 1040, abl: 1050, def: 1000, hp: 1030 } },
        { id: "blade", name: "Blade", portrait: P + "img_blade", color: "#2b2b33", stats: { str: 1030, abl: 1050, def: 1000, hp: 1040 } },
        { id: "cyclops", name: "Cyclops", portrait: P + "img_cyclops", color: "#c9461d", stats: { str: 1060, abl: 1130, def: 920, hp: 970 } },
        { id: "groot", name: "Groot", portrait: P + "img_groot", color: "#4f7a2a", stats: { str: 1100, abl: 980, def: 1120, hp: 1150 } },
        { id: "rocket", name: "Rocket Raccoon", portrait: P + "img_guardians-of-the-galaxy-vol-3", color: "#a8552b", stats: { str: 900, abl: 1050, def: 800, hp: 840 } },
        { id: "hawkeye", name: "Hawkeye", portrait: P + "img_hawkeye", color: "#5a3a8c", stats: { str: 930, abl: 1050, def: 840, hp: 880 } },
        { id: "loki", name: "Loki", portrait: P + "img_loki-season-2", color: "#1f6b4a", stats: { str: 1010, abl: 1180, def: 1010, hp: 1030 } },
        { id: "ironman", name: "Iron Man", portrait: P + "img_the-avengers", color: "#b3201f", stats: { str: 1140, abl: 1200, def: 1160, hp: 1080 } },
        { id: "punisher", name: "The Punisher", portrait: P + "img_vengeful-vigilante", color: "#3a3d44", stats: { str: 920, abl: 1000, def: 900, hp: 940 } },
        { id: "cyborg", name: "Cyborg", portrait: P + "Injustice2Cyborg", color: "#8a2a2a", stats: { str: 1120, abl: 1120, def: 1130, hp: 1100 } },
        { id: "greenlantern", name: "Green Lantern", portrait: P + "Injustice2GreenLantern", color: "#14a05a", stats: { str: 1150, abl: 1210, def: 1100, hp: 1090 } },
        { id: "nightwing", name: "Nightwing", portrait: P + "Injustice2Nightwing", color: "#2a3f8f", stats: { str: 930, abl: 1060, def: 920, hp: 950 } },
        { id: "robin", name: "Robin", portrait: P + "Injustice2RobinBlademaster", color: "#8c2f2f", stats: { str: 880, abl: 1030, def: 860, hp: 900 } },
        { id: "superman", name: "Superman", portrait: P + "Injustice2Superman", color: "#1d57c4", stats: { str: 1250, abl: 1200, def: 1230, hp: 1250 } },
        { id: "flash", name: "The Flash", portrait: P + "Injustice2TheFlash", color: "#c4281f", stats: { str: 1150, abl: 1230, def: 1000, hp: 1050 } },
        { id: "johnnycage", name: "Johnny Cage", portrait: P + "JohnnyCage", color: "#6b6b73", stats: { str: 940, abl: 990, def: 920, hp: 950 } },
        { id: "kabal", name: "Kabal", portrait: P + "KabalMK11", color: "#5a4a3a", stats: { str: 960, abl: 1010, def: 930, hp: 970 } },
        { id: "kenshi", name: "Kenshi", portrait: P + "KenshiBalanced", color: "#7a2a2a", stats: { str: 950, abl: 1060, def: 920, hp: 960 } },
        { id: "kunglao", name: "Kung Lao", portrait: P + "KungLaoShaolinFist", color: "#9a7a2a", stats: { str: 990, abl: 1060, def: 960, hp: 990 } },
        { id: "liukang", name: "Liu Kang", portrait: P + "LiuKangKlassic", color: "#b8321f", stats: { str: 1050, abl: 1090, def: 1010, hp: 1040 } },
        { id: "raiden", name: "Raiden", portrait: P + "RaidenThunderGod", color: "#3a7fc4", stats: { str: 1150, abl: 1210, def: 1130, hp: 1160 } },
        { id: "scorpion", name: "Scorpion", portrait: P + "ScorpionInferno", color: "#c98a14", stats: { str: 1040, abl: 1090, def: 990, hp: 1020 } },
        { id: "subzero", name: "Sub-Zero", portrait: P + "Sub-ZeroGrandmaster", color: "#2f8fc4", stats: { str: 1020, abl: 1090, def: 1010, hp: 1010 } },
      ];
      const BY = {};
      HEROES.forEach((h) => {
        h.ini = h.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
        BY[h.id] = h;
      });

      const RULES = {
        single: "Pick 1 to 3 heroes for each side, then fight. Every match is a fresh start.",
        dual: "Build a team of 1 to 3 and fight a run of 10 matches. It gets harder as you win. Win and the next match starts by itself (Auto). Lose and the run ends.",
      };
      const LEVEL_COLORS = { Normal: "#e8ecf4", Hard: "#ffb347", Harder: "#ff7a3d", Legendary: "#ff3b3b", "Final Boss": "#ff3b3b", Endless: "#c78bff" };
      const BEST_KEY = "squadBestStreak";
      const DEX_KEY = "squadTeamsFound";
      const AUTO_GAP = 2000; // ms between a win and the next match when Auto is on
      const state = { mode: "single", target: "a", teams: { a: [], b: [] }, fight: null, token: 0, speed: 1, skip: false, auto: true, timer: null, toast: null, cleared: 0, match: 0, best: loadBest(), found: new Set(loadFound()) };

      const q = (s) => document.querySelector(s);
      const qa = (s) => Array.from(document.querySelectorAll(s));
      const rnd = Math.random;
      const pct = (b) => "+" + Math.round(b * 100) + "%";

      function loadBest() {
        try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
      }
      function saveBest() {
        try { localStorage.setItem(BEST_KEY, String(state.best)); } catch (e) { }
      }
      function loadFound() {
        try {
          const v = JSON.parse(localStorage.getItem(DEX_KEY));
          return Array.isArray(v) ? v : [];
        } catch (e) { return []; }
      }
      function saveFound() {
        try { localStorage.setItem(DEX_KEY, JSON.stringify(Array.from(state.found))); } catch (e) { }
      }

      // a portrait written without an extension is tried as png, webp, jpg (img_ files start with png, the rest with webp)
      function portraitSrc(h) {
        if (/\.(png|webp|jpe?g)$/i.test(h.portrait)) return { src: h.portrait, rest: "" };
        const order = h.portrait.indexOf("img_") >= 0 ? ["png", "webp", "jpg"] : ["webp", "png", "jpg"];
        return { src: h.portrait + "." + order[0], rest: order.slice(1).join(",") };
      }
      function pic(h) {
        const p = portraitSrc(h);
        return '<span class="ini">' + h.ini + '</span><img src="' + p.src + '" data-base="' + h.portrait + '" data-try="' + p.rest + '" alt="">';
      }
      const bg = (h) => "background:linear-gradient(160deg," + h.color + ",#0b0d12 85%)";

      /* ---------- pick screen ---------- */
      function renderRoster() {
        q(".game .pick .roster").innerHTML = HEROES.map((h) =>
          '<button class="hero" data-id="' + h.id + '" style="border-color:' + h.color + '">' +
          '<span class="pic" style="' + bg(h) + '">' + pic(h) + '<span class="tag"></span></span>' +
          '<span class="name">' + h.name + "</span>" +
          '<span class="stats"><span><b>STR</b>' + h.stats.str + "</span><span><b>ABL</b>" + h.stats.abl + "</span><span><b>DEF</b>" + h.stats.def + "</span><span><b>HP</b>" + h.stats.hp + "</span></span>" +
          "</button>").join("");
        renderDex();
      }

      // the team list starts locked. A team shows up here the first time you form it.
      function renderDex() {
        const n = SYNERGY.filter((s) => state.found.has(s.name)).length;
        q(".game .pick .legend summary").textContent = "Team Dex · " + n + "/" + SYNERGY.length + " teams discovered";
        q(".game .pick .legend ul").innerHTML = SYNERGY.map((s) => state.found.has(s.name)
          ? '<li class="found"><b>' + s.name + "</b>: " + s.members.map((id) => BY[id].name).join(", ") + " · " +
          Object.keys(s.boost).map((c) => c + " together " + pct(s.boost[c])).join(" · ") + "</li>"
          : '<li class="locked">??? · Locked team</li>').join("");
      }

      function showToast(title, text) {
        const t = q(".game .toast");
        clearTimeout(state.toast);
        t.hidden = true;
        void t.offsetWidth;
        t.innerHTML = "<b>" + title + "</b><span>" + text + "</span>";
        t.hidden = false;
        state.toast = setTimeout(() => { t.hidden = true; }, 3000);
      }

      function discover() {
        const fresh = [];
        ["a", "b"].forEach((t) => {
          if (state.mode === "dual" && t === "b") return;
          matchesOf(state.teams[t]).forEach((m) => {
            if (!state.found.has(m.name)) { state.found.add(m.name); fresh.push(m); }
          });
        });
        if (!fresh.length) return;
        saveFound();
        renderDex();
        showToast("TEAM UNLOCKED", fresh.map((m) => m.name + " " + pct(m.boost)).join(" · "));
      }

      function synBadge(s) {
        return s
          ? '<span class="badge on">★ ' + s.name + " " + s.count + "/" + s.size + " · " + pct(s.boost) + " power</span>"
          : '<span class="badge off">No team bonus</span>';
      }

      function slotsHTML(t) {
        const hidden = state.mode === "dual" && t === "b";
        let out = "";
        for (let i = 0; i < CFG.max; i++) {
          const h = state.teams[t][i];
          out += h
            ? '<button class="slot full" data-team="' + t + '" data-id="' + h.id + '" style="border-color:' + h.color + '" title="Remove ' + h.name + '"><span class="pic" style="' + bg(h) + '">' + pic(h) + '</span><span class="name">' + h.name + '</span><span class="x">×</span></button>'
            : '<div class="slot empty">' + (hidden ? "?" : "+") + "</div>";
        }
        return out;
      }

      // the floating team bar. It is fixed, so showing or hiding it never changes the page height
      // (a sticky box that shrank used to make the page flicker while scrolling).
      function miniGroup(t) {
        let out = "";
        for (let i = 0; i < CFG.max; i++) {
          const h = state.teams[t][i];
          out += h
            ? '<button class="thumb" data-team="' + t + '" data-id="' + h.id + '" style="border-color:' + h.color + '" title="Remove ' + h.name + '"><span class="pic" style="' + bg(h) + '">' + pic(h) + '</span><span class="x">×</span></button>'
            : '<span class="blank">+</span>';
        }
        const syn = synergyOf(state.teams[t]);
        return out + (syn ? ' <span class="badge on">★ ' + syn.name + " " + pct(syn.boost) + "</span>" : "");
      }

      function renderMini(ready) {
        const dual = state.mode === "dual";
        q(".game .mini .grp.a").innerHTML = miniGroup("a");
        q(".game .mini .grp.b").innerHTML = dual ? '<span class="note">Random enemies</span>' : miniGroup("b");
        const go = q(".game .mini .go");
        go.disabled = !ready;
        go.textContent = dual ? "Start Run" : "Fight";
      }

      // shown only while the real team box is scrolled up out of view and the game is still on screen
      function updateMini() {
        const pick = q(".game .pick");
        let on = false;
        if (!pick.hidden) {
          on = q(".game .pick .dock").getBoundingClientRect().bottom < 0 && pick.getBoundingClientRect().bottom > 120;
        }
        const mini = q(".game .mini");
        mini.hidden = !on;
        if (on) {
          // match the width of the game box (the Bootstrap container), so the bar lines up with the section
          const box = q(".game").getBoundingClientRect();
          mini.style.left = box.left + "px";
          mini.style.width = box.width + "px";
          mini.style.right = "auto";
        }
      }

      function renderPick() {
        const dual = state.mode === "dual";
        const a = state.teams.a, b = state.teams.b;
        ["a", "b"].forEach((t) => {
          q(".game .pick .teams .team." + t + " .slots").innerHTML = slotsHTML(t);
          q(".game .pick .teams .team." + t).classList.toggle("target", !dual && state.target === t || dual && t === "a");
        });
        q(".game .pick .teams .team.a .syn").innerHTML = synBadge(synergyOf(a));
        q(".game .pick .teams .team.b .syn").innerHTML = dual ? '<span class="badge off">Random enemies, harder as you win</span>' : synBadge(synergyOf(b));
        q(".game .pick .teams .team.b h2").textContent = dual ? "P2 · Random enemies" : "P2 · Opponent";
        qa(".game .pick .roster .hero").forEach((el) => {
          const h = BY[el.dataset.id];
          const inA = a.includes(h), inB = b.includes(h);
          const other = state.target === "a" ? inB : inA;
          el.classList.toggle("in-a", inA);
          el.classList.toggle("in-b", inB);
          el.classList.toggle("taken", !dual && other);
          el.querySelector(".tag").textContent = inA ? "P1" : inB ? "P2" : "";
        });
        const ready = dual ? a.length > 0 : a.length > 0 && b.length > 0;
        const btn = q(".game .pick .teams .mid .fight");
        btn.disabled = !ready;
        btn.textContent = dual ? "Start Run" : "Fight";
        q(".game .pick .teams .mid .hint").textContent = ready ? "Ready!" : dual ? "Pick at least 1 hero" : "Pick at least 1 hero for each side";
        renderMini(ready);
        discover();
      }

      function pickHero(id) {
        const h = BY[id], t = state.mode === "dual" ? "a" : state.target, o = t === "a" ? "b" : "a";
        const team = state.teams[t];
        if (team.includes(h)) team.splice(team.indexOf(h), 1);
        else if (state.teams[o].includes(h)) return;
        else if (team.length < CFG.max) {
          team.push(h);
          if (state.mode === "single" && t === "a" && team.length === CFG.max && !state.teams.b.length) state.target = "b";
        }
        renderPick();
      }

      /* ---------- screens and modes ---------- */
      // Swapping screens changes the page height (the pick screen is much taller than the battle). If the visitor is scrolled down,
      // the page would land on the next section, so bring the top of the new screen back into view. Raise SCROLL_GAP to the height of a fixed navbar if you have one.
      const SCROLL_GAP = 16;
      function keepInView(el) {
        const top = el.getBoundingClientRect().top;
        if (top < 0) window.scrollTo({ top: window.scrollY + top - SCROLL_GAP, behavior: "instant" });
      }
      function show(name) {
        qa(".game .screen").forEach((el) => { el.hidden = !el.classList.contains(name); });
        const anchor = q(name === "pick" ? ".game .pick .dock" : ".game .battle .bar");
        keepInView(anchor);
        requestAnimationFrame(() => keepInView(anchor)); // once more after the next paint, in case a scroll was still running
        updateMini();
      }

      function toPick() {
        clearAuto();
        state.token++;
        state.fight = null;
        state.cleared = 0;
        state.match = 0;
        show("pick");
        renderPick();
      }

      function setMode(mode) {
        state.mode = mode;
        state.target = "a";
        state.teams.b = [];
        qa(".game .modes .mode").forEach((el) => el.classList.toggle("on", el.dataset.mode === mode));
        q(".game .top .rule").textContent = RULES[mode];
        toPick();
      }

      /* ---------- battle ---------- */
      function cardHTML(f, side, i) {
        const h = f.hero;
        return '<div class="card wait deal" style="animation-delay:' + (i * 0.09 + (side === "b" ? 0.05 : 0)) + 's"><div class="face" style="border-color:' + h.color + '">' +
          '<span class="pic" style="' + bg(h) + '">' + pic(h) + "</span>" +
          '<span class="name">' + h.name + "</span>" +
          '<span class="hp"><span class="trail" style="width:100%"></span><span class="fill" style="width:100%"></span></span>' +
          '<span class="num">' + f.max + " / " + f.max + "</span>" +
          '<span class="hitfx"></span></div>' +
          '<span class="stamp">K.O.</span></div>';
      }

      function infoLine() {
        q(".game .battle .bar .info").textContent = state.mode === "dual"
          ? "Run · Match " + state.match + (state.match <= RUN.length ? "/" + RUN.length : "") + " · " + levelOf(state.match).name + " · Cleared " + state.cleared + " · Best " + state.best
          : "Single Match · P1 vs P2";
      }

      function clearAuto() {
        clearInterval(state.timer);
        state.timer = null;
      }

      function startBattle(ta, tb, boostB) {
        clearAuto();
        const token = ++state.token;
        state.skip = false;
        state.fight = { ta: ta, tb: tb, boostB: boostB || 0 };
        const res = simulate(ta, tb, rnd, boostB || 0);
        const lv = state.mode === "dual" ? levelOf(state.match) : null;
        show("battle");
        q(".game .battle .arena .side.a").innerHTML = res.fa.map((f, i) => cardHTML(f, "a", i)).join("");
        q(".game .battle .arena .side.b").innerHTML = res.fb.map((f, i) => cardHTML(f, "b", i)).join("");
        q(".game .battle .synrow .sa").innerHTML = res.sa ? synBadge(res.sa) : "";
        q(".game .battle .synrow .sb").innerHTML = (res.sb ? synBadge(res.sb) : "") + (lv && lv.boost > 0 ? ' <span class="badge on">' + lv.name + " " + pct(lv.boost) + " stats</span>" : "");
        q(".game .battle .arena .center .log").textContent = "";
        q(".game .battle .result").hidden = true;
        q(".game .toast").hidden = true;
        q(".game .battle .bar .speed [data-auto]").hidden = state.mode !== "dual";
        infoLine();
        play(res, token, lv);
      }

      function startRun() {
        state.cleared = 0;
        state.match = 0;
        nextMatch();
      }

      function nextMatch() {
        state.match++;
        const e = enemyFor(state.match, state.teams.a, rnd);
        startBattle(state.teams.a, e.team, e.boost);
      }

      const sleep = (ms) => (state.skip ? Promise.resolve() : new Promise((r) => setTimeout(r, ms / state.speed)));

      function flash(el, cls) {
        el.classList.remove("lunge-a", "lunge-b", "shake");
        void el.offsetWidth;
        el.style.animationDuration = 0.28 / state.speed + "s";
        el.classList.add(cls);
      }

      function setHp(card, f, hp) {
        const fill = card.querySelector(".hp .fill"), trail = card.querySelector(".hp .trail");
        const w = (hp / f.max) * 100 + "%";
        fill.style.width = w;
        trail.style.width = w;
        fill.classList.toggle("low", hp / f.max < 0.35);
        card.querySelector(".num").textContent = hp + " / " + f.max;
      }

      function strikeFx(att, def, s) {
        if (state.skip) return;
        flash(att.querySelector(".face"), "lunge-" + s.side);
        if (s.kind !== "miss") {
          flash(def.querySelector(".face"), "shake");
          const hf = def.querySelector(".hitfx");
          hf.classList.remove("on");
          void hf.offsetWidth;
          hf.classList.add("on");
        }
        if (s.kind === "crit") {
          const arena = q(".game .battle .arena");
          arena.classList.remove("quake");
          void arena.offsetWidth;
          arena.classList.add("quake");
        }
        const f = document.createElement("span");
        f.className = "float " + s.kind;
        f.textContent = s.kind === "miss" ? "MISS" : "-" + s.dmg + (s.kind === "crit" ? "!" : "");
        def.querySelector(".pic").appendChild(f);
        f.addEventListener("animationend", () => f.remove());
      }

      // big splash at the start of every fight
      async function intro(lv) {
        const el = q(".game .battle .intro");
        el.innerHTML = lv ? (lv.boss ? "FINAL BOSS" : "MATCH " + state.match) + "<small>" + (lv.boss ? "Legendary" : lv.name) + "</small>" : "FIGHT!";
        el.style.color = lv ? LEVEL_COLORS[lv.name] : "#ffd23f";
        el.hidden = false;
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
        await sleep(1250);
        el.hidden = true;
      }

      async function play(res, token, lv) {
        const log = q(".game .battle .arena .center .log");
        const ca = qa(".game .battle .arena .side.a .card"), cb = qa(".game .battle .arena .side.b .card");
        await intro(lv);
        for (const d of res.duels) {
          if (token !== state.token) return;
          const fa = res.fa[d.a], fb = res.fb[d.b];
          ca[d.a].classList.remove("wait");
          ca[d.a].classList.add("active");
          cb[d.b].classList.remove("wait");
          cb[d.b].classList.add("active");
          log.textContent = fa.hero.name + " vs " + fb.hero.name;
          await sleep(700);
          for (const round of d.rounds) {
            for (const s of round) {
              if (token !== state.token) return;
              const aAtt = s.side === "a";
              strikeFx(aAtt ? ca[d.a] : cb[d.b], aAtt ? cb[d.b] : ca[d.a], s);
              setHp(aAtt ? cb[d.b] : ca[d.a], aAtt ? fb : fa, s.hpAfter);
              await sleep(300);
            }
          }
          const loser = d.winner === "a" ? cb[d.b] : ca[d.a];
          const lf = loser.querySelector(".face");
          lf.classList.remove("lunge-a", "lunge-b", "shake");
          lf.style.animationDuration = "";
          loser.classList.remove("active");
          loser.classList.add("ko");
          log.textContent = (d.winner === "a" ? fa : fb).hero.name + " wins!";
          await sleep(900);
        }
        if (token !== state.token) return;
        // the last hero standing glows
        const last = res.duels[res.duels.length - 1];
        const wf = (res.winner === "a" ? ca[last.a] : cb[last.b]).querySelector(".face");
        wf.classList.remove("lunge-a", "lunge-b", "shake");
        wf.style.animationDuration = "";
        wf.classList.add("winner");
        await sleep(900);
        if (token === state.token) showResult(res);
      }

      function confetti(box) {
        const colors = ["#ffd23f", "#38a8ff", "#ff4d57", "#8dff9f", "#c78bff"];
        for (let i = 0; i < 34; i++) {
          const c = document.createElement("span");
          c.className = "confetti";
          c.style.left = Math.random() * 100 + "%";
          c.style.background = colors[i % colors.length];
          c.style.animationDelay = Math.random() * 0.6 + "s";
          box.appendChild(c);
          setTimeout(() => c.remove(), 3500);
        }
      }

      function showResult(res) {
        const dual = state.mode === "dual";
        const aWon = res.winner === "a";
        const box = q(".game .battle .result");
        const champion = dual && aWon && state.match === RUN.length;
        let banner, sub, cls = "", bannerCls = "", note = "", actions;
        if (dual) {
          cls = aWon ? "win" : "lose";
          if (aWon) {
            state.cleared++;
            if (state.cleared > state.best) { state.best = state.cleared; saveBest(); }
          }
          if (champion) {
            banner = "CHAMPION!";
            sub = "You cleared all " + RUN.length + " matches! Best: " + state.best;
            actions = '<button class="main" data-act="next">Keep going (endless)</button><button data-act="quit">Finish run</button>';
          } else if (aWon) {
            banner = "VICTORY!";
            sub = "Match " + state.match + " cleared · Next up: " + levelOf(state.match + 1).name + " · Best: " + state.best;
            if (state.auto) note = '<p class="sub next"></p>';
            actions = '<button class="main" data-act="next">Next match</button><button data-act="quit">End run</button>';
          } else {
            banner = "DEFEAT";
            sub = "Run over. You won " + state.cleared + " match" + (state.cleared === 1 ? "" : "es") + " in a row. Best: " + state.best;
            actions = '<button class="main" data-act="quit">Start again</button>';
          }
        } else {
          bannerCls = res.winner;
          banner = (aWon ? "P1" : "P2") + " WINS!";
          sub = (aWon ? "P1 team" : "P2 team") + " is the last one standing.";
          actions = '<button class="main" data-act="rematch">Rematch</button><button data-act="quit">Change teams</button>';
        }
        const rows = res.duels.map((d) => {
          const w = d.winner === "a" ? res.fa[d.a] : res.fb[d.b];
          const l = d.winner === "a" ? res.fb[d.b] : res.fa[d.a];
          return "<li><b>" + w.hero.name + "</b> beat " + l.hero.name + " with " + d.winnerHp + "% HP left</li>";
        }).join("");
        box.className = "result " + cls;
        box.innerHTML = '<div class="banner ' + bannerCls + '">' + banner + '</div><p class="sub">' + sub + "</p>" + note + "<ul>" + rows + '</ul><div class="actions">' + actions + "</div>";
        box.hidden = false;
        if (!dual || aWon) confetti(box);
        if (dual && aWon && !champion && state.auto) autoNext();
        infoLine();
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }

      function autoNext() {
        const note = q(".game .battle .result .next");
        const end = Date.now() + AUTO_GAP;
        const tick = () => {
          const left = end - Date.now();
          if (left <= 0) nextMatch();
          else note.textContent = "Next match in " + Math.ceil(left / 1000) + "…";
        };
        tick();
        state.timer = setInterval(tick, 200);
      }

      /* ---------- events ---------- */
      q(".game .modes").addEventListener("click", (e) => {
        const b = e.target.closest(".mode");
        if (b && b.dataset.mode !== state.mode) setMode(b.dataset.mode);
      });

      q(".game .pick .roster").addEventListener("click", (e) => {
        const b = e.target.closest(".hero");
        if (b) pickHero(b.dataset.id);
      });

      q(".game .pick .teams").addEventListener("click", (e) => {
        const slot = e.target.closest(".slot.full");
        if (slot) {
          const t = state.teams[slot.dataset.team];
          t.splice(t.indexOf(BY[slot.dataset.id]), 1);
          renderPick();
          return;
        }
        const team = e.target.closest(".team");
        if (team && state.mode === "single") {
          state.target = team.dataset.team;
          renderPick();
        }
      });

      q(".game .pick .teams .mid .fight").addEventListener("click", () => {
        if (state.mode === "dual") startRun();
        else startBattle(state.teams.a, state.teams.b, 0);
      });

      q(".game .mini").addEventListener("click", (e) => {
        const thumb = e.target.closest(".thumb");
        if (thumb) {
          const t = state.teams[thumb.dataset.team];
          t.splice(t.indexOf(BY[thumb.dataset.id]), 1);
          renderPick();
        } else if (e.target.closest(".go") && !e.target.closest(".go").disabled) {
          q(".game .pick .teams .mid .fight").click();
        }
      });

      q(".game .battle .bar .speed").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.hasAttribute("data-skip")) { state.skip = true; return; }
        if (b.hasAttribute("data-auto")) {
          state.auto = !state.auto;
          b.classList.toggle("on", state.auto);
          if (!state.auto) {
            clearAuto();
            const note = q(".game .battle .result .next");
            if (note) note.remove();
          }
          return;
        }
        state.speed = Number(b.dataset.speed);
        qa(".game .battle .bar .speed button[data-speed]").forEach((el) => el.classList.toggle("on", el === b));
      });

      q(".game .battle .result").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.act === "rematch") startBattle(state.fight.ta, state.fight.tb, state.fight.boostB);
        else if (b.dataset.act === "next") nextMatch();
        else toPick();
      });

      // image events do not bubble, so listen in the capture phase on the section
      q(".game").addEventListener("load", (e) => {
        const s = e.target.tagName === "IMG" ? e.target.previousElementSibling : null;
        if (s && s.classList.contains("ini")) s.remove();
      }, true);
      q(".game").addEventListener("error", (e) => {
        const img = e.target;
        if (img.tagName !== "IMG") return;
        const rest = img.dataset.try ? img.dataset.try.split(",") : [];
        if (rest.length) {
          img.src = img.dataset.base + "." + rest.shift();
          img.dataset.try = rest.join(",");
        } else img.remove();
      }, true);

      // keep the floating team bar in sync while scrolling (one check per frame)
      let ticking = false;
      const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => { ticking = false; updateMini(); });
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);

      renderRoster();
      setMode("single");
    })();
  }

  // ---------------------------------------------------------------------------
  // Remarkable Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector("#cardsContainer"), async () => {
      const memories = [
        {
          id: 1,
          title: "Eng. Hamed Fadel",
          image:
            "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNnV6eWt1ZndmbWlhdjJxaGU3ZjlzcXV4MmR6MDZmN2w4bG1wb3p0MSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/ui0Qh8Gqz8j1LQ67YS/giphy.gif",
          text: "Mr. Hamed Fadel, I honestly cannot say anything other than thank you. Thank you so much for everything you gave us — for all the effort, time, knowledge, and dedication you put into teaching us. Thank you for bringing my passion for mathematics back. You showed me that math is not just about numbers, equations, and problems that you have to memorize certain steps to solve. You taught me that mathematics is about logic, thinking, problem-solving, paying attention to details, and truly understanding what is in front of you. You taught us that it is not just about passing an exam, but about learning how to approach any problem in life in a logical way. You were never just a teacher who explained math to us. You were like a father and a mentor to all of us. You believed in us, made us believe that we were special, and always gave us the feeling that we could become something great in the future. Insha'Allah, we will never let you down. The news of your passing was a shock to all of us. I am truly sorry that I could not attend your funeral, but my respect for everything you gave us and my sadness over losing you are greater than anything that could make me forget what you meant to us. All I can sincerely say is: may Allah have mercy on you, forgive you, and reward you for every bit of knowledge and goodness you gave us. May everything you taught us continue to be a source of good deeds for you, even after you are gone",
        },
        {
          id: 2,
          title: "Eng. Mahmoud Farag",
          image:
            "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExazJhN2lxYjdjdzluMHh3Y2d2aGx5aGdoeWp6amd0enM1NjA5Y2MybiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/7xkxbhryQO7hm/giphy.gif",
          text: "I had always wanted to try learning AI, so I decided to apply for an NTI x Huawei course that lasted for a month, hoping that I could at least understand the basics or maybe even build a model. I was honestly surprised when I found out that Eng. Mahmoud was going to be our instructor. What an amazing coincidence — having one of the most talented and knowledgeable AI experts in Egypt as your instructor is something I truly did not expect. In less than a month, I was able to build my first AI model and, more importantly, understand the fundamentals of ML and DL and what AI actually means and how the field works. That month made the path ahead much clearer and made it much easier for me to continue learning and exploring areas like CV, NLP, and RAG. Even now, I feel that this experience helped me understand nearly 60% of the AI field and played a huge role in shaping where I am today in this field. I am genuinely grateful for everything you taught me and for the impact you had on my journey in AI",
        },  
        {
          id: 4,
          title: "Eng. Esraa Eleraky",
          image:
            "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN2h2ZjcxaGdheDg2aHNsbWcxZGU2aTAxNWxmY3Q4MTdiZmNsbWYyYyZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/Fox4oWLsNMKD3QubO3/giphy.gif",
          text: "Thank you for everything you gave us and taught us in the field of Data Analysis",
        },
        {
          id: 5,
          title: "Ms. Nahla Fayyad",
          image:
            "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3aTR0MzRjNmxjNmQ2bmU2Z2h6eG5nd25qM3dnaGhkYzZqdnBiNHpoOSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/1PB2ZpDj3CwPtaUW1l/giphy.gif",
          text: "There is honestly no single description that could fully capture the kind of person you are. You are a lawyer, a creative artist, a voice actress, a legal affairs manager for several companies, and a soft-skills lecturer. But beyond all of these titles, you are an intelligent, kind, friendly, ambitious, cheerful, passionate, and genuinely helpful person. You are the kind of person people simply want to talk to. You never hesitate to offer help when someone needs it, and it is easy to understand why everyone seems to love you, because you truly care about the people around you. Four sessions were enough for me to realize that you are the kind of person I wish I had known much earlier. Even though the time was short, the impression you left was much bigger than the number of sessions we had. I know that some problems happened with some people, and they were things none of us wanted to happen. On behalf of all of us, I would like to sincerely apologize that this period was not the way you hoped or wished it would be. I truly hope you find your passion again in everything you love, and that you achieve even greater success in everything you pursue. I hope you accomplish your dreams and continue being the amazing person you are. Thank you for everything you gave us, and I genuinely wish you nothing but the best in whatever comes next.",
        },
        {
          id: 6,
          title: "Eng. Basma Abdel Halim",
          image:
            "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExM2R5eXA0aXAzZHl4eDkxdjFnbmFqYmp0Z2wyYXllamg2cTVwdHdrMSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/NSRPQHOnHwV7M8siam/giphy.gif",
          text: "Over the scholarship of six months, I completed my journey of learning MERN Stack Development and built more than five projects, including a graduation project that won the award for Best Web Project across the entire scholarship program, along with financial rewards and official certificates from the Ministry. None of this would have been possible without Allah’s grace first, and then your effort, guidance, teaching, and dedication throughout this journey, Eng. Basma. Thank you so much for everything you taught us, for your support, and for all the effort you put into helping us reach this point. I truly appreciate everything you did for us, and I will always be grateful for the role you played in my journey.",
        },
        {
          id: 7,
          title: "Eng. George Samuel",
          image:
            "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExZzFoOGEwbjVicmJoc3N4dW5jeHFwZjBjaHdzanptdWJ2MzRsYWk5OSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/RSnbPf5osSUKMdzwog/giphy.gif",
          text: "I have always believed that truly great people are not only good at what they do, but also try to share what they have learned so others can benefit from it. They are willing to invest their time and effort into making sure they provide the best they can. People like that are not easy to come across, and you do not always get the chance to meet or work with them. I consider myself lucky to have met and learned from someone who deserves much more than just a simple “thank you” for everything he has done. Eng. George, it was truly an honor to learn from you and to have the chance to work with such an amazing and dedicated person. Thank you for everything you provided for us throughout the six-month AI scholarship, from organizing and preparing the data all the way to understanding how to build a model that solves a problem in the best possible way. Your effort, dedication, and knowledge made a real difference in my learning journey, and I am genuinely grateful for everything you taught us.",
        },
        {
          id: 8,
          title: "Prof. Mohamed Zorkany",
          image:
            "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExbGppOHI5OTV5eTgybzl1dmt2bnhkZHl6a3J2N2o5cXh6NTlicWJyNiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/9xqCs4DOwsmILm7Ohx/giphy.gif",
          text: "It is definitely possible to walk your path alone in pursuit of what you want to achieve, but having someone to guide and support you can not only help you reach your destination faster, but can also help you go much further than you ever could have on your own. That is exactly what I can say to express my respect and gratitude to Professor Mohamed Zorkany. Those 60 hours were truly intense and exhausting, but at the same time, they were incredibly valuable and rewarding, especially in the fields of Computer Vision and Natural Language Processing. Thank you for your time, effort, knowledge, and guidance. I genuinely hope I get the opportunity to learn from you again someday.",
        },
        {
          id: 9,
          title: "Instructor Seddiqa Abouelela",
          image:
            "https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExaTBxc3h5N2M4c25zemlyNHA2d3E2bzU5enZyOTA0bDVnM2tldzZyMyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/Cmr1OMJ2FN0B2/giphy.gif",
          text: "Thanks",
        },
      ];

      const container = document.getElementById("cardsContainer");

      const COLS = 3;
      const CARD_SIZE = 300;
      const GAP = 20;
      const MIN_CARD_SIZE = 200;
      const MAX_CARD_SIZE = 400;
      const PIN_ICON =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>';

      let drag = null;
      let resize = null;

      // ---- drag (mouse, touch and pen) ----
      const startDrag = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const card = e.currentTarget;
        card.setPointerCapture(e.pointerId);
        drag = {
          card,
          startX: e.clientX,
          startY: e.clientY,
          cardX: parseInt(card.style.left) || 0,
          cardY: parseInt(card.style.top) || 0,
          threshold: e.pointerType === "touch" ? 10 : 5,
          moved: false,
        };
      };

      const moveDrag = (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (!drag.moved) {
          if (Math.hypot(dx, dy) <= drag.threshold) return;
          drag.moved = true;
          drag.card.classList.add("dragging");
        }
        const rect = container.getBoundingClientRect();
        drag.card.style.left = `${clamp(drag.cardX + dx, 0, rect.width - drag.card.offsetWidth)}px`;
        drag.card.style.top = `${clamp(drag.cardY + dy, 0, rect.height - drag.card.offsetHeight)}px`;
      };

      const endDrag = () => {
        if (!drag) return;
        const { card, moved } = drag;
        drag = null;

        if (!moved) {
          // a click, not a drag: flip this card and turn the others back over
          document.querySelectorAll(".remark-card.flipped").forEach((other) => {
            if (other !== card) other.classList.remove("flipped");
          });
          card.classList.toggle("flipped");
          return;
        }

        card.classList.remove("dragging");
        card.style.transition = "transform 0.2s ease";
        setTimeout(() => (card.style.transition = ""), 200);
      };

      // ---- resize: drag the corner handle, square ratio, clamped to min/max ----
      const startResize = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const card = e.currentTarget.closest(".remark-card");
        e.currentTarget.setPointerCapture(e.pointerId);
        resize = {
          card,
          startX: e.clientX,
          startY: e.clientY,
          startSize: card.offsetWidth,
        };
        card.classList.add("resizing");
      };

      const moveResize = (e) => {
        if (!resize) return;
        const delta =
          (e.clientX - resize.startX + (e.clientY - resize.startY)) / 2;
        const size = clamp(
          resize.startSize + delta,
          MIN_CARD_SIZE,
          MAX_CARD_SIZE,
        );
        resize.card.style.width = `${size}px`;
        resize.card.style.height = `${size}px`;
      };

      const endResize = () => {
        if (!resize) return;
        resize.card.classList.remove("resizing");
        resize = null;
      };

      const createCard = (memory, posX, posY) => {
        const card = document.createElement("div");
        card.className = "remark-card";
        card.id = `card-${memory.id}`;
        card.style.left = `${posX}px`;
        card.style.top = `${posY}px`;

        card.innerHTML = `
        <div class="pin-indicator">${PIN_ICON}</div>
        <div class="resize-handle"></div>
        <div class="remark-card-front">
          <div class="card_image">
            <img src="${memory.image}" alt="${memory.title}">
          </div>
          <div class="card_title title-white">
            <p>${memory.title}</p>
          </div>
        </div>
        <div class="remark-card-back">
          <div class="memory-text">
            <p>${memory.text}</p>
          </div>
        </div>
      `;

        card.addEventListener("pointerdown", startDrag);
        card.addEventListener("pointermove", moveDrag);
        card.addEventListener("pointerup", endDrag);
        card.addEventListener("pointercancel", endDrag);

        const handle = card.querySelector(".resize-handle");
        handle.addEventListener("pointerdown", startResize);
        handle.addEventListener("pointermove", moveResize);
        handle.addEventListener("pointerup", endResize);
        handle.addEventListener("pointercancel", endResize);

        container.appendChild(card);
      };

      // Lays the cards out in a centered grid (re-run when the window is resized).
      const initCards = () => {
        container.innerHTML = "";

        const containerWidth = container.clientWidth;
        const cardsPerRow = Math.max(
          1,
          Math.min(COLS, Math.floor(containerWidth / (CARD_SIZE + GAP))),
        );
        const numRows = Math.ceil(memories.length / cardsPerRow);
        container.style.minHeight = `${20 + numRows * (CARD_SIZE + GAP)}px`;

        const totalWidth = cardsPerRow * CARD_SIZE + (cardsPerRow - 1) * GAP;
        const startX = (containerWidth - totalWidth) / 2;

        memories.forEach((memory, index) => {
          const row = Math.floor(index / cardsPerRow);
          const col = index % cardsPerRow;
          createCard(
            memory,
            startX + col * (CARD_SIZE + GAP),
            20 + row * (CARD_SIZE + GAP),
          );
        });
      };

      initCards();

      let resizeTimer;
      window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(initCards, 250);
      });

      container.addEventListener("contextmenu", (e) => {
        if (e.target.closest(".remark-card")) e.preventDefault();
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Contact Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector("#contactForm"), async () => {
      const EMAILJS_PUBLIC_KEY = "uUrrgNs_C0Tliopzj";
      const EMAILJS_SERVICE_ID = "service_m24zlrm";
      const EMAILJS_TEMPLATE_ID = "template_ruhliwo";
      const RECEIVER_EMAIL = "mohamedsamir093@gmail.com";

      const form = document.getElementById("contactForm");
      const wrapper = form.closest(".wrapper");
      const submitButton = form.querySelector(".submit-button");

      const emailReady = loadScript(LIBS.emailjs)
        .then(() => emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY }))
        .catch(() => {});

      // Errors only; success is shown by the letter/envelope animation.
      const showError = (text) => {
        document.querySelector(".form-notification")?.remove();
        const notification = document.createElement("div");
        notification.className = "form-notification";
        notification.textContent = text;
        document.body.appendChild(notification);

        setTimeout(() => {
          notification.classList.add("leaving");
          setTimeout(() => notification.remove(), 300);
        }, 3000);
      };

      form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = form.elements.name.value.trim();
        const email = form.elements.email.value.trim();
        const subject = form.elements.subject.value.trim();
        const message = form.elements.message.value.trim();

        if (!name || !email || !message) {
          alert("Please fill in all required fields.");
          return;
        }

        const originalText = submitButton.textContent;
        submitButton.disabled = true;
        submitButton.textContent = "Sending";

        try {
          await emailReady;
          if (!window.emailjs) throw new Error("EmailJS is not loaded");
          await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
            name,
            email,
            subject,
            message,
            to_email: RECEIVER_EMAIL,
            time: new Date().toLocaleString(),
          });
          wrapper.classList.add("sent");
          form.reset();
        } catch (error) {
          console.error("EmailJS error:", error);
          showError("Failed to send message. Please try again later.");
        } finally {
          submitButton.disabled = false;
          submitButton.textContent = originalText;
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Footer Section
  // ---------------------------------------------------------------------------
  {
    whenNear(document.querySelector("footer.footer"), async () => {
      const messages = [
        "Psst... yes you, scrolling there!",
        "Every great story deserves a good ending",
        "Thanks 🫂 for Visiting My Portfolio",
        "All Rights Reserved © 2026",
        "Developed and Designed by",
        '<a class="link-samir" href="https://www.linkedin.com/in/mohamed-samir-a7a365442">@Mohamed Samir</a>',
        '<a class="link-albert" href="https://wa.me/+201272964500">@Albert Frankenstein</a>',
        '<a class="link-cv" href="./Assets/Pdf/Mohamed Samir CV.pdf">@MoKnight93</a>',
        "Built with Love ❤️",
        "🟢 Available for new opportunities",
        "Theres a Zombie on your lawn 🧠",
        "We don't want zombies on the lawn 🧠",
        "Dancin' in the moonlight 🕺",
        "Gazing at the stars so bright 💫",
        "Holding you until the sunrise 🌅",
        "Sleeping until the midnight 🌃",
        "🎵Oppan Gangnam style🎵",
        "Eh- Sexy Lady💃",
        "Oh, oh, oh, oh",
        "🎵Oppan Gangnam style🎵",
        "Someone give this guy a coffee break ☕",
        "Scroll up, there's cooler stuff up there",
      ];

      const stage = document.querySelector("footer.footer .walker-stage");
      const walker = stage.querySelector(".walker");
      const bubble = walker.querySelector(".speech-bubble");

      let msgIndex = 0;
      let active = false;
      bubble.innerHTML = messages[0];

      // Walk and rotate messages only while the footer is on screen.
      const setActive = (value) => {
        active = value;
        walker.classList.toggle("active", value);
      };
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), {
          threshold: 0.1,
        }).observe(stage);
      } else {
        setActive(true);
      }

      setInterval(() => {
        if (!active) return;
        msgIndex = (msgIndex + 1) % messages.length;
        bubble.innerHTML = messages[msgIndex];
      }, 3500);
    });
  }
})();