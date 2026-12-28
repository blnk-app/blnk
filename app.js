// Сайт BLNK: только удобства поверх готового HTML. Без скрипта страница целиком
// работает и читается поисковиками; скрипт лишь уточняет ссылки и подсказывает язык.
//
// 1. На Windows на ARM главной становится кнопка установщика для ARM.
// 2. Если язык браузера есть среди версий сайта, а открыта другая, — плашка со ссылкой.
//    Сами не перебрасываем: так советует Google, и человек мог выбрать язык нарочно.

async function preferArm() {
  try {
    const hints = await navigator.userAgentData?.getHighEntropyValues(["architecture"]);
    if (hints?.platform !== "Windows" || hints.architecture !== "arm") return;
    for (const group of document.querySelectorAll(".downloads")) {
      const main = group.querySelector("[data-asset='_x64-setup.exe']");
      const arm = group.querySelector("[data-asset='_arm64-setup.exe']");
      if (!main || !arm) continue;
      [main.dataset.asset, arm.dataset.asset] = [arm.dataset.asset, main.dataset.asset];
      [main.href, arm.href] = [arm.href, main.href];
      // Главная кнопка теперь ставит версию для ARM, а запасная ссылка — для x64.
      arm.textContent = "Windows x64";
    }
  } catch {
    // Браузер без подсказок об устройстве — оставляем x64.
  }
}

function suggestLanguage() {
  const banner = document.querySelector(".lang-banner");
  if (!banner) return;
  try {
    if (localStorage.getItem("lang-banner") === "closed") return;
  } catch {
    // Без хранилища плашка просто покажется снова.
  }
  const current = document.documentElement.lang;
  const versions = new Map(
    [...document.querySelectorAll("link[rel=alternate][hreflang]")]
      .filter((link) => link.hreflang !== "x-default")
      .map((link) => [link.hreflang, link.href]),
  );
  const noRu = document.documentElement.classList.contains("no-ru");
  const wanted = (navigator.languages || [navigator.language || ""])
    .map((lang) => lang.slice(0, 2).toLowerCase())
    .find((lang) => versions.has(lang) && !(noRu && lang === "ru"));
  if (!wanted || wanted === current) return;
  const local = document.querySelector(`.lang-menu a[hreflang="${wanted}"]`);
  const text = { ru: "Эта страница есть на русском", uk: "Ця сторінка є українською", en: "This page is also available in English" }[wanted];
  const link = document.createElement("a");
  link.href = local ? local.getAttribute("href") : versions.get(wanted);
  link.hreflang = wanted;
  link.lang = wanted;
  link.textContent = `${text} →`;
  const close = document.createElement("button");
  close.type = "button";
  close.setAttribute("aria-label", "Close");
  close.textContent = "×";
  close.addEventListener("click", () => {
    banner.hidden = true;
    try {
      localStorage.setItem("lang-banner", "closed");
    } catch {
      // Не запомнится — не страшно.
    }
  });
  banner.append(link, close);
  banner.hidden = false;
}

// 3. Бургер на телефоне: меню на весь экран, Esc и нажатие на ссылку закрывают его.
function menu() {
  const button = document.querySelector(".menu-toggle");
  const header = button?.closest("header");
  if (!button || !header) return;
  button.hidden = false;
  const set = (open) => {
    header.classList.toggle("menu-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? button.dataset.close : button.dataset.open);
    // Прокрутку держим на <html>, а не на <body>: у <html> стоит overflow-x: clip, и
    // overflow: hidden на <body> делает его своим контейнером прокрутки — липкая шапка
    // тогда уезжает вверх, а над меню видна страница.
    document.documentElement.style.overflow = open ? "hidden" : "";
  };
  button.addEventListener("click", () => set(button.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && header.classList.contains("menu-open")) {
      set(false);
      button.focus();
    }
  });
  header.querySelectorAll("nav.links a").forEach((link) => link.addEventListener("click", () => set(false)));
  matchMedia("(min-width: 761px)").addEventListener("change", (query) => query.matches && set(false));
}

// 4. На телефоне установщик не запустить: кнопка отправляет ссылку себе (меню «Поделиться»),
//    а где его нет — копирует ссылку в буфер.
function share() {
  for (const button of document.querySelectorAll(".share")) {
    if (!document.documentElement.classList.contains("phone")) continue;
    button.hidden = false;
    const label = button.querySelector("span");
    const initial = label.textContent;
    button.addEventListener("click", async () => {
      const { url, text } = button.dataset;
      try {
        if (navigator.share) {
          await navigator.share({ title: "BLNK", text, url });
          return;
        }
        await navigator.clipboard.writeText(url);
        label.textContent = button.dataset.done;
        setTimeout(() => (label.textContent = initial), 2500);
      } catch {
        // Отменили меню «Поделиться» или нет доступа к буферу — ничего не делаем.
      }
    });
  }
}

// 5. Тема: глаз открыт в светлой, закрыт в тёмной. Нажатие меняет тему с морганием:
//    в тёмную веки закрываются, в светлую — открываются. Выбор запоминается.
function theme() {
  const root = document.documentElement;
  const buttons = document.querySelectorAll(".theme-toggle");
  if (!buttons.length) return;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const current = () => root.dataset.theme || (system.matches ? "dark" : "light");
  const show = () => {
    const dark = current() === "dark" && !narrow.matches;
    root.classList.toggle("dark", dark);
    for (const button of buttons) {
      button.setAttribute("aria-label", dark ? button.dataset.light : button.dataset.dark);
    }
  };
  // Цвет полос браузера: Safari красит им строку состояния и панель внизу. Меняем его
  // в начале моргания, чтобы собственная анимация Safari шла одновременно с нашей.
  // На телефоне сайт всегда светлый, поэтому и полосы там всегда белые.
  const narrow = matchMedia("(max-width: 760px)");
  const paintBars = (next) => {
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.content = next === "dark" && !narrow.matches ? "#0b0b0c" : "#ffffff";
    }
  };
  const apply = (next) => {
    paintBars(next);
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Не запомнится — при следующем визите тема снова будет по системе.
    }
    show();
  };
  // Быстрое моргание: экран на 0,11 с уходит в черноту, тема меняется, за 0,2 с светлеет.
  // Глаз на значке тоже моргает. Анимируется только прозрачность одного слоя.
  let busy = false;
  const blink = async (next, button) => {
    busy = true;
    paintBars(next);
    const veil = document.createElement("div");
    veil.className = "blink";
    document.body.append(veil);
    button.classList.add("blinking");
    try {
      await veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, easing: "ease-in", fill: "forwards" }).finished;
      apply(next);
      button.classList.remove("blinking");
      await veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-out", fill: "forwards" }).finished;
    } finally {
      veil.remove();
      button.classList.remove("blinking");
      busy = false;
    }
  };
  // iPhone и iPad (в том числе iPadOS, который называет себя Mac): там Safari красит полосы
  // своей плавной анимацией, поэтому вместо моргания цвета страницы перетекают с той же скоростью.
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const fade = (next, button) => {
    busy = true;
    button.classList.add("blinking");
    root.classList.add("theme-fade");
    requestAnimationFrame(() => {
      apply(next);
      setTimeout(() => button.classList.remove("blinking"), 180);
      setTimeout(() => {
        root.classList.remove("theme-fade");
        busy = false;
      }, 450);
    });
  };
  for (const button of buttons) {
    button.hidden = false;
    button.addEventListener("click", () => {
      if (busy) return;
      const next = current() === "dark" ? "light" : "dark";
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still || !Element.prototype.animate) {
        apply(next);
        return;
      }
      if (ios) {
        fade(next, button);
        return;
      }
      blink(next, button);
    });
  }
  // Сменили тему в системе, а сами на сайте не выбирали — просто следуем, без моргания.
  system.addEventListener("change", show);
  narrow.addEventListener("change", () => {
    show();
    paintBars(current());
  });
  show();
}

// 6. Прокрутка: линия под липкой шапкой и кнопка «наверх» дальше первого экрана.
function scrolling() {
  const root = document.documentElement;
  const top = document.querySelector(".to-top");
  const header = document.querySelector("header");
  let queued = false;
  const update = () => {
    queued = false;
    root.classList.toggle("scrolled", scrollY > 8);
    // Шапка прилипла к верху: её фон тянется вверх и закрывает полоску под строкой
    // состояния (Safari на iPhone показывает там прокручиваемую страницу).
    root.classList.toggle("stuck", scrollY > 0 && Boolean(header) && header.getBoundingClientRect().top <= 0.5);
    root.classList.toggle("show-top", scrollY > innerHeight);
  };
  addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();
  top?.addEventListener("click", (event) => {
    event.preventDefault();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    // С клавиатуры фокус переходит наверх, а не остаётся внизу страницы.
    document.querySelector(".brand")?.focus({ preventScroll: true });
  });
}

// 7. Список языков закрывается кликом мимо него и клавишей Esc.
function languages() {
  const menus = document.querySelectorAll(".lang-menu");
  document.addEventListener("click", (event) => {
    for (const menu of menus) if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const menu of menus) {
      if (menu.open) {
        menu.open = false;
        menu.querySelector("summary").focus();
      }
    }
  });
}

// Векторные сцены анимируются только на экране — не тратят процессор зря.
function scenes() {
  const all = document.querySelectorAll("[data-anim]");
  if (!("IntersectionObserver" in window)) return all.forEach((el) => el.classList.remove("idle"));
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.classList.toggle("idle", !entry.isIntersecting);
  });
  all.forEach((el) => seen.observe(el));
}

// «Размытие»: ползунок «до / после» и выбор способа.
function compare() {
  for (const box of document.querySelectorAll(".cmp")) {
    const stage = box.querySelector(".cmp-stage");
    const range = box.querySelector(".cmp-range");
    range.addEventListener("input", () => stage.style.setProperty("--p", range.value + "%"));
    const tabs = box.querySelectorAll(".cmp-tabs button");
    tabs.forEach((tab) =>
      tab.addEventListener("click", () => {
        box.dataset.mode = tab.dataset.mode;
        tabs.forEach((t) => t.setAttribute("aria-checked", String(t === tab)));
      })
    );
  }
}

// Выбранный язык — в cookie lang на год: с ним Cloudflare не переводит с корня по стране.
function rememberLanguage() {
  document.addEventListener("click", (event) => {
    const link = event.target.closest(".lang-menu a[hreflang], .lang-banner a[hreflang]");
    if (link) document.cookie = `lang=${link.hreflang}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  });
}

// Плашка бета-программы: закрыли — больше не показываем.
function betaBar() {
  const bar = document.querySelector(".beta-bar");
  bar?.querySelector(".beta-bar-close").addEventListener("click", () => {
    document.documentElement.classList.add("no-beta-bar");
    try {
      localStorage.setItem("beta-bar", "closed");
    } catch {}
  });
}

// Форма заявки в бету: почта и ответ Turnstile уходят в Worker (worker/ рядом с сайтом).
function betaForm() {
  const form = document.querySelector(".beta-form");
  if (!form) return;
  const status = form.querySelector(".beta-status");
  const say = (key, ok) => {
    status.textContent = form.dataset[key];
    status.classList.toggle("ok", Boolean(ok));
  };
  // Пришли по ссылке из письма: сообщение сразу под заголовком, а не внизу у формы.
  const confirmed = new URLSearchParams(location.search).get("confirmed");
  if (confirmed) {
    const ok = confirmed === "1";
    const notice = document.createElement("p");
    notice.className = "beta-notice" + (ok ? " ok" : "");
    notice.setAttribute("role", "status");
    notice.textContent = form.dataset[ok ? "confirmed" : "confirmBad"];
    (document.querySelector(".lead") || form).after(notice);
    if (ok) {
      form.classList.add("done");
      say("confirmed", true);
    }
    history.replaceState(null, "", location.pathname);
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = form.email.value.trim();
    if (!form.email.checkValidity() || !form.consent.checked) return say("errEmail");
    const token = form.querySelector('[name="cf-turnstile-response"]')?.value || "";
    if (!token) return say("errCaptcha");
    const button = form.querySelector("button");
    button.disabled = true;
    say("sending");
    try {
      const res = await fetch(form.dataset.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, lang: form.dataset.siteLang, token }),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.ok) {
        form.classList.add("done");
        return say("ok", true);
      }
      say({ email: "errEmail", captcha: "errCaptcha", rate: "errRate" }[out.error] || "errNet");
    } catch {
      say("errNet");
    }
    button.disabled = false;
    window.turnstile?.reset();
  });
}

// Ролик: до нажатия на странице только наша обложка, плеер YouTube загружается по клику.
function videos() {
  const lang = document.documentElement.lang;
  let stop = () => {};
  for (const link of document.querySelectorAll("a[data-video]")) {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const query = new URLSearchParams({ autoplay: "1", playsinline: "1", rel: "0", hl: lang });
      // Голос английский: в русской и украинской версиях сразу включаем субтитры.
      if (lang !== "en") {
        query.set("cc_load_policy", "1");
        query.set("cc_lang_pref", lang);
      }
      const frame = document.createElement("iframe");
      frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?${query}`;
      frame.title = link.getAttribute("aria-label");
      frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
      frame.allowFullscreen = true;
      // Без адреса сайта YouTube не показывает ролик (ошибка 153).
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      // Играет только один ролик: у прежнего возвращаем обложку.
      stop();
      link.replaceWith(frame);
      stop = () => frame.replaceWith(link);
      frame.focus();
    });
  }
}

suggestLanguage();
videos();
preferArm();
menu();
share();
theme();
scrolling();
languages();
scenes();
compare();
betaBar();
rememberLanguage();
betaForm();
