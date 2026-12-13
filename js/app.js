(function () {
  "use strict";

  const CONFIG = {
    resepsiDate: "2027-06-12T11:00:00+07:00",
    storageKey: "bagas-ayu-wishes-v1",
    maxWishes: 40,
    guestFallback: "Tamu Undangan",
    musicVolume: 0.24
  };

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGSAP = Boolean(window.gsap && window.ScrollTrigger);
  let toastTimer = 0;
  let contentAnimationsStarted = false;

  const qs = (selector, scope = document) => scope.querySelector(selector);
  const qsa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const pad = (value, length = 2) => String(value).padStart(length, "0");
  const delay = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

  function showToast(message, duration = 2600) {
    const toast = qs("#toast");
    const toastText = qs("#toastText");
    if (!toast || !toastText) return;

    window.clearTimeout(toastTimer);
    toastText.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
    }, duration);
  }

  function initGuestName() {
    const guestElement = qs("#guestName");
    const nameInput = qs("#rsvpName");
    const params = new URLSearchParams(window.location.search);
    const guest = (params.get("to") || "").trim().slice(0, 80);
    const displayName = guest || CONFIG.guestFallback;

    if (guestElement) guestElement.textContent = displayName;
    if (nameInput && guest) nameInput.value = displayName;
  }

  function escHtml(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function setText(selector, text) {
    const el = qs(selector);
    if (el && text) el.textContent = text;
  }

  function applyEvent(prefix, event) {
    if (!event) return;
    setText(`#${prefix}Day`, event.dateDay);
    const monthYear = qs(`#${prefix}MonthYear`);
    if (monthYear && event.dateMonth) {
      monthYear.innerHTML = `${escHtml(event.dateMonth)}<br>${escHtml(event.dateYear || "")}`;
    }
    setText(`#${prefix}DateText`, event.dateText);
    setText(`#${prefix}Time`, event.time);
    setText(`#${prefix}Place`, event.placeName);
    setText(`#${prefix}Address`, event.placeAddress);
    const frame = qs(`#${prefix}MapFrame`);
    if (frame && event.mapsEmbed) frame.src = event.mapsEmbed;
    const link = qs(`#${prefix}MapsLink`);
    if (link && event.mapsUrl) link.href = event.mapsUrl;
  }

  /* Ambil data terbaru dari dashboard (/api/invitation, no-store).
     Jika API tidak tersedia (mis. dibuka via file://), fallback ke konten statis. */
  async function loadInvitationData() {
    let data = null;
    try {
      const res = await fetch("/api/invitation", { cache: "no-store" });
      if (!res.ok) throw new Error("invitation fetch failed");
      data = await res.json();
    } catch (error) {
      return null;
    }
    if (!data || !data.couple) return null;

    const groom = data.couple.groom || {};
    const bride = data.couple.bride || {};
    const groomNick = groom.nickname || groom.fullName || "Bagas";
    const brideNick = bride.nickname || bride.fullName || "Ayu";
    const reception = (data.events && data.events.reception) || {};
    const akad = (data.events && data.events.akad) || {};

    document.title = `${groomNick} & ${brideNick} — Undangan Pernikahan`;
    setText("#heroGroom", groomNick);
    setText("#heroBride", brideNick);
    const welcomeTitle = qs("#welcomeTitle");
    if (welcomeTitle) welcomeTitle.innerHTML = `${escHtml(groomNick)} <em>&amp;</em> ${escHtml(brideNick)}`;
    const thanksNames = qs("#thanksNames");
    if (thanksNames) thanksNames.innerHTML = `${escHtml(groomNick)} <em>&amp;</em> ${escHtml(brideNick)}`;
    const giftHead = qs(".gift-card__head h3");
    if (giftHead) giftHead.textContent = `${groomNick} & ${brideNick}`;

    if (reception.dateISO) {
      CONFIG.resepsiDate = reception.dateISO;
      const d = new Date(reception.dateISO);
      if (!Number.isNaN(d.getTime())) {
        setText("#heroDate", `${pad(d.getDate())} . ${pad(d.getMonth() + 1)} . ${d.getFullYear()}`);
      }
      setText("#welcomeDate", reception.dateText);
      setText("#countdownEventText", `${reception.dateText || ""}${reception.time ? " · " + reception.time : ""}`.trim());
    }

    const groomPhoto = qs("#groomPhoto");
    if (groomPhoto && groom.photo) { groomPhoto.src = groom.photo; groomPhoto.alt = groom.fullName || groomNick; }
    const bridePhoto = qs("#bridePhoto");
    if (bridePhoto && bride.photo) { bridePhoto.src = bride.photo; bridePhoto.alt = bride.fullName || brideNick; }
    setText("#groomFullName", groom.fullName);
    setText("#brideFullName", bride.fullName);
    const groomParents = qs("#groomParents");
    if (groomParents && (groom.fatherName || groom.motherName)) {
      groomParents.innerHTML = `Putra dari<br>${escHtml(groom.fatherName)} &amp; ${escHtml(groom.motherName)}`;
    }
    const brideParents = qs("#brideParents");
    if (brideParents && (bride.fatherName || bride.motherName)) {
      brideParents.innerHTML = `Putri dari<br>${escHtml(bride.fatherName)} &amp; ${escHtml(bride.motherName)}`;
    }
    setText("#groomOrigin", groom.origin ? `Asal dari ${groom.origin}` : "");
    setText("#brideOrigin", bride.origin ? `Asal dari ${bride.origin}` : "");

    applyEvent("akad", akad);
    applyEvent("resepsi", reception);

    if (data.music && data.music.url) window.__invitationMusicUrl = data.music.url;

    const journeyWrap = qs("#journeyList");
    if (journeyWrap && Array.isArray(data.journey) && data.journey.length) {
      qsa(".journey-item", journeyWrap).forEach((el) => el.remove());
      data.journey.forEach((item) => {
        const article = document.createElement("article");
        article.className = "journey-item";
        article.setAttribute("data-reveal", "");
        article.innerHTML = `
          <span class="journey-dot" aria-hidden="true"></span>
          <div class="journey-media"><img src="${escHtml(item.photo || "")}" alt="${escHtml(item.title || "")}" loading="lazy" width="900" height="700"></div>
          <div class="journey-body">
            <span class="journey-year">${escHtml(item.year || "")}</span>
            <h3>${escHtml(item.title || "")}</h3>
            <p>${escHtml(item.story || "")}</p>
          </div>`;
        journeyWrap.appendChild(article);
      });
    }

    const gallery = qs(".gallery-grid");
    if (gallery && Array.isArray(data.album) && data.album.length) {
      gallery.innerHTML = "";
      data.album.forEach((item, index) => {
        const button = document.createElement("button");
        button.className = "gallery-item";
        button.type = "button";
        button.dataset.lightbox = String(index);
        button.setAttribute("aria-label", `Perbesar foto album ${index + 1}`);
        button.innerHTML = `<img src="${escHtml(item.photo || "")}" alt="${escHtml(item.alt || "Foto pernikahan")}" loading="lazy" width="700" height="900"><span class="gallery-overlay" aria-hidden="true"><i></i></span>`;
        gallery.appendChild(button);
      });
    }

    const giftList = qs("#giftList");
    if (giftList && Array.isArray(data.gifts) && data.gifts.length) {
      giftList.innerHTML = "";
      data.gifts.forEach((gift) => {
        const isWallet = /wallet|dana|ovo|gopay|shopeepay/i.test(`${gift.type || ""} ${gift.bankName || ""}`);
        const number = String(gift.accountNumber || "");
        const article = document.createElement("article");
        article.className = "bank-card";
        article.innerHTML = `
          <div class="bank-card__top">
            <span class="bank-logo">${escHtml(gift.bankName || "-")}</span>
            <span class="bank-type">${escHtml(gift.type || (isWallet ? "E-Wallet" : "Bank Transfer"))}</span>
          </div>
          <span class="bank-label">${isWallet ? `Nomor ${escHtml(gift.bankName || "")}` : "Nomor Rekening"}</span>
          <strong class="bank-number" data-account="${escHtml(number)}">${escHtml(number)}</strong>
          <p>a.n. ${escHtml(gift.ownerName || "")}</p>
          <button class="copy-button" type="button" data-copy="${escHtml(number)}">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="8" y="8" width="11" height="12" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" stroke="currentColor" stroke-width="1.4"/></svg>
            Salin Nomor Rekening
          </button>`;
        giftList.appendChild(article);
      });
    }

    return data;
  }

  function initCountdown() {
    const target = new Date(CONFIG.resepsiDate).getTime();
    const days = qs("#countdownDays");
    const hours = qs("#countdownHours");
    const minutes = qs("#countdownMinutes");
    const seconds = qs("#countdownSeconds");

    if (!days || !hours || !minutes || !seconds || Number.isNaN(target)) return;

    const tick = () => {
      const currentTarget = new Date(CONFIG.resepsiDate).getTime();
      const remaining = Math.max(0, (Number.isNaN(currentTarget) ? target : currentTarget) - Date.now());
      const dayValue = Math.floor(remaining / 86400000);
      const hourValue = Math.floor((remaining % 86400000) / 3600000);
      const minuteValue = Math.floor((remaining % 3600000) / 60000);
      const secondValue = Math.floor((remaining % 60000) / 1000);

      days.textContent = pad(dayValue, 3);
      hours.textContent = pad(hourValue);
      minutes.textContent = pad(minuteValue);
      seconds.textContent = pad(secondValue);
    };

    tick();
    window.setInterval(tick, 1000);
  }

  class JavaneseAmbience {
    constructor(volume) {
      this.volume = volume;
      this.context = null;
      this.master = null;
      this.source = null;
      this.buffer = null;
      this.playing = false;
      this.listeners = new Set();
    }

    on(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }

    emit() {
      this.listeners.forEach((listener) => listener(this.playing));
    }

    async ensureContext() {
      if (this.context) {
        if (this.context.state === "suspended") await this.context.resume();
        return this.context;
      }

      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("Web Audio API tidak didukung");

      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.context.destination);

      if (this.context.state === "suspended") await this.context.resume();
      return this.context;
    }

    async start() {
      const context = await this.ensureContext();
      if (this.playing) return true;

      if (!this.buffer) this.buffer = this.buildGamelanBuffer(context);

      const source = context.createBufferSource();
      source.buffer = this.buffer;
      source.loop = true;
      source.connect(this.master);

      const now = context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.exponentialRampToValueAtTime(this.volume, now + 1.8);

      source.start(now);
      this.source = source;
      this.playing = true;
      this.emit();
      return true;
    }

    pause() {
      if (!this.playing || !this.source || !this.context) return false;

      const now = this.context.currentTime;
      const source = this.source;
      const gain = this.master.gain;

      gain.cancelScheduledValues(now);
      gain.setValueAtTime(Math.max(0.0001, gain.value), now);
      gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      try {
        source.stop(now + 0.4);
      } catch (error) {
        source.disconnect();
      }

      window.setTimeout(() => {
        try {
          source.disconnect();
        } catch (error) {
          return;
        }
      }, 500);

      this.source = null;
      this.playing = false;
      this.emit();
      return false;
    }

    async toggle() {
      return this.playing ? this.pause() : this.start();
    }

    buildGamelanBuffer(context) {
      const sampleRate = 22050;
      const duration = 18;
      const sampleLength = Math.floor(sampleRate * duration);
      const buffer = context.createBuffer(2, sampleLength, sampleRate);
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);
      const twoPi = Math.PI * 2;
      const scale = [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0];

      const addTone = (time, frequency, amplitude, decay, pan, timbre, maxDuration) => {
        const start = Math.max(0, Math.floor(time * sampleRate));
        if (start >= sampleLength) return;

        const available = sampleLength - start;
        const totalSamples = Math.min(available, Math.floor(Math.min(maxDuration, 8) * sampleRate));
        const balance = (pan + 1) / 2;
        const leftGain = amplitude * (0.7 + (1 - balance) * 0.3);
        const rightGain = amplitude * (0.7 + balance * 0.3);

        for (let index = 0; index < totalSamples; index += 1) {
          const t = index / sampleRate;
          const attack = Math.min(1, t / 0.012);
          const envelope = attack * Math.exp(-decay * t);
          if (envelope < 0.00002) break;

          let sample = 0;

          if (timbre === "gong") {
            const wobble = 1 + Math.sin(twoPi * 0.6 * t) * 0.0018;
            sample =
              Math.sin(twoPi * frequency * wobble * t) * 0.54 +
              Math.sin(twoPi * frequency * 1.51 * t) * 0.22 +
              Math.sin(twoPi * frequency * 2.03 * t) * 0.12 +
              Math.sin(twoPi * frequency * 2.74 * t) * 0.07 +
              Math.sin(twoPi * frequency * 3.97 * t) * 0.035;
          } else if (timbre === "bonang") {
            sample =
              Math.sin(twoPi * frequency * t) * 0.58 +
              Math.sin(twoPi * frequency * 2.02 * t) * 0.25 +
              Math.sin(twoPi * frequency * 3.01 * t) * 0.12 +
              Math.sin(twoPi * frequency * 4.16 * t) * 0.06;
          } else {
            sample =
              Math.sin(twoPi * frequency * t) +
              Math.sin(twoPi * frequency * 2.01 * t) * 0.31 * Math.exp(-t * 1.6) +
              Math.sin(twoPi * frequency * 3.98 * t) * 0.14 * Math.exp(-t * 2.4) +
              Math.sin(twoPi * frequency * 5.41 * t) * 0.065;
          }

          const value = sample * envelope;
          left[start + index] += value * leftGain;
          right[start + index] += value * rightGain;
        }
      };

      addTone(0, 55, 0.42, 0.16, 0, "gong", 8);
      addTone(9, 55, 0.36, 0.17, 0, "gong", 8);
      addTone(0.05, 82.5, 0.2, 0.24, -0.2, "gong", 7);
      addTone(9.05, 82.5, 0.18, 0.24, 0.2, "gong", 7);
      addTone(4.5, 110, 0.16, 0.3, 0.1, "gong", 5);
      addTone(13.5, 110, 0.15, 0.3, -0.1, "gong", 5);

      const melody = [
        [0.55, 2, 0.15], [1.55, 3, 0.13], [2.55, 4, 0.12], [3.55, 3, 0.11],
        [4.55, 5, 0.12], [5.55, 4, 0.13], [6.55, 3, 0.14], [7.55, 2, 0.11],
        [8.55, 4, 0.15], [9.55, 5, 0.13], [10.55, 6, 0.12], [11.55, 5, 0.11],
        [12.55, 4, 0.13], [13.55, 3, 0.14], [14.55, 2, 0.11], [15.55, 3, 0.12],
        [16.55, 4, 0.1]
      ];

      melody.forEach((entry, index) => {
        const frequency = scale[entry[1]];
        const pan = index % 2 === 0 ? -0.22 : 0.22;
        addTone(entry[0], frequency, entry[2], 0.82, pan, "saron", 3.6);
        addTone(entry[0] + 0.01, frequency * 2, entry[2] * 0.2, 1.18, -pan, "bonang", 2.7);
      });

      const bonangPattern = [0.95, 2.05, 3.05, 4.05, 5.05, 6.05, 7.05, 8.05, 9.05, 10.05, 11.05, 12.05, 13.05, 14.05, 15.05, 16.05, 17.05];
      bonangPattern.forEach((time, index) => {
        const noteIndex = [3, 4, 5, 4, 3, 5, 6, 5, 4, 6, 5, 4, 3, 4, 5, 4, 2][index];
        addTone(time, scale[noteIndex] * 2, 0.055, 1.55, index % 2 ? 0.36 : -0.36, "bonang", 2.2);
      });

      const lowPattern = [1.6, 6.2, 10.6, 15.1];
      lowPattern.forEach((time, index) => {
        addTone(time, scale[index % 2 === 0 ? 0 : 1] / 2, 0.055, 0.35, index % 2 ? 0.15 : -0.15, "saron", 4.2);
      });

      let peak = 0;
      for (let index = 0; index < sampleLength; index += 1) {
        peak = Math.max(peak, Math.abs(left[index]), Math.abs(right[index]));
      }

      const normalizer = peak > 0 ? 0.72 / peak : 1;
      const fadeSamples = Math.floor(sampleRate * 0.035);
      const tailSamples = Math.floor(sampleRate * 0.14);

      for (let index = 0; index < sampleLength; index += 1) {
        let fade = normalizer;

        if (index < fadeSamples) fade *= index / fadeSamples;
        if (index > sampleLength - tailSamples) {
          fade *= (sampleLength - index) / tailSamples;
        }

        left[index] *= fade;
        right[index] *= fade;
      }

      return buffer;
    }
  }

  function initMusic() {
    const dock = qs("#musicDock");
    const toggle = qs("#musicToggle");
    const label = qs("#musicLabel");

    /* Musik khusus dari dashboard (Vercel Blob / URL audio) */
    if (window.__invitationMusicUrl) {
      const audio = new Audio(window.__invitationMusicUrl);
      audio.loop = true;
      audio.volume = Math.min(1, Math.max(0, CONFIG.musicVolume + 0.3));
      let busyFile = false;
      const syncFileUI = () => {
        const playing = !audio.paused;
        if (dock) dock.classList.toggle("is-playing", playing);
        if (toggle) {
          toggle.setAttribute("aria-pressed", String(playing));
          toggle.setAttribute("aria-label", playing ? "Jeda musik latar" : "Putar musik latar");
        }
        if (label) label.textContent = playing ? "Jeda musik" : "Putar musik";
      };
      audio.addEventListener("play", syncFileUI);
      audio.addEventListener("pause", syncFileUI);
      if (toggle) {
        toggle.addEventListener("click", async () => {
          if (busyFile) return;
          busyFile = true;
          toggle.disabled = true;
          try {
            if (audio.paused) await audio.play();
            else audio.pause();
          } catch (error) {
            showToast("Musik tidak dapat diputar pada browser ini.");
          } finally {
            busyFile = false;
            toggle.disabled = false;
            syncFileUI();
          }
        });
      }
      return {
        music: { playing: false },
        reveal() {
          if (dock) dock.classList.add("is-visible");
        },
        async play() {
          try {
            await audio.play();
            syncFileUI();
          } catch (error) {
            syncFileUI();
          }
        }
      };
    }

    const music = new JavaneseAmbience(CONFIG.musicVolume);
    let busy = false;

    const syncUI = (playing) => {
      if (!dock || !toggle) return;
      dock.classList.toggle("is-playing", playing);
      toggle.setAttribute("aria-pressed", String(playing));
      toggle.setAttribute("aria-label", playing ? "Jeda musik latar" : "Putar musik latar");
      if (label) label.textContent = playing ? "Jeda musik" : "Putar musik";
    };

    music.on(syncUI);

    if (toggle) {
      toggle.addEventListener("click", async () => {
        if (busy) return;
        busy = true;
        toggle.disabled = true;

        try {
          await music.toggle();
          syncUI(music.playing);
        } catch (error) {
          showToast("Musik tidak dapat diputar pada browser ini.");
        } finally {
          busy = false;
          toggle.disabled = false;
        }
      });
    }

    return {
      music,
      reveal() {
        if (dock) dock.classList.add("is-visible");
      },
      async play() {
        try {
          await music.start();
          syncUI(music.playing);
        } catch (error) {
          syncUI(false);
        }
      }
    };
  }

  function initGiftCopy() {
    /* Delegasi: kartu rekening bisa dirender dinamis dari API */
    document.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-copy]");
      if (!button) return;
      const value = button.getAttribute("data-copy") || "";
      if (!value) return;

      const copied = await copyText(value);
      if (copied) {
        const original = button.innerHTML;
        button.textContent = "Nomor tersalin";
        showToast("Nomor rekening berhasil disalin.");
        window.setTimeout(() => {
          button.innerHTML = original;
        }, 1700);
      } else {
        showToast("Gagal menyalin. Silakan salin nomor secara manual.");
      }
    });
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      return fallbackCopy(text);
    }

    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }

    textarea.remove();
    return copied;
  }

  function initRsvp() {
    const form = qs("#rsvpForm");
    const list = qs("#wishesList");
    const count = qs("#wishCount");
    if (!form || !list) return;

    const defaultWishes = [
      {
        id: "default-1",
        name: "Raden Mas Damar",
        attendance: "Hadir",
        guests: 2,
        message: "Matur nuwun ulemannya. Mugi-mugi dados kulawarga ingkang sakinah, mawaddah, warahmah.",
        createdAt: Date.now() - 1000 * 60 * 46
      },
      {
        id: "default-2",
        name: "Sekar Pembayun",
        attendance: "Hadir",
        guests: 1,
        message: "Selamat menempuh hidup baru, Bagas dan Ayu. Semoga cinta kalian selalu tumbuh dan menguat setiap hari.",
        createdAt: Date.now() - 1000 * 60 * 60 * 5
      },
      {
        id: "default-3",
        name: "Keluarga Wibowo",
        attendance: "Ragu",
        guests: 3,
        message: "Barakallahu lakuma wa baraka alaikuma wa jama'a bainakuma fi khair. Semoga hari besarnya berjalan lancar.",
        createdAt: Date.now() - 1000 * 60 * 60 * 26
      }
    ];

    let wishes = loadWishes();

    function loadWishes() {
      try {
        const stored = JSON.parse(window.localStorage.getItem(CONFIG.storageKey) || "null");
        if (Array.isArray(stored) && stored.length) {
          return stored.filter(isValidWish).slice(0, CONFIG.maxWishes);
        }
      } catch (error) {
        return defaultWishes.slice();
      }

      return defaultWishes.slice();
    }

    function isValidWish(wish) {
      return Boolean(
        wish &&
        typeof wish.name === "string" &&
        typeof wish.message === "string" &&
        typeof wish.attendance === "string" &&
        typeof wish.createdAt === "number"
      );
    }

    function persist() {
      try {
        window.localStorage.setItem(CONFIG.storageKey, JSON.stringify(wishes.slice(0, CONFIG.maxWishes)));
      } catch (error) {
        return;
      }
    }

    function formatRelativeTime(timestamp) {
      const difference = Math.max(0, Date.now() - timestamp);
      const minute = 60000;
      const hour = minute * 60;
      const day = hour * 24;

      if (difference < minute) return "Baru saja";
      if (difference < hour) return Math.floor(difference / minute) + " menit lalu";
      if (difference < day) return Math.floor(difference / hour) + " jam lalu";
      if (difference < day * 7) return Math.floor(difference / day) + " hari lalu";

      return new Date(timestamp).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    }

    function initial(name) {
      return (name || "?").trim().charAt(0).toUpperCase();
    }

    /* Pagination slide: 10 ucapan per halaman, maksimal 3 nomor tampil (jendela bergeser) */
    const PAGE_SIZE = 10;
    const PAGE_WINDOW = 3;
    let currentPage = 1;
    let windowStart = 1;

    function totalWishPages() {
      return Math.max(1, Math.ceil(wishes.length / PAGE_SIZE));
    }

    function scrollWishesToTop() {
      list.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }

    function renderPagination() {
      const nav = qs("#rsvpPagination");
      if (!nav) return;

      const total = totalWishPages();
      if (total <= 1) {
        nav.innerHTML = "";
        nav.hidden = true;
        return;
      }
      nav.hidden = false;

      /* Geser jendela nomor agar halaman aktif selalu terlihat */
      if (currentPage < windowStart) windowStart = currentPage;
      if (currentPage > windowStart + PAGE_WINDOW - 1) windowStart = currentPage - PAGE_WINDOW + 1;
      windowStart = Math.min(Math.max(1, windowStart), Math.max(1, total - PAGE_WINDOW + 1));
      const windowEnd = Math.min(total, windowStart + PAGE_WINDOW - 1);

      nav.innerHTML = "";

      const makeButton = (label, targetPage, options = {}) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "rsvp-page-btn" + (options.nav ? " rsvp-page-btn--nav" : "");
        button.textContent = label;
        button.setAttribute("aria-label", options.aria || label);
        if (options.active) {
          button.classList.add("is-active");
          button.setAttribute("aria-current", "page");
        }
        if (options.disabled) button.disabled = true;
        button.addEventListener("click", () => {
          if (options.disabled || targetPage === currentPage) return;
          currentPage = targetPage;
          renderWishes();
          scrollWishesToTop();
        });
        nav.appendChild(button);
      };

      makeButton("Previous", currentPage - 1, {
        nav: true,
        disabled: currentPage <= 1,
        aria: "Halaman sebelumnya"
      });

      for (let page = windowStart; page <= windowEnd; page += 1) {
        makeButton(String(page), page, {
          active: page === currentPage,
          aria: "Halaman " + page
        });
      }

      makeButton("Next", currentPage + 1, {
        nav: true,
        disabled: currentPage >= total,
        aria: "Halaman selanjutnya"
      });
    }

    function renderWishes(newId) {
      const total = totalWishPages();
      if (currentPage > total) currentPage = total;
      if (currentPage < 1) currentPage = 1;
      const startIndex = (currentPage - 1) * PAGE_SIZE;
      const pageItems = wishes.slice(startIndex, startIndex + PAGE_SIZE);

      list.innerHTML = "";

      pageItems.forEach((wish) => {
        const card = document.createElement("article");
        card.className = "wish-card" + (wish.id === newId ? " is-new" : "");

        const head = document.createElement("div");
        head.className = "wish-card__head";

        const avatar = document.createElement("span");
        avatar.className = "wish-avatar";
        avatar.textContent = initial(wish.name);
        avatar.setAttribute("aria-hidden", "true");

        const meta = document.createElement("div");
        meta.className = "wish-meta";

        const name = document.createElement("strong");
        name.textContent = wish.name;

        const time = document.createElement("span");
        time.textContent =
          formatRelativeTime(wish.createdAt) +
          (wish.attendance === "Hadir" && Number(wish.guests) > 0 ? " \u00B7 " + wish.guests + " orang" : "");

        meta.appendChild(name);
        meta.appendChild(time);

        const badge = document.createElement("span");
        badge.className = "wish-badge";
        badge.setAttribute("data-attendance", wish.attendance);
        badge.textContent = wish.attendance;

        const message = document.createElement("p");
        message.className = "wish-card__message";
        message.textContent = wish.message;

        head.appendChild(avatar);
        head.appendChild(meta);
        head.appendChild(badge);
        card.appendChild(head);
        card.appendChild(message);
        list.appendChild(card);
      });

      if (count) count.textContent = wishes.length + " ucapan";
      renderPagination();
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const nameInput = qs("#rsvpName");
      const messageInput = qs("#rsvpMessage");
      const guestsInput = qs("#rsvpGuests");
      const attendanceInput = qs('input[name="attendance"]:checked');
      const name = (nameInput.value || "").trim();
      const message = (messageInput.value || "").trim();
      const attendance = attendanceInput ? attendanceInput.value : "Hadir";
      const guestCount = attendance === "Hadir" ? Number(guestsInput.value) || 1 : 0;

      if (!name || !message) {
        showToast("Mohon lengkapi nama dan doa restu Anda.");
        (!name ? nameInput : messageInput).focus();
        return;
      }

      const newWish = {
        id: "wish-" + Date.now(),
        name: name.slice(0, 60),
        attendance,
        guests: guestCount,
        message: message.slice(0, 360),
        createdAt: Date.now()
      };

      /* Utamakan API (/api/rsvp); fallback localStorage bila API tak tersedia */
      let savedWish = newWish;
      try {
        const res = await fetch("/api/rsvp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            name: newWish.name,
            attendance: newWish.attendance,
            guests: newWish.guests,
            message: newWish.message
          })
        });
        if (!res.ok) throw new Error("rsvp post failed");
        savedWish = await res.json();
      } catch (error) {
        persist();
      }

      wishes.unshift(savedWish);
      wishes = wishes.slice(0, CONFIG.maxWishes);
      persist();
      currentPage = 1;
      windowStart = 1;
      renderWishes(savedWish.id);
      form.reset();

      if (nameInput) nameInput.value = "";

      showToast("Terima kasih, doa restu Anda telah tersimpan.");
      list.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    });

    renderWishes();

    /* Muat kotak masuk terbaru dari API bila tersedia */
    fetch("/api/rsvp", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("rsvp fetch failed"))))
      .then((data) => {
        if (Array.isArray(data)) {
          wishes = data.filter(isValidWish).slice(0, CONFIG.maxWishes);
          currentPage = 1;
          windowStart = 1;
          renderWishes();
        }
      })
      .catch(() => {});
  }

  function initLightbox() {
    const items = qsa("[data-lightbox]");
    const lightbox = qs("#lightbox");
    const image = qs("#lightboxImage");
    const caption = qs("#lightboxCaption");
    const closeButton = qs("#lightboxClose");
    const prevButton = qs("#lightboxPrev");
    const nextButton = qs("#lightboxNext");
    if (!items.length || !lightbox || !image || !caption) return;

    const photos = items.map((item) => {
      const picture = qs("img", item);
      return {
        src: picture ? picture.getAttribute("src") : "",
        alt: picture ? picture.getAttribute("alt") : "Foto pernikahan Bagas dan Ayu"
      };
    });

    let currentIndex = 0;
    let lastFocusedElement = null;

    function updateLightbox(index) {
      currentIndex = (index + photos.length) % photos.length;
      const photo = photos[currentIndex];
      image.src = photo.src;
      image.alt = photo.alt;
      caption.textContent = photo.alt + " \u00B7 " + (currentIndex + 1) + " / " + photos.length;
    }

    function openLightbox(index) {
      lastFocusedElement = document.activeElement;
      updateLightbox(index);
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.classList.add("is-lightbox-open");
      if (closeButton) closeButton.focus();
    }

    function closeLightbox() {
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.classList.remove("is-lightbox-open");
      if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
      }
    }

    items.forEach((item, index) => {
      item.addEventListener("click", () => openLightbox(index));
    });

    if (closeButton) closeButton.addEventListener("click", closeLightbox);
    if (prevButton) prevButton.addEventListener("click", () => updateLightbox(currentIndex - 1));
    if (nextButton) nextButton.addEventListener("click", () => updateLightbox(currentIndex + 1));

    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) closeLightbox();
    });

    document.addEventListener("keydown", (event) => {
      if (!lightbox.classList.contains("is-open")) return;

      if (event.key === "Escape") {
        closeLightbox();
      } else if (event.key === "ArrowLeft") {
        updateLightbox(currentIndex - 1);
      } else if (event.key === "ArrowRight") {
        updateLightbox(currentIndex + 1);
      }
    });
  }

  function preloadImages(urls) {
    return Promise.all(
      urls.map(
        (url) =>
          new Promise((resolve) => {
            const image = new Image();
            image.onload = resolve;
            image.onerror = resolve;
            image.src = url;
          })
      )
    );
  }

  function initOpeningScene(musicController) {
    const portal = qs("#portal");
    const scene = qs("#scene");
    const curtain = qs("#curtain");
    const curtainLoader = qs("#curtainLoader");
    const leftPanel = qs(".curtain-panel--left");
    const rightPanel = qs(".curtain-panel--right");
    const heroUi = qs("#heroUi");
    const openButton = qs("#openInvitation");
    const scrollCue = qs("#scrollCue");
    const portalFog = qs("#portalFog");
    const layerCandi = qs("#layerCandi");
    const treeMidLeft = qs("#treeMidLeft");
    const treeMidRight = qs("#treeMidRight");
    const gapuraLayer = qs("#gapuraLayer");
    const wayangLeft = qs("#wayangLeft");
    const wayangRight = qs("#wayangRight");
    const flowerLeft = qs("#flowerLeft");
    const flowerRight = qs("#flowerRight");
    const stageLayers = [gapuraLayer, wayangLeft, wayangRight, flowerLeft, flowerRight];

    if (!portal || !scene || !curtain || !heroUi || !openButton) return;

    const POST_OPEN_PROGRESS = 0.145;
    const SEGMENT_A = 0.145;
    const DEPTH_CANDI = 8;
    const DEPTH_TREE = -20;

    let scrollReady = false;
    let openedOnce = false;
    let portalTimeline = null;
    let autoScrollTween = null;

    const criticalImages = [
      "assets/images/candiprambanan.png",
      "assets/images/layerpohonkiri.png",
      "assets/images/layerpohonkanan.png",
      "assets/images/pohonhijaukiri.png",
      "assets/images/pohonhijaukanan.png",
      "assets/images/gapura.png",
      "assets/images/wayangkiri.png",
      "assets/images/wayangkanan.png",
      "assets/images/bungakiri.png",
      "assets/images/bungakanan.png"
    ];

    const revealStageLayers = () => {
      stageLayers.forEach((layer) => {
        if (!layer) return;
        layer.style.opacity = "1";
        layer.style.visibility = "visible";
      });
    };

    const startCurtain = () => {
      if (!hasGSAP) {
        curtain.style.display = "none";
        heroUi.style.opacity = "1";
        heroUi.style.transform = "none";
        scene.style.transform = "none";
        revealStageLayers();
        openButton.disabled = false;
        return;
      }

      const intro = window.gsap.timeline({
        defaults: { ease: "power3.out" },
        onComplete: () => {
          curtain.style.display = "none";
          openButton.disabled = false;
          buildPortalTimeline();
        }
      });

      if (curtainLoader) {
        intro.to(curtainLoader, { autoAlpha: 0, y: -10, duration: 0.35, ease: "power2.out" }, 0);
      }

      intro
        .fromTo(scene, { scale: 0.94 }, { scale: 1, duration: 1.45, ease: "power2.out" }, 0)
        .fromTo(
          gapuraLayer,
          { autoAlpha: 0, yPercent: 5 },
          { autoAlpha: 1, yPercent: 0, duration: 0.9, ease: "power2.out" },
          0.22
        )
        .fromTo(
          [wayangLeft, wayangRight],
          { autoAlpha: 0, yPercent: 6 },
          { autoAlpha: 1, yPercent: 0, duration: 0.85, stagger: 0.08, ease: "power2.out" },
          0.34
        )
        .fromTo(
          [flowerLeft, flowerRight],
          { autoAlpha: 0, yPercent: 8 },
          { autoAlpha: 1, yPercent: 0, duration: 0.9, stagger: 0.1, ease: "power2.out" },
          0.46
        )
        .fromTo(
          heroUi,
          { autoAlpha: 0, y: 26 },
          { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out" },
          0.62
        )
        .to(leftPanel, { xPercent: -106, duration: 1.4, ease: "power4.inOut" }, 0.06)
        .to(rightPanel, { xPercent: 106, duration: 1.4, ease: "power4.inOut" }, 0.06);
    };

    const boot = async () => {
      const minimumDelay = delay(140);
      await Promise.all([preloadImages(criticalImages), minimumDelay]);
      startCurtain();
    };

    const buildPortalTimeline = () => {
      if (!hasGSAP || portalTimeline) return;

      const A = SEGMENT_A;
      const rawReveal = (portal.offsetHeight - window.innerHeight) / portal.offsetHeight;
      const revealProgress = Number.isFinite(rawReveal)
        ? Math.min(0.96, Math.max(A + 0.02, rawReveal))
        : 0.74;

      portalTimeline = window.gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: portal,
          start: "top top",
          end: () => "+=" + portal.offsetHeight,
          scrub: 2,
          invalidateOnRefresh: true
        }
      });

      portalTimeline
        .fromTo(
          heroUi,
          { autoAlpha: 1, y: 0 },
          { autoAlpha: 0, y: -26, duration: A * 0.9, ease: "power2.in" },
          0
        )
        .fromTo(scene, { scale: 1 }, { scale: 1.08, duration: A, ease: "power2.inOut" }, 0)
        .fromTo(
          gapuraLayer,
          { autoAlpha: 1, scale: 1, yPercent: 0 },
          { autoAlpha: 0, scale: 1.18, yPercent: 14, duration: A * 0.857, ease: "power2.in" },
          A * 0.143
        )
        .fromTo(
          wayangLeft,
          { autoAlpha: 1, xPercent: 0, scale: 1 },
          { autoAlpha: 0, xPercent: -34, scale: 1.16, duration: A * 0.829, ease: "power2.in" },
          A * 0.171
        )
        .fromTo(
          wayangRight,
          { autoAlpha: 1, xPercent: 0, scale: 1 },
          { autoAlpha: 0, xPercent: 34, scale: 1.16, duration: A * 0.829, ease: "power2.in" },
          A * 0.171
        )
        .fromTo(
          flowerLeft,
          { autoAlpha: 1, xPercent: 0, yPercent: 0, scale: 1 },
          { autoAlpha: 0, xPercent: -30, yPercent: 12, scale: 1.14, duration: A * 0.8, ease: "power2.in" },
          A * 0.2
        )
        .fromTo(
          flowerRight,
          { autoAlpha: 1, xPercent: 0, yPercent: 0, scale: 1 },
          { autoAlpha: 0, xPercent: 30, yPercent: 12, scale: 1.14, duration: A * 0.8, ease: "power2.in" },
          A * 0.2
        );

      if (portalFog) {
        const fogStart = Math.max(A, revealProgress - 0.06);
        portalTimeline.fromTo(
          portalFog,
          { opacity: 0 },
          { opacity: 1, duration: Math.max(0.01, revealProgress - fogStart), ease: "none" },
          fogStart
        );
      }

      portalTimeline
        .fromTo(
          treeMidLeft,
          { yPercent: 0 },
          { yPercent: DEPTH_TREE, duration: 1 - A, ease: "none" },
          A
        )
        .fromTo(
          treeMidRight,
          { yPercent: 0 },
          { yPercent: DEPTH_TREE, duration: 1 - A, ease: "none" },
          A
        )
        .fromTo(
          layerCandi,
          { yPercent: 0 },
          { yPercent: DEPTH_CANDI, duration: 1 - A, ease: "none" },
          A
        );
    };

    const scrollToPostOpen = () => {
      const target = Math.round(portal.offsetHeight * POST_OPEN_PROGRESS);

      if (autoScrollTween) {
        autoScrollTween.kill();
        autoScrollTween = null;
      }

      if (!hasGSAP || reduceMotion) {
        window.scrollTo(0, target);
        return;
      }

      const proxy = { y: window.scrollY || 0 };
      autoScrollTween = window.gsap.to(proxy, {
        y: target,
        duration: 1.9,
        ease: "power2.inOut",
        overwrite: true,
        onUpdate: () => window.scrollTo(0, proxy.y),
        onComplete: () => {
          autoScrollTween = null;
        }
      });
    };

    const startScrollExperience = () => {
      if (scrollReady) return;
      scrollReady = true;

      document.documentElement.classList.remove("is-locked");

      if (!hasGSAP) return;

      window.requestAnimationFrame(() => {
        startContentAnimations();
        window.ScrollTrigger.refresh();
      });
    };

    const handleOpen = () => {
      if (openButton.disabled) return;

      openedOnce = true;
      musicController.reveal();
      musicController.play();

      if (scrollCue) {
        scrollCue.classList.remove("is-hidden");
        scrollCue.classList.add("is-visible");
      }

      startScrollExperience();
      scrollToPostOpen();
    };

    const cancelAutoScroll = () => {
      if (autoScrollTween) {
        autoScrollTween.kill();
        autoScrollTween = null;
      }
    };

    boot();

    openButton.addEventListener("click", handleOpen);

    ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) => {
      window.addEventListener(type, cancelAutoScroll, { passive: true });
    });

    window.addEventListener(
      "scroll",
      () => {
        if (!scrollCue || !openedOnce) return;

        const currentScroll = window.scrollY || window.pageYOffset || 0;

        if (currentScroll <= 4) {
          scrollCue.classList.remove("is-hidden");
          scrollCue.classList.add("is-visible");
        } else {
          scrollCue.classList.remove("is-visible");
          scrollCue.classList.add("is-hidden");
        }
      },
      { passive: true }
    );

    const refreshWhenReady = () => {
      if (hasGSAP && scrollReady) window.ScrollTrigger.refresh();
    };

    window.addEventListener("load", refreshWhenReady, { once: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refreshWhenReady).catch(() => {});
    }
  }

  function startContentAnimations() {
    if (!hasGSAP || contentAnimationsStarted) return;
    contentAnimationsStarted = true;

    const triggerRefresh = () => window.ScrollTrigger.refresh();

    qsa("[data-reveal]").forEach((element) => {
      window.gsap.fromTo(
        element,
        { y: reduceMotion ? 18 : 48, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          ease: "none",
          scrollTrigger: {
            trigger: element,
            start: "top 94%",
            end: "top 68%",
            scrub: 1.6,
            invalidateOnRefresh: true
          }
        }
      );
    });

    qsa(".portrait-frame img").forEach((image) => {
      window.gsap.fromTo(
        image,
        { yPercent: -2.5 },
        {
          yPercent: 2.5,
          ease: "none",
          scrollTrigger: {
            trigger: image,
            start: "top bottom",
            end: "bottom top",
            scrub: 1.6,
            invalidateOnRefresh: true
          }
        }
      );
    });

    qsa(".journey-media img").forEach((image) => {
      window.gsap.fromTo(
        image,
        { yPercent: -7 },
        {
          yPercent: 3,
          ease: "none",
          scrollTrigger: {
            trigger: image.closest(".journey-item"),
            start: "top bottom",
            end: "bottom top",
            scrub: 1.6,
            invalidateOnRefresh: true
          }
        }
      );
    });

    const journeyLine = qs("#journeyLine");
    if (journeyLine) {
      window.gsap.fromTo(
        journeyLine,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: qs(".journey"),
            start: "top 76%",
            end: "bottom 68%",
            scrub: 1.5,
            invalidateOnRefresh: true
          }
        }
      );
    }

    qsa(".gallery-item img").forEach((image, index) => {
      window.gsap.fromTo(
        image,
        { yPercent: index % 2 === 0 ? -1.5 : 1.5 },
        {
          yPercent: index % 2 === 0 ? 1.5 : -1.5,
          ease: "none",
          scrollTrigger: {
            trigger: image.closest(".gallery-item"),
            start: "top bottom",
            end: "bottom top",
            scrub: 1.6,
            invalidateOnRefresh: true
          }
        }
      );
    });

    qsa("img").forEach((image) => {
      if (image.complete) return;
      image.addEventListener("load", triggerRefresh, { once: true });
    });

    window.setTimeout(triggerRefresh, 150);
  }

  async function init() {
    initGuestName();
    await loadInvitationData().catch(() => null);
    initCountdown();
    initGiftCopy();
    initRsvp();
    initLightbox();

    if (hasGSAP) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      window.ScrollTrigger.config({ ignoreMobileResize: true });
    }

    const musicController = initMusic();
    initOpeningScene(musicController);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
