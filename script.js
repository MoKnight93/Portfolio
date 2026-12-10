"use strict";

// Loading screen (shows first, once per browser session)
(() => {
  // Edit these: show once per session, your picture, min / max time in ms
  const C = {
    enabled: true,
    image: "./Assets/Images/please_stand_by.jpg",     // your picture
    minMs: 2600,                  // never show shorter than this
    maxMs: 7000,                  // never wait longer than this
    showOnce: true,               // true = only once per browser session (a new tab / window shows it again)
  };

  // Start-up images register here with pageReady(promise); the loader stays until all are done (or maxMs).
  const pending = new Set();
  window.pageReady = (p) => {
    const q = Promise.resolve(p).catch(() => { });
    pending.add(q);
    q.then(() => pending.delete(q));
    return p;
  };

  const el = document.getElementById("loader");   // the markup lives in index.html
  if (!el) return;
  const html = document.documentElement;
  let seen = false;
  try { seen = C.showOnce && sessionStorage.getItem("ld-seen"); } catch (e) { }
  // loader off, already shown in this session, or phone (black notice): remove it
  if (!C.enabled || seen || window.matchMedia("(max-width: 480px)").matches) { el.remove(); return; }
  html.classList.add("ld-lock");
  const image = el.querySelector(".ld-image");

  // the picture itself
  const picture = C.image;
  let loaded = 0, finished = false;
  const tick = () => { loaded++; };
  const bg = new Image();
  bg.onload = () => { image.style.backgroundImage = `url("${picture}")`; requestAnimationFrame(() => image.classList.add("ready")); tick(); };
  bg.onerror = () => { image.classList.add("ready"); tick(); };   // picture missing: still run the effect on black
  bg.src = picture;

  // real loading: the window load event + every image registered with pageReady
  const start = performance.now();
  const total = 2;                                 // the picture + the window load
  if (document.readyState === "complete") tick();
  else window.addEventListener("load", tick, { once: true });

  const finish = () => {
    if (finished) return;
    finished = true;
    try { if (C.showOnce) sessionStorage.setItem("ld-seen", "1"); } catch (e) { }
    el.classList.add("done");
    setTimeout(() => { html.classList.remove("ld-lock"); el.remove(); }, 900);
  };

  // wait for: window load + every pageReady item + minMs (or give up at maxMs)
  const check = () => {
    if (finished) return;
    const t = performance.now() - start;
    if ((loaded >= total && pending.size === 0 && t >= C.minMs) || t >= C.maxMs) finish();
    else setTimeout(check, 100);
  };
  check();

  el.addEventListener("click", finish);
})();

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

  // ALL card colors for the Career and Projects sections live here (backgrounds are in styles.css).
  // Edit, add or remove colors in these lists and the cards pick them up automatically.
  const INK = "#171717";
  const PAPER_WHITE = "#fffdf8";

  const PALETTE = [
    "#ffd84d", // yellow
    "#8cbcff", // blue
    "#ff9fca", // pink
    "#a9e76c", // green
    "#b99cff", // purple
    "#ff9d57", // orange
  ];

  const TECH_COLORS = [
    "#ffd84d", // yellow
    "#8cbcff", // blue
    "#ff9fca", // pink
    "#a9e76c", // green
    "#b99cff", // purple
    "#ff9d57", // orange
  ];

  // Picks dark or light text depending on how bright the background is.
  const getTextColor = (hex) => {
    const h = hex.slice(1);
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? INK : PAPER_WHITE;
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

  // Libraries that are only needed by one section are fetched when that section gets close.
  const LIBS = {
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

  // Runs `fn` right after the current task (no waiting for idle time).
  const idle = (fn) => setTimeout(fn, 0);

  // No lazy loading: everything starts right away.
  const whenNear = (el, run) => run();

  // Resolves true when an image is downloaded and decoded (false if it fails; never blocks the loader).
  const imageReady = (src) =>
    new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => (img.decode ? img.decode().then(() => resolve(true), () => resolve(true)) : resolve(true));
      img.onerror = () => resolve(false);
      img.src = src;
    });
  // Same for an <img> element already created (call it BEFORE setting src).
  const imgDone = (img) =>
    new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    });
  // The loading screen waits for everything registered with pageReady(...).
  const pageReady = window.pageReady;
  if (document.fonts) pageReady(document.fonts.ready);

  // Draws a white outline around the shape of a PNG (used by stickers and collectibles).
  // Falls back to the plain image if it can't be loaded or the canvas is blocked.
  // Downloads all start at once; only the drawing runs one at a time (each in its own idle slot),
  // so it never creates a long task.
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
      const img = new Image();
      img.decoding = "async";
      img.src = src; // download starts now, so all images load in parallel

      const job = (done) => {
        const finish = (value) => {
          resolve(value);
          done();
        };
        const draw = () => {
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

        if (img.complete) {
          img.naturalWidth ? draw() : finish(src);
        } else {
          img.onload = draw;
          img.onerror = () => finish(src);
        }
      };

      contourQueue.push(job);
      pumpContours();
    });

  // ---------------------------------------------------------------------------
  // Big background photos switch on right away
  // ---------------------------------------------------------------------------
  {
    [".About .board", ".remarkable"].forEach((selector) => {
      const el = document.querySelector(selector);
      if (el) el.classList.add("bg-ready");
    });
    pageReady(imageReady("./Assets/Images/corkboard.jpg"));
    pageReady(imageReady("./Assets/Images/board.jpg"));
  }

  // ---------------------------------------------------------------------------
  // Page background (two lights: the top one follows the mouse, the bottom one stays)
  // ---------------------------------------------------------------------------
  {
    const TOP = "#2a4a78";
    const BOTTOM = "#143a4a";
    const BASE = "#0b111c";

    const bg = document.createElement("div");
    bg.id = "pageBg";
    document.body.prepend(bg);

    let tx = 50, ty = 10, cx = 50, cy = 10, raf = 0;
    const paint = () => {
      bg.style.background =
        `radial-gradient(900px 600px at ${cx}% ${cy}%, ${TOP} 0%, transparent 66%), ` +
        `radial-gradient(1200px 700px at 50% 115%, ${BOTTOM} 0%, transparent 70%), ${BASE}`;
    };
    const loop = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      paint();
      raf = Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05 ? requestAnimationFrame(loop) : 0;
    };

    paint();
    if (matchMedia("(hover: hover)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      addEventListener("mousemove", (e) => {
        tx = (e.clientX / innerWidth) * 100;
        ty = (e.clientY / innerHeight) * 100;
        if (!raf) raf = requestAnimationFrame(loop);
      }, { passive: true });
    }
  }

  // ---------------------------------------------------------------------------
  // Section navigator
  // ---------------------------------------------------------------------------
  {
    const SECTIONS = [
      { label: "Home", target: null },
      { label: "About", target: ".About" },
      { label: "Career", target: ".career" },
      { label: "Projects", target: ".projects" },
      { label: "Services", target: ".treasure" },
      { label: "Skills", target: ".skills" },
      { label: "Contact", target: ".contact" },
    ];

    const circle = document.querySelector(".progress-wrap");
    if (circle) {
      circle.setAttribute("role", "button");
      circle.setAttribute("aria-label", "Open section navigator");
      circle.setAttribute("aria-expanded", "false");
      const icon = document.createElement("span");
      icon.className = "nav-icon";
      circle.append(icon);

      const panel = document.createElement("nav");
      panel.className = "site-nav";
      panel.setAttribute("aria-label", "Sections");
      const title = document.createElement("h4");
      title.textContent = "Jump to";
      const list = document.createElement("ul");
      const foot = document.createElement("p");
      foot.textContent = "Click a section · Esc to close";

      const rows = SECTIONS.map((s, i) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.innerHTML = `<u>${i + 1}</u><span></span>`;
        btn.querySelector("span").textContent = s.label;
        btn.addEventListener("click", () => go(s));
        li.append(btn);
        list.append(li);
        return { s, btn };
      });
      panel.append(title, list, foot);
      document.body.append(panel);

      const findCurrent = () => {
        const line = window.innerHeight * 0.4;
        let idx = 0;
        SECTIONS.forEach((s, i) => {
          if (!s.target) return;
          const el = document.querySelector(s.target);
          if (el && el.getBoundingClientRect().top <= line) idx = i;
        });
        rows.forEach((r, i) => r.btn.classList.toggle("current", i === idx));
      };

      let isOpen = false;
      let queued = false;
      const onScroll = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          if (isOpen) findCurrent();
        });
      };

      const open = () => {
        if (isOpen) return;
        isOpen = true;
        findCurrent();
        panel.classList.add("open");
        circle.classList.add("nav-open");
        circle.setAttribute("aria-expanded", "true");
        window.addEventListener("scroll", onScroll, { passive: true });
      };

      const close = () => {
        if (!isOpen) return;
        isOpen = false;
        panel.classList.remove("open");
        circle.classList.remove("nav-open");
        circle.setAttribute("aria-expanded", "false");
        window.removeEventListener("scroll", onScroll);
      };

      function go(s) {
        close();
        if (!s.target) {
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        const el = document.querySelector(s.target);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      circle.addEventListener("click", (e) => {
        e.stopPropagation();
        isOpen ? close() : open();
      });
      document.addEventListener("pointerdown", (e) => {
        if (isOpen && !panel.contains(e.target) && !circle.contains(e.target)) close();
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") close();
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Head Section
  // ---------------------------------------------------------------------------
  {
    // Words that change after "Software Engineer" (edit the list)
    const ROLES = [
      "Mern Stack Developer",
      "Data Engineer",
      "Data Analyst",
      "Power BI Developer",
      "Data Scientist",
      "AI Engineer",
      "Machine Learning Engineer",
      "Deep Learning Engineer",
      "Problem Solver",
      "Freelancer",
      "Video Editor",
    ];

    // Icon row. Each icon: { title, href, icon, bg, size, white }
    // icon = a Simple Icons name or a link; no bg = the picture shows as it is (no square)
    const SOCIALS = [
      { title: "My Github Page", href: "https://github.com/MoKnight93", icon: "https://go-skill-icons.vercel.app/api/icons?i=github" },
      { title: "My Linkedin Profile", href: "https://www.linkedin.com/in/mohamedsamir93", icon: "https://skillicons.dev/icons?i=linkedin" },
      { title: "My Certificates", href: "https://www.linkedin.com/in/mohamedsamir93/details/certifications/", icon: "libreoffice", bg: "#0a66c2", size: 32 },
      { title: "Mail Me", href: "mailto:prog.mohamedsamir093@gmail.com", icon: "https://skillicons.dev/icons?i=gmail" },
      { title: "Contact Me", href: "https://wa.me/+201272964500", icon: "whatsapp", bg: "#26d466", size: 35 },
      { title: "Contact Me", href: "https://t.me/mohamedsamir093", icon: "https://go-skill-icons.vercel.app/api/icons?i=telegram" },
      { title: "CV", href: "./Assets/Pdf/Mohamed Samir CV.pdf", icon: "googledocs", bg: "rgb(25, 62, 62)" },
      { title: "Codeforces", href: "https://codeforces.com/profile/AlbertFrankenstein", icon: "https://img.icons8.com/external-tal-revivo-color-tal-revivo/96/external-codeforces-programming-competitions-and-contests-programming-community-logo-color-tal-revivo.png", bg: "white", size: 34 },
      { title: "LeetCode", href: "https://leetcode.com/u/MoKnight93/", icon: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/leetcode/leetcode-original.svg", bg: "#282828" },
      { title: "Kaggle", href: "https://www.kaggle.com/mohamedsamir093", icon: "kaggle", bg: "#20BEFF", size: 38 },
    ];

    /* ===== moving swap: the word slides up softly, the "+" stays where it is ===== */
    function startSwap(box) {
      const every = +box.dataset.every || 3000;
      let i = +box.dataset.offset || 0;
      ROLES.forEach((t) => {
        const s = document.createElement("span");
        s.textContent = t;
        box.appendChild(s);
      });
      const items = [...box.children];
      const fit = () => { box.style.width = items[i % items.length].offsetWidth + "px"; };   // box is as wide as the current word
      items[i % items.length].classList.add("on");
      fit();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
      window.addEventListener("resize", fit);
      return setInterval(() => {
        if (document.hidden) return;
        const old = items[i % items.length];
        old.classList.remove("on");
        old.classList.add("out");
        setTimeout(() => old.classList.remove("out"), 900);
        i = (i + 1) % items.length;
        items[i].classList.add("on");
        fit();
      }, every);
    }
    startSwap(document.getElementById("roleB"));

    /* ===== render the icon row (you never need to edit this part) ===== */
    (() => {
      const row = document.getElementById("socialIcons");
      if (!row) return;
      const isName = (icon) => !/[\/.]/.test(icon);
      SOCIALS.forEach((s) => {
        const a = document.createElement("a");
        a.href = s.href;
        a.target = "_blank";
        a.title = s.title;
        const img = document.createElement("img");
        img.decoding = "async";
        img.alt = s.title;
        const named = isName(s.icon);
        pageReady(imgDone(img));
        img.src = named ? "https://cdn.jsdelivr.net/npm/simple-icons@v10/icons/" + s.icon + ".svg" : s.icon;
        if (s.bg) {
          const tile = document.createElement("span");
          tile.className = "social-tile";
          tile.style.backgroundColor = s.bg;
          const size = (s.size || 30) + "px";
          img.style.width = img.style.height = size;
          if (s.white !== undefined ? s.white : named) img.classList.add("white");
          tile.appendChild(img);
          a.appendChild(tile);
        } else {
          img.className = "logo-img";
          a.appendChild(img);
        }
        row.appendChild(a);
      });
    })();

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
    // Each collectible: its picture (src), the section it hides in, where on that section
    // (use any of top / bottom / left / right, in % or px, e.g. right: "5%", bottom: "20px"),
    // and the name (title) + place (where) shown in the achievement card.
    const collectibles = [
      {
        src: "./Assets/Images/Collectibles/93.png",
        title: "93",
        where: "Header",
        sectionClass: ".header",
        left: "80%",
        top: "10%",
      },
      {
        src: "./Assets/Images/Collectibles/helmet.png",
        title: "HAM 44",
        where: "Memory game",
        sectionClass: ".memory",
        left: "18%",
        top: "50%",
      },
      {
        src: "./Assets/Images/Collectibles/soap.png",
        title: "Project Mayhem",
        where: "About",
        sectionClass: ".About",
        left: "90%",
        top: "100%",
      },
      {
        src: "./Assets/Images/Collectibles/batmanstand.png",
        title: "Legacy of the Dark Knight",
        where: "Card Battle game",
        sectionClass: ".game",
        left: "100%",
        top: "93%",
      },
      {
        src: "./Assets/Images/Collectibles/pirate.png",
        title: "Pirate",
        where: "Treasure",
        sectionClass: ".treasure",
        // sectionClass: ".career",
        left: "83%",
        top: "60%",
      },
      {
        src: "./Assets/Images/Collectibles/Ronaldo.png",
        title: "SUI",
        where: "Projects",
        sectionClass: ".projects",
        left: "50%",
        top: "15%",
      },
      {
        src: "./Assets/Images/Collectibles/spidercamera.png",
        title: "Smile for The Daily Bugle",
        where: "Skills",
        sectionClass: ".skills",
        left: "-8%",
        top: "50%",
      },
      {
        src: "./Assets/Images/Collectibles/Dap.png",
        title: "Dap",
        where: "Comics",
        sectionClass: ".comics",
        left: "58%",
        top: "30%",
      },
    ];

    const total = collectibles.filter((c) => document.querySelector(c.sectionClass)).length;
    let found = 0;

    const completionBadge = document.getElementById("eastereggCompletionBadge");

    const TOAST_SECONDS = 5; // how long each card stays
    const MAX_TOASTS = 4; // more than this at once: the oldest leaves early
    const toasts = document.getElementById("eastereggToasts");

    const hideToast = (card) => {
      if (card.dataset.leaving) return;
      card.dataset.leaving = "1";
      card.classList.remove("easteregg-in");
      setTimeout(() => card.remove(), 600);
    };

    const showToast = (item) => {
      const card = document.createElement("div");
      card.className = "easteregg-achievement";
      card.style.setProperty("--toast-seconds", `${TOAST_SECONDS}s`);

      const head = document.createElement("div");
      head.className = "easteregg-achievement-head";
      const label = document.createElement("span");
      label.className = "easteregg-achievement-label";
      label.textContent = "Achievement unlocked!";
      const count = document.createElement("span");
      count.className = "easteregg-achievement-count";
      count.textContent = `${found} / ${total}`;
      head.append(label, count);

      const body = document.createElement("div");
      body.className = "easteregg-achievement-body";
      const icon = document.createElement("div");
      icon.className = "easteregg-achievement-icon";
      const img = document.createElement("img");
      img.alt = "";
      img.src = item.src;
      icon.append(img);
      const text = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = item.title || "Hidden collectible";
      const desc = document.createElement("span");
      desc.textContent = item.where ? `Found in the ${item.where} section` : "You found a hidden collectible";
      text.append(title, desc);
      body.append(icon, text);

      const bar = document.createElement("div");
      bar.className = "easteregg-achievement-bar";

      card.append(head, body, bar);
      toasts.append(card);

      const live = [...toasts.children].filter((c) => !c.dataset.leaving);
      if (live.length > MAX_TOASTS) hideToast(live[0]);

      requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("easteregg-in")));
      setTimeout(() => hideToast(card), TOAST_SECONDS * 1000);
    };

    const CONFETTI_COLORS = ["#7cf7ff", "#4b73ff", "#ffd84d", "#ff9fca", "#a9e76c", "#b99cff", "#ff9d57", "#ffffff"];

    const launchConfetti = () => {
      const layer = document.createElement("div");
      layer.className = "easteregg-confetti";
      layer.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 140; i++) {
        const piece = document.createElement("i");
        const w = 7 + Math.random() * 7;
        piece.style.left = Math.random() * 100 + "%";
        piece.style.width = w + "px";
        piece.style.height = w * (0.9 + Math.random() * 1.1) + "px";
        piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        piece.style.borderRadius = Math.random() < 0.3 ? "50%" : "2px";
        piece.style.setProperty("--drift", (Math.random() * 160 - 80).toFixed(0) + "px");
        piece.style.setProperty("--spin", (360 + Math.random() * 720).toFixed(0) + "deg");
        piece.style.animationDuration = 2.6 + Math.random() * 2.2 + "s";
        piece.style.animationDelay = Math.random() * 1.4 + "s";
        layer.append(piece);
      }
      document.body.append(layer);
      setTimeout(() => layer.remove(), 6500);
    };

    const celebrate = () => {
      completionBadge.classList.add("easteregg-show");
      launchConfetti();
    };

    const place = async (item, section) => {
      const el = document.createElement("div");
      el.className = "easteregg-collectible";
      if (item.left !== undefined) el.style.left = `min(${item.left}, calc(100% - 100px))`;
      if (item.right !== undefined) el.style.right = item.right;
      if (item.top !== undefined) el.style.top = item.top;
      if (item.bottom !== undefined) el.style.bottom = item.bottom;

      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      try {
        img.src = await addContourBorder(item.src, 300, 300 * 0.028, 4);
        if (img.decode) await img.decode().catch(() => { });
      } catch (err) {
        img.src = item.src; // outline failed: show the plain picture instead of nothing
      }
      el.appendChild(img);

      const collect = () => {
        if (el.classList.contains("easteregg-collected")) return;
        el.classList.add("easteregg-collected");
        found++;
        showToast(item);
        if (found === total) celebrate();
      };
      el.addEventListener("click", collect);

      section.style.position = section.style.position || "relative";
      section.appendChild(el);
    };

    collectibles.forEach((item) => {
      const section = document.querySelector(item.sectionClass);
      if (section) idle(() => pageReady(place(item, section)));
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

      myPhotos.forEach((p) => pageReady(imageReady(p.url)));
      pageReady(imageReady("./Assets/Images/cardback.png"));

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
        <div class="card-front"><img src="${photo.url}" alt="Photo ${photo.name}" decoding="async"></div>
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
        width: 225,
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
        src: "./Assets/Images/About-Me/Albert Frankenstein.png",
        label: "My Name is",
        addBorder: true,
        width: 200,
        msg: "Albert Frankenstein",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Moknight93.png",
        label: "My Name is",
        addBorder: true,
        width: 210,
        msg: "MoKnight93",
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
        width: 225,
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
        width: 180,
        msg: "Bachelor of Science in Computer Science, Grade: Very Good, Graduation Project: Excellent",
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
        type: "sticker",
        src: "./Assets/Images/About-Me/socialskills.jpg",
        label: "Social Skills !!!",
        addBorder: true,
        width: 225,
        msg: "Yes, because I'm an introvert",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/fightclub.jpg",
        label: "Fight Club",
        width: 225,
        msg: "I know this because Tyler knows this",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/palestine.png",
        label: "🍉",
        width: 150,
        msg: "Free Palestine",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Koshary.jpg",
        label: "Egyptian Koshary",
        width: 225,
        msg: "Another reason to live another day, Another reason to be proud I'm Egyptian, Another reason to be a human being, Another reason to be a happy man.",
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
        src: "./Assets/Images/About-Me/ferrari.png",
        label: "Scuderia Ferrari",
        addBorder: true,
        width: 200,
        msg: "Next year is our year",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Ali.jpg",
        label: "What's my name? Say my name!",
        width: 225,
        msg: "Cassius Clay is a slave name. I didn't choose it and I don't want it. I am Muhammad Ali, a free name.",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/Bechamel.png",
        label: "ANN Béchamel Ingredients",
        addBorder: true,
        width: 200,
        msg: "Layer of Pasta (Input), Layer of Meat (Hidden), Layer of Béchamel (Output)",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/deathnote.jpg",
        label: "Death Note",
        width: 225,
        msg: "WHAT DO YOU THINK OF THAT, L? THIS IS MY PERFECT VICTORY! THAT'S RIGHT, I WIN!",
      },
      {
        type: "sticker",
        src: "./Assets/Images/About-Me/alibi.png",
        label: "Tom Clancy's Rainbow Six® Siege",
        addBorder: true,
        width: 160,
        msg: "+200 hours Total time played, Best Online Tactical Game, Fvck (Valorant, Fuze)",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/madrid.jpg",
        label: "Once upon a time in Madrid...",
        width: 225,
        msg: "¡Así, así, así gana el Madrid!",
      },
      {
        type: "pic",
        src: "./Assets/Images/About-Me/Chef.jpg",
        label: "Anyone can cook!",
        width: 225,
        msg: "If you focus on what you left behind, you will never be able to see what lies ahead.",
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
        type: "sticker",
        src: "./Assets/Images/About-Me/44.jpg",
        label: "Sir Lewis Hamilton",
        width: 150,
        msg: "Being a 7-time World Champion <<< Driving for Ferrari",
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
        type: "pic",
        src: "./Assets/Images/About-Me/fifapro.jpg",
        label: "FIFPro World11",
        width: 225,
        msg: "Gianluigi Buffon (GK) Dani Alves (RB) Sergio Ramos (CB) Leonardo Bonucci (CB) Marcelo (LB) Toni Kroos (CM) Luka Modrić (CM) Andrés Iniesta (CM) Lionel Messi (RW) Cristiano Ronaldo (ST) Neymar Jr. (LW)",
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
          img.src = it.src;
          el.appendChild(img);
          if (it.addBorder) {
            pageReady(
              addContourBorder(it.src, 300, 300 * 0.045, 6).then((out) => {
                if (out !== it.src) img.src = out;
                return img.decode ? img.decode().catch(() => { }) : undefined;
              }),
            );
          } else pageReady(imageReady(it.src));
        } else {
          el.innerHTML = `<div class="frame"><div class="photo" style="background-image:url('${it.src}')"></div></div>`;
          pageReady(imageReady(it.src));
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
            "A fully custom, animated portfolio with a typewriter hero, a scroll progress bar, and playful Easter-egg animations throughout.",
          whatIDid:
            "Designed and built the entire site from scratch in vanilla HTML/CSS/JavaScript with Bootstrap — including the custom animations and this interactive projects section itself.",
          dates: "2025 — Present",
          live: "https://moknight93.github.io/Portfolio/",
          source: null,
          tech: ["HTML", "CSS", "JavaScript", "Bootstrap"],
        },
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
              return `<span class="tech-chip" style="background:${color}">${label}</span>`;
            })
            .join("")}
      </div>
      <div class="action-buttons">
        ${p.live
            ? `<a class="action-btn live" href="${p.live}" target="_blank" rel="noopener">Live Demo</a>`
            : `<span class="action-btn live is-disabled">Not published</span>`
          }
        ${p.source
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
  // Treasure Section
  // ---------------------------------------------------------------------------
  {
    // Edit here: one entry per chest (top/left = % of the map)
    const CHESTS = [
      {
        top: 26, left: 35,
        title: "AI & Machine Learning",
        text: "Machine and deep learning models built from scratch, tracked and deployed.",
        points: ["Classical ML and neural networks", "MLOps with MLflow, Hugging Face", "TensorFlow, Python"],
      },
      {
        top: 45, left: 26,
        title: "Computer Vision & NLP",
        text: "Systems that understand images and language.",
        points: ["Classification, detection, face verification", "CNNs, ResNet, transfer learning", "LLMs and prompt engineering"],
      },
      {
        top: 50, left: 48,
        title: "Data Analysis & Visualization",
        text: "Raw data turned into clear insights for decisions.",
        points: ["Pandas, NumPy, Matplotlib, Seaborn", "SQL Server, Power BI, Tableau", "Excel Power Query, data cleaning"],
      },
      {
        top: 68, left: 38,
        title: "Full-Stack Web Development",
        text: "Complete web apps, from interface to API.",
        points: ["React, TypeScript, Tailwind", "Node, Express, MongoDB, REST APIs", "Auth, Git, deployment on Vercel"],
      },
    ];
    const GUIDE = {
      title: "What I Can Do",
      hint: "Hover the map to spot hidden chests, then click them to see what I can do.",
      done: "Every chest is open, and the coin shines!",
    };
    const MAP_RATIO = "16 / 10"; // until the map image loads, then its real ratio is used
    const IMG = {
      coin: "./Assets/Images/treasure-coin.png",
      closed: "./Assets/Images/treasure-chest-closed.png",
      open: "./Assets/Images/treasure-chest.png",
    };

    const box = document.getElementById("treasureMap");
    if (box) {
      box.style.aspectRatio = MAP_RATIO;
      whenNear(box, () => {
        const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
        const opened = new Set();
        let guideTimer;
        [IMG.coin, IMG.closed, IMG.open].forEach((src) => pageReady(imageReady(src)));

        // keep the map's real proportions (the map itself is a CSS background)
        const bg = getComputedStyle(box).backgroundImage.match(/url\(["']?(.*?)["']?\)/);
        if (bg) {
          const probe = new Image();
          probe.onload = () => { box.style.aspectRatio = probe.naturalWidth + " / " + probe.naturalHeight; };
          probe.src = bg[1];
          pageReady(imageReady(bg[1]));
        }

        const coin = document.createElement("button");
        coin.type = "button";
        coin.className = "coin";
        coin.setAttribute("aria-label", GUIDE.title);
        coin.innerHTML = `<img src="${IMG.coin}" alt="" decoding="async">`;

        const guide = document.createElement("div");
        guide.className = "guide";
        guide.setAttribute("role", "status");
        guide.innerHTML = `<h2>${esc(GUIDE.title)}</h2><p>${esc(GUIDE.hint)}</p>`;

        const card = document.createElement("div");
        card.className = "card-svc";

        box.append(coin, guide, card);

        const hideCard = () => card.classList.remove("show");

        function showCard(c, it) {
          card.innerHTML = `<span class="tail"></span><h3>${esc(it.title)}</h3><div class="rule"></div><p>${esc(it.text)}</p>` +
            (it.points ? `<ul>${it.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : "");
          const mw = box.clientWidth, mh = box.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight;
          let x = c.offsetLeft + c.offsetWidth / 2 - cw / 2;
          let y = c.offsetTop - ch - 14;
          if (y < 8) y = c.offsetTop + c.offsetHeight + 14;
          x = Math.max(8, Math.min(x, mw - cw - 8));
          y = Math.max(8, Math.min(y, mh - ch - 8));
          card.style.left = x + "px";
          card.style.top = y + "px";
          card.classList.toggle("flip", y > c.offsetTop);
          card.style.setProperty("--tx", Math.max(24, Math.min(cw - 24, c.offsetLeft + c.offsetWidth / 2 - x)) + "px");
          card.classList.add("show");
        }

        const showGuide = () => {
          clearTimeout(guideTimer);
          guide.style.top = coin.offsetTop + coin.offsetHeight + 8 + "px";
          guide.querySelector("p").textContent = opened.size === CHESTS.length ? GUIDE.done : GUIDE.hint;
          coin.classList.add("asked");
          guide.classList.add("show");
        };
        const hideGuide = () => { clearTimeout(guideTimer); guide.classList.remove("show"); };
        const hideGuideSoon = () => {
          clearTimeout(guideTimer);
          guideTimer = setTimeout(() => {
            if (!guide.matches(":hover") && !coin.matches(":hover")) guide.classList.remove("show");
          }, 250);
        };

        const chests = CHESTS.map((it, i) => {
          const c = document.createElement("div");
          c.className = "chest";
          c.style.top = it.top + "%";
          c.style.left = it.left + "%";
          c.innerHTML = `<img src="${IMG.closed}" alt="" decoding="async">`;
          c.addEventListener("mouseenter", () => { if (c.classList.contains("found")) showCard(c, it); });
          c.addEventListener("mouseleave", hideCard);
          c.addEventListener("click", (e) => {
            e.stopPropagation();
            if (!c.classList.contains("found")) {
              opened.add(i);
              c.querySelector("img").src = IMG.open;
              c.classList.add("found", "fresh");
              if (opened.size === CHESTS.length) {
                coin.classList.add("done");
                showGuide();
                guideTimer = setTimeout(hideGuide, 6000);
              }
            }
            showCard(c, it);
          });
          box.appendChild(c);
          return c;
        });

        coin.addEventListener("mouseenter", showGuide);
        coin.addEventListener("mouseleave", hideGuideSoon);
        guide.addEventListener("mouseleave", hideGuideSoon);
        coin.addEventListener("click", (e) => {
          e.stopPropagation();
          guide.classList.contains("show") ? hideGuide() : showGuide();
        });
        box.addEventListener("click", (e) => { if (!guide.contains(e.target)) hideGuide(); });
        box.addEventListener("mouseleave", hideGuideSoon);
        document.addEventListener("keydown", (e) => { if (e.key === "Escape") { hideCard(); hideGuide(); } });
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Skills Section
  // ---------------------------------------------------------------------------
  {
    // Edit this list: category { title, color, items: [{ name, icon }] }
    // icon = a skillicons.dev id ("python"), a full link, or a local file ("./Assets/Icons/python.svg")
    const SKILLS = [
      {
        title: "Languages",
        color: "#f8f5e9",
        items: [
          { name: "C", icon: "c" },
          { name: "C++", icon: "cpp" },
          { name: "Python", icon: "python" },
        ],
      },
      {
        title: "Front-End",
        color: "#ff90bc",
        items: [
          { name: "HTML", icon: "html" },
          { name: "CSS", icon: "css" },
          { name: "SCSS", icon: "sass" },
          { name: "Bootstrap", icon: "bootstrap" },
          { name: "Tailwind", icon: "tailwind" },
          { name: "JavaScript", icon: "js" },
          { name: "TypeScript", icon: "ts" },
          { name: "React", icon: "react" },
          { name: "reactbootstrap", icon: "https://go-skill-icons.vercel.app/api/icons?i=reactbootstrap" },
          { name: "Vue.js", icon: "vue" },
          { name: "Vite", icon: "vite" },
        ],
      },
      {
        title: "Back-End",
        color: "#7a83ff",
        items: [
          { name: "Node.js", icon: "nodejs" },
          { name: "Express", icon: "express" },
          { name: "MongoDB", icon: "mongodb" },
          { name: "FastAPI", icon: "fastapi" },
          { name: "Flask", icon: "flask" },
          { name: "Django", icon: "django" },
          { name: "api", icon: "https://go-skill-icons.vercel.app/api/icons?i=api" },
          { name: "Postman", icon: "postman" },
        ],
      },
      {
        title: "AI & ML",
        color: "#abf9ff",
        items: [
          { name: "PyTorch", icon: "pytorch" },
          { name: "Scikit-learn", icon: "sklearn" },
          { name: "TensorFlow", icon: "tensorflow" },
          { name: "mlflow", icon: "https://go-skill-icons.vercel.app/api/icons?i=mlflow" },
          { name: "Google Colab", icon: "https://go-skill-icons.vercel.app/api/icons?i=googlecolab" },
          { name: "Hugging face", icon: "https://go-skill-icons.vercel.app/api/icons?i=huggingface" },
          { name: "Kaggle", icon: "https://go-skill-icons.vercel.app/api/icons?i=kaggle" },
          { name: "Azure", icon: "https://go-skill-icons.vercel.app/api/icons?i=azure" },
          { name: "AWS", icon: "aws" },
        ],
      },
      {
        title: "Data Processing & Visualization",
        color: "#ffb84d",
        items: [
          { name: "sqlserver", icon: "https://go-skill-icons.vercel.app/api/icons?i=sqlserver" },
          { name: "Excel", icon: "https://go-skill-icons.vercel.app/api/icons?i=excel" },
          { name: "Pandas", icon: "https://go-skill-icons.vercel.app/api/icons?i=pandas" },
          { name: "NumPy", icon: "https://go-skill-icons.vercel.app/api/icons?i=numpy" },
          { name: "Matplotlib", icon: "https://go-skill-icons.vercel.app/api/icons?i=matplotlib" },
          { name: "Seaborn", icon: "https://go-skill-icons.vercel.app/api/icons?i=seaborn" },
          { name: "Plotly", icon: "https://go-skill-icons.vercel.app/api/icons?i=plotly" },
          { name: "Power BI", icon: "https://go-skill-icons.vercel.app/api/icons?i=pbi" },
          { name: "Tableau", icon: "https://go-skill-icons.vercel.app/api/icons?i=tableau" },
          { name: "Streamlit", icon: "https://go-skill-icons.vercel.app/api/icons?i=streamlit" },
        ],
      },
      {
        title: "Deployment",
        color: "#ff6b6b",
        items: [
          { name: "Vercel", icon: "https://go-skill-icons.vercel.app/api/icons?i=vercel" },
          { name: "Netlify", icon: "https://go-skill-icons.vercel.app/api/icons?i=netlify" },
        ],
      },
      {
        title: "Version Control",
        color: "#94ff9f",
        items: [
          { name: "Git", icon: "git" },
          { name: "gitbash", icon: "https://go-skill-icons.vercel.app/api/icons?i=gitbash" },
          { name: "GitHub", icon: "github" },
          { name: "github desktop", icon: "https://go-skill-icons.vercel.app/api/icons?i=githubdesktop" },
        ],
      },
      {
        title: "Prototyping",
        color: "#c084fc",
        items: [
          { name: "Figma", icon: "figma" },
          { name: "Framer", icon: "https://go-skill-icons.vercel.app/api/icons?i=framer" },
        ],
      },
      {
        title: "Developer Tools",
        color: "#fdfb66",
        items: [
          { name: "vscode", icon: "https://go-skill-icons.vercel.app/api/icons?i=vscode" },
          { name: "atom", icon: "https://go-skill-icons.vercel.app/api/icons?i=atom" },
          { name: "Cursor", icon: "https://go-skill-icons.vercel.app/api/icons?i=cursor" },
          { name: "Notion", icon: "notion" },
          { name: "Chatgpt", icon: "https://go-skill-icons.vercel.app/api/icons?i=chatgpt" },
          { name: "DeepSeek", icon: "https://go-skill-icons.vercel.app/api/icons?i=deepseek" },
          { name: "Claude", icon: "https://go-skill-icons.vercel.app/api/icons?i=claude" },
          { name: "gemini", icon: "https://go-skill-icons.vercel.app/api/icons?i=gemini" },
          { name: "github copilot", icon: "https://go-skill-icons.vercel.app/api/icons?i=githubcopilot" },
          { name: "Jupyter", icon: "https://go-skill-icons.vercel.app/api/icons?i=jupyter" },
          { name: "markdown", icon: "https://go-skill-icons.vercel.app/api/icons?i=markdown" },
        ],
      },
      {
        title: "Operating System",
        color: "#36a3d9",
        items: [
          { name: "windows", icon: "https://go-skill-icons.vercel.app/api/icons?i=windows" },
          { name: "linux", icon: "https://go-skill-icons.vercel.app/api/icons?i=linux" },
        ],
      },
      {
        title: "Video Editing",
        color: "#5b94f5",
        items: [
          { name: "Davinci Resolve", icon: "https://go-skill-icons.vercel.app/api/icons?i=davinci" },
          { name: "premiere", icon: "https://go-skill-icons.vercel.app/api/icons?i=premiere" },
        ],
      },
    ];

    const group = document.getElementById("skillGroup");
    if (group) {
      const tilts = [-6, 4, -3, 6, -5, 3, -4, 5];
      const iconUrl = (icon) =>
        /[\/.]/.test(icon) ? icon : "https://skillicons.dev/icons?i=" + icon;

      SKILLS.forEach((cat) => {
        const lid = document.createElement("div");
        lid.className = "skill-lid";
        lid.style.setProperty("--c", cat.color);

        const tape = document.createElement("div");
        tape.className = "skill-tape";
        tape.textContent = cat.title;

        const wrap = document.createElement("div");
        wrap.className = "skill-stickers";

        cat.items.forEach((item, k) => {
          const st = document.createElement("div");
          st.className = "skill-sticker";
          st.style.setProperty("--r", tilts[(k * 3 + cat.title.length) % tilts.length] + "deg");

          const die = document.createElement("div");
          die.className = "skill-die";
          const img = document.createElement("img");
          pageReady(imgDone(img));
          img.src = iconUrl(item.icon);
          img.alt = item.name;
          img.width = img.height = 48;
          img.decoding = "async";
          die.appendChild(img);

          const label = document.createElement("span");
          label.textContent = item.name;

          st.append(die, label);
          wrap.appendChild(st);
        });

        lid.append(tape, wrap);
        group.appendChild(lid);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Comics Section
  // ---------------------------------------------------------------------------
  {
    // EVERYTHING you edit lives in the COMICS list below.
    // To add a comic, copy one { ... } block, change the values, done.
    //   title       the name on the poster
    //   cover       the cover image (link or ./path)
    //   description the text shown when you hover the poster
    //   badge       the small yellow tag (default "Read")
    //   pages       the images shown in the reader, in order. Use pagesFrom(...) or a plain list.
    // Posters sit up to 3 per row; the 1st leans left, the 2nd leans right, and so on.
    (() => {
      const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

      const pagesFrom = (folder, numbers, ext = "jpg") =>
        numbers.map((n) => encodeURI(`${folder}/${String(n).padStart(4, "0")}.${ext}`));

      const COMICS = [
        {
          title: "Spider-Man",
          cover: "https://comic-watch.com/wp-content/uploads/2022/03/ASM2022001_Bagley-1349x2048.jpg",
          badge: "Read",
          description:
            "With great power comes great responsibility. Peter Parker, a young man gifted with incredible agility and spider-like abilities, balances his life as a student, a friend, and New York's web-slinging protector. Whether facing off against the Green Goblin, Venom, or his own inner struggles, Spider-Man never backs down, proving that even the smallest hero can make the biggest difference.",
          pages: pagesFrom("./Assets/Images/Spider-Verse - Amazing Spider-Man", [1, ...range(5, 16), ...range(60, 79), ...range(81, 100)]),
        },
      ];

      const section = document.querySelector(".comics");
      const list = section.querySelector(".posters-container");
      const modal = section.querySelector(".comic-modal");
      const modalImg = modal.querySelector(".modal-image");
      const prevBtn = modal.querySelector(".prev");
      const nextBtn = modal.querySelector(".next");
      const countDisplay = modal.querySelector(".image-count");

      let pages = [];
      let currentIndex = 0;

      const make = (tag, className, text) => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
      };

      const preload = (i) => {
        if (pages.length) new Image().src = pages[(i + pages.length) % pages.length];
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

      const openComic = (comic) => {
        pages = comic.pages || [];
        if (!pages.length) return;
        currentIndex = 0;
        updateModal();
        modal.style.display = "block";
      };

      COMICS.forEach((comic) => {
        const poster = make("div", "poster");
        poster.tabIndex = 0;
        poster.setAttribute("role", "button");
        poster.setAttribute("aria-label", `Read ${comic.title}`);

        const img = make("img");
        pageReady(imgDone(img));
        img.src = comic.cover;
        img.alt = `${comic.title} cover`;
        img.decoding = "async";

        const caption = make("div", "caption");
        caption.append(
          make("h2", "", comic.title),
          make("span", "pages", comic.pages && comic.pages.length ? `${comic.pages.length} pages` : ""),
          make("p", "desc", comic.description || ""),
        );

        poster.append(make("span", "badge", comic.badge || "Read"), img, caption);
        poster.addEventListener("click", () => openComic(comic));
        poster.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openComic(comic);
          }
        });
        list.append(poster);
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
    })();
  }

  // ---------------------------------------------------------------------------
  // Game Section
  // ---------------------------------------------------------------------------
  {
    (function () {
      "use strict";

      const CFG = { max: 3, dmgScale: 0.28, spread: 0.6, miss: 0.1, crit: 0.15, critMul: 1.8, armor: 2500 };

      // Every team gives the same bonus: +3% power to all its members on that side with 2 together, +6% with 3 together.
      // A hero can be in several teams. Only the strongest bonus on a side counts.
      const BOOST = { 2: 0.04, 3: 0.08 };
      const SYNERGY = [
        { name: "Avengers", members: ["captainamerica", "ironman", "thor", "hulk", "spiderman", "blackpanther", "strange", "wintersoldier"] },
        { name: "Fantastic Four", members: ["mrfantastic", "humantorch", "thething"] },
        { name: "Guardians of the Galaxy", members: ["starlord", "rocket", "groot"] },
        { name: "X-Men", members: ["wolverine", "gambit", "cyclops"] },
        { name: "X-Force", members: ["wolverine", "deadpool"] },
        { name: "Asgardians", members: ["thor", "loki"] },
        { name: "Cap & Bucky", members: ["captainamerica", "wintersoldier"] },
        { name: "Justice League", members: ["batman", "superman", "flash", "greenlantern", "aquaman", "cyborg", "greenarrow"] },
        { name: "Batman and Robin", members: ["batman", "robin"] },
        { name: "Earthrealm Defenders", members: ["raiden", "liukang", "kunglao", "johnnycage", "kenshi", "scorpion", "subzero"] },
        { name: "Shaolin Monks", members: ["liukang", "kunglao"] },
      ];

      function synergyOf(team) {
        let best = null;
        SYNERGY.forEach((s) => {
          const n = team.filter((h) => s.members.includes(h.id)).length;
          const b = BOOST[n];
          if (b && (!best || b > best.boost)) best = { name: s.name, boost: b, count: n };
        });
        return best;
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

      // the whole fight is worked out first, then play() animates it
      function simulate(teamA, teamB, rnd) {
        const sa = synergyOf(teamA), sb = synergyOf(teamB);
        const fa = teamA.map((h) => fighter(h, sa ? sa.boost : 0)), fb = teamB.map((h) => fighter(h, sb ? sb.boost : 0));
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

      const P = "./Assets/Images/Model Portraits/";
      // id, name, portrait (file name without extension: png, webp, jpg and jpeg are tried in that order), color, stats.
      // STR = offensive power, ABL = skill and powers, DEF = durability, HP = stamina and regeneration (measured against how strong each one is in the comics, films and games)
      const HEROES = [
        { id: "batman", name: "Batman", portrait: P + "batman", color: "#243642", stats: { str: 960, abl: 1130, def: 960, hp: 980 } },
        { id: "blackpanther", name: "Black Panther", portrait: P + "black-panther", color: "#3b2a5e", stats: { str: 1040, abl: 1150, def: 1060, hp: 1040 } },
        { id: "captainamerica", name: "Captain America", portrait: P + "captain-america", color: "#1b3a6b", stats: { str: 1050, abl: 1090, def: 1120, hp: 1070 } },
        { id: "daredevil", name: "Daredevil", portrait: P + "daredevil", color: "#7a1414", stats: { str: 960, abl: 1050, def: 940, hp: 970 } },
        { id: "deadpool", name: "Deadpool", portrait: P + "deadpool", color: "#a52b2b", stats: { str: 960, abl: 1070, def: 990, hp: 1150 } },
        { id: "strange", name: "Doctor Strange", portrait: P + "doctor-strange", color: "#7b2d2d", stats: { str: 1100, abl: 1240, def: 1120, hp: 1080 } },
        { id: "flash", name: "The Flash", portrait: P + "flash", color: "#c4281f", stats: { str: 1150, abl: 1230, def: 1000, hp: 1050 } },
        { id: "greenlantern", name: "Green Lantern", portrait: P + "greenlantern", color: "#14a05a", stats: { str: 1150, abl: 1210, def: 1100, hp: 1090 } },
        { id: "groot", name: "Groot", portrait: P + "groot", color: "#4f7a2a", stats: { str: 1100, abl: 980, def: 1120, hp: 1150 } },
        { id: "homelander", name: "Homelander", portrait: P + "homelander", color: "#1f3f8f", stats: { str: 1220, abl: 1100, def: 1180, hp: 1200 } },
        { id: "hulk", name: "Hulk", portrait: P + "hulk", color: "#2f7a3a", stats: { str: 1250, abl: 1000, def: 1220, hp: 1250 } },
        { id: "humantorch", name: "Human Torch", portrait: P + "human-torch", color: "#d9531e", stats: { str: 1010, abl: 1140, def: 900, hp: 960 } },
        { id: "ironman", name: "Iron Man", portrait: P + "ironman", color: "#b3201f", stats: { str: 1140, abl: 1200, def: 1160, hp: 1080 } },
        { id: "johnnycage", name: "Johnny Cage", portrait: P + "johnny-cage", color: "#6b6b73", stats: { str: 940, abl: 990, def: 920, hp: 950 } },
        { id: "joker", name: "Joker", portrait: P + "joker", color: "#8738ae", stats: { str: 800, abl: 1000, def: 820, hp: 860 } },
        { id: "liukang", name: "Liu Kang", portrait: P + "liu-kang", color: "#b8321f", stats: { str: 1050, abl: 1090, def: 1010, hp: 1040 } },
        { id: "loki", name: "Loki", portrait: P + "loki", color: "#1f6b4a", stats: { str: 1010, abl: 1180, def: 1010, hp: 1030 } },
        { id: "mrfantastic", name: "Mr. Fantastic", portrait: P + "mister-fantastic", color: "#1c5fa8", stats: { str: 1000, abl: 1190, def: 1100, hp: 1060 } },
        { id: "moonknight", name: "Moon Knight", portrait: P + "moon-knight", color: "#9aa1b5", stats: { str: 1020, abl: 1080, def: 1010, hp: 1040 } },
        { id: "peacemaker", name: "Peacemaker", portrait: P + "peacemaker", color: "#b5651d", stats: { str: 900, abl: 960, def: 880, hp: 920 } },
        { id: "raiden", name: "Raiden", portrait: P + "raiden", color: "#3a7fc4", stats: { str: 1150, abl: 1210, def: 1130, hp: 1160 } },
        { id: "scorpion", name: "Scorpion", portrait: P + "scorpion", color: "#c98a14", stats: { str: 1040, abl: 1090, def: 990, hp: 1020 } },
        { id: "spiderman", name: "Spider Man", portrait: P + "spider-man", color: "#0D92F4", stats: { str: 1080, abl: 1130, def: 1000, hp: 1040 } },
        { id: "subzero", name: "Sub-Zero", portrait: P + "sub-zero", color: "#2f8fc4", stats: { str: 1020, abl: 1090, def: 1010, hp: 1010 } },
        { id: "superman", name: "Superman", portrait: P + "superman", color: "#1d57c4", stats: { str: 1250, abl: 1200, def: 1230, hp: 1250 } },
        { id: "terminator", name: "Terminator", portrait: P + "terminator", color: "#7a2a2a", stats: { str: 1090, abl: 930, def: 1140, hp: 1060 } },
        { id: "punisher", name: "The Punisher", portrait: P + "the-punisher", color: "#3a3d44", stats: { str: 920, abl: 1000, def: 900, hp: 940 } },
        { id: "thething", name: "The Thing", portrait: P + "the-thing", color: "#b5651d", stats: { str: 1180, abl: 900, def: 1200, hp: 1180 } },
        { id: "thor", name: "Thor", portrait: P + "thor", color: "#789d40", stats: { str: 1200, abl: 1190, def: 1180, hp: 1200 } },
        { id: "venom", name: "Venom", portrait: P + "venom", color: "#5d6b78", stats: { str: 1180, abl: 1080, def: 1120, hp: 1150 } },
        { id: "wintersoldier", name: "Winter Soldier", portrait: P + "winter-soldier", color: "#3b3f47", stats: { str: 1040, abl: 1050, def: 1000, hp: 1030 } },
        { id: "wolverine", name: "Wolverine", portrait: P + "wolverine", color: "#b9b22b", stats: { str: 1060, abl: 1140, def: 1100, hp: 1150 } },
      ];
      const BY = {};
      HEROES.forEach((h) => {
        h.ini = h.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
        BY[h.id] = h;
      });

      const state = { target: "a", teams: { a: [], b: [] }, fight: null, token: 0, speed: 1, skip: false, drag: null };

      const q = (s) => document.querySelector(s);
      const qa = (s) => Array.from(document.querySelectorAll(s));
      const rnd = Math.random;
      const pct = (b) => "+" + Math.round(b * 100) + "%";

      // a portrait written without an extension is tried as png, webp, jpg, jpeg
      const EXTS = ["png", "webp", "jpg", "jpeg"];
      function portraitSrc(h) {
        if (/\.(png|webp|jpe?g)$/i.test(h.portrait)) return { src: h.portrait, rest: "" };
        return { src: h.portrait + "." + EXTS[0], rest: EXTS.slice(1).join(",") };
      }
      function pic(h) {
        const p = portraitSrc(h);
        return '<span class="ini">' + h.ini + '</span><img src="' + p.src + '" data-base="' + h.portrait + '" data-try="' + p.rest + '" alt="" draggable="false">';
      }
      const bg = (h) => "background:linear-gradient(160deg," + h.color + ",color-mix(in srgb," + h.color + " 30%,#0b0d12) 90%)";

      /* ---------- pick screen ---------- */
      function renderRoster() {
        q(".game .pick .roster").innerHTML = HEROES.map((h) =>
          '<button class="hero" draggable="true" data-id="' + h.id + '" style="border-color:' + h.color + '">' +
          '<span class="pic" style="' + bg(h) + '">' + pic(h) + '<span class="tag"></span></span>' +
          '<span class="name">' + h.name + "</span>" +
          '<span class="stats"><span><b>STR</b>' + h.stats.str + "</span><span><b>ABL</b>" + h.stats.abl + "</span><span><b>DEF</b>" + h.stats.def + "</span><span><b>HP</b>" + h.stats.hp + "</span></span>" +
          "</button>").join("");
      }

      // team name and bonus only, for example: Avengers · +3% power
      function synBadge(s) {
        return s
          ? '<span class="badge on">★ ' + s.name + " · " + pct(s.boost) + " power</span>"
          : '<span class="badge off">No team bonus</span>';
      }

      function slotsHTML(t) {
        let out = "";
        for (let i = 0; i < CFG.max; i++) {
          const h = state.teams[t][i];
          out += h
            ? '<button class="slot full" draggable="true" data-team="' + t + '" data-id="' + h.id + '" style="border-color:' + h.color + '" title="Remove ' + h.name + '"><span class="pic" style="' + bg(h) + '">' + pic(h) + '</span><span class="name">' + h.name + '</span><span class="x">×</span></button>'
            : '<div class="slot empty">+</div>';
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
        q(".game .mini .grp.a").innerHTML = miniGroup("a");
        q(".game .mini .grp.b").innerHTML = miniGroup("b");
        q(".game .mini .go").disabled = !ready;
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
        const a = state.teams.a, b = state.teams.b;
        ["a", "b"].forEach((t) => {
          q(".game .pick .teams .team." + t + " .slots").innerHTML = slotsHTML(t);
          q(".game .pick .teams .team." + t).classList.toggle("target", state.target === t);
        });
        q(".game .pick .teams .team.a .syn").innerHTML = synBadge(synergyOf(a));
        q(".game .pick .teams .team.b .syn").innerHTML = synBadge(synergyOf(b));
        qa(".game .pick .roster .hero").forEach((el) => {
          const h = BY[el.dataset.id];
          const inA = a.includes(h), inB = b.includes(h);
          const other = state.target === "a" ? inB : inA;
          el.classList.toggle("in-a", inA);
          el.classList.toggle("in-b", inB);
          el.classList.toggle("taken", other);
          el.querySelector(".tag").textContent = inA ? "P1" : inB ? "P2" : "";
        });
        const ready = a.length > 0 && b.length > 0;
        const btn = q(".game .pick .teams .mid .fight");
        btn.disabled = !ready;
        q(".game .pick .teams .mid .hint").textContent = ready ? "Ready!" : "Pick at least 1 hero for each side";
        renderMini(ready);
      }

      // click way: choose a team, then click heroes
      function pickHero(id) {
        const h = BY[id], t = state.target, o = t === "a" ? "b" : "a";
        const team = state.teams[t];
        if (team.includes(h)) team.splice(team.indexOf(h), 1);
        else if (state.teams[o].includes(h)) return;
        else if (team.length < CFG.max) {
          team.push(h);
          if (t === "a" && team.length === CFG.max && !state.teams.b.length) state.target = "b";
        }
        renderPick();
      }

      // drag way: drop a hero on a team. A hero that is already on the other team moves over.
      function dropHero(id, t) {
        const h = BY[id], o = t === "a" ? "b" : "a";
        const team = state.teams[t];
        if (!h || team.includes(h)) return;
        if (team.length >= CFG.max) return;
        const oi = state.teams[o].indexOf(h);
        if (oi >= 0) state.teams[o].splice(oi, 1);
        team.push(h);
        state.target = t;
        renderPick();
      }

      function removeHero(id) {
        ["a", "b"].forEach((t) => {
          const i = state.teams[t].indexOf(BY[id]);
          if (i >= 0) state.teams[t].splice(i, 1);
        });
        renderPick();
      }

      /* ---------- screens ---------- */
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
        state.token++;
        state.fight = null;
        show("pick");
        renderPick();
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

      function startBattle(ta, tb) {
        const token = ++state.token;
        state.skip = false;
        state.fight = { ta: ta, tb: tb };
        const res = simulate(ta, tb, rnd);
        show("battle");
        q(".game .battle .arena .side.a").innerHTML = res.fa.map((f, i) => cardHTML(f, "a", i)).join("");
        q(".game .battle .arena .side.b").innerHTML = res.fb.map((f, i) => cardHTML(f, "b", i)).join("");
        q(".game .battle .synrow .sa").innerHTML = res.sa ? synBadge(res.sa) : "";
        q(".game .battle .synrow .sb").innerHTML = res.sb ? synBadge(res.sb) : "";
        q(".game .battle .arena .center .log").textContent = "";
        q(".game .battle .result").hidden = true;
        q(".game .battle .bar .info").textContent = "P1 vs P2";
        play(res, token);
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
      async function intro() {
        const el = q(".game .battle .intro");
        el.textContent = "FIGHT!";
        el.style.color = "#ffd23f";
        el.hidden = false;
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
        await sleep(1250);
        el.hidden = true;
      }

      async function play(res, token) {
        const log = q(".game .battle .arena .center .log");
        const ca = qa(".game .battle .arena .side.a .card"), cb = qa(".game .battle .arena .side.b .card");
        await intro();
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
        const aWon = res.winner === "a";
        const box = q(".game .battle .result");
        const rows = res.duels.map((d) => {
          const w = d.winner === "a" ? res.fa[d.a] : res.fb[d.b];
          const l = d.winner === "a" ? res.fb[d.b] : res.fa[d.a];
          return "<li><b>" + w.hero.name + "</b> beat " + l.hero.name + " with " + d.winnerHp + "% HP left</li>";
        }).join("");
        box.className = "result";
        box.innerHTML = '<div class="banner ' + res.winner + '">' + (aWon ? "P1" : "P2") + ' WINS!</div><p class="sub">' + (aWon ? "P1 team" : "P2 team") + " is the last one standing.</p><ul>" + rows +
          '</ul><div class="actions"><button class="main" data-act="rematch">Rematch</button><button data-act="quit">Change teams</button></div>';
        box.hidden = false;
        confetti(box);
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }

      /* ---------- events ---------- */
      q(".game .pick .roster").addEventListener("click", (e) => {
        const b = e.target.closest(".hero");
        if (b) pickHero(b.dataset.id);
      });

      q(".game .pick .teams").addEventListener("click", (e) => {
        const slot = e.target.closest(".slot.full");
        if (slot) {
          removeHero(slot.dataset.id);
          return;
        }
        const team = e.target.closest(".team");
        if (team) {
          state.target = team.dataset.team;
          renderPick();
        }
      });

      // drag and drop (heroes from the roster or from a slot onto a team; a slot hero dropped on the roster is removed)
      const game = q(".game");
      game.addEventListener("dragstart", (e) => {
        const el = e.target.closest ? e.target.closest(".hero, .slot.full") : null;
        if (!el) return;
        state.drag = { id: el.dataset.id, fromSlot: el.classList.contains("slot") };
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", el.dataset.id); } catch (err) { }
        el.classList.add("dragging");
      });
      game.addEventListener("dragend", () => {
        state.drag = null;
        qa(".game .dragging, .game .over").forEach((el) => el.classList.remove("dragging", "over"));
      });
      game.addEventListener("dragover", (e) => {
        if (!state.drag) return;
        const team = e.target.closest(".pick .team");
        const roster = state.drag.fromSlot && e.target.closest(".pick .roster");
        if (!team && !roster) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        qa(".game .over").forEach((el) => { if (el !== (team || roster)) el.classList.remove("over"); });
        (team || roster).classList.add("over");
      });
      game.addEventListener("dragleave", (e) => {
        const el = e.target.closest ? e.target.closest(".pick .team, .pick .roster") : null;
        if (el && !el.contains(e.relatedTarget)) el.classList.remove("over");
      });
      game.addEventListener("drop", (e) => {
        if (!state.drag) return;
        const team = e.target.closest(".pick .team");
        const roster = e.target.closest(".pick .roster");
        const id = state.drag.id, fromSlot = state.drag.fromSlot;
        if (team) {
          e.preventDefault();
          dropHero(id, team.dataset.team);
        } else if (roster && fromSlot) {
          e.preventDefault();
          removeHero(id);
        }
        state.drag = null;
        qa(".game .dragging, .game .over").forEach((el) => el.classList.remove("dragging", "over"));
      });

      q(".game .pick .teams .mid .fight").addEventListener("click", () => {
        startBattle(state.teams.a, state.teams.b);
      });

      q(".game .mini").addEventListener("click", (e) => {
        const thumb = e.target.closest(".thumb");
        if (thumb) {
          removeHero(thumb.dataset.id);
        } else if (e.target.closest(".go") && !e.target.closest(".go").disabled) {
          q(".game .pick .teams .mid .fight").click();
        }
      });

      q(".game .battle .bar .speed").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.hasAttribute("data-skip")) { state.skip = true; return; }
        state.speed = Number(b.dataset.speed);
        qa(".game .battle .bar .speed button[data-speed]").forEach((el) => el.classList.toggle("on", el === b));
      });

      q(".game .battle .result").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.act === "rematch") startBattle(state.fight.ta, state.fight.tb);
        else toPick();
      });

      // image events do not bubble, so listen in the capture phase on the section
      game.addEventListener("load", (e) => {
        const s = e.target.tagName === "IMG" ? e.target.previousElementSibling : null;
        if (s && s.classList.contains("ini")) s.remove();
      }, true);
      game.addEventListener("error", (e) => {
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

      // warm every portrait (png, then webp, jpg, jpeg: the same order the cards use)
      const warm = (h, i = 0) =>
        i >= EXTS.length ? 0 : imageReady(h.portrait + "." + EXTS[i]).then((ok) => ok || warm(h, i + 1));
      HEROES.forEach((h) => pageReady(/\.(png|webp|jpe?g)$/i.test(h.portrait) ? imageReady(h.portrait) : warm(h)));

      renderRoster();
      toPick();
    })();
  }

  // ---------------------------------------------------------------------------
  // TV Section
  // ---------------------------------------------------------------------------
  {
    // One link per channel, in order (CH 01, CH 02, ...)
    const tvChannels = [
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMjFyd2V4amJweXY0c29ucHAwODZnNGt1djA0ZzVwcW9tZjFoMG9saiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/i0ASVq073kzeS1Tq7l/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMnoybXFldGdnMG0zaWx1ajVka2V1ODMzeHFqNHBwZWdmYzRwaDYwYiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/5Yd9N2Ehr639SH0jBY/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZGJxNDJwbG1xaXR0NmdobmE1ZGZoamNkdGNlZmUyMWp5d2tvNXBxdSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/XKKa6o1IuDrHxT2QqQ/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYnJndnlyNmN0ZnhhajN6Z2FtbHY0bm96bGl3ZWtwY3J3ZGhreHU3aSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/fc8dBsYjhsezq8DFva/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExaXByb3V0M2Y0NmN2YnJmMXV2M3ZmazNiazBlcHp5bndwemY5N2cxNiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/3o7buiXTKpaF9KS92g/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdoN3c3Y3B6M2plOTZ3MWg1M3luZGtiZzRwaDZ5cGl5b3dxaGZvaCZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/rMt21mWOyuxcoLwgwU/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3OTdiZms0MnNpdDZiZnN0bmU4bGM1b2Zvazhub3JwbWdrbGxrd3A3NiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/afPx1UGhOs4d0dvzkI/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3bzRub29nbTV2c3pyNGg0Z2ZiZHR4Z214bms3NWpjeTIxeHhpMTZuOSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/kHaUMWyVd1hiU/giphy.gif",
      "https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDJxdnFzZTdmdWo0Njk4YmxuZ3QybWkxaDJ3NXlscXB2dWlqcm1lYSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/MOWPkhRAUbR7i/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZDQ5dzJyMGM1aHJuenN0NXMwYTljNWY0aXhqdzh1MDJzYzM1bmU3YyZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/Y0Pci1dwXkzfLh1400/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExY3FuN2F2Mmt0czVvOXlqNXBrbWNjenljMjJiMGRxZTdtbTlndzRlcyZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/ZYVOfZhl8imYOdY1aF/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYjgzMnJ4dWluN3dhMnQ4NXlmcjRuaXRwY29zNGFqZmRvNWZzcTV6ciZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/nDSlfqf0gn5g4/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3Z2x5Y3pydmFoNmdyMW55MXlqanVmdWZuem8yODVrcHl2aXAwY2w5NyZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/dJo9h2zrdANo1GO3pd/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMnoybXFldGdnMG0zaWx1ajVka2V1ODMzeHFqNHBwZWdmYzRwaDYwYiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/Ii4vBvPYi7WFzxtOYX/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYnhxc2VvaDdiZGgxOGIwczkydzU0aTFzcDB6OWJpM2E5aDZzZncxZiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/aF8IHR5OtfvQk/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3MnNpNmI4NWIxNmo2d3EwMDQ3ODl0NzRldGxmZHRsNWNndjRmc2phNCZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/Y1L0dHsQrUpkv8Org7/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZDdwaDV3dnNudTl0bzdrOXk5ajc5ZWh3enBkbjVuYnhtaTg5MGhxMiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/WQ66TMWNLR37xB2SQk/giphy.gif",
      "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExZ3g3aDkwNmJ1YWJ0aDhkdmJxOXFjMnU4MTZjNHZyb2FnaWlycHJtZyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/oMLJaPmbUnoC4/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcnVsN3VjNGFsd3U4dTQ3Y3F2a3JncTUwMTF5eGFoeGh0b2R6ZWJuZiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/DRsN032KfVl19CCnqK/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3MXJjaXI3MzByMzc2MWR2ZzAxeWQ4end4bXN6MjdzNmQyODJ5NTFzYSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/f7eiZxbjXcqKteMz1X/giphy.gif",
      "https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExanNvNHNjbjE0bG05YWVpY213aXI2djFkODh0end1aWhmZnJ1NWV1MiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/avLffXT6HClxIEidov/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3cWQwMnY1bHQxcWl6aDVrazU4YnlrcjZmbWRpMGh3aW5hcXBxZWZ5MSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/QZ59EHWBY7oQyft1Zx/giphy.gif",
      "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDYzbzlpb2lzem1ieTZoYTR3bTBpaHRobXhqZ3F1Nmh0czBnN3AxbSZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/aDatXkGQsfgXK/giphy.gif"
    ];
    const TV_MIN_STATIC = 400;   // static shows at least this long (ms) on every channel change
    const TV_MAX_STATIC = 1500;  // static never stays longer than this, the new channel is shown anyway
    const TV_HIDE_MS = 1000;     // the time and channel box fade out this long after the TV turns on / the channel changes

    const tv = document.getElementById("tvScreen");
    const glass = tv.querySelector(".tv-glass");
    const view = document.getElementById("tvView");
    const pic = document.getElementById("tvPic");
    const clock = document.getElementById("clock");
    const date = document.getElementById("date");
    const indicator = document.getElementById("channelIndicator");
    const fadeables = [document.getElementById("calendar"), indicator];

    let on = false, current = 0, token = 0, visible = true;

    const updateClock = () => {
      const now = new Date(), h = now.getHours();
      clock.textContent = `${h % 12 || 12}:${String(now.getMinutes()).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
      date.textContent = now.toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" });
    };
    let clockTimer = null;
    const syncClock = () => {
      const run = on && visible;
      if (run && !clockTimer) { updateClock(); clockTimer = setInterval(updateClock, 1000); }
      if (!run && clockTimer) { clearInterval(clockTimer); clockTimer = null; }
    };
    if ("IntersectionObserver" in window)
      new IntersectionObserver((e) => { visible = e[0].isIntersecting; syncClock(); }).observe(tv);

    let hideTimeout;
    const showElements = () => fadeables.forEach((el) => el.classList.remove("hidden"));
    const startHideTimer = () => {
      clearTimeout(hideTimeout);
      hideTimeout = setTimeout(() => fadeables.forEach((el) => el.classList.add("hidden")), TV_HIDE_MS);
    };

    const cache = new Map();
    const load = (i) => {
      if (!cache.has(i)) cache.set(i, new Promise((res) => {
        const im = new Image();
        im.onload = () => res(true);
        im.onerror = () => res(false);
        im.src = tvChannels[i];
      }));
      return cache.get(i);
    };
    const preloadAround = (i) => {
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
      idle(() => { load((i + 1) % tvChannels.length); load((i - 1 + tvChannels.length) % tvChannels.length); });
    };

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const tune = async (i) => {
      const my = ++token;
      current = i;
      indicator.textContent = "CH " + String(i + 1).padStart(2, "0");
      view.classList.add("switching");                                   // static on
      const t0 = performance.now();
      const ready = load(i);
      await Promise.race([ready, sleep(TV_MAX_STATIC)]);                 // wait for the picture (not forever)
      await sleep(Math.max(0, TV_MIN_STATIC - (performance.now() - t0)));
      if (my !== token || !on) return;                                   // changed again / turned off meanwhile
      pic.style.backgroundImage = `url('${tvChannels[i]}')`;             // the channel really changes here
      view.classList.remove("switching");                                // static off
      preloadAround(i);
    };

    const powerOn = () => {
      on = true;
      tv.classList.add("on");
      glass.classList.add("is-on");
      view.classList.add("powering-on");
      view.addEventListener("animationend", () => view.classList.remove("powering-on"), { once: true });
      syncClock();
      tune(current);
      showElements();
      startHideTimer();
    };
    const powerOff = () => {
      on = false;
      token++;
      tv.classList.remove("on");
      view.classList.remove("powering-on", "switching");
      view.classList.add("powering-off");
      clearTimeout(hideTimeout);
      syncClock();
      setTimeout(() => {
        if (on) return;
        view.classList.remove("powering-off");
        glass.classList.remove("is-on");
        pic.style.backgroundImage = "";
      }, 560);
    };
    const step = (dir) => {
      if (!on) return;
      tune((current + dir + tvChannels.length) % tvChannels.length);
      showElements();
      startHideTimer();
    };

    document.getElementById("tvPowerKnob").addEventListener("click", () => (on ? powerOff() : powerOn()));
    document.getElementById("tvPrev").addEventListener("click", () => step(-1));
    document.getElementById("tvNext").addEventListener("click", () => step(1));

    tv.addEventListener("keydown", (e) => {
      if (!on || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    });

    glass.addEventListener("mouseenter", () => { showElements(); clearTimeout(hideTimeout); });
    glass.addEventListener("mouseleave", () => { if (on) startHideTimer(); });
    glass.addEventListener("click", () => { if (!on) return; showElements(); startHideTimer(); });
  }

  // ---------------------------------------------------------------------------
  // Remarkable Section
  // ---------------------------------------------------------------------------
  {
    (() => {
      // Each person can have an optional link (shown as a taped "Say hi" tag on the back of the card):
      //   "link": { "url": "https://www.linkedin.com/in/...", "label": "Connect on LinkedIn" }
      // label is only the tooltip / screen-reader text. No link = no tag.
      const MEMORIES = [
        {
          "id": 1,
          "title": "Eng. Hamed Fadel",
          "role": "Mathematics Lecturer",
          "image": "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNnV6eWt1ZndmbWlhdjJxaGU3ZjlzcXV4MmR6MDZmN2w4bG1wb3p0MSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/ui0Qh8Gqz8j1LQ67YS/giphy.gif",
          "text": "Mr. Hamed Fadel, I honestly cannot say anything other than thank you. Thank you so much for everything you gave us — for all the effort, time, knowledge, and dedication you put into teaching us. Thank you for bringing my passion for mathematics back. You showed me that math is not just about numbers, equations, and problems that you have to memorize certain steps to solve. You taught me that mathematics is about logic, thinking, problem-solving, paying attention to details, and truly understanding what is in front of you. You taught us that it is not just about passing an exam, but about learning how to approach any problem in life in a logical way. You were never just a teacher who explained math to us. You were like a father and a mentor to all of us. You believed in us, made us believe that we were special, and always gave us the feeling that we could become something great in the future. Insha'Allah, we will never let you down. The news of your passing was a shock to all of us. I am truly sorry that I could not attend your funeral, but my respect for everything you gave us and my sadness over losing you are greater than anything that could make me forget what you meant to us. All I can sincerely say is: may Allah have mercy on you, forgive you, and reward you for every bit of knowledge and goodness you gave us. May everything you taught us continue to be a source of good deeds for you, even after you are gone"
        },
        {
          "id": 2,
          "title": "Eng. Mahmoud Farag",
          "role": "AI Instructor · NTI x Huawei",
          "link": { "url": "https://www.linkedin.com/in/m-farag/"},
          "image": "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExazJhN2lxYjdjdzluMHh3Y2d2aGx5aGdoeWp6amd0enM1NjA5Y2MybiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/7xkxbhryQO7hm/giphy.gif",
          "text": "I had always wanted to try learning AI, so I decided to apply for an NTI x Huawei course that lasted for a month, hoping that I could at least understand the basics or maybe even build a model. I was honestly surprised when I found out that Eng. Mahmoud was going to be our instructor. What an amazing coincidence — having one of the most talented and knowledgeable AI experts in Egypt as your instructor is something I truly did not expect. In less than a month, I was able to build my first AI model and, more importantly, understand the fundamentals of ML and DL and what AI actually means and how the field works. That month made the path ahead much clearer and made it much easier for me to continue learning and exploring areas like CV, NLP, and RAG. Even now, I feel that this experience helped me understand nearly 60% of the AI field and played a huge role in shaping where I am today in this field. I am genuinely grateful for everything you taught me and for the impact you had on my journey in AI"
        },
        {
          "id": 3,
          "title": "Eng. Esraa Eleraky",
          "role": "Data Analysis Instructor · NTI",
          "link": { "url": "https://www.linkedin.com/in/esraaeleraky/"},
          "image": "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN2h2ZjcxaGdheDg2aHNsbWcxZGU2aTAxNWxmY3Q4MTdiZmNsbWYyYyZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/Fox4oWLsNMKD3QubO3/giphy.gif",
          "text": "Thank you for everything you gave us and taught us in the field of Data Analysis"
        },
        {
          "id": 4,
          "title": "Ms. Nahla Fayyad",
          "role": "Soft-skills Instructor · NTI",
          "link": { "url": "https://www.linkedin.com/in/nahla-fayyad/"},
          "image": "https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3aTR0MzRjNmxjNmQ2bmU2Z2h6eG5nd25qM3dnaGhkYzZqdnBiNHpoOSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/1PB2ZpDj3CwPtaUW1l/giphy.gif",
          "text": "There is honestly no single description that could fully capture the kind of person you are. You are a lawyer, a creative artist, a voice actress, a legal affairs manager for several companies, and a soft-skills lecturer. But beyond all of these titles, you are an intelligent, kind, friendly, ambitious, cheerful, passionate, and genuinely helpful person. You are the kind of person people simply want to talk to. You never hesitate to offer help when someone needs it, and it is easy to understand why everyone seems to love you, because you truly care about the people around you. Four sessions were enough for me to realize that you are the kind of person I wish I had known much earlier. Even though the time was short, the impression you left was much bigger than the number of sessions we had. I know that some problems happened with some people, and they were things none of us wanted to happen. On behalf of all of us, I would like to sincerely apologize that this period was not the way you hoped or wished it would be. I truly hope you find your passion again in everything you love, and that you achieve even greater success in everything you pursue. I hope you accomplish your dreams and continue being the amazing person you are. Thank you for everything you gave us, and I genuinely wish you nothing but the best in whatever comes next."
        },
        {
          "id": 5,
          "title": "Eng. Basma Abdel Halim",
          "role": "MERN Stack Development Instructor · DEPI Scholarship",
          "link": { "url": "https://www.linkedin.com/in/basmaabdelhalem/"},
          "image": "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExM2R5eXA0aXAzZHl4eDkxdjFnbmFqYmp0Z2wyYXllamg2cTVwdHdrMSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/NSRPQHOnHwV7M8siam/giphy.gif",
          "text": "Over the scholarship of six months, I completed my journey of learning MERN Stack Development and built more than five projects, including a graduation project that won the award for Best Web Project across the entire scholarship program, along with financial rewards and official certificates from the Ministry. None of this would have been possible without Allah’s grace first, and then your effort, guidance, teaching, and dedication throughout this journey, Eng. Basma. Thank you so much for everything you taught us, for your support, and for all the effort you put into helping us reach this point. I truly appreciate everything you did for us, and I will always be grateful for the role you played in my journey."
        },
        {
          "id": 6,
          "title": "Eng. George Samuel",
          "role": "AI Instructor · DEPI Scholarship x AMIT",
          "link": { "url": "https://www.linkedin.com/in/george-samueil/"},
          "image": "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExZzFoOGEwbjVicmJoc3N4dW5jeHFwZjBjaHdzanptdWJ2MzRsYWk5OSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/RSnbPf5osSUKMdzwog/giphy.gif",
          "text": "I have always believed that truly great people are not only good at what they do, but also try to share what they have learned so others can benefit from it. They are willing to invest their time and effort into making sure they provide the best they can. People like that are not easy to come across, and you do not always get the chance to meet or work with them. I consider myself lucky to have met and learned from someone who deserves much more than just a simple “thank you” for everything he has done. Eng. George, it was truly an honor to learn from you and to have the chance to work with such an amazing and dedicated person. Thank you for everything you provided for us throughout the six-month AI scholarship, from organizing and preparing the data all the way to understanding how to build a model that solves a problem in the best possible way. Your effort, dedication, and knowledge made a real difference in my learning journey, and I am genuinely grateful for everything you taught us."
        },
        {
          "id": 7,
          "title": "Prof. Mohamed Zorkany",
          "role": "Computer Vision and Natural Language Processing Lecturer · NTI",
          "link": { "url": "https://www.linkedin.com/in/mohamed-zorkany-b64659207/"},
          "image": "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExbGppOHI5OTV5eTgybzl1dmt2bnhkZHl6a3J2N2o5cXh6NTlicWJyNiZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/9xqCs4DOwsmILm7Ohx/giphy.gif",
          "text": "It is definitely possible to walk your path alone in pursuit of what you want to achieve, but having someone to guide and support you can not only help you reach your destination faster, but can also help you go much further than you ever could have on your own. That is exactly what I can say to express my respect and gratitude to Professor Mohamed Zorkany. Those 60 hours were truly intense and exhausting, but at the same time, they were incredibly valuable and rewarding, especially in the fields of Computer Vision and Natural Language Processing. Thank you for your time, effort, knowledge, and guidance. I genuinely hope I get the opportunity to learn from you again someday."
        },
        {
          "id": 8,
          "title": "Eng. Esraa Sherif",
          "role": "Data Analysis Instructor · Creativa",
          "link": { "url": "https://www.linkedin.com/in/esraasherif/"},
          "image": "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExM2t3ZXN3dHEzM3o1d2NucXJqZHdoOGRrcTQycGxuNGRiZ2NtNWxnaSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/Cmr1OMJ2FN0B2/giphy.gif",
          "text": "I may not always be able to put into words how much effort someone has put into something, but I can always express my appreciation through a sincere thank you. That is simply who I am and how I choose to express my gratitude for the time, effort, and dedication someone puts into helping me or doing something for me. Sometimes, a simple thank you is the most honest way I know to show how much I appreciate someone's efforts. Thank you so much, and I genuinely hope our paths cross again someday."
        },
      ];

      const MAGNETS = ["#ff6b6b", "#ffd84d", "#8cbcff", "#a9e76c", "#ff9fca", "#b99cff", "#ff9d57", "#7cf7ff"];
      const TILTS = [-3, 2, -2, 3, -1.5, 2.5, -2.5, 1.5];

      const BASE_W = 270; // card size at scale 1 (a polaroid: 270 x 330)
      const BASE_H = 330;
      const GAP = 36;
      const MAX_COLS = 4;
      const MIN_SCALE = 0.75;
      const MAX_SCALE = 1.4;
      const READ_MAX_W = 520; // size of a card opened for reading
      const READ_MAX_H = 640;
      const READ_MIN_H = 320;
      const NOTE_PAD_X = 42 + 26 + 6; // left + right padding of the note, plus its scrollbar
      const NOTE_PAD_Y = 30 + 22 + 62; // top + bottom padding, plus the name line
      const LINK_ROW = 50; // extra height of a card that has a link tag

      const container = document.getElementById("cardsContainer");
      if (!container) return;

      const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
      const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

      let cards = []; // { el, mem, scale, flipped, ... }
      let zTop = 10;
      let drag = null;
      let resize = null;

      const fontFor = (len) => (len <= 120 ? 26 : len <= 400 ? 21 : len <= 800 ? 19 : 17);

      const setSize = (c, w, h) => {
        c.el.style.width = `${w}px`;
        c.el.style.height = `${h}px`;
        c.el.style.setProperty("--w", `${w}px`);
        c.el.style.setProperty("--h", `${h}px`);
      };

      const place = (c, x, y) => {
        c.el.style.left = `${x}px`;
        c.el.style.top = `${y}px`;
      };

      const pos = (c) => ({ x: parseFloat(c.el.style.left) || 0, y: parseFloat(c.el.style.top) || 0 });

      const keepInside = (c, w, h) => {
        const p = pos(c);
        place(c, clamp(p.x, 0, Math.max(0, container.clientWidth - w)), clamp(p.y, 0, Math.max(0, container.clientHeight - h)));
      };

      const measurer = document.createElement("div");
      measurer.className = "rm-measure";
      container.appendChild(measurer);

      const readSize = (c) => {
        const w = Math.min(READ_MAX_W, container.clientWidth - 24);
        const font = fontFor(c.mem.text.length);
        measurer.style.width = `${w - NOTE_PAD_X}px`;
        measurer.style.fontSize = `${font}px`;
        measurer.textContent = c.mem.text;
        const need = measurer.offsetHeight + NOTE_PAD_Y + (c.mem.link ? LINK_ROW : 0);
        const h = clamp(need, READ_MIN_H, Math.min(READ_MAX_H, container.clientHeight - 24));
        return { w, h, font };
      };

      const updateMore = (c) => {
        const note = c.el.querySelector(".rm-note");
        const wrap = c.el.querySelector(".rm-scroll");
        wrap.classList.toggle("has-more", note.scrollTop + note.clientHeight < note.scrollHeight - 4);
      };

      // the link can only be reached with the keyboard while its card is open
      const setLinkFocusable = (c, on) => {
        const lk = c.el.querySelector(".rm-link");
        if (lk) lk.tabIndex = on ? 0 : -1;
      };

      const open = (c) => {
        cards.forEach((o) => o !== c && o.flipped && close(o));
        const { w, h, font } = readSize(c);
        c.el.style.setProperty("--read-font", `${font}px`);
        c.flipped = true;
        c.el.classList.add("flipped");
        c.el.setAttribute("aria-expanded", "true");
        c.el.style.zIndex = ++zTop;
        setLinkFocusable(c, true);
        const p = pos(c);
        c.home = { x: p.x, y: p.y }; // remember where it was, close() puts it back here
        place(c, clamp(p.x, 0, Math.max(0, container.clientWidth - w)), clamp(p.y, 0, Math.max(0, container.clientHeight - h)));
        setSize(c, w, h);
        setTimeout(() => updateMore(c), 480);
      };

      function close(c) {
        c.flipped = false;
        c.el.classList.remove("flipped");
        c.el.setAttribute("aria-expanded", "false");
        setLinkFocusable(c, false);
        const w = BASE_W * c.scale;
        const h = BASE_H * c.scale;
        setSize(c, w, h);
        if (c.home) {
          place(c, c.home.x, c.home.y);
          c.home = null;
        }
        keepInside(c, w, h);
      }

      const startDrag = (e) => {
        if (e.button !== 0) return;
        const c = cards.find((k) => k.el === e.currentTarget);
        e.preventDefault();
        c.el.setPointerCapture(e.pointerId);
        c.el.style.zIndex = ++zTop;
        const p = pos(c);
        drag = { c, sx: e.clientX, sy: e.clientY, x: p.x, y: p.y, moved: false, t: e.pointerType === "touch" ? 10 : 5 };
      };

      const moveDrag = (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (!drag.moved) {
          if (Math.hypot(dx, dy) <= drag.t) return;
          drag.moved = true;
          drag.c.el.classList.add("dragging");
        }
        const el = drag.c.el;
        place(drag.c, clamp(drag.x + dx, 0, container.clientWidth - el.offsetWidth), clamp(drag.y + dy, 0, container.clientHeight - el.offsetHeight));
      };

      const endDrag = (e) => {
        if (!drag) return;
        const { c, moved } = drag;
        drag = null;
        c.el.classList.remove("dragging");
        if (!moved && !c.flipped && !e.target.closest(".rm-resize")) open(c);
      };

      const startResize = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const c = cards.find((k) => k.el === e.currentTarget.closest(".rm-card"));
        e.currentTarget.setPointerCapture(e.pointerId);
        c.el.classList.add("resizing");
        c.el.style.zIndex = ++zTop;
        resize = { c, sx: e.clientX, sy: e.clientY, scale: c.scale };
      };

      const moveResize = (e) => {
        if (!resize) return;
        const c = resize.c;
        const ds = ((e.clientX - resize.sx) * BASE_W + (e.clientY - resize.sy) * BASE_H) / (BASE_W * BASE_W + BASE_H * BASE_H);
        const s = clamp(resize.scale + ds, MIN_SCALE, MAX_SCALE);
        c.scale = s;
        setSize(c, BASE_W * s, BASE_H * s);
        keepInside(c, BASE_W * s, BASE_H * s); // only moves the card when it would leave the board
      };

      const endResize = () => {
        if (!resize) return;
        resize.c.el.classList.remove("resizing");
        resize = null;
      };

      const build = (mem, i) => {
        const el = document.createElement("div");
        el.className = "rm-card";
        el.id = `card-${mem.id}`;
        el.tabIndex = 0;
        el.setAttribute("role", "button");
        el.setAttribute("aria-expanded", "false");
        el.setAttribute("aria-label", `${mem.title}. Press Enter to read the message.`);
        el.style.setProperty("--mag", MAGNETS[i % MAGNETS.length]);
        el.style.setProperty("--tilt", `${TILTS[i % TILTS.length]}deg`);

        const linkRow = mem.link && mem.link.url
          ? `<div class="rm-linkrow"><a class="rm-link" href="${esc(mem.link.url)}" target="_blank" rel="noopener noreferrer" tabindex="-1" title="${esc(mem.link.label || "Say hi")}" aria-label="${esc(mem.link.label || "Say hi")}">Say hi ↗</a></div>`
          : "";

        el.innerHTML = `
        <span class="rm-magnet"></span>
        <div class="rm-inner">
          <div class="rm-face rm-front">
            <div class="rm-photo"><img src="${esc(mem.image)}" alt="${esc(mem.title)}" draggable="false"></div>
            <div class="rm-caption"><b>${esc(mem.title)}</b>${mem.role ? `<small>${esc(mem.role)}</small>` : ""}</div>
            <span class="rm-resize" aria-hidden="true"></span>
          </div>
          <div class="rm-face rm-back">
            <button class="rm-close" type="button" aria-label="Close message">&#10005;</button>
            <h4>${esc(mem.title)}${mem.role ? `<small>${esc(mem.role)}</small>` : ""}</h4>
            <div class="rm-scroll"><div class="rm-note" tabindex="-1"><p>${esc(mem.text)}</p></div></div>
            ${linkRow}
          </div>
        </div>`;

        const c = { el, mem, scale: 1, flipped: false };

        el.addEventListener("pointerdown", startDrag);
        el.addEventListener("pointermove", moveDrag);
        el.addEventListener("pointerup", endDrag);
        el.addEventListener("pointercancel", endDrag);
        el.addEventListener("keydown", (e) => {
          if (e.target !== el) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            c.flipped ? close(c) : open(c);
          }
        });

        const handle = el.querySelector(".rm-resize");
        handle.addEventListener("pointerdown", startResize);
        handle.addEventListener("pointermove", moveResize);
        handle.addEventListener("pointerup", endResize);
        handle.addEventListener("pointercancel", endResize);

        const closeBtn = el.querySelector(".rm-close");
        closeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          close(c);
          el.focus({ preventScroll: true });
        });
        const note = el.querySelector(".rm-note");
        note.addEventListener("pointerdown", (e) => e.stopPropagation());
        note.addEventListener("scroll", () => updateMore(c), { passive: true });

        // the link must not start a drag, so the click reaches the <a> and opens the page
        const lk = el.querySelector(".rm-link");
        if (lk) lk.addEventListener("pointerdown", (e) => e.stopPropagation());

        container.appendChild(el);
        return c;
      };

      const layout = () => {
        container.querySelectorAll(".rm-card").forEach((n) => n.remove());
        cards = MEMORIES.map(build);

        const cw = container.clientWidth;
        const perRow = Math.max(1, Math.min(MAX_COLS, Math.floor((cw + GAP) / (BASE_W + GAP))));
        const rows = Math.ceil(cards.length / perRow);
        container.style.minHeight = `${rows * (BASE_H + GAP) - GAP + 40}px`;

        const rowW = perRow * BASE_W + (perRow - 1) * GAP;
        const startX = (cw - rowW) / 2;
        cards.forEach((c, i) => {
          setSize(c, BASE_W, BASE_H);
          place(c, startX + (i % perRow) * (BASE_W + GAP), 20 + Math.floor(i / perRow) * (BASE_H + GAP));
        });
      };

      layout();

      let resizeTimer;
      let lastWidth = container.clientWidth;
      window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (container.clientWidth === lastWidth) return;
          lastWidth = container.clientWidth;
          layout();
        }, 250);
      });

      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const o = cards.find((c) => c.flipped);
        if (o) {
          close(o);
          o.el.focus({ preventScroll: true });
        }
      });
      container.addEventListener("pointerdown", (e) => {
        if (e.target !== container) return;
        cards.forEach((c) => c.flipped && close(c));
      });

      container.addEventListener("contextmenu", (e) => {
        if (e.target.closest(".rm-card")) e.preventDefault();
      });
    })();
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
        .catch(() => { });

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

      const aimLetterAtEnvelope = () => {
        const letter = form.getBoundingClientRect();
        const env = wrapper.querySelector(".envelope-img").getBoundingClientRect();
        if (!env.width || !env.height) return; // image not loaded: CSS defaults are used
        const dy = env.top + env.height / 2 - (letter.top + letter.height / 2);
        const ls = Math.min((env.width * 0.72) / letter.width, (env.height * 0.62) / letter.height, 0.9);
        const shrunkH = letter.height * ls;
        const up = env.top - shrunkH * 0.06 - shrunkH / 2 - (letter.top + letter.height / 2);
        wrapper.style.setProperty("--dy", dy + "px");
        wrapper.style.setProperty("--up", up + "px");
        wrapper.style.setProperty("--ls", ls.toFixed(3));
        wrapper.style.setProperty("--ey", env.top - letter.top + env.height / 2 + "px");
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
          aimLetterAtEnvelope();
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
