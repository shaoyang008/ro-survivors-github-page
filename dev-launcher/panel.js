;(() => {
  if (typeof Zi !== "function" || !document.body || typeof globalThis.__mochiDevExit !== "function") {
    throw new Error("Dev launcher bridge unavailable");
  }

  let character = null;
  let ownedWorld = null;
  let busy = false;
  let combat = null;
  let panelOpen = false;
  let activeTab = "skills";
  const drafts = new Map();
  drafts.set("mochi-dev-tab", "skills");
  const maxSpawn = 20;
  const maxTracked = 100;
  const maxRunLevel = 200;
  const pausedStyles = document.createElement("style");
  pausedStyles.id = "mochi-dev-pause-styles";
  pausedStyles.textContent = `
    #mochi-dev-panel {
      top:clamp(72px,14vh,112px) !important; bottom:auto !important;
      width:min(420px,calc(100vw - 28px)) !important;
      height:min(720px,calc(100vh - clamp(90px,17vh,140px))) !important;
      overflow:hidden !important; padding:0 !important; border:1px solid #4f5f78 !important;
      background:linear-gradient(150deg,#172334,#101721 74%) !important; border-radius:14px !important;
      color:#e9eef6 !important; font:13px/1.35 system-ui,sans-serif !important;
      box-shadow:0 18px 55px #000b !important;
      display:flex !important; flex-direction:column !important;
    }
    #mochi-dev-panel[hidden] { display:none !important; }
    #mochi-dev-panel button,#mochi-dev-panel input,#mochi-dev-panel select {
      box-sizing:border-box; border:1px solid #46566e; border-radius:6px; background:#182536;
      color:#ecf2fa; font:inherit;
    }
    #mochi-dev-panel button { min-height:30px; padding:5px 9px; cursor:pointer; }
    #mochi-dev-panel button:hover:not(:disabled) { background:#233650; border-color:#6382a8; }
    #mochi-dev-panel button:disabled { opacity:.42; cursor:not-allowed; }
    #mochi-dev-panel input,#mochi-dev-panel select { width:100%; min-height:32px; padding:5px 8px; }
    #mochi-dev-head { display:flex; align-items:center; gap:8px; padding:11px 12px; border-bottom:1px solid #2d3c50; background:#111b28d9; }
    #mochi-dev-head strong { font-size:12px; letter-spacing:.11em; color:#f0c66f; flex:1; }
    #mochi-dev-message { margin:0; padding:7px 12px; min-height:18px; color:#a9c9ef; background:#0c1420; }
    #mochi-dev-message:empty { display:none; }
    #mochi-dev-tabs { display:grid; grid-template-columns:repeat(3,1fr); gap:4px; padding:8px; background:#121c29; }
    #mochi-dev-tabs button { border-color:transparent; background:transparent; color:#92a5bd; }
    #mochi-dev-tabs button.active { color:#fff; background:#29435e; border-color:#47749b; }
    #mochi-dev-content { flex:1 1 auto; min-height:0; overflow:auto; padding:10px; scrollbar-width:thin; }
    .mochi-dev-card { padding:10px; margin-bottom:9px; border:1px solid #2f4055; border-radius:10px; background:#142030; box-shadow:inset 0 1px #ffffff08; }
    .mochi-dev-card h3 { margin:0 0 8px; font-size:13px; color:#b9cbe0; letter-spacing:.03em; }
    .mochi-dev-grid { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:7px 10px; }
    .mochi-dev-full { grid-column:1/-1; }
    .mochi-dev-row { display:flex; align-items:center; gap:7px; min-width:0; }
    #mochi-dev-content .mochi-dev-row:has(.mochi-dev-toggle) { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); }
    .mochi-dev-grow { flex:1; min-width:0; }
    .mochi-dev-step { display:grid; grid-template-columns:30px minmax(54px,auto) 30px; align-items:center; gap:4px; }
    .mochi-dev-step input { text-align:center; }
    .mochi-dev-muted { color:#8fa2b8; font-size:12px; }
    .mochi-dev-skill-head { display:grid; grid-template-columns:38px minmax(0,1fr); gap:9px; align-items:center; }
    .mochi-dev-skill-head img { width:38px; height:38px; image-rendering:auto; }
    .mochi-dev-skill-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:650; }
    .mochi-dev-slots { display:grid; grid-template-columns:repeat(var(--dev-slots,4),minmax(0,1fr)); gap:7px; }
    .mochi-dev-slot { position:relative; aspect-ratio:1; min-height:0 !important; padding:4px !important; overflow:hidden; }
    .mochi-dev-slot.selected { border-color:#f0c66f; box-shadow:0 0 0 2px #f0c66f33; }
    .mochi-dev-slot.basic { border-color:#759ac0; }
    .mochi-dev-slot.empty { border-style:dashed; color:#8195ad; font-size:23px; }
    .mochi-dev-slot img { width:100%; height:100%; object-fit:contain; }
    .mochi-dev-slot .slot-level { position:absolute; right:3px; bottom:2px; padding:0 3px; border-radius:4px; background:#07111ddd; color:#fff; font-size:11px; }
    .mochi-dev-slot .slot-pause { position:absolute; left:4px; top:4px; width:10px; height:14px; background:linear-gradient(#f4cf7e,#f4cf7e) left / 3px 100% no-repeat,linear-gradient(#f4cf7e,#f4cf7e) right / 3px 100% no-repeat; filter:drop-shadow(0 1px 2px #000); }
    .mochi-dev-deity-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px; align-items:center; }
    .mochi-dev-deity-actions { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px; }
    .mochi-dev-icon-action { min-height:40px !important; font-size:19px !important; }
    .mochi-dev-badge { padding:2px 6px; border-radius:999px; background:#283d55; color:#bcd8f3; font-size:11px; white-space:nowrap; }
    .mochi-dev-toggle { position:relative; display:inline-flex; align-items:center; justify-content:flex-start; gap:7px; min-width:0; min-height:32px; }
    .mochi-dev-toggle input { width:18px; height:18px; min-height:18px; flex:0 0 18px; accent-color:#65b8d5; }
    .mochi-dev-monster-controls { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); align-items:center; }
    .mochi-dev-search { margin-bottom:6px; }
    .mochi-dev-icon-select { position:relative; }
    .mochi-dev-icon-trigger { display:flex !important; align-items:center; gap:7px; width:100%; text-align:left; }
    .mochi-dev-icon-trigger img { width:26px; height:26px; object-fit:contain; }
    .mochi-dev-icon-trigger span { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .mochi-dev-icon-options { position:absolute; z-index:20; left:0; right:0; max-height:260px; overflow:auto; margin-top:4px; padding:4px; border:1px solid #46566e; border-radius:6px; background:#182536; box-shadow:0 10px 28px #000b; }
    .mochi-dev-icon-options[hidden] { display:none; }
    .mochi-dev-icon-option { display:flex !important; align-items:center; gap:7px; width:100%; text-align:left; border-color:transparent !important; background:transparent !important; }
    .mochi-dev-icon-option:hover:not(:disabled) { background:#233650 !important; }
    .mochi-dev-icon-option img { width:26px; height:26px; object-fit:contain; }
    .mochi-dev-icon-option span { min-width:0; overflow-wrap:anywhere; }
    .mochi-dev-disabled-note { color:#d4aa79; font-size:11px; }
    #skillbar [data-skill].mochi-dev-paused { filter: grayscale(1); opacity: .55; }
    #skillbar [data-skill].mochi-dev-paused::after {
      content: ""; position: absolute; inset: 0;
      background: linear-gradient(#fff,#fff) calc(50% - 4px) center / 4px 20px no-repeat,
        linear-gradient(#fff,#fff) calc(50% + 4px) center / 4px 20px no-repeat, rgba(10, 14, 24, .62);
    }
    #skillbar [data-skill].mochi-dev-pausable { cursor: pointer; }
  `;
  document.head.append(pausedStyles);
  const panel = document.createElement("section");
  panel.id = "mochi-dev-panel";
  panel.setAttribute("aria-label", "開發模式");
  panel.style.cssText = "position:fixed;left:12px;z-index:2147483647";
  const status = document.createElement("strong");
  status.id = "mochi-dev-status";
  status.textContent = "開發模式 · 獨立測試";
  const exit = document.createElement("button");
  exit.type = "button";
  exit.id = "mochi-dev-exit";
  exit.textContent = "退出";
  exit.style.marginLeft = "10px";
  exit.addEventListener("click", () => {
    exit.disabled = true;
    status.textContent = "開發模式 · 正在退出";
    void globalThis.__mochiDevExit();
  });
  const closePanel = document.createElement("button");
  closePanel.type = "button";
  closePanel.id = "mochi-dev-close";
  closePanel.textContent = "×";
  closePanel.setAttribute("aria-label", "關閉開發面板");
  closePanel.style.cssText = "float:right;margin-left:10px;cursor:pointer";
  const message = document.createElement("p");
  message.id = "mochi-dev-message";
  message.setAttribute("role", "status");
  const content = document.createElement("div");
  closePanel.addEventListener("click", () => {
    panelOpen = false;
    panel.hidden = true;
    hudToggle.setAttribute("aria-expanded", "false");
    hudToggle.focus();
  });
  const head = document.createElement("div");
  head.id = "mochi-dev-head";
  head.append(status, exit, closePanel);
  const tabs = document.createElement("nav");
  tabs.id = "mochi-dev-tabs";
  panel.append(head, message, tabs, content);
  content.id = "mochi-dev-content";
  panel.hidden = true;
  document.body.append(panel);
  const hudToggle = document.createElement("button");
  hudToggle.id = "mochi-dev-toggle";
  hudToggle.type = "button";
  hudToggle.textContent = "⚙";
  hudToggle.title = "開啟開發面板";
  hudToggle.hidden = true;
  hudToggle.setAttribute("aria-controls", "mochi-dev-panel");
  hudToggle.setAttribute("aria-expanded", "false");
  hudToggle.style.cssText = "position:fixed;left:10px;top:112px;z-index:2147483646;width:36px;height:36px;padding:0;border:2px solid #ffc44d;border-radius:50%;background:#20232be8;color:#fff;font:700 18px sans-serif;cursor:pointer;line-height:30px";
  hudToggle.addEventListener("click", () => {
    panelOpen = !panelOpen;
    panel.hidden = !panelOpen;
    hudToggle.setAttribute("aria-expanded", String(panelOpen));
  });

  function button(label, disabled, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.disabled = disabled || busy;
    element.addEventListener("click", () => {
      if (busy) return;
      busy = true;
      Promise.resolve().then(action).then(result => {
        message.textContent = typeof result === "string" ? result : "";
      }).catch(error => {
        console.error("Dev launcher operation failed:", error);
        message.textContent = error.message;
      }).finally(() => {
        busy = false;
        render();
      });
    });
    return element;
  }

  function line(parent, label, element) {
    const row = document.createElement("div");
    row.style.margin = "5px 0";
    if (label) {
      const text = document.createElement("label");
      text.textContent = `${label} `;
      text.append(element);
      row.append(text);
    } else row.append(element);
    parent.append(row);
    return row;
  }

  function controlSection(title) {
    const element = document.createElement("section");
    const heading = document.createElement("h3");
    heading.textContent = title;
    heading.style.cssText = "margin:12px 0 5px;border-bottom:1px solid #4b5364;padding-bottom:3px";
    element.append(heading);
    content.append(element);
    return element;
  }

  function card(title) {
    const element = document.createElement("section");
    element.className = "mochi-dev-card";
    if (title) {
      const heading = document.createElement("h3");
      heading.textContent = title;
      element.append(heading);
    }
    content.append(element);
    return element;
  }

  function searchableSelect(id, entries, placeholder) {
    const wrapper = document.createElement("div");
    wrapper.className = "mochi-dev-full";
    const search = document.createElement("input");
    search.id = `${id}-search`;
    search.type = "search";
    search.className = "mochi-dev-search";
    search.placeholder = placeholder;
    search.value = drafts.get(search.id) ?? "";
    search.addEventListener("input", () => {
      drafts.set(search.id, search.value);
      filter();
    });
    if (entries.some(entry => entry.length >= 4)) {
      wrapper.classList.add("mochi-dev-icon-select");
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.id = id;
      trigger.className = "mochi-dev-icon-trigger";
      const triggerIcon = document.createElement("img");
      const triggerText = document.createElement("span");
      trigger.append(triggerIcon, triggerText);
      const options = document.createElement("div");
      options.className = "mochi-dev-icon-options";
      options.hidden = true;
      let value = drafts.has(id) ? drafts.get(id) : entries.find(entry => !entry[2])?.[0] ?? entries[0]?.[0] ?? "";
      const optionModels = entries.map(([optionValue, text, disabled, icon]) => ({
        value: String(optionValue), text: String(text), disabled: !!disabled, icon: icon ?? "", hidden: false
      }));
      const updateTrigger = () => {
        const model = optionModels.find(entry => entry.value === value);
        triggerIcon.hidden = !model?.icon;
        if (model?.icon) triggerIcon.src = model.icon;
        triggerIcon.alt = "";
        triggerText.textContent = model?.text ?? value;
      };
      Object.defineProperty(trigger, "value", {
        configurable: true,
        get: () => value,
        set: next => {
          value = String(next);
          drafts.set(id, value);
          updateTrigger();
        }
      });
      trigger.disabled = false;
      trigger.addEventListener("click", () => {
        if (trigger.disabled) return;
        options.hidden = !options.hidden;
      });
      const setValue = (next, notify = true) => {
        value = String(next);
        drafts.set(id, value);
        updateTrigger();
        options.hidden = true;
        if (notify) trigger.dispatchEvent(new Event("change", { bubbles: true }));
      };
      for (const model of optionModels) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "mochi-dev-icon-option";
        option.disabled = model.disabled;
        if (model.icon) {
          const icon = document.createElement("img");
          icon.src = model.icon;
          icon.alt = "";
          option.append(icon);
        }
        const text = document.createElement("span");
        text.textContent = model.text;
        option.append(text);
        option.addEventListener("click", () => setValue(model.value));
        optionModels.find(entry => entry.value === model.value).button = option;
        options.append(option);
      }
      const filter = () => {
        const query = search.value.trim().toLocaleLowerCase();
        let selectedVisible = false;
        for (const model of optionModels) {
          model.hidden = !!query && !model.text.toLocaleLowerCase().includes(query);
          model.button.hidden = model.hidden;
          selectedVisible ||= !model.hidden && model.value === value;
        }
        if (!selectedVisible) {
          const first = optionModels.find(model => !model.hidden && !model.disabled);
          if (first) setValue(first.value, false);
        }
        drafts.set(id, value);
      };
      trigger.addEventListener("change", () => drafts.set(id, value));
      wrapper.append(search, trigger, options);
      updateTrigger();
      filter();
      return { wrapper, control: trigger, search };
    }
    const control = select(id, entries);
    control.style.width = "100%";
    const filter = () => {
      const query = search.value.trim().toLocaleLowerCase();
      let selectedVisible = false;
      for (const option of control.options) {
        option.hidden = !!query && !option.text.toLocaleLowerCase().includes(query);
        selectedVisible ||= !option.hidden && option.value === control.value;
      }
      if (!selectedVisible) {
        const first = [...control.options].find(option => !option.hidden && !option.disabled);
        if (first) control.value = first.value;
      }
      drafts.set(id, control.value);
    };
    wrapper.append(search, control);
    filter();
    return { wrapper, control, search };
  }

  function stepper(id, value, min, max, onApply, step = 1, disabled = false, reason = "") {
    const root = document.createElement("div");
    root.className = "mochi-dev-step";
    const minus = document.createElement("button");
    const plus = document.createElement("button");
    const input = number(id, value, min, max);
    input.step = String(step);
    minus.textContent = "−";
    plus.textContent = "+";
    minus.disabled = plus.disabled = input.disabled = disabled;
    const apply = () => Promise.resolve().then(() => onApply(Number(input.value)))
      .then(result => { message.textContent = typeof result === "string" ? result : ""; })
      .catch(error => { console.error(error); message.textContent = error.message; })
      .finally(render);
    minus.addEventListener("click", () => {
      input.value = String(Math.max(min, Number(input.value) - step));
      drafts.set(id, input.value);
      void apply();
    });
    plus.addEventListener("click", () => {
      input.value = String(Math.min(max, Number(input.value) + step));
      drafts.set(id, input.value);
      void apply();
    });
    input.addEventListener("change", () => void apply());
    root.append(minus, input, plus);
    if (reason) root.title = reason;
    return root;
  }

  function renderTabs() {
    tabs.replaceChildren();
    for (const [id, source] of [["character", "角色"], ["skills", "技能"], ["monsters", "怪物"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = source;
      button.classList.toggle("active", activeTab === id);
      button.addEventListener("click", () => {
        activeTab = id;
        drafts.set("mochi-dev-tab", id);
        render();
      });
      tabs.append(button);
    }
  }

  function select(id, entries) {
    const element = document.createElement("select");
    element.id = id;
    element.style.maxWidth = "200px";
    for (const [value, text, disabled] of entries) {
      const option = document.createElement("option");
      option.value = String(value);
      option.textContent = String(text);
      option.disabled = !!disabled;
      element.append(option);
    }
    if (drafts.has(id)) element.value = drafts.get(id);
    element.addEventListener("change", () => drafts.set(id, element.value));
    return element;
  }

  function number(id, value, min, max) {
    const element = document.createElement("input");
    element.id = id;
    element.type = "number";
    element.min = String(min);
    element.max = String(max);
    element.value = String(value);
    if (drafts.has(id)) element.value = drafts.get(id);
    element.style.width = "55px";
    element.addEventListener("input", () => drafts.set(id, element.value));
    return element;
  }

  let pendingCreationLevels = null;
  let creationFieldsJob = null;
  const nativeSaveCharacter = io;
  io = function saveDevCharacter(value) {
    if (pendingCreationLevels && Date.now() - pendingCreationLevels.at <= 10000 &&
        value?.job === pendingCreationLevels.job && value.createdAt >= pendingCreationLevels.at - 5000) {
      value.level = pendingCreationLevels.level;
      value.jobLevel = pendingCreationLevels.jobLevel;
      value.exp = 0;
      value.jobExp = 0;
      pendingCreationLevels = null;
    }
    return nativeSaveCharacter(value);
  };

  function selectedCreationJob() {
    const buttons = [...document.querySelectorAll("#cc-jobs .job-btn")];
    const index = buttons.findIndex(button => button.classList.contains("active"));
    const available = [...Wt, ...za];
    return index >= 0 ? available[index] : available[0];
  }

  function syncCharacterCreationFields() {
    const screen = document.getElementById("charcreate");
    const stats = document.getElementById("cc-stats");
    if (!screen || screen.classList.contains("hidden") || !stats) return;
    let fields = document.getElementById("mochi-dev-create-levels");
    if (!fields) {
      fields = document.createElement("div");
      fields.id = "mochi-dev-create-levels";
      fields.style.cssText = "display:flex;gap:14px;align-items:center;margin:8px 0;padding:7px 10px;border:1px solid #ffc44d;border-radius:5px;background:#20232be8;color:#fff";
      fields.innerHTML = '<strong>開發</strong><label>角色等級 <input id="mochi-dev-base-level" type="number" style="width:64px"></label><label>職業等級 <input id="mochi-dev-job-level-create" type="number" style="width:64px"></label>';
      stats.before(fields);
    }
    const job = selectedCreationJob();
    const base = document.getElementById("mochi-dev-base-level");
    const jobLevel = document.getElementById("mochi-dev-job-level-create");
    if (!job || !base || !jobLevel) return;
    const second = (job.rank ?? 1) === 2;
    const baseMin = second ? NM : 1;
    const jobMin = second ? Math.min(OM, Wi(job.id)) : 1;
    base.min = String(baseMin);
    base.max = String(kh);
    jobLevel.min = String(jobMin);
    jobLevel.max = String(Wi(job.id));
    if (creationFieldsJob !== job.id) {
      base.value = String(baseMin);
      jobLevel.value = String(Wi(job.id));
      creationFieldsJob = job.id;
    }
  }

  function captureCreationLevels() {
    const screen = document.getElementById("charcreate");
    if (!screen || screen.classList.contains("hidden")) return true;
    const job = selectedCreationJob();
    const base = Number(document.getElementById("mochi-dev-base-level")?.value);
    const jobLevel = Number(document.getElementById("mochi-dev-job-level-create")?.value);
    if (!job) return false;
    const second = (job.rank ?? 1) === 2;
    const baseMin = second ? NM : 1;
    const jobMin = second ? Math.min(OM, Wi(job.id)) : 1;
    if (!Number.isInteger(base) || base < baseMin || base > kh ||
        !Number.isInteger(jobLevel) || jobLevel < jobMin || jobLevel > Wi(job.id)) {
      pendingCreationLevels = null;
      const error = document.getElementById("cc-error");
      if (error) error.textContent = `角色等級須在 ${baseMin}–${kh} 之間，職業等級須在 ${jobMin}–${Wi(job.id)} 之間`;
      return false;
    }
    pendingCreationLevels = { at: Date.now(), job: job.id, level: base, jobLevel };
    return true;
  }

  document.addEventListener("click", event => {
    if (event.target.closest?.("#cc-ok") && !captureCreationLevels()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    if (event.target.closest?.("#cc-cancel")) pendingCreationLevels = null;
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key === "Enter" && document.getElementById("charcreate") &&
        !document.getElementById("charcreate").classList.contains("hidden") && !captureCreationLevels()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  new MutationObserver(syncCharacterCreationFields).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["class"],
  });

  function world() {
    if (!ownedWorld || W !== ownedWorld || !Ht || !character || Ht.id !== character.id ||
        W.coop || W.standaloneParty || W.pvp || W.endless || W.state === "over") {
      throw new Error("目前沒有開發模式的單人遊戲");
    }
    return W;
  }

  function combatWorld() {
    const game = world();
    if (!combat || combat.game !== game || game.state !== "playing" || game.player.dead) {
      throw new Error("戰鬥控制需要進行中的遊戲且角色尚未死亡");
    }
    return game;
  }

  function pausableWeapons(game) {
    return game.weapons.filter(weapon => typeof weapon.update === "function");
  }

  function installPause(game, id) {
    if (!combat || combat.game !== game) throw new Error("開發模式戰鬥狀態無效");
    const weapon = game.weapons.find(item => item.id === id);
    if (!weapon) throw new Error(`主動技能 ${id} 無法使用；被動技能無法暫停`);
    if (combat.paused.has(id)) return;
    const descriptor = Object.getOwnPropertyDescriptor(weapon, "update");
    const original = weapon.update;
    if (typeof original !== "function") throw new Error(`技能 ${id} 不支援暫停`);
    const wrapper = function pausedUpdate() {};
    wrapper.__mochiDevOriginal = original;
    Object.defineProperty(weapon, "update", {
      configurable: true,
      enumerable: descriptor?.enumerable ?? false,
      writable: true,
      value: wrapper,
    });
    combat.wrappers.set(weapon, { descriptor, original, wrapper });
    combat.paused.add(id);
    syncSkillIndicators();
  }

  function removePause(id) {
    if (!combat) return;
    const weapon = combat.game.weapons.find(item => item.id === id);
    if (!weapon) {
      combat.paused.delete(id);
      return;
    }
    const wrapper = combat.wrappers.get(weapon);
    if (!wrapper) return;
    if (weapon.update !== wrapper.wrapper) throw new Error(`技能 ${id} 的更新方法在暫停期間已改變`);
    if (wrapper.descriptor) Object.defineProperty(weapon, "update", wrapper.descriptor);
    else delete weapon.update;
    combat.wrappers.delete(weapon);
    combat.paused.delete(id);
    syncSkillIndicators();
  }

  function clearPauseState() {
    if (!combat) return;
    for (const [weapon, wrapper] of combat.wrappers) {
      if (weapon.update === wrapper.wrapper) {
        if (wrapper.descriptor) Object.defineProperty(weapon, "update", wrapper.descriptor);
        else delete weapon.update;
      } else {
        console.error("Dev launcher: skill update method changed while paused", weapon.id);
      }
    }
    combat.wrappers.clear();
    combat.paused.clear();
    syncSkillIndicators();
  }

  function togglePause(id) {
    const game = combatWorld();
    if (!we[id]) throw new Error("未知的技能識別碼");
    if (combat.paused.has(id)) removePause(id);
    else installPause(game, id);
    return `${skillName(we[id], id)}${combat.paused.has(id) ? "已暫停" : "已恢復"}`;
  }

  function syncSkillIndicators() {
    const root = document.getElementById("skillbar");
    if (!root) return;
    const paused = combat?.game === W ? combat.paused : new Set();
    const active = new Set((combat?.game === W ? pausableWeapons(W) : []).map(weapon => weapon.id));
    for (const icon of root.querySelectorAll("[data-skill]")) {
      const id = icon.dataset.skill;
      const isPaused = paused.has(id);
      icon.classList.toggle("mochi-dev-paused", isPaused);
      icon.classList.toggle("mochi-dev-pausable", active.has(id));
      icon.setAttribute("aria-pressed", String(isPaused));
      icon.title = isPaused ? "已暫停，點擊恢復" :
        active.has(id) ? "點擊暫停" : "被動技能無法暫停";
    }
  }

  function restoreSpawning() {
    if (!combat?.pausedSpawn) return;
    const { game, pausedSpawn, spawnDescriptor } = combat;
    if (game.spawn !== pausedSpawn) throw new Error("自動生成方法在停用期間已改變");
    if (spawnDescriptor) Object.defineProperty(game, "spawn", spawnDescriptor);
    else delete game.spawn;
    combat.pausedSpawn = null;
    combat.spawnDescriptor = null;
  }

  function disableSpawning(current) {
    if (!combat || combat.game !== current || combat.pausedSpawn) return;
    if (typeof current.spawn !== "function") throw new Error("遊戲的自動生成方法無法使用");
    const descriptor = Object.getOwnPropertyDescriptor(current, "spawn");
    const pausedSpawn = () => {};
    current.spawn = pausedSpawn;
    if (current.spawn !== pausedSpawn) throw new Error("無法停用自動生成");
    combat.spawnDescriptor = descriptor;
    combat.pausedSpawn = pausedSpawn;
  }

  function disableNaturalLeveling(current) {
    if (!combat || combat.game !== current || combat.gainExpWrapper) return;
    const original = current.gainExp;
    if (typeof original !== "function") throw new Error("遊戲的經驗值機制無法使用");
    const descriptor = Object.getOwnPropertyDescriptor(current, "gainExp");
    const wrapper = () => {};
    Object.defineProperty(current, "gainExp", { configurable: true, writable: true, value: wrapper });
    if (current.gainExp !== wrapper) throw new Error("無法停用自然升級");
    current.exp = 0;
    combat.gainExpWrapper = wrapper;
    combat.gainExpDescriptor = descriptor;
  }

  function restoreNaturalLeveling() {
    if (!combat?.gainExpWrapper) return;
    const { game, gainExpWrapper, gainExpDescriptor } = combat;
    if (game.gainExp !== gainExpWrapper) throw new Error("經驗值方法在停用期間已改變");
    if (gainExpDescriptor) Object.defineProperty(game, "gainExp", gainExpDescriptor);
    else delete game.gainExp;
    combat.gainExpWrapper = null;
    combat.gainExpDescriptor = null;
  }

  function setNaturalLeveling(enabled) {
    const current = combatWorld();
    if (enabled) restoreNaturalLeveling();
    else {
      disableNaturalLeveling(current);
      current.exp = 0;
      current.pendingLevelUps = 0;
      current.levelUpQueued = false;
    }
    return `自然升級已${enabled ? "開啟" : "關閉"}`;
  }

  function releaseCombat() {
    if (!combat) return;
    try {
      restoreSpawning();
    } finally {
      try {
        restoreNaturalLeveling();
      } finally {
        try {
          clearPauseState();
        } finally {
          try {
            restoreDeitySync(combat.game);
          } finally {
            clearManualMonsterControls();
            combat.game.loadout = combat.originalLoadout;
            combat.game.classDef = combat.originalClassDef;
            if (combat.invulnerable) combat.game.god = combat.originalGod;
            if (combat.damageEnemyDescriptor) {
              Object.defineProperty(combat.game, "damageEnemy", combat.damageEnemyDescriptor);
            } else if (combat.damageEnemyWrapper && combat.game.damageEnemy === combat.damageEnemyWrapper) {
              delete combat.game.damageEnemy;
            }
            combat.monsters.clear();
            combat = null;
          }
        }
      }
    }
  }

  function controlManualMonster(enemy, { movement, attack, invulnerable }) {
    const current = combatWorld();
    if (!combat.monsters.has(enemy) || !current.enemies.includes(enemy) || enemy.removed) {
      throw new Error("手動生成的怪物已不存在");
    }
    if (!enemy.__mochiDevCombat) {
      enemy.__mochiDevCombat = {
        movement: false,
        attack: false,
        invulnerable: false,
        speedMult: enemy.speedMult,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        def: enemy.def,
        brain: current.bossBrains.get(enemy),
      };
    }
    const original = enemy.__mochiDevCombat;
    if (movement !== undefined && movement !== original.movement) {
      original.movement = movement;
      enemy.speedMult = movement ? 0 : original.speedMult;
      enemy.kx = 0;
      enemy.ky = 0;
    }
    if (attack !== undefined && attack !== original.attack) {
      original.attack = attack;
      if (attack) {
        if (!enemy.def || enemy.def === original.def) {
          enemy.def = {
            ...original.def,
            damage: 0,
            ranged: null,
            bossMelee: null,
          };
        }
        if (original.brain) current.bossBrains.delete(enemy);
      } else {
        enemy.def = original.def;
        if (original.brain) current.bossBrains.set(enemy, original.brain);
      }
      enemy.attackCd = 0;
    }
    if (invulnerable !== undefined && invulnerable !== original.invulnerable) {
      original.invulnerable = invulnerable;
      if (invulnerable) {
        enemy.maxHp = 1e12;
        enemy.hp = 1e12;
      } else {
        enemy.maxHp = original.maxHp;
        enemy.hp = Math.min(original.hp, enemy.maxHp);
      }
    }
  }

  function clearManualMonsterControls() {
    if (!combat) return;
    for (const enemy of combat.monsters) {
      const original = enemy.__mochiDevCombat;
      if (!original) continue;
      enemy.speedMult = original.speedMult;
      enemy.def = original.def;
      enemy.maxHp = original.maxHp;
      enemy.hp = Math.min(original.hp, original.maxHp);
      if (original.brain && combat.game.bossBrains) combat.game.bossBrains.set(enemy, original.brain);
      delete enemy.__mochiDevCombat;
    }
  }

  window.addEventListener("pagehide", releaseCombat, { once: true });

  function bindNativeWorld(candidate) {
    if (ownedWorld === candidate) return;
    if (ownedWorld || combat) {
      releaseCombat();
      ownedWorld = null;
    }
    if (!candidate) return;
    ownedWorld = candidate;
    character = Ht;
    drafts.delete("mochi-dev-ultimate-first");
    drafts.delete("mochi-dev-ultimate-second");
    combat = {
      game: candidate, monsters: new Set(), invulnerable: false, originalGod: candidate.god,
      pausedSpawn: null, spawnDescriptor: null, paused: new Set(), wrappers: new Map(),
      deityRankOverride: null, deitySync: null,
      gainExpWrapper: null, gainExpDescriptor: null,
      originalLoadout: candidate.loadout,
      originalClassDef: candidate.classDef,
      devTalents: { ...character.talents },
      damageEnemyDescriptor: Object.getOwnPropertyDescriptor(candidate, "damageEnemy"),
      damageEnemyWrapper: null,
    };
    if (character.job === CHUNIN_JOB && candidate.classDef.id === NINJA_JOB) {
      candidate.classDef = { ...candidate.classDef, id: CHUNIN_JOB };
      try {
        candidate.recomputeStats();
      } catch (error) {
        candidate.classDef = combat.originalClassDef;
        combat = null;
        ownedWorld = null;
        throw error;
      }
    }
    if (typeof candidate.damageEnemy === "function") {
      const originalDamageEnemy = candidate.damageEnemy;
      combat.damageEnemyWrapper = function devDamageEnemy(enemy, ...args) {
        const result = originalDamageEnemy.call(this, enemy, ...args);
        if (combat?.monsters.has(enemy) && enemy.__mochiDevCombat?.invulnerable) {
          enemy.maxHp = 1e12;
          enemy.hp = 1e12;
        }
        return result;
      };
      Object.defineProperty(candidate, "damageEnemy", {
        configurable: true,
        writable: true,
        enumerable: combat.damageEnemyDescriptor?.enumerable ?? true,
        value: combat.damageEnemyWrapper,
      });
    }
    disableSpawning(candidate);
    disableNaturalLeveling(candidate);
    installDeitySync(candidate);
    if (Array.isArray(candidate.cleanup)) candidate.cleanup.push(releaseCombat);
    else throw new Error("單人遊戲缺少清理機制");
  }

  function verifiedNativeWorld() {
    const candidate = W;
    if (!candidate || !Ht || candidate.state === "over" || candidate.coop ||
        candidate.standaloneParty || candidate.pvp || candidate.endless ||
        !candidate.player || !Array.isArray(candidate.weapons) || typeof candidate.updateRunWeapons !== "function") {
      return null;
    }
    return candidate;
  }

  const nativeSessionStart = Zi;
  const devSessionStart = async function devSessionStart(...args) {
    const result = await nativeSessionStart(...args);
    const candidate = verifiedNativeWorld();
    if (candidate) bindNativeWorld(candidate);
    return result;
  };
  Zi = devSessionStart;

  window.addEventListener("pagehide", () => {
    if (Zi === devSessionStart) Zi = nativeSessionStart;
  }, { once: true });

  function syncLifecycle() {
    const candidate = verifiedNativeWorld();
    if (ownedWorld && ownedWorld !== candidate) bindNativeWorld(null);
    if (candidate) bindNativeWorld(candidate);
    const hud = document.getElementById("hud");
    const gameplay = candidate && hud && !hud.classList.contains("hidden") && candidate.state !== "over";
    panel.hidden = !gameplay || !panelOpen;
    hudToggle.hidden = !gameplay;
    hudToggle.setAttribute("aria-expanded", String(gameplay && panelOpen));
    const fullscreen = document.fullscreenElement;
    const panelParent = fullscreen ?? document.body;
    if (panel.parentElement !== panelParent) panelParent.append(panel);
    const toggleParent = fullscreen ?? document.body;
    if (toggleParent && hudToggle.parentElement !== toggleParent) toggleParent.append(hudToggle);
    const portrait = document.getElementById("hud-portrait");
    if (gameplay && portrait) {
      const rect = portrait.getBoundingClientRect();
      hudToggle.style.left = `${Math.max(8, rect.left + rect.width / 2 - 18)}px`;
      hudToggle.style.top = `${Math.max(8, rect.bottom + 6)}px`;
    }
    syncCharacterCreationFields();
    return { candidate, gameplay: !!gameplay };
  }

  document.addEventListener("fullscreenchange", syncLifecycle);

  function resettable(weapon) {
    return typeof weapon.update === "function" &&
      typeof weapon.isCasting === "function" &&
      !weapon.isCasting() &&
      Number.isFinite(weapon.timer) && weapon.timer > 0;
  }

  function skillName(definition, id = definition?.id) {
    const lang = Be.lang;
    try {
      Be.lang = "zh-TW";
      const raw = definition?.name ?? we[id]?.name;
      let value = typeof raw === "function" ? raw() : raw;
      if (value && typeof value === "object") value = value["zh-TW"] ?? value.en;
      if (typeof value === "string" && value && value !== "undefined") {
        return d(value).replace(/\s*[（(][A-Za-z][A-Za-z\s'/-]*[）)]/g, "");
      }
      return id ?? "未知技能";
    } finally {
      Be.lang = lang;
    }
  }

  function chineseText(value) {
    const lang = Be.lang;
    try {
      Be.lang = "zh-TW";
      return d(value);
    } finally {
      Be.lang = lang;
    }
  }

  function iconUrl(game, id) {
    try { return nl(game, id) ?? ""; } catch { return ""; }
  }

  function relatedJobs() {
    const lineage = ao(character.job);
    const base = lineage[0];
    return {
      base,
      second: (_e(character.job).rank ?? 1) >= 2
        ? [character.job]
        : sr(base).filter(job => job.rank === 2).map(job => job.id),
    };
  }

  function classSkillMap(game) {
    const result = new Map(VE(game.classDef.id, game.loadout.learned).map(def => [def.id, def]));
    for (const id of game.loadout.learned) if (we[id]) result.set(id, we[id]);
    const jobs = relatedJobs().second;
    for (const job of jobs) {
      for (const entry of VE(job, [])) if (we[entry.id]) result.set(entry.id, we[entry.id]);
      for (const talent of Object.values(It)) {
        if (talent.job !== job || talent.advanced) continue;
        for (const id of [talent.learn, talent.start?.skill]) {
          if (id && we[id]) result.set(id, we[id]);
        }
      }
    }
    return result;
  }

  function ultimateChoices() {
    const { base, second } = relatedJobs();
    const nodes = Object.values(It);
    return {
      first: nodes.filter(node => node.job === base && node.isUltimate),
      second: nodes.filter(node => second.includes(node.job) && !node.advanced &&
        (node.isUltimate || (node.row === 9 && !!node.path))),
    };
  }

  function skillCapstoneSkill(node, seen = new Set()) {
    if (!node || seen.has(node.id)) return null;
    seen.add(node.id);
    if (node.path) return node.path.split(".")[0];
    if (node.learn || node.start?.skill) return node.learn ?? node.start.skill;
    const skills = [...new Set([node.req, node.req2]
      .filter(Boolean)
      .map(id => skillCapstoneSkill(It[id], new Set(seen)))
      .filter(Boolean))];
    return skills.length === 1 ? skills[0] : null;
  }

  function skillCapstones(id) {
    const jobs = relatedJobs().second;
    return Object.values(It).filter(node => jobs.includes(node.job) && !node.advanced &&
      node.row === 9 && node.maxRank === 1 && skillCapstoneSkill(node) === id);
  }

  function setDevTalents(game, talents, job = character.job) {
    const loadout = yg({ ...character, job, talents });
    const previous = game.loadout;
    game.loadout = loadout;
    try {
      game.recomputeStats();
    } catch (error) {
      game.loadout = previous;
      game.recomputeStats();
      throw error;
    }
    combat.devTalents = talents;
  }

  function applySkillCapstone(game, id, selectedId) {
    if ((_e(character.job).rank ?? 1) !== 2) throw new Error("請建立對應的二轉角色以測試終極天賦");
    const choices = skillCapstones(id).filter(node => node.job === character.job);
    const selected = selectedId ? choices.find(node => node.id === selectedId) : null;
    if (selectedId && !selected) throw new Error("所選終極天賦不屬於此技能或職業");
    const talents = { ...combat.devTalents };
    for (const node of choices) delete talents[node.id];
    if (selected) talents[selected.id] = 1;
    setDevTalents(game, talents);
    drafts.delete("mochi-dev-ultimate-first");
    drafts.delete("mochi-dev-ultimate-second");
    return selected ? `已套用${chineseText(selected.name)}` : "已移除此技能的終極天賦";
  }

  function applyUltimateChoices(game, firstId, secondId) {
    const choices = ultimateChoices();
    const first = firstId ? choices.first.find(node => node.id === firstId) : null;
    const second = secondId ? choices.second.find(node => node.id === secondId) : null;
    if ((firstId && !first) || (secondId && !second)) throw new Error("所選最終天賦不屬於此職業");
    const talents = { ...combat.devTalents };
    for (const node of [...choices.first, ...choices.second]) delete talents[node.id];
    if (first) talents[first.id] = 1;
    if (second) talents[second.id] = 1;
    setDevTalents(game, talents, second?.job ?? character.job);
    for (const key of drafts.keys()) if (key.startsWith("mochi-dev-capstone-")) drafts.delete(key);
    return "已套用本局最終天賦；相關技能需自行裝備";
  }

  function restoreUltimateChoices(game) {
    game.loadout = combat.originalLoadout;
    game.recomputeStats();
    combat.devTalents = { ...character.talents };
    drafts.delete("mochi-dev-ultimate-first");
    drafts.delete("mochi-dev-ultimate-second");
    for (const key of drafts.keys()) if (key.startsWith("mochi-dev-capstone-")) drafts.delete(key);
    return "已還原角色原有天賦";
  }

  function addableSkillReason(game, id, catalog) {
    const def = catalog.get(id) ?? we[id];
    if (!def || def.id !== id) return "技能尚未註冊";
    if (!catalog.has(id)) return "此職業無法使用此技能";
    if (game.skillLevel(id)) return "已裝備此技能";
    if (game.slots.length >= game.maxSkills) return `技能欄位已滿（${game.slots.length}/${game.maxSkills}）`;
    if (game.classDef.id === "gunslinger" && !mochiGunAllowedV2(id, game.loadout.weapon?.wtype)) {
      return "目前武器無法使用此技能";
    }
    if (def.needsShield && !game.loadout.shield) return "需要裝備盾牌";
    if (def.weapons && !def.weapons.includes(game.loadout.weapon?.wtype ?? "")) return "目前武器不相容";
    return "";
  }

  function addSkill(game, id, catalog) {
    const reason = addableSkillReason(game, id, catalog);
    if (reason) throw new Error(reason);
    game.grantSkills([id]);
    if (!game.skillLevel(id)) throw new Error(`遊戲未能裝備技能 ${id}`);
    return `已裝備 ${skillName(we[id], id)}`;
  }

  function removeSkill(game, id) {
    if (id === game.basicAttack) throw new Error("無法移除普通攻擊");
    const weapon = game.weapons.find(item => item.id === id);
    if (!weapon && !game.passives.has(id)) throw new Error("尚未裝備此技能");
    removePause(id);
    if (weapon) {
      weapon.clearScene(game);
      weapon.destroy(game);
      game.weapons.splice(game.weapons.indexOf(weapon), 1);
      game.hitElem.delete(id);
    } else {
      game.passives.delete(id);
      game.passiveRank.delete(id);
    }
    game.slots.splice(0, game.slots.length, ...game.slots.filter(slot => slot !== id));
    if (game.runItems.skillDeity()?.item === id) {
      game.runItems.slots.delete("skill");
      if (combat) combat.deityRankOverride = null;
    }
    game.linkColdPeers();
    game.recomputeStats();
    return `已移除 ${skillName(we[id], id)}`;
  }

  function setSkillLevel(game, id, target) {
    if (!Number.isInteger(target) || target < 1 || target > 999) throw new Error("技能等級須為 1 至 999 的整數");
    const weapon = game.weapons.find(item => item.id === id);
    if (weapon) {
      const state = weapon.saveState();
      state.rank = target;
      weapon.loadState(state);
    } else if (game.passives.has(id)) {
      game.passiveRank.set(id, target);
      game.passives.set(id, target);
      game.recomputeStats();
    } else throw new Error("請先裝備技能再設定等級");
    return `${skillName(we[id], id)}等級已設為 ${target}`;
  }

  function upgradeRange(weapon, key) {
    const isEffect = key.startsWith("effect:");
    if (isEffect) {
      const effect = weapon.effects.find(item => item.key === key.slice(7));
      if (!effect) return null;
      return {
        key: effect.key, effect, min: 0,
        max: effect.max === undefined ? 10000 : Math.max(0, (effect.max - effect.base) / (effect.step || 1)),
        current: weapon.effUp[effect.key] ?? 0, step: effect.step || 1,
        label: typeof effect.label === "string" ? chineseText(effect.label) : effect.key,
      };
    }
    let max = aj(key);
    if (!Number.isFinite(max)) max = 999;
    if (key === "count") max = Math.min(max, weapon.countCardCap?.() ?? max);
    if (key === "targets") max = Math.min(max, weapon.targetCardCap?.() ?? max);
    const labels = {damage:"傷害", dmg:"傷害", cooldown:"冷卻", cd:"冷卻", area:"範圍", count:"數量", targets:"目標數", pierce:"穿透", duration:"持續時間", speed:"速度", reach:"射程"};
    return { key, min: 0, max, current: weapon.up[key] ?? 0, step: key === "count" || key === "targets" || key === "pierce" ? 1 : .05, label: labels[key] ?? chineseText(key) };
  }

  function setUpgradeValue(game, weapon, key, target) {
    const range = upgradeRange(weapon, key);
    if (!range || !Number.isFinite(target) || target < range.min || target > range.max) {
      throw new Error(`升級數值無效：${key}`);
    }
    const state = weapon.saveState();
    if (range.effect) state.effUp = { ...state.effUp, [range.key]: target };
    else state.up = { ...state.up, [range.key]: target };
    weapon.loadState(state);
    game.recomputeStats();
    return `已更新 ${skillName(we[weapon.id], weapon.id)}的${range.label}`;
  }

  function installDeitySync(current) {
    const descriptor = Object.getOwnPropertyDescriptor(current, "syncSkillDeity");
    const original = current.syncSkillDeity;
    const wrapper = function devSyncSkillDeity() {
      const item = this.runItems.slots.get("skill");
      if (!item || !combat || combat.game !== this || !combat.deityRankOverride ||
          combat.deityRankOverride.id !== item.item) return original.call(this);
      item.vals = Array(combat.deityRankOverride.rank).fill(1);
      item.quality = No;
    };
    Object.defineProperty(current, "syncSkillDeity", { configurable: true, writable: true, value: wrapper });
    combat.deitySync = { descriptor, original, wrapper };
  }

  function restoreDeitySync(current) {
    const saved = combat?.deitySync;
    if (!saved) return;
    if (current.syncSkillDeity === saved.wrapper) {
      if (saved.descriptor) Object.defineProperty(current, "syncSkillDeity", saved.descriptor);
      else delete current.syncSkillDeity;
    }
    combat.deitySync = null;
    combat.deityRankOverride = null;
  }

  function setDeity(game, id, rank) {
    const max = Math.max(1, WE(kh));
    if (!Number.isInteger(rank) || rank < 1 || rank > max) throw new Error(`神性等級須在 1–${max} 之間`);
    if (!game.skillDeitySkills().includes(id) || !classSkillMap(game).has(id)) {
      throw new Error("目前職業與已裝備技能無法使用此神性");
    }
    combat.deityRankOverride = { id, rank };
    if (game.runItems.skillDeity()?.item === id) game.recomputeStats();
    else game.setSkillDeity(id);
    return `${skillName(we[id], id)}神性等級已設為 ${rank}`;
  }

  function removeDeity(game) {
    game.runItems.slots.delete("skill");
    combat.deityRankOverride = null;
    game.recomputeStats();
    return "已移除技能神性";
  }

  function renderLegacy() {
    const phase = syncLifecycle();
    for (const input of content.querySelectorAll("select[id], input[id]")) {
      drafts.set(input.id, input.type === "checkbox" ? String(input.checked) : input.value);
    }
    const previous = Object.fromEntries(drafts);
    content.replaceChildren();
    if (!phase.gameplay) return;
    let game = null;
    if (phase.gameplay) game = world();
    if (!game) return;
    const classSkills = new Map(VE(game.classDef.id, game.loadout.learned)
      .map(def => [def.id, def]));
    for (const id of game.loadout.learned) if (we[id]) classSkills.set(id, we[id]);
    const catalog = [...classSkills.values()].filter(def => typeof def.id === "string");
    const available = game && game.state === "playing" ? game.freshChoices() : [];
    const characterControls = controlSection("Character");
    const skillsControls = controlSection("Skills");
    const deityControls = controlSection("Deities");
    const combatControls = controlSection("Combat");
    const monsterControls = controlSection("Monsters");
    const pauseControls = controlSection("Skill Pause");
    const identity = document.createElement("p");
    identity.textContent = `${character.name} · ${_e(character.job).name} · base ${character.level} / job ${character.jobLevel}`;
    characterControls.append(identity);
    const skill = select("mochi-dev-skill", catalog.map(def => [
      def.id, `${def.name} (${def.id})${game?.skillLevel(def.id) ? ` · rank ${game.skillLevel(def.id)}` : ""}`,
    ]));
    if (previous[skill.id] !== undefined) skill.value = previous[skill.id];
    skill.disabled = !game;
    line(skillsControls, "Native / Mochi skills", skill);
    line(skillsControls, "", button("Add eligible skill", !game || !available.some(choice => choice.id === skill.value), () => {
      const current = world();
      if (current.state !== "playing" || !we[skill.value] ||
          !current.freshChoices().some(choice => choice.id === skill.value)) throw new Error("Skill is not currently eligible");
      current.grantSkills([skill.value]);
    }));
    skill.addEventListener("change", render);
    line(skillsControls, "", button("Remove skill (unsupported)", true, () => {}));
    line(skillsControls, "", button("Set skill level (unsupported)", true, () => {}));

    if (game) {
      const combatReady = !!combat && combat.game === game && game.state === "playing" && !game.player.dead;
      const health = document.createElement("p");
      health.textContent = `Health ${Math.round(game.hp)}/${game.stats.maxHp}`;
      characterControls.append(health);
      line(combatControls, "", button(`Invulnerability: ${combat?.invulnerable ? "on" : "off"}`, !combatReady, () => {
        const current = combatWorld();
        if (combat.invulnerable) {
          current.god = combat.originalGod;
          combat.invulnerable = false;
        } else {
          combat.originalGod = current.god;
          current.god = true;
          combat.invulnerable = true;
        }
        return `Invulnerability ${combat.invulnerable ? "enabled" : "restored"}`;
      }));
      line(combatControls, "", button("Recover full health", !combatReady, () => {
        const current = combatWorld();
        current.healPlayer(current.stats.maxHp);
        return "Health restored";
      }));
      line(monsterControls, "", button(`Automatic spawning: ${combat?.pausedSpawn ? "off" : "on"}`, !combatReady, () => {
        const current = combatWorld();
        if (combat.pausedSpawn) restoreSpawning();
        else disableSpawning(current);
        return `Automatic spawning ${combat.pausedSpawn ? "disabled" : "restored"}`;
      }));

      const stageMonsterIds = new Set((game.script.waves ?? []).flatMap(wave => wave.pool ?? []));
      if (Array.isArray(game.mixPool)) for (const id of game.mixPool) stageMonsterIds.add(id);
      const monsters = [];
      for (const id of stageMonsterIds) {
        const def = Xe[id];
        if (!def || def.boss || def.t3) continue;
        monsters.push([`${id}:normal`, id, def, "Normal", false]);
        monsters.push([`${id}:elite`, id, def, "Elite", true]);
      }
      const bossIds = new Set((game.script.bosses ?? []).map(item => item.id));
      if (game.rareId) bossIds.add(game.rareId);
      for (const id of bossIds) {
        const def = Xe[id];
        if (def) monsters.push([`${id}:boss`, id, def, def.boss === "mvp" ? "MVP" : "Boss", false]);
      }
      const canSpawn = ([, id, def]) => !!def && !def.t3 && !!re.sheets.get(def.sprite ?? id);
      const monster = select("mochi-dev-monster", monsters.map(entry => [
        entry[0], `${entry[1].name ?? entry[0]} (${entry[0]})${canSpawn(entry) ? "" : " · unsupported"}`, !canSpawn(entry),
      ]));
      monster.disabled = !combatReady;
      line(monsterControls, "Monster", monster);
      const quantity = number("mochi-dev-quantity", 1, 1, maxSpawn);
      quantity.disabled = !combatReady;
      line(monsterControls, "Quantity", quantity);
      line(monsterControls, "", button("Spawn monsters", !combatReady || !monster.value, async () => {
        let current = combatWorld();
        const id = monster.value;
        const count = Number(quantity.value);
        const def = Object.hasOwn(Xe, id) ? Xe[id] : null;
        if (!def || !canSpawn([id, def])) throw new Error("Monster is not supported");
        if (!Number.isInteger(count) || count < 1 || count > maxSpawn) throw new Error(`Quantity must be 1–${maxSpawn}`);
        for (const enemy of combat.monsters) if (enemy.removed || !current.enemies.includes(enemy)) combat.monsters.delete(enemy);
        if (combat.monsters.size + count > maxTracked) throw new Error(`At most ${maxTracked} manual monsters can be tracked`);
        await re.loadSheets([def.sprite ?? id]);
        current = combatWorld();
        if (Xe[id] !== def || !canSpawn([id, def])) throw new Error("Monster registry changed while loading");
        let spawned = 0;
        for (let i = 0; i < count; i++) {
          let point = null;
          for (let j = 0; j < 16; j++) {
            const angle = 2 * Math.PI * (i + j) / 16;
            const radius = 120 + 20 * (j % 4);
            let x = current.player.x + Math.cos(angle) * radius;
            let y = current.player.y + Math.sin(angle) * radius;
            if (current.walk) {
              const nearest = current.walk.nearestReachable(x, y);
              if (!nearest) continue;
              [x, y] = nearest;
            }
            if (current.spawnable(x, y)) { point = { x, y }; break; }
          }
          if (!point) throw new Error(`No valid spawn position; spawned ${spawned}/${count}`);
          const enemy = current.spawnEnemy(id, (1 + current.waveTime / (current.script.hpGrowth ?? 240)) * current.mobHp, false, point);
          if (!enemy) throw new Error(`Native spawn rejected monster; spawned ${spawned}/${count}`);
          combat.monsters.add(enemy);
          spawned++;
        }
        return `Spawned ${spawned} monster(s)`;
      }));
      line(monsterControls, "", button(`Remove manual monsters (${combat?.monsters.size ?? 0})`, !combatReady || !combat?.monsters.size, () => {
        const current = combatWorld();
        let removed = 0;
        for (const enemy of combat.monsters) {
          if (current.enemies.includes(enemy) && !enemy.removed) {
            current.vanishEnemy(enemy);
            removed++;
          }
          combat.monsters.delete(enemy);
        }
        return `Removed ${removed} manual monster(s)`;
      }));

      const runLevel = number("mochi-dev-run-level", game.level, 1, maxRunLevel);
      runLevel.disabled = !combatReady;
      line(characterControls, `Run level (current ${game.level})`, runLevel);
      const canSetLevel = combatReady && game.pendingLevelUps === 0 && !game.levelUpQueued;
      line(characterControls, "", button("Set run level", !canSetLevel, () => {
        const current = combatWorld();
        const value = Number(runLevel.value);
        if (!Number.isInteger(value) || value < 1 || value > maxRunLevel) throw new Error(`Run level must be 1–${maxRunLevel}`);
        if (current.pendingLevelUps !== 0 || current.levelUpQueued) throw new Error("Finish pending level-up choices first");
        current.level = value;
        current.exp = 0;
        current.expNext = ay(value);
        current.recomputeStats();
        return `Run level set to ${value}; partial run EXP cleared`;
      }));
      const activeSkill = game.weapons.find(item => item.id === skill.value);
      line(skillsControls, "", button("Reset selected skill cooldown", !combatReady || !activeSkill || !resettable(activeSkill), () => {
        const current = combatWorld();
        const weapon = current.weapons.find(item => item.id === skill.value);
        if (!weapon || !we[skill.value] || !resettable(weapon)) throw new Error("Selected skill cooldown cannot be reset safely");
        weapon.timer = 0;
        return `Cooldown reset: ${skill.value}`;
      }));

      const weapon = game.weapons.find(item => item.id === skill.value);
      if (weapon) {
        const details = document.createElement("p");
        details.textContent = `Level ${weapon.level}, rank ${weapon.rank}; registered effects: ` +
          (weapon.effects.map(effect => `${effect.label} (${effect.key}): ${weapon.eff(effect.key)}`).join(", ") || "none");
        skillsControls.append(details);
      }
      const pauseInfo = document.createElement("p");
      const passiveCount = game.slots.filter(id => !game.weapons.some(weapon => weapon.id === id)).length;
      pauseInfo.textContent = `${combat.paused.size}/${pausableWeapons(game).length} active skills paused` +
        (passiveCount ? `; ${passiveCount} passive skill(s) are unsupported` : "");
      pauseControls.append(pauseInfo);
      line(pauseControls, "", button(`Pause / resume ${we[skill.value]?.name ?? skill.value}`,
        !combatReady || !activeSkill, () => {
          return togglePause(skill.value);
        }));
      line(pauseControls, "", button("Pause All Skills", !combatReady || pausableWeapons(game).every(weapon => combat.paused.has(weapon.id)), () => {
        const current = combatWorld();
        for (const weapon of pausableWeapons(current)) if (!combat.paused.has(weapon.id)) installPause(current, weapon.id);
        return `Paused ${combat.paused.size} active skill(s)`;
      }));
      line(pauseControls, "", button("Resume All Skills", !combatReady || combat.paused.size === 0, () => {
        combatWorld();
        clearPauseState();
        return "All active skills resumed";
      }));
      const choices = game.state === "levelup" && game.pendingLevelUps > 0 && Array.isArray(game.hand?.level)
        ? game.hand.level : [];
      const card = select("mochi-dev-card", choices.map((choice, index) => [
        index, `${we[choice.id]?.name ?? choice.id} · ${choice.isNew ? "new" : `rank ${choice.rank}`} · ` +
          (choice.upgrade ? (choice.upgrade.parts ?? [choice.upgrade]).map(part => part.text ?? part.aspect).join(" + ") : "native choice"),
      ]));
      if (previous[card.id] !== undefined) card.value = previous[card.id];
      card.disabled = !choices.length;
      line(skillsControls, "Offered upgrade / skill card", card);
      line(skillsControls, "", button("Choose offered card", !choices.length, () => {
        const current = world();
        const index = Number(card.value);
        if (current.state !== "levelup" || current.pendingLevelUps <= 0 ||
            !Array.isArray(current.hand?.level) || !Number.isInteger(index) ||
            current.hand.level !== choices || index < 0 || index >= choices.length) throw new Error("Native card offer has expired");
        const choice = choices[index];
        if (choice.id !== "potion" && !we[choice.id]) throw new Error("Unknown skill card");
        rf();
        ve("skill-tip");
        current.pickShield(cE);
        current.choose(choice);
        if (current.state !== "levelup") Ts();
      }));

      const deityIds = [...classSkills.keys()].filter(id => game.weapons.some(weapon => weapon.id === id) &&
        (fu(id) || id === game.basicAttack && Tj(id)));
      const deity = select("mochi-dev-deity", deityIds.map(id => [id, `${we[id]?.name ?? id} (${id})`]));
      if (previous[deity.id] !== undefined) deity.value = previous[deity.id];
      deity.disabled = !game.skillDeityPending || !game.needsSkillDeity();
      const currentDeity = game.runItems.skillDeity();
      line(deityControls, `Deity ${currentDeity ? `${currentDeity.item} · rank ${currentDeity.vals.length}` : "none"}`, deity);
      line(deityControls, "", button("Choose deity", deity.disabled, () => {
        const current = world();
        if (current.state !== "levelup" || !current.skillDeityPending ||
            !current.needsSkillDeity() || !deityIds.includes(deity.value) || !current.skillDeitySkills().includes(deity.value) ||
            !we[deity.value]) {
          throw new Error("Native deity selection is unavailable");
        }
        rf();
        ve("skill-tip");
        current.chooseSkillDeity(deity.value);
        Ts();
      }));
      line(deityControls, "", button("Set deity rank / remove deity (unsupported)", true, () => {}));
    }
  }

  function render() {
    const phase = syncLifecycle();
    for (const input of content.querySelectorAll("select[id], input[id]")) {
      drafts.set(input.id, input.type === "checkbox" ? String(input.checked) : input.value);
    }
    content.replaceChildren();
    renderTabs();
    if (!phase.gameplay) return;
    if (!["character", "skills", "monsters"].includes(activeTab)) activeTab = "skills";
    const game = world();
    const combatReady = !!combat && combat.game === game && game.state === "playing" && !game.player.dead;
    const classSkills = classSkillMap(game);

    if (activeTab === "character") {
      const summary = card("角色");
      summary.insertAdjacentHTML("beforeend",
        `<div class="mochi-dev-row"><div class="mochi-dev-grow"><b>${character.name}</b><div class="mochi-dev-muted">${skillName(_e(character.job), character.job)} · 角色等級 ${character.level} · 職業等級 ${character.jobLevel}</div></div><span class="mochi-dev-badge">生命 ${Math.round(game.hp)}/${game.stats.maxHp}</span></div>`);
      const run = card("本局等級");
      run.append(stepper("mochi-dev-run-level", game.level, 1, maxRunLevel, value => {
        const current = combatWorld();
        if (!Number.isInteger(value)) throw new Error("本局等級須為整數");
        current.pendingLevelUps = 0;
        current.levelUpQueued = false;
        current.level = value;
        current.exp = 0;
        current.expNext = ay(value);
        current.recomputeStats();
        return `本局等級已設為 ${value}`;
      }, 1, !combatReady, "需要進行中的單人遊戲"));
      const leveling = card("自然升級");
      const levelingToggle = button(`自然升級：${combat?.gainExpWrapper ? "關閉" : "開啟"}`, !combatReady, () => {
        const enabled = !!combat.gainExpWrapper;
        return setNaturalLeveling(enabled);
      });
      leveling.append(levelingToggle);
      const playerCard = card("角色狀態");
      playerCard.append(button(`角色無敵：${combat?.invulnerable ? "開啟" : "關閉"}`, !combatReady, () => {
        const current = combatWorld();
        if (combat.invulnerable) { current.god = combat.originalGod; combat.invulnerable = false; }
        else { combat.originalGod = current.god; current.god = true; combat.invulnerable = true; }
        return `角色無敵已${combat.invulnerable ? "開啟" : "關閉"}`;
      }), button("恢復全部生命", !combatReady, () => {
        const current = combatWorld(); current.healPlayer(current.stats.maxHp); return "生命已恢復";
      }));
      const ultimates = ultimateChoices();
      if (ultimates.first.length || ultimates.second.length) {
        const talentCard = card("最終天賦（僅本局）");
        const makePicker = (id, nodes) => {
          const picker = select(id, [["", "無"], ...nodes.map(node => [
            node.id, `${chineseText(_e(node.job).name)} · ${chineseText(node.name)}`,
          ])]);
          if (!drafts.has(id)) {
            picker.value = nodes.find(node => (combat?.devTalents[node.id] ?? 0) > 0)?.id ?? "";
          }
          return picker;
        };
        const first = makePicker("mochi-dev-ultimate-first", ultimates.first);
        const second = makePicker("mochi-dev-ultimate-second", ultimates.second);
        first.addEventListener("change", render);
        second.addEventListener("change", render);
        if (ultimates.first.length) line(talentCard, "一轉", first);
        if (ultimates.second.length) line(talentCard, "二轉", second);
        for (const node of [ultimates.first.find(item => item.id === first.value),
          ultimates.second.find(item => item.id === second.value)]) {
          if (!node) continue;
          const description = document.createElement("p");
          description.className = "mochi-dev-muted";
          const lang = Be.lang;
          try {
            Be.lang = "zh-TW";
            description.textContent = `${d(node.name)}：${d(node.desc(1))}`;
          } finally {
            Be.lang = lang;
          }
          talentCard.append(description);
        }
        const note = document.createElement("p");
        note.className = "mochi-dev-muted";
        note.textContent = "各選一個最終天賦，忽略前置與點數；套用會取代角色頁列出的所有終極天賦（包括技能頁選擇），不自動裝備技能。";
        talentCard.append(note,
          button("套用最終天賦", !combatReady, () =>
            applyUltimateChoices(combatWorld(), first.value, second.value)),
          button("還原原有天賦", !combatReady, () => restoreUltimateChoices(combatWorld())));
      }
      return;
    }

    if (activeTab === "skills") {
      const registry = card("職業技能");
      const slotIds = [game.basicAttack, ...game.slots].slice(0, game.maxSkills + 1);
      while (slotIds.length < game.maxSkills + 1) slotIds.push(null);
      const selected = drafts.get("mochi-dev-skill") ?? slotIds.find(Boolean) ?? "";
      const slots = document.createElement("div");
      slots.className = "mochi-dev-slots";
      slots.style.setProperty("--dev-slots", String(Math.max(4, game.maxSkills + 1)));
      for (const [index, slotId] of slotIds.entries()) {
        const slot = document.createElement("button");
        slot.type = "button";
        slot.className = `mochi-dev-slot ${slotId ? "filled" : "empty"}${selected === slotId ? " selected" : ""}${slotId === game.basicAttack ? " basic" : ""}`;
        slot.dataset.slot = String(index);
        if (slotId) {
          const icon = document.createElement("img");
          icon.src = iconUrl(game, slotId);
          icon.alt = skillName(we[slotId], slotId);
          slot.append(icon);
          const level = document.createElement("span");
          level.className = "slot-level";
          level.textContent = String(game.skillLevel(slotId));
          slot.append(level);
          if (combat.paused.has(slotId)) {
            const paused = document.createElement("span");
            paused.className = "slot-pause";
            paused.setAttribute("aria-hidden", "true");
            slot.append(paused);
          }
          slot.title = `${skillName(we[slotId], slotId)} · 等級 ${game.skillLevel(slotId)}`;
          slot.addEventListener("click", () => {
            drafts.set("mochi-dev-skill", slotId);
            render();
          });
        } else {
          slot.textContent = "+";
          slot.title = "選擇此欄位的技能";
          slot.addEventListener("click", () => {
            drafts.set("mochi-dev-slot-open", String(index));
            drafts.set("mochi-dev-skill", "");
            render();
          });
        }
        slots.append(slot);
      }
      registry.append(slots);
      const openSlot = drafts.get("mochi-dev-slot-open") !== undefined;
      if (openSlot || !selected) {
        const picker = searchableSelect("mochi-dev-skill", [...classSkills.values()].map(def => {
          const reason = addableSkillReason(game, def.id, classSkills);
          return [def.id, `${skillName(def, def.id)}${reason ? ` · ${reason}` : ""}`, !!reason, iconUrl(game, def.id)];
        }), "搜尋職業技能…");
        registry.append(picker.wrapper);
        picker.control.addEventListener("change", () => {
          drafts.set("mochi-dev-skill", picker.control.value);
          render();
        });
        const picked = picker.control.value;
        const reason = addableSkillReason(game, picked, classSkills);
        registry.append(button("裝備所選技能", !combatReady || !!reason, () => {
          const result = addSkill(world(), picked, classSkills);
          drafts.delete("mochi-dev-slot-open");
          drafts.set("mochi-dev-skill", picked);
          return result;
        }));
        if (reason) {
          const note = document.createElement("p");
          note.className = "mochi-dev-disabled-note";
          note.textContent = reason;
          registry.append(note);
        }
      }
      const id = drafts.get("mochi-dev-skill") || selected;
      const def = classSkills.get(id);
      const weapon = game.weapons.find(item => item.id === id);
      const active = !!weapon || game.passives.has(id);

      if (active) {
        const detail = card("技能設定");
        const head = document.createElement("div");
        head.className = "mochi-dev-skill-head";
        const icon = document.createElement("img");
        icon.src = iconUrl(game, id);
        icon.alt = skillName(def, id);
        const info = document.createElement("div");
        const name = document.createElement("div");
        name.className = "mochi-dev-skill-name";
        name.textContent = skillName(def, id);
        const meta = document.createElement("div");
        meta.className = "mochi-dev-muted";
        meta.textContent = `${weapon ? "主動技能" : "被動技能"} · ${combat.paused.has(id) ? "已暫停" : "運行中"}`;
        info.append(name, meta);
        head.append(icon, info);
        detail.append(head);
        if (id !== game.basicAttack) {
          const remove = button("移除技能", !combatReady, () => {
            const result = removeSkill(world(), id);
            drafts.delete("mochi-dev-skill");
            return result;
          });
          detail.append(remove);
        }
        const levelGrid = document.createElement("div");
        levelGrid.className = "mochi-dev-grid";
        levelGrid.append(Object.assign(document.createElement("span"), { textContent: "等級" }),
          stepper(`mochi-dev-level-${id}`, game.skillLevel(id), 1, 999,
            value => setSkillLevel(world(), id, value), 1, !combatReady));
        detail.append(levelGrid);

        if (weapon) {
          const pause = document.createElement("label");
          pause.className = "mochi-dev-toggle";
          const pauseInput = document.createElement("input");
          pauseInput.type = "checkbox";
          pauseInput.checked = combat.paused.has(id);
          pauseInput.addEventListener("change", () => {
            try { message.textContent = togglePause(id); } catch (error) { message.textContent = error.message; }
            render();
          });
          pause.append(pauseInput, document.createTextNode(combat.paused.has(id) ? "已暫停" : "運行中"));
          const resetReason = resettable(weapon) ? "" :
            weapon.isCasting?.() ? "技能施放中，請等待施放完成" : "冷卻已完成";
          const reset = button("重設冷卻", !combatReady || !!resetReason, () => {
            const selected = world().weapons.find(item => item.id === id);
            if (!selected || !resettable(selected)) throw new Error(resetReason || "無法重設冷卻");
            selected.timer = 0;
            return `${skillName(we[id], id)}冷卻已重設`;
          });
          reset.title = resetReason;
          detail.append(pause, reset);

          const upgrades = document.createElement("div");
          upgrades.className = "mochi-dev-grid";
          for (const key of [...new Set(weapon.upgradeAspects())]) {
            const range = upgradeRange(weapon, key);
            if (!range || range.max <= range.min) continue;
            upgrades.append(Object.assign(document.createElement("span"), { textContent: range.label }),
              stepper(`mochi-dev-up-${id}-${key}`, range.current, range.min, range.max,
                value => setUpgradeValue(world(), weapon, key, value), range.step, !combatReady));
          }
          for (const effect of weapon.effects) {
            if (effect.when && !effect.when(game)) continue;
            const key = `effect:${effect.key}`;
            const range = upgradeRange(weapon, key);
            if (!range || range.max <= range.min) continue;
            upgrades.append(Object.assign(document.createElement("span"), { textContent: range.label }),
              stepper(`mochi-dev-up-${id}-${effect.key}`, range.current, range.min, range.max,
                value => setUpgradeValue(world(), weapon, key, value), range.step, !combatReady));
          }
          detail.append(upgrades);
        } else {
          const passive = document.createElement("p");
          passive.className = "mochi-dev-muted";
          passive.textContent = "被動技能等級會立即更新角色能力；被動技能無法施放或暫停。";
          detail.append(passive);
        }
        const capstones = skillCapstones(id);
        if (capstones.length) {
          const eligible = capstones.filter(node => node.job === character.job);
          const pickerId = `mochi-dev-capstone-${id}`;
          const picker = select(pickerId, [["", "無"], ...capstones.map(node => [
            node.id, `${chineseText(_e(node.job).name)} · ${chineseText(node.name)}`,
            node.job !== character.job
          ])]);
          if (!drafts.has(pickerId)) {
            picker.value = eligible.find(node => (combat.devTalents[node.id] ?? 0) > 0)?.id ?? "";
          }
          picker.addEventListener("change", render);
          line(detail, "終極天賦", picker);
          const chosen = capstones.find(node => node.id === picker.value);
          if (chosen) {
            const description = document.createElement("p");
            description.className = "mochi-dev-muted";
            description.textContent = chineseText(chosen.desc(1));
            detail.append(description);
          }
          const note = document.createElement("p");
          note.className = "mochi-dev-muted";
          note.textContent = eligible.length
            ? "僅影響本局；此技能的其他終極天賦會被取代。"
            : "請建立對應的二轉角色以測試此技能的終極天賦。";
          detail.append(note, button("套用技能終極天賦", !combatReady || !eligible.length,
            () => applySkillCapstone(combatWorld(), id, picker.value)));
        }
      }

      const pauseCard = card("暫停技能");
      const pauseMeta = document.createElement("p");
      pauseMeta.className = "mochi-dev-muted";
      pauseMeta.textContent = `已暫停 ${combat.paused.size}/${pausableWeapons(game).length} 個主動技能`;
      pauseCard.append(pauseMeta,
        button("全部暫停", !combatReady || pausableWeapons(game).every(weapon => combat.paused.has(weapon.id)), () => {
          for (const weapon of pausableWeapons(combatWorld())) if (!combat.paused.has(weapon.id)) installPause(game, weapon.id);
          return "所有主動技能已暫停";
        }),
        button("全部恢復", !combatReady || !combat.paused.size, () => {
          combatWorld(); clearPauseState(); return "所有主動技能已恢復";
        }));

      const deityCard = card("技能神性");
      const deityIds = game.skillDeitySkills().filter(skillId => classSkills.has(skillId));
      const deityPicker = { control: select("mochi-dev-deity",
        [["", "無"], ...deityIds.map(skillId => [skillId, skillName(we[skillId], skillId)])]) };
      if (game.runItems.skillDeity()?.item && !drafts.has("mochi-dev-deity")) {
        deityPicker.control.value = game.runItems.skillDeity().item;
      }
      deityPicker.control.addEventListener("change", render);
      const deityRow = document.createElement("div");
      deityRow.className = "mochi-dev-deity-row";
      const selectedDeity = deityPicker.control.value;
      const deityReason = !deityIds.length ? "沒有符合神性條件的職業主動技能" :
        selectedDeity ? "" : "請選擇技能神性";
      const existing = game.runItems.skillDeity();
      deityRow.append(deityPicker.control, stepper("mochi-dev-deity-rank",
        existing?.item === selectedDeity ? existing.vals.length : Math.max(1, WE(game.level)),
        1, Math.max(1, WE(kh)), value => setDeity(world(), selectedDeity, value),
        1, !combatReady || !!deityReason, deityReason));
      deityCard.append(deityRow);
      const deityActions = document.createElement("div");
      deityActions.className = "mochi-dev-deity-actions";
      const learn = button("◆", !combatReady || !!deityReason, () => setDeity(world(), selectedDeity,
        Number(document.getElementById("mochi-dev-deity-rank")?.value ?? 1)));
      learn.className = `${learn.className} mochi-dev-icon-action`;
      learn.title = "學習所選神性";
      const cancel = button("✕", !combatReady || !existing, () => removeDeity(world()));
      cancel.className = `${cancel.className} mochi-dev-icon-action`;
      cancel.title = "移除神性";
      deityActions.append(learn, cancel);
      deityCard.append(deityActions);
      if (deityReason) {
        const note = document.createElement("p");
        note.className = "mochi-dev-disabled-note";
        note.textContent = deityReason;
        deityCard.append(note);
      }
      return;
    }

    const stageMonsterIds = new Set((game.script.waves ?? []).flatMap(wave => wave.pool ?? []));
    if (Array.isArray(game.mixPool)) for (const id of game.mixPool) stageMonsterIds.add(id);
    const monsters = [];
    for (const id of stageMonsterIds) {
      const def = Xe[id];
      if (!def || def.boss || def.t3) continue;
      monsters.push([`${id}:normal`, id, def, "Normal", false]);
      monsters.push([`${id}:elite`, id, def, "Elite", true]);
    }
    const bossIds = new Set((game.script.bosses ?? []).map(item => item.id));
    if (game.rareId) bossIds.add(game.rareId);
    for (const id of bossIds) {
      const def = Xe[id];
      if (def) monsters.push([`${id}:boss`, id, def, def.boss === "mvp" ? "MVP" : "Boss", false]);
    }
    const canSpawn = ([, id, def]) => !!def && !def.t3 && !!re.sheets.get(def.sprite ?? id);
    const monsterCard = card("關卡怪物");
    const spawnCard = card("自動生成");
    spawnCard.append(button(`自動生成：${combat?.pausedSpawn ? "關閉" : "開啟"}`, !combatReady, () => {
      const current = combatWorld();
      if (combat.pausedSpawn) restoreSpawning(); else disableSpawning(current);
      return `自動生成已${combat.pausedSpawn ? "關閉" : "開啟"}`;
    }));
    const picker = searchableSelect("mochi-dev-monster", monsters.map(entry => [
      entry[0], `${skillName(entry[2], entry[1])} · ${{Normal:"普通", Elite:"菁英", Boss:"首領", MVP:"頭目"}[entry[3]]}${canSpawn(entry) ? "" : " · 缺少圖像"}`, !canSpawn(entry),
    ]), "搜尋關卡怪物…");
    monsterCard.append(picker.wrapper);
    const stopRow = document.createElement("div");
    stopRow.className = "mochi-dev-row mochi-dev-monster-controls";
    const stopMovement = document.createElement("label");
    stopMovement.className = "mochi-dev-toggle";
    const stopMovementInput = document.createElement("input");
    stopMovementInput.id = "mochi-dev-stop-movement";
    stopMovementInput.type = "checkbox";
    stopMovementInput.checked = drafts.get(stopMovementInput.id) === "true";
    stopMovementInput.addEventListener("change", () => {
      drafts.set(stopMovementInput.id, String(stopMovementInput.checked));
      try { for (const enemy of combat.monsters) controlManualMonster(enemy, { movement: stopMovementInput.checked }); }
      catch (error) { message.textContent = error.message; }
    });
    stopMovement.append(stopMovementInput, document.createTextNode("停止移動"));
    const stopAttack = document.createElement("label");
    stopAttack.className = "mochi-dev-toggle";
    const stopAttackInput = document.createElement("input");
    stopAttackInput.id = "mochi-dev-stop-attack";
    stopAttackInput.type = "checkbox";
    stopAttackInput.checked = drafts.get(stopAttackInput.id) === "true";
    stopAttackInput.addEventListener("change", () => {
      drafts.set(stopAttackInput.id, String(stopAttackInput.checked));
      try { for (const enemy of combat.monsters) controlManualMonster(enemy, { attack: stopAttackInput.checked }); }
      catch (error) { message.textContent = error.message; }
    });
    stopAttack.append(stopAttackInput, document.createTextNode("停止攻擊"));
    const invulnerable = document.createElement("label");
    invulnerable.className = "mochi-dev-toggle";
    const invulnerableInput = document.createElement("input");
    invulnerableInput.id = "mochi-dev-monster-invulnerable";
    invulnerableInput.type = "checkbox";
    invulnerableInput.checked = drafts.get(invulnerableInput.id) === "true";
    invulnerableInput.addEventListener("change", () => {
      drafts.set(invulnerableInput.id, String(invulnerableInput.checked));
      try { for (const enemy of combat.monsters) controlManualMonster(enemy, { invulnerable: invulnerableInput.checked }); }
      catch (error) { message.textContent = error.message; }
    });
    invulnerable.append(invulnerableInput, document.createTextNode("怪物無敵"));
    stopRow.append(stopMovement, stopAttack, invulnerable);
    monsterCard.append(stopRow);
    const quantity = number("mochi-dev-quantity", 1, 1, maxSpawn);
    quantity.disabled = !combatReady;
    monsterCard.append(quantity, button("生成怪物", !combatReady || !picker.control.value, async () => {
      let current = combatWorld();
      const selected = monsters.find(entry => entry[0] === picker.control.value);
      if (!selected) throw new Error("所選怪物已失效");
      const [, id, def, kind, elite] = selected;
      const count = Number(quantity.value);
      if (!canSpawn(selected)) throw new Error("此關卡無法載入該怪物圖像");
      if (!Number.isInteger(count) || count < 1 || count > maxSpawn) throw new Error(`數量須在 1–${maxSpawn} 之間`);
      for (const enemy of combat.monsters) if (enemy.removed || !current.enemies.includes(enemy)) combat.monsters.delete(enemy);
      if (combat.monsters.size + count > maxTracked) throw new Error(`最多可追蹤 ${maxTracked} 隻手動生成的怪物`);
      await re.loadSheets([def.sprite ?? id]);
      current = combatWorld();
      let spawned = 0;
      for (let i = 0; i < count; i++) {
        let point = null;
        for (let j = 0; j < 16; j++) {
          const angle = 2 * Math.PI * (i + j) / 16, radius = 120 + 20 * (j % 4);
          let x = current.player.x + Math.cos(angle) * radius, y = current.player.y + Math.sin(angle) * radius;
          if (current.walk) { const nearest = current.walk.nearestReachable(x, y); if (!nearest) continue; [x, y] = nearest; }
          if (current.spawnable(x, y)) { point = { x, y }; break; }
        }
        if (!point) throw new Error(`找不到有效的生成位置；已生成 ${spawned} 隻怪物`);
        const enemy = kind === "Boss" || kind === "MVP"
          ? current.spawnBoss(id, point.x, point.y)
          : current.spawnEnemy(id, (1 + current.waveTime / (current.script.hpGrowth ?? 240)) * current.mobHp, false, point, elite);
        if (!enemy) throw new Error(`遊戲無法生成怪物 ${id}`);
        combat.monsters.add(enemy);
        controlManualMonster(enemy, {
          movement: stopMovementInput.checked,
          attack: stopAttackInput.checked,
          invulnerable: invulnerableInput.checked,
        });
        spawned++;
      }
      return `已生成 ${spawned} 隻怪物`;
    }), button(`移除手動生成的怪物（${combat.monsters.size}）`, !combatReady || !combat.monsters.size, () => {
      const current = combatWorld();
      let removed = 0;
      for (const enemy of combat.monsters) {
        if (current.enemies.includes(enemy) && !enemy.removed) { current.vanishEnemy(enemy); removed++; }
        combat.monsters.delete(enemy);
      }
      return `已移除 ${removed} 隻手動生成的怪物`;
    }));
  }

  document.addEventListener("click", event => {
    const icon = event.target.closest?.("#skillbar [data-skill]");
    if (!icon) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      const id = icon.dataset.skill;
      combatWorld();
      if (!ownedWorld.weapons.some(weapon => weapon.id === id)) {
        throw new Error(`被動技能 ${id} 無法暫停`);
      }
      message.textContent = togglePause(id);
    } catch (error) {
      console.error("Dev launcher skill pause failed:", error);
      message.textContent = error.message;
    }
    render();
  }, true);

  render();
  setInterval(() => {
    if (!busy && !panel.contains(document.activeElement)) {
      try { render(); syncSkillIndicators(); } catch (error) {
        console.error("Dev launcher refresh failed:", error);
        message.textContent = error.message;
      }
    }
  }, 1500);
})();
