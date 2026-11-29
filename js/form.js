(function () {
  "use strict";

  const H = window.ICF_HIERARCHY || {};
  const POSITIONS = (window.ICF_POSITIONS || []).filter(Boolean);
  const NONE = "ഇല്ല";
  const cfg = window.APP_CONFIG || {};
  const configured = cfg.SUPABASE_URL && !/YOUR-PROJECT/.test(cfg.SUPABASE_URL) &&
                     cfg.SUPABASE_ANON_KEY && !/YOUR-ANON/.test(cfg.SUPABASE_ANON_KEY);
  const sb = configured && window.supabase
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: false } })
    : null;

  const $ = (id) => document.getElementById(id);
  const form = $("regForm");
  const el = {
    country: $("country"), chapter: $("chapter"), region: $("region"),
    division: $("division"), unit: $("unit"),
  };
  const wrap = {
    chapter: $("chapterWrap"), division: $("divisionWrap"), icfNo: $("icfNoWrap"),
    unit: $("unitWrap"), position: $("positionWrap"),
  };
  const shown = (w) => !w.classList.contains("hidden");
  const setShown = (w, on) => w.classList.toggle("hidden", !on);

  if (!configured) $("configWarn").classList.remove("hidden");

  // ---------- helpers ----------
  function fill(select, values, placeholder) {
    select.innerHTML = "";
    select.add(new Option(placeholder, ""));
    values.forEach((v) => select.add(new Option(v === "" ? "— ഡിവിഷൻ ഇല്ല / No division —" : v, v === "" ? "__none__" : v)));
    select.value = "";
    select.disabled = values.length === 0;
  }
  const keys = (o) => Object.keys(o || {});
  const realKeys = (o) => keys(o).filter((k) => k !== "");
  const val = (select) => (select.value === "__none__" ? "" : select.value);

  // ICF member? "yes" → full hierarchy + position. "no" / not answered → only country + region.
  const isMember = () => form.has_icf_membership.value === "yes";

  // ---------- cascade ----------
  fill(el.country, keys(H), "രാജ്യം തിരഞ്ഞെടുക്കുക · Select country");
  fill(el.region, [], "റീജിയൻ · Select region");
  fill(el.unit, [], "യൂണിറ്റ് · Select unit");

  function chaptersNode() { return H[el.country.value] || null; }
  // All regions of the country, across every chapter (used when chapter isn't asked)
  function allRegions() {
    const c = chaptersNode(); const out = {};
    keys(c).forEach((ch) => Object.assign(out, c[ch]));
    return out;
  }
  // Which chapter a region belongs to (region names are unique within a country)
  function chapterOfRegion(region) {
    const c = chaptersNode();
    return keys(c).find((ch) => c[ch] && region in c[ch]) || "";
  }
  function regionsNode() {
    const c = chaptersNode(); if (!c) return null;
    if (shown(wrap.chapter)) return el.chapter.value ? c[el.chapter.value] : null;
    return allRegions();
  }
  function divisionsNode() { const r = regionsNode(); return r && el.region.value ? r[el.region.value] : null; }
  function unitsList() {
    const d = divisionsNode(); if (!d) return [];
    if (shown(wrap.division)) return el.division.value ? d[val(el.division)] || [] : [];
    return d[""] || d[keys(d)[0]] || [];
  }

  function onCountry() {
    const chapters = realKeys(chaptersNode());
    if (isMember() && chapters.length) {
      setShown(wrap.chapter, true);
      fill(el.chapter, chapters, "ചാപ്റ്റർ · Select chapter");
    } else {
      setShown(wrap.chapter, false);
      fill(el.chapter, [], "");
    }
    onChapter();
  }
  function onChapter() {
    fill(el.region, keys(regionsNode()).sort(), "റീജിയൻ · Select region");
    onRegion();
  }
  function onRegion() {
    const d = divisionsNode();
    if (isMember() && realKeys(d).length > 0) {
      setShown(wrap.division, true);
      // "" (no division) is kept as an explicit choice if a region mixes both
      fill(el.division, keys(d).sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b))), "ഡിവിഷൻ · Select division");
    } else {
      setShown(wrap.division, false);
      fill(el.division, [], "");
    }
    onDivision();
  }
  function onDivision() { fill(el.unit, unitsList(), "യൂണിറ്റ് · Select unit"); renumber(); }

  function renumber() {
    let n = 7; // 6 = country, 7 = region
    if (shown(wrap.division)) $("divNum").textContent = ++n;
    if (shown(wrap.unit)) $("unitNum").textContent = ++n;
    if (shown(wrap.position)) $("posNum").textContent = ++n;
  }

  el.country.addEventListener("change", onCountry);
  el.chapter.addEventListener("change", onChapter);
  el.region.addEventListener("change", onRegion);
  el.division.addEventListener("change", onDivision);

  // ---------- ICF membership toggle ----------
  function applyMembership() {
    const yes = isMember();
    setShown(wrap.icfNo, yes);
    setShown(wrap.unit, yes);
    setShown(wrap.position, yes);
    $("countryMl").textContent = yes ? "ഐസിഎഫ് മെമ്പർഷിപ്പ് രാജ്യം" : "രാജ്യം";
    $("countryEn").textContent = yes ? "ICF membership country" : "Country";
    ["chapter", "division", "unit", "position", "icf_membership_no"].forEach((f) => setInvalid(f, false));

    // Rebuild the lists but keep the country + region already chosen
    const region = el.region.value;
    onCountry();
    if (region) {
      if (shown(wrap.chapter)) { el.chapter.value = chapterOfRegion(region); onChapter(); }
      el.region.value = region;
      onRegion();
    }
    renumber();
  }
  form.querySelectorAll('input[name="has_icf_membership"]').forEach((r) =>
    r.addEventListener("change", () => {
      applyMembership();
      if (isMember()) $("icf_membership_no").focus();
    })
  );

  // ---------- position ----------
  const posHolder = $("positionHolder");
  let posSelect = null, posOther = null;
  if (POSITIONS.length) {
    posSelect = document.createElement("select");
    posSelect.id = "position";
    const opts = [NONE, ...POSITIONS.filter((p) => p !== NONE)];
    fill(posSelect, opts, "സ്ഥാനം തിരഞ്ഞെടുക്കുക · Select position");
    posSelect.add(new Option("മറ്റുള്ളവ · Other", "__other__"));
    posOther = document.createElement("input");
    posOther.type = "text"; posOther.maxLength = 150; posOther.className = "hidden";
    posOther.placeholder = "സ്ഥാനം എഴുതുക · Type position"; posOther.style.marginTop = "8px";
    posSelect.addEventListener("change", () => posOther.classList.toggle("hidden", posSelect.value !== "__other__"));
    posHolder.append(posSelect, posOther);
    $("positionHint").textContent = 'സ്ഥാനം ഇല്ലെങ്കിൽ "ഇല്ല" തിരഞ്ഞെടുക്കുക · If none, choose "ഇല്ല"';
  } else {
    posOther = document.createElement("input");
    posOther.type = "text"; posOther.id = "position"; posOther.maxLength = 150;
    posHolder.append(posOther);
  }
  function positionValue() {
    if (posSelect && posSelect.value !== "__other__") return posSelect.value.trim();
    return posOther.value.trim();
  }

  // ---------- validation ----------
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
  function setInvalid(field, bad) {
    const f = form.querySelector(`[data-field="${field}"]`);
    if (f) f.classList.toggle("invalid", !!bad);
    return !bad;
  }
  function collect() {
    const has = form.has_icf_membership.value;
    const phone = clean($("whatsapp").value);
    const digits = phone.replace(/\D/g, "");
    const member = has === "yes";
    const data = {
      samastha_membership_no: clean($("samastha_membership_no").value),
      name: clean($("name").value),
      whatsapp: phone,
      mekhala: clean($("mekhala").value),
      has_icf_membership: member,
      icf_membership_no: member ? clean($("icf_membership_no").value) : null,
      country: el.country.value,
      // Chapter is asked only from ICF members; for others it's filled in from the region (Saudi only)
      chapter: shown(wrap.chapter) ? el.chapter.value : (chapterOfRegion(el.region.value) || null),
      region: el.region.value,
      division: member && shown(wrap.division) ? (val(el.division) || null) : null,
      unit: member ? el.unit.value : null,
      position: member ? clean(positionValue()) : null,
    };
    const checks = [
      setInvalid("samastha_membership_no", !data.samastha_membership_no),
      setInvalid("name", data.name.length < 2),
      setInvalid("whatsapp", !/^\+?[\d\s\-()]+$/.test(phone) || digits.length < 8 || digits.length > 15),
      setInvalid("mekhala", !data.mekhala),
      setInvalid("has_icf_membership", !has),
      setInvalid("icf_membership_no", member && !data.icf_membership_no),
      setInvalid("country", !data.country),
      setInvalid("chapter", shown(wrap.chapter) && !el.chapter.value),
      setInvalid("region", !data.region),
      setInvalid("division", member && shown(wrap.division) && !el.division.value),
      setInvalid("unit", member && !data.unit),
      setInvalid("position", member && (!data.position || data.position === "__other__")),
    ];
    return checks.every(Boolean) ? data : null;
  }
  form.addEventListener("input", (e) => {
    const f = e.target.closest("[data-field]");
    if (f) f.classList.remove("invalid");
  });
  form.addEventListener("change", (e) => {
    const f = e.target.closest("[data-field]");
    if (f) f.classList.remove("invalid");
  });

  // ---------- submit ----------
  const btn = $("submitBtn");
  const errBox = $("formError");
  function showError(msg) { errBox.textContent = msg; errBox.classList.remove("hidden"); errBox.scrollIntoView({ behavior: "smooth", block: "center" }); }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errBox.classList.add("hidden");
    const data = collect();
    if (!data) {
      const first = form.querySelector(".invalid");
      if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if ($("website").value) return; // bot
    if (!sb) return showError("Form is not connected to the database yet (js/config.js).");

    btn.disabled = true; btn.textContent = "സമർപ്പിക്കുന്നു… · Submitting…";
    try {
      const { error } = await sb.from("sm_registrations").insert(data);
      if (error) {
        if (error.code === "23505") {
          showError("ഈ മെമ്പർഷിപ്പ് നമ്പർ ഉപയോഗിച്ച് ഇതിനകം രജിസ്റ്റർ ചെയ്തിട്ടുണ്ട്. · This membership number is already registered.");
          setInvalid("samastha_membership_no", true);
        } else {
          showError("സമർപ്പിക്കാൻ കഴിഞ്ഞില്ല, വീണ്ടും ശ്രമിക്കുക. · Could not submit, please try again. (" + error.message + ")");
        }
        return;
      }
      showSuccess(data);
    } catch (err) {
      showError("നെറ്റ്‌വർക്ക് പ്രശ്നം, വീണ്ടും ശ്രമിക്കുക. · Network problem, please try again.");
    } finally {
      btn.disabled = false; btn.textContent = "സമർപ്പിക്കുക · Submit";
    }
  });

  function showSuccess(d) {
    const rows = [
      ["മെമ്പർഷിപ്പ് നമ്പർ", d.samastha_membership_no],
      ["പേര്", d.name],
      ["വാട്സ്ആപ്പ്", d.whatsapp],
      ["രാജ്യം", d.country + (d.chapter ? " · " + d.chapter : "")],
      ["റീജിയൻ", d.region + (d.division ? " · " + d.division : "")],
      ["ഐസിഎഫ് നമ്പർ", d.icf_membership_no],
      ["യൂണിറ്റ്", d.unit],
      ["സ്ഥാനം", d.position],
    ].filter(([, v]) => v);
    const box = $("summary");
    box.innerHTML = "";
    rows.forEach(([k, v]) => {
      const div = document.createElement("div");
      const a = document.createElement("span"); a.textContent = k;
      const b = document.createElement("span"); b.textContent = v;
      div.append(a, b); box.append(div);
    });
    form.classList.add("hidden");
    $("successBox").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  $("againBtn").addEventListener("click", () => {
    form.reset();
    wrap.icfNo.classList.add("hidden");
    if (posOther && posSelect) posOther.classList.add("hidden");
    applyMembership();
    $("successBox").classList.add("hidden");
    form.classList.remove("hidden");
    window.scrollTo({ top: 0 });
  });
})();
