// tour.js: onboarding tour (Tahap 5C)
// Dimuat SETELAH app.js, sebelum </body>, di semua halaman dashboard.

(function () {
  const KEY_DONE = "letstodo.tourDone"; // "1" jika tour sudah selesai atau dilewati
  const KEY_REPLAY = "letstodo.replayTour"; // penanda sementara: tampilkan tour lagi

  // Enam langkah. "target" adalah selector elemen yang disorot.
  const STEPS = [
    {
      target: '[data-tour="overview"]',
      title: "Dashboard Overview",
      text: "See your active, completed, due-today and overdue tasks at a glance.",
    },
    {
      target: "#new-tasks",
      title: "Task Management",
      text: "Create a task here. You can edit, delete or complete tasks from any list.",
    },
    {
      target: '[data-tour="categories"]',
      title: "Categories & Priority",
      text: "Group tasks as Study, Work, Personal or Health, and mark each one High, Medium or Low.",
    },
    {
      target: '[data-tour="deadline"]',
      title: "Deadline & Reminders",
      text: "Your nearest deadline and its reminder appear here, so nothing slips by.",
    },
    {
      target: '[data-tour="progress"]',
      title: "Task Progress",
      text: "Track how far along your tasks are, from 0 to 100%. Finished tasks count as complete.",
    },
    {
      target: ".sidebar .menu",
      title: "Profile & Settings",
      text: "Find Settings, Help and Profile in this menu. Set a default reminder, update your name, or replay this tour anytime.",
    },
  ];

  /* ---------- 1. Status "sudah selesai" ---------- */
  // Versi 1: disimpan di browser. Di versi 2 disimpan di akun (database).
  function isDone() {
    try {
      return localStorage.getItem(KEY_DONE) === "1";
    } catch (e) {
      return false;
    }
  }
  function markDone() {
    try {
      localStorage.setItem(KEY_DONE, "1");
    } catch (e) {
      /* abaikan */
    }
  }

  const isMobile = () => window.matchMedia("(max-width: 640px)").matches;

  let steps = [];
  let index = 0;
  let active = false;
  let ui = null;

  /* ---------- 2. Layar sambutan ---------- */
  function buildWelcome() {
    const d = document.createElement("dialog");
    d.className = "dialog welcome";
    d.id = "welcome-dialog";
    d.setAttribute("aria-labelledby", "welcome-title");
    d.innerHTML = `
      <img src="../Image/Icon_LetsToDo!-Without_Bg.png" alt="" class="welcome-icon">
      <h2 id="welcome-title">Welcome to LetsToDo!</h2>
      <p>Take a quick 6-step tour to see where everything is. It takes about a minute.</p>
      <div class="dialog-actions">
        <button type="button" class="btn btn-outline" data-welcome="skip">Skip Tour</button>
        <button type="button" class="btn btn-primary" data-welcome="start">Start Tour</button>
      </div>`;
    // Jika gambar tidak ditemukan, hilangkan saja agar tidak tampil rusak
    d.querySelector("img").addEventListener("error", (e) => e.target.remove());
    d.querySelector('[data-welcome="start"]').addEventListener("click", () => {
      d.close();
      start();
    });
    d.querySelector('[data-welcome="skip"]').addEventListener("click", () => {
      markDone();
      d.close();
    });
    // Menekan Esc dianggap melewati tour
    d.addEventListener("cancel", markDone);
    document.body.append(d);
    return d;
  }

  function openWelcome() {
    if (active) return;
    const d = document.getElementById("welcome-dialog") || buildWelcome();
    if (!d.open) d.showModal();
    d.querySelector('[data-welcome="start"]').focus();
  }

  /* ---------- 3. Tour ---------- */
  function buildUI() {
    const root = document.createElement("div");
    root.className = "tour";
    root.innerHTML = `
      <div class="tour-block"></div>
      <div class="tour-spot"></div>
      <div class="tour-tip" role="dialog" aria-modal="true"
           aria-labelledby="tour-title" aria-describedby="tour-text" tabindex="-1">
        <p class="tour-step"></p>
        <h3 id="tour-title"></h3>
        <p class="tour-text" id="tour-text"></p>
        <div class="tour-dots" aria-hidden="true"></div>
        <div class="tour-actions">
          <button type="button" class="btn-ghost" data-tour-act="skip">Skip</button>
          <div>
            <button type="button" class="btn btn-outline btn-sm" data-tour-act="back">Back</button>
            <button type="button" class="btn btn-primary btn-sm" data-tour-act="next">Next</button>
          </div>
        </div>
      </div>`;
    document.body.append(root);

    const q = (s) => root.querySelector(s);
    ui = {
      root,
      spot: q(".tour-spot"),
      tip: q(".tour-tip"),
      step: q(".tour-step"),
      title: q("#tour-title"),
      text: q("#tour-text"),
      dots: q(".tour-dots"),
      skip: q('[data-tour-act="skip"]'),
      back: q('[data-tour-act="back"]'),
      next: q('[data-tour-act="next"]'),
    };

    root.addEventListener("click", (e) => {
      const button = e.target.closest("[data-tour-act]");
      if (!button) return;
      const act = button.dataset.tourAct;
      if (act === "skip") end(false);
      if (act === "back") show(index - 1);
      if (act === "next")
        index === steps.length - 1 ? end(true) : show(index + 1);
    });
  }

  function start() {
    // Hanya langkah yang elemen targetnya ada di halaman ini
    steps = STEPS.filter((s) => document.querySelector(s.target));
    if (!steps.length) return;
    buildUI();
    active = true;
    show(0);
  }

  function show(i) {
    index = i;
    const s = steps[i];
    const el = document.querySelector(s.target);
    const last = i === steps.length - 1;

    ui.step.textContent = `Step ${i + 1} of ${steps.length}`;
    ui.title.textContent = s.title;
    ui.text.textContent = s.text;
    ui.dots.innerHTML = steps
      .map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`)
      .join("");
    ui.back.style.display = i === 0 ? "none" : "";
    ui.skip.style.display = last ? "none" : "";
    ui.next.textContent = last ? "Finish" : "Next";

    el.scrollIntoView({ block: isMobile() ? "start" : "center" });
    requestAnimationFrame(() => {
      place();
      ui.next.focus({ preventScroll: true });
    });
  }

  // Menaruh sorotan di atas elemen target dan tooltip di dekatnya
  function place() {
    if (!active) return;
    const el = document.querySelector(steps[index].target);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pad = 8;

    Object.assign(ui.spot.style, {
      top: r.top - pad + "px",
      left: r.left - pad + "px",
      width: r.width + pad * 2 + "px",
      height: r.height + pad * 2 + "px",
    });

    const tip = ui.tip;
    if (isMobile()) {
      // Di HP, tooltip menjadi panel di bawah layar (diatur CSS)
      tip.style.top = tip.style.left = tip.style.width = "";
      return;
    }

    const w = Math.min(340, innerWidth - 24);
    tip.style.width = w + "px";
    const h = tip.offsetHeight;
    const gap = pad + 14;
    const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
    let top, left;

    if (r.bottom + gap + h <= innerHeight - 12) {
      top = r.bottom + gap; // di bawah target
      left = clamp(r.left, 12, innerWidth - w - 12);
    } else if (r.top - gap - h >= 12) {
      top = r.top - gap - h; // di atas target
      left = clamp(r.left, 12, innerWidth - w - 12);
    } else if (r.right + gap + w <= innerWidth - 12) {
      left = r.right + gap; // di sisi kanan target
      top = clamp(r.top, 12, innerHeight - h - 12);
    } else {
      top = innerHeight - h - 16; // cadangan: di dasar layar
      left = clamp((innerWidth - w) / 2, 12, innerWidth - w - 12);
    }
    tip.style.top = top + "px";
    tip.style.left = left + "px";
  }

  function end(finished) {
    active = false;
    markDone();
    ui.root.remove();
    ui = null;
    if (finished && typeof toast === "function") {
      toast("Tour completed. Replay it anytime from Help or Settings.");
    }
  }

  /* ---------- 4. Keyboard dan perubahan ukuran layar ---------- */
  document.addEventListener("keydown", (e) => {
    if (!active) return;
    if (e.key === "Escape") {
      end(false);
      return;
    }
    if (e.key === "ArrowRight" && index < steps.length - 1) {
      show(index + 1);
      return;
    }
    if (e.key === "ArrowLeft" && index > 0) {
      show(index - 1);
      return;
    }
    if (e.key === "Tab") {
      // Fokus tetap berputar di dalam tooltip
      const items = [...ui.tip.querySelectorAll("button")].filter(
        (b) => b.style.display !== "none",
      );
      const first = items[0];
      const lastItem = items[items.length - 1];
      if (!ui.tip.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, { passive: true });

  /* ---------- 5. Replay Tour (Settings dan Help) ---------- */
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#replay-tour")) return;
    if (document.body.dataset.page === "dashboard") {
      openWelcome();
    } else {
      // Tour berjalan di dashboard: pindah dulu, lalu tampilkan sambutan
      try {
        sessionStorage.setItem(KEY_REPLAY, "1");
      } catch (err) {
        /* abaikan */
      }
      window.location.href = "dashboard.html";
    }
  });

  /* ---------- 6. Muncul otomatis saat kunjungan pertama ke dashboard ---------- */
  if (document.body.dataset.page === "dashboard") {
    let replay = false;
    try {
      replay = sessionStorage.getItem(KEY_REPLAY) === "1";
      sessionStorage.removeItem(KEY_REPLAY);
    } catch (e) {
      /* abaikan */
    }
    if (replay || !isDone()) setTimeout(openWelcome, 400);
  }
})();
