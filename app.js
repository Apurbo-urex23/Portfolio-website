(() => {
  "use strict";

  const DATA = window.PORTFOLIO_DATA;
  if (!DATA) return;

  const $ = (id) => document.getElementById(id);
  const reducedMotion = () => document.documentElement.classList.contains("calm");
  const supportsAnchor =
    typeof CSS !== "undefined" &&
    CSS.supports("anchor-name", "--a") &&
    CSS.supports("position-area", "top");

  /* ------------------------------------------------------------------------
     1. Hydrate Profile, Social Links, Marquee & Year
     ------------------------------------------------------------------------ */
  const { profile, marquee, skills, projects, achievements } = DATA;
  $("nav-brand").textContent = profile.brand;
  $("email-display").textContent = profile.email;
  $("fallback-addr").textContent = profile.email;
  $("footer-name").textContent = profile.fullName;
  $("footer-role").textContent = profile.role;
  $("year").textContent = String(new Date().getFullYear());

  const socialEl = $("social");
  profile.social.forEach((item) => {
    const a = document.createElement("a");
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = item.label;
    socialEl.append(a);
  });

  // Living Marquee (two identical groups for seamless 0 -> -50% infinite loop)
  const mqTrack = $("mq-track");
  if (mqTrack) {
    const makeGroup = () => {
      const group = document.createElement("div");
      group.className = "mq-group";
      // Repeat twice inside each group so even 4K viewports never see gaps
      [...marquee, ...marquee].forEach((text) => {
        const span = document.createElement("span");
        span.className = "mq-item";
        span.textContent = text;
        group.append(span);
      });
      return group;
    };
    mqTrack.append(makeGroup(), makeGroup());

    // Scroll-velocity & direction reaction via Web Animations API
    if (!reducedMotion()) {
      let lastY = window.scrollY;
      let targetRate = 1;
      let currentRate = 1;
      let rafId = 0;

      const tickRate = () => {
        const anim = mqTrack.getAnimations()[0];
        currentRate += (targetRate - currentRate) * 0.14;
        targetRate += (1 - targetRate) * 0.08;
        if (anim) {
          anim.playbackRate = Math.abs(currentRate) < 0.2 ? (currentRate < 0 ? -0.4 : 0.4) : currentRate;
        }
        if (Math.abs(currentRate - 1) > 0.015 || Math.abs(targetRate - 1) > 0.015) {
          rafId = requestAnimationFrame(tickRate);
        } else {
          if (anim) anim.playbackRate = 1;
          rafId = 0;
        }
      };

      window.addEventListener(
        "scroll",
        () => {
          const dy = window.scrollY - lastY;
          lastY = window.scrollY;
          if (Math.abs(dy) < 1) return;
          const boost = Math.min(Math.abs(dy) / 14, 2.2);
          targetRate = dy > 0 ? 1 + boost : -(1 + boost * 0.75);
          if (!rafId) rafId = requestAnimationFrame(tickRate);
        },
        { passive: true }
      );
    }
  }

  /* ------------------------------------------------------------------------
     2. Scroll Progress Fallback (when animation-timeline: scroll() absent)
     ------------------------------------------------------------------------ */
  if (!CSS.supports("animation-timeline", "scroll()")) {
    const updateScrollBar = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      document.documentElement.style.setProperty("--scroll-progress", ratio.toFixed(4));
    };
    updateScrollBar();
    window.addEventListener("scroll", updateScrollBar, { passive: true });
    window.addEventListener("resize", updateScrollBar, { passive: true });
  }

  /* ------------------------------------------------------------------------
     3. Sticky Nav, Mobile Menu & Active Section Tracking
     ------------------------------------------------------------------------ */
  const menuBtn = $("menu");
  const navLinks = $("links");

  const closeMenu = () => {
    navLinks.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
  };

  menuBtn.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });

  navLinks.addEventListener("click", (e) => {
    if (e.target.closest("a")) closeMenu();
  });

  document.addEventListener("click", (e) => {
    if (navLinks.classList.contains("open") && !e.target.closest("nav.site-nav")) {
      closeMenu();
    }
  });

  const navAnchors = [...navLinks.querySelectorAll("a[href^='#']")];
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = `#${entry.target.id}`;
        navAnchors.forEach((a) => {
          if (a.getAttribute("href") === id) a.setAttribute("aria-current", "location");
          else a.removeAttribute("aria-current");
        });
      });
    },
    { rootMargin: "-35% 0px -55% 0px" }
  );
  ["about", "education", "projects", "achievements", "contact"].forEach((id) => {
    const sec = $(id);
    if (sec) observer.observe(sec);
  });

  /* ------------------------------------------------------------------------
     4. Blueprint Inspection Mode & Contrast Theme Switcher
     ------------------------------------------------------------------------ */
  const blueprintBtn = $("blueprint-toggle");
  const themeBtn = $("theme-toggle");

  const setBlueprint = (active) => {
    document.documentElement.classList.toggle("blueprint", active);
    blueprintBtn.setAttribute("aria-pressed", String(active));
    localStorage.setItem("portfolio-blueprint", active ? "1" : "0");
  };

  const applyTheme = (theme, animate = false) => {
    const update = () => {
      if (theme === "light") {
        document.documentElement.setAttribute("data-theme", "light");
        themeBtn.textContent = "Dark";
        themeBtn.setAttribute("aria-pressed", "true");
      } else {
        document.documentElement.removeAttribute("data-theme");
        themeBtn.textContent = "Light";
        themeBtn.setAttribute("aria-pressed", "false");
      }
      localStorage.setItem("portfolio-theme", theme);
    };

    if (animate && document.startViewTransition && !reducedMotion()) {
      document.startViewTransition(update);
    } else {
      update();
    }
  };

  setBlueprint(localStorage.getItem("portfolio-blueprint") === "1");
  applyTheme(localStorage.getItem("portfolio-theme") || "dark", false);

  blueprintBtn.addEventListener("click", () => {
    setBlueprint(!document.documentElement.classList.contains("blueprint"));
  });

  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    applyTheme(next, true);
  });

  /* ------------------------------------------------------------------------
     5. Interactive Hero Layer (Smoothed Pointer & Gyroscope Parallax)
     ------------------------------------------------------------------------ */
  const heroHeader = $("top");
  if (heroHeader && !reducedMotion()) {
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let heroRaf = 0;

    const stepParallax = () => {
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      heroHeader.style.setProperty("--x", cx.toFixed(4));
      heroHeader.style.setProperty("--y", cy.toFixed(4));
      if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) {
        heroRaf = requestAnimationFrame(stepParallax);
      } else {
        heroRaf = 0;
      }
    };

    const queueTarget = (nx, ny) => {
      tx = Math.max(-0.5, Math.min(0.5, nx));
      ty = Math.max(-0.5, Math.min(0.5, ny));
      if (!heroRaf) heroRaf = requestAnimationFrame(stepParallax);
    };

    heroHeader.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const rect = heroHeader.getBoundingClientRect();
      queueTarget((e.clientX - rect.left) / rect.width - 0.5, (e.clientY - rect.top) / rect.height - 0.5);
    });

    heroHeader.addEventListener("pointerleave", () => queueTarget(0, 0));

    window.addEventListener("deviceorientation", (e) => {
      if (e.gamma === null || e.beta === null) return;
      queueTarget(e.gamma / 60, (e.beta - 40) / 60);
    });
  }

  /* ------------------------------------------------------------------------
     6. Interactive Skills + Anchor-Positioned Popover
     ------------------------------------------------------------------------ */
  const skillsList = $("skills-list");
  const skillPopover = $("skill-popover");
  const skillPopMeta = $("skill-pop-meta");
  const skillPopDetail = $("skill-pop-detail");
  let activeChip = null;
  document.body.append(skillPopover);

  const positionPopoverFallback = (trigger) => {
    if (supportsAnchor) return;
    const rect = trigger.getBoundingClientRect();
    const left = Math.min(
      Math.max(12, rect.left + rect.width / 2 - 135),
      window.innerWidth - 282
    );
    const top = Math.max(72, rect.top - skillPopover.offsetHeight - 10);
    skillPopover.style.left = `${left}px`;
    skillPopover.style.top = `${top}px`;
  };

  const showSkillPopover = (chip, skill) => {
    if (activeChip && activeChip !== chip) {
      activeChip.removeAttribute("data-anchored");
      activeChip.setAttribute("aria-expanded", "false");
    }
    activeChip = chip;
    chip.setAttribute("data-anchored", "true");
    chip.setAttribute("aria-expanded", "true");
    skillPopMeta.textContent = `${skill.label} · ${skill.meta}`;
    skillPopDetail.textContent = skill.detail;
    skillPopover.hidden = false;
    positionPopoverFallback(chip);
  };

  const hideSkillPopover = () => {
    if (activeChip) {
      activeChip.removeAttribute("data-anchored");
      activeChip.setAttribute("aria-expanded", "false");
      activeChip = null;
    }
    skillPopover.hidden = true;
  };

  // Follow the chip on scroll; close on screen resize or rotation
  window.addEventListener("scroll", () => {
    if (!supportsAnchor && activeChip) positionPopoverFallback(activeChip);
  }, { passive: true });
  window.addEventListener("resize", hideSkillPopover);

  let lastCategory = "";
  skills.forEach((skill) => {
    if (skill.category !== lastCategory) {
      lastCategory = skill.category;
      const heading = document.createElement("h3");
      heading.className = "skill-cat";
      heading.textContent = lastCategory;
      skillsList.append(heading);
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    const icon = document.createElement("span");
    icon.className = "chip-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = skill.icon;
    btn.append(icon, skill.label);
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("mouseenter", () => showSkillPopover(btn, skill));
    btn.addEventListener("focus", () => showSkillPopover(btn, skill));
    btn.addEventListener("click", () => showSkillPopover(btn, skill));
    skillsList.append(btn);
  });

  $("about").querySelector(".skills-panel").addEventListener("mouseleave", hideSkillPopover);
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".skills-panel")) hideSkillPopover();
  });

  /* ------------------------------------------------------------------------
     7. Project Filtering (View Transitions) + Tilt/Glare + Case Study Drawer
     ------------------------------------------------------------------------ */
  const filtersEl = $("filters");
  const cardsEl = $("cards");
  const modal = $("modal");
  let currentFilter = "All";
  let currentVisibleList = [...projects];
  let activeModalIndex = 0;

  const categories = ["All", ...new Set(projects.map((p) => p.type))];

  const renderModal = (index) => {
    activeModalIndex = (index + currentVisibleList.length) % currentVisibleList.length;
    const p = currentVisibleList[activeModalIndex];
    if (!p) return;

    $("modal-kicker").textContent = `${p.type} · ${p.status}`;
    const img = $("modal-img");
    img.src = p.image;
    img.alt = p.imageAlt;
    $("modal-title").textContent = p.name;
    $("modal-summary").textContent = p.more;
    $("modal-arch").textContent = p.architecture;

    const hl = $("modal-highlights");
    hl.innerHTML = "";
    p.highlights.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      hl.append(li);
    });

    const stackEl = $("modal-stack");
    stackEl.innerHTML = "";
    p.stack.forEach((tech) => {
      const tag = document.createElement("span");
      tag.className = "stack-tag";
      tag.textContent = tech;
      tag.style.cssText =
        "padding:4px 9px;border-radius:4px;background:var(--bg);border:1px solid var(--line);font:400 0.72rem var(--font-mono)";
      stackEl.append(tag);
    });

    const linksEl = $("modal-links");
    linksEl.innerHTML = "";
    p.links.forEach((lnk, idx) => {
      const a = document.createElement("a");
      a.className = idx === 0 ? "btn sun" : "btn";
      a.href = lnk.url;
      a.textContent = lnk.label;
      if (!lnk.url.startsWith("#")) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      } else {
        a.addEventListener("click", () => modal.close());
      }
      linksEl.append(a);
    });
  };

  const openCaseStudy = (projectId) => {
    const idx = currentVisibleList.findIndex((p) => p.id === projectId);
    renderModal(idx >= 0 ? idx : 0);
    if (!modal.open) modal.showModal();
  };

  $("modal-prev").addEventListener("click", () => renderModal(activeModalIndex - 1));
  $("modal-next").addEventListener("click", () => renderModal(activeModalIndex + 1));

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.close();
  });

  const renderCards = (type) => {
    currentFilter = type;
    currentVisibleList = projects.filter((p) => type === "All" || p.type === type);
    cardsEl.innerHTML = "";

    currentVisibleList.forEach((p) => {
      const article = document.createElement("article");
      article.className = "project";
      article.style.viewTransitionName = `project-${p.id}`;

      const art = document.createElement("div");
      art.className = "art";
      art.style.background = `linear-gradient(145deg, ${p.color}, color-mix(in oklch, ${p.color} 68%, #000))`;

      const typeBadge = document.createElement("span");
      typeBadge.className = "card-type-pill";
      typeBadge.textContent = p.type;

      const yearBadge = document.createElement("span");
      yearBadge.className = "card-year-pill";
      yearBadge.textContent = p.year;

      const img = document.createElement("img");
      img.src = p.image;
      img.alt = p.imageAlt;
      img.width = 640;
      img.height = 360;
      img.loading = "lazy";
      img.decoding = "async";

      art.append(typeBadge, img);

      const head = document.createElement("div");
      head.className = "project-head";
      const h3 = document.createElement("h3");
      h3.textContent = p.name;
      const status = document.createElement("span");
      status.className = "status-dot";
      status.textContent = p.status;
      head.append(h3, status);

      const body = document.createElement("div");
      body.className = "project-body";
      const desc = document.createElement("p");
      desc.textContent = p.short;
      const stackRow = document.createElement("div");
      stackRow.className = "stack-row";
      p.stack.forEach((tech) => {
        const s = document.createElement("span");
        s.className = "stack-tag";
        s.textContent = tech;
        stackRow.append(s);
      });
      body.append(desc, stackRow);

      const foot = document.createElement("div");
      foot.className = "project-foot";
      const detailsBtn = document.createElement("button");
      detailsBtn.type = "button";
      detailsBtn.textContent = "View details";
      detailsBtn.addEventListener("click", () => openCaseStudy(p.id));
      foot.append(detailsBtn);

      if (p.links[0]) {
        const quick = document.createElement("a");
        quick.className = "quick-ext";
        quick.href = p.links[0].url;
        quick.textContent = "↗";
        quick.setAttribute("aria-label", `${p.name} external link`);
        if (!p.links[0].url.startsWith("#")) {
          quick.target = "_blank";
          quick.rel = "noopener noreferrer";
        }
        foot.append(quick);
      }

      // Desktop subtle tilt & glare
      if (!reducedMotion() && matchMedia("(hover: hover) and (pointer: fine)").matches) {
        article.addEventListener("pointermove", (e) => {
          const r = article.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          article.style.setProperty("--rx", `${((0.5 - py) * 5).toFixed(2)}deg`);
          article.style.setProperty("--ry", `${((px - 0.5) * 6).toFixed(2)}deg`);
          article.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
          article.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
        });

        article.addEventListener("pointerleave", () => {
          article.style.setProperty("--rx", "0deg");
          article.style.setProperty("--ry", "0deg");
        });
      }

      article.append(art, head, body, foot);
      cardsEl.append(article);
    });

    [...filtersEl.children].forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.category === type));
    });
  };

  const applyFilter = (type) => {
    if (type === currentFilter) return;
    if (document.startViewTransition && !reducedMotion()) {
      document.startViewTransition(() => renderCards(type));
    } else {
      renderCards(type);
    }
  };

  categories.forEach((cat) => {
    const count = cat === "All" ? projects.length : projects.filter((p) => p.type === cat).length;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.category = cat;
    btn.setAttribute("aria-pressed", String(cat === "All"));
    btn.innerHTML = `${cat} <span class="count">${count}</span>`;
    btn.addEventListener("click", () => applyFilter(cat));
    filtersEl.append(btn);
  });

  renderCards("All");

  /* ------------------------------------------------------------------------
     8. Expandable Achievements Timeline
     ------------------------------------------------------------------------ */
  const timelineEl = $("timeline");
  achievements.forEach((item, idx) => {
    const li = document.createElement("li");
    li.className = "achievement-item";

    const panelId = `ach-panel-${item.id}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "achievement-trigger";
    btn.setAttribute("aria-expanded", String(idx === 0));
    btn.setAttribute("aria-controls", panelId);

    const left = document.createElement("div");
    left.innerHTML = `
      <div class="ach-meta">
        <small>${item.year}</small>
        <span class="ach-badge">${item.badge}</span>
      </div>
      <h3>${item.title}</h3>
      <p class="ach-sub">${item.issuer} — ${item.summary}</p>
    `;

    const icon = document.createElement("span");
    icon.className = "ach-toggle-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "+";

    btn.append(left, icon);

    const panel = document.createElement("div");
    panel.className = `achievement-panel${idx === 0 ? " is-open" : ""}`;
    panel.id = panelId;
    panel.innerHTML = `
      <div>
        <div class="ach-inner">
          <p>${item.details}</p>
          <div class="ach-foot">
            <div class="ach-tags">${item.skills.map((s) => `<span>${s}</span>`).join("")}</div>
            <a class="btn" href="${item.proofUrl}" target="_blank" rel="noopener noreferrer">${item.proofLabel} ↗</a>
          </div>
        </div>
      </div>
    `;

    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      panel.classList.toggle("is-open", open);
    });

    li.append(btn, panel);
    timelineEl.append(li);
  });

  if (!achievements.length) {
    const li = document.createElement("li");
    li.className = "achievement-item achievement-empty";
    li.textContent = "Achievements will be added here.";
    timelineEl.append(li);
  }

  /* ------------------------------------------------------------------------
     9. Contact Flow: Copy Email (Anchor Badge), Validation & Mailto Fallback
     ------------------------------------------------------------------------ */
  const copyBtn = $("copy");
  const copyFeedback = $("copy-feedback");
  let copyTimer = 0;

  const copyText = async (text, badgeMsg = "Copied!") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    copyFeedback.textContent = badgeMsg;
    copyFeedback.classList.add("is-visible");
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => copyFeedback.classList.remove("is-visible"), 2200);
  };

  copyBtn.addEventListener("click", () => {
    copyText(profile.email, `Copied ${profile.email}`);
    copyBtn.textContent = "Email copied ✓";
    setTimeout(() => (copyBtn.textContent = "Copy my email"), 2200);
  });

  const form = $("form");
  const nameInput = $("contact-name");
  const msgInput = $("contact-msg");
  const errName = $("err-name");
  const errMsg = $("err-msg");
  const fieldName = $("field-name");
  const fieldMsg = $("field-msg");
  const fallbackBox = $("mailto-fallback");
  const gmailLink = $("gmail-link");

  const validateField = (input, fieldEl, errEl, message) => {
    const val = input.value.trim();
    const min = Number(input.getAttribute("minlength")) || 1;
    const ok = val.length >= min;
    fieldEl.classList.toggle("is-invalid", !ok);
    errEl.textContent = ok ? "" : message;
    return ok;
  };

  nameInput.addEventListener("blur", () =>
    validateField(nameInput, fieldName, errName, "Please enter at least 2 characters.")
  );
  msgInput.addEventListener("blur", () =>
    validateField(msgInput, fieldMsg, errMsg, "Please enter a brief message (at least 10 characters).")
  );
  nameInput.addEventListener("input", () => {
    if (fieldName.classList.contains("is-invalid")) {
      validateField(nameInput, fieldName, errName, "Please enter at least 2 characters.");
    }
  });
  msgInput.addEventListener("input", () => {
    if (fieldMsg.classList.contains("is-invalid")) {
      validateField(msgInput, fieldMsg, errMsg, "Please enter a brief message (at least 10 characters).") ;
    }
  });

  const updateFallbackLinks = () => {
    const sender = nameInput.value.trim() || "Portfolio Visitor";
    const body = msgInput.value.trim() || "Hi Apurbo, I’d like to connect regarding a project.";
    const subject = `Hello from ${sender}`;
    gmailLink.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      profile.email
    )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  $("toggle-fallback").addEventListener("click", () => {
    updateFallbackLinks();
    fallbackBox.hidden = !fallbackBox.hidden;
  });

  $("copy-draft").addEventListener("click", () => {
    const sender = nameInput.value.trim() || "Portfolio Visitor";
    const body = msgInput.value.trim() || "(Write your message here)";
    copyText(`To: ${profile.email}\nSubject: Hello from ${sender}\n\n${body}`, "Draft copied!");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const okName = validateField(nameInput, fieldName, errName, "Please enter at least 2 characters.");
    const okMsg = validateField(msgInput, fieldMsg, errMsg, "Please enter a brief message (at least 10 characters).");
    if (!okName || !okMsg) {
      (okName ? msgInput : nameInput).focus();
      return;
    }

    updateFallbackLinks();
    fallbackBox.hidden = false;

    const subject = `Hello from ${nameInput.value.trim()}`;
    const body = msgInput.value.trim();
    location.href = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });

  /* ------------------------------------------------------------------------
     10. Quick-Jump Command Palette (Ctrl/Cmd+K or /)
     ------------------------------------------------------------------------ */
  const palette = $("palette");
  const paletteInput = $("palette-input");
  const paletteList = $("palette-list");
  let paletteIndex = 0;

  const commands = [
    { label: "Jump to Hero / Top", kind: "Section", run: () => location.hash = "#top" },
    { label: "Jump to About & Skills", kind: "Section", run: () => location.hash = "#about" },
    ...DATA.site.extras.map((x) => ({ label: `Jump to ${x.title}`, kind: "Section", run: () => (location.hash = `#${x.id}`) })),
    { label: "Jump to Projects", kind: "Section", run: () => location.hash = "#projects" },
    { label: "Jump to Achievements", kind: "Section", run: () => location.hash = "#achievements" },
    { label: "Jump to Contact", kind: "Section", run: () => location.hash = "#contact" },
    ...categories.map((cat) => ({
      label: `Filter Projects: ${cat}`,
      kind: "Filter",
      run: () => {
        applyFilter(cat);
        location.hash = "#projects";
      }
    })),
    ...projects.map((p) => ({
      label: `Open Case Study: ${p.name}`,
      kind: p.type,
      run: () => {
        applyFilter("All");
        openCaseStudy(p.id);
      }
    })),
    {
      label: "Copy Email Address",
      kind: "Action",
      run: () => {
        location.hash = "#contact";
        copyText(profile.email, `Copied ${profile.email}`);
      }
    },
    {
      label: "Toggle Blueprint Grid Mode",
      kind: "View",
      run: () => setBlueprint(!document.documentElement.classList.contains("blueprint"))
    },
    {
      label: "Switch Dark / Light Contrast",
      kind: "Theme",
      run: () => {
        const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
        applyTheme(next, true);
      }
    }
  ];

  const renderCommands = (query = "") => {
    const q = query.trim().toLowerCase();
    const filtered = commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.kind.toLowerCase().includes(q)
    );
    paletteIndex = 0;
    paletteList.innerHTML = "";

    filtered.forEach((cmd, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === 0));
      btn.innerHTML = `<span>${cmd.label}</span><span class="p-kind">${cmd.kind}</span>`;
      btn.addEventListener("click", () => {
        palette.close();
        cmd.run();
      });
      paletteList.append(btn);
    });

    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.textContent = "No matching commands.";
      empty.style.cssText = "padding:14px;color:var(--mute);font-size:0.88rem";
      paletteList.append(empty);
    }
  };

  const openPalette = () => {
    renderCommands("");
    paletteInput.value = "";
    palette.showModal();
    paletteInput.focus();
  };

  $("cmd-trigger").addEventListener("click", openPalette);

  paletteInput.addEventListener("input", (e) => renderCommands(e.target.value));
  paletteInput.addEventListener("keydown", (e) => {
    const items = [...paletteList.querySelectorAll(".palette-item")];
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[paletteIndex]?.setAttribute("aria-selected", "false");
      paletteIndex = (paletteIndex + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[paletteIndex].setAttribute("aria-selected", "true");
      items[paletteIndex].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[paletteIndex]?.click();
    }
  });

  palette.addEventListener("click", (e) => {
    if (e.target === palette) palette.close();
  });

  document.addEventListener("keydown", (e) => {
    const inEditable = e.target.closest("input, textarea, select, [contenteditable='true']");
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (palette.open) palette.close();
      else openPalette();
    } else if (e.key === "/" && !inEditable && !modal.open && !palette.open) {
      e.preventDefault();
      openPalette();
    } else if (e.key.toLowerCase() === "b" && !inEditable && !modal.open && !palette.open) {
      setBlueprint(!document.documentElement.classList.contains("blueprint"));
    } else if (e.key === "Escape") {
      closeMenu();
      hideSkillPopover();
    }
  });
})();
