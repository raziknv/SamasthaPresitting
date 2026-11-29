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
  const wrap = { chapter: $("chapterWrap"), division: $("divisionWrap"), icfNo: $("icfNoWrap") };

  if (!configured) $("configWarn").classList.remove("hidden");

  // ---------- helpers ----------
  const titleCase = (s) => s; // values are shown exactly as in the master list
  function fill(select, values, placeholder) {
    select.innerHTML = "";
    const ph = new Option(placeholder, "");
    ph.disabled = false;
    select.add(ph);
    values.forEach((v) => select.add(new Option(v === "" ? "— ഡിവിഷൻ ഇല്ല / No division —" : titleCase(v), v === "" ? "__none__" : v)));
    select.value = "";
    select.disabled = values.length === 0;
  }
  const keys = (o) => Object.keys(o || {});
  const realKeys = (o) => keys(o).filter((k) => k !== "");
  const val = (select) => (select.value === "__none__" ? "" : select.value);

  // ---------- cascade ----------
  fill(el.country, keys(H), "രാജ്യം തിരഞ്ഞെടുക്കുക · Select country");
  fill(el.region, [], "റീജിയൻ · Select region");
  fill(el.unit, [], "യൂണിറ്റ് · Select unit");

  function chaptersNode() { return H[el.country.value] || null; }
  function regionsNode() {
    const c = chaptersNode(); if (!c) return null;
    if (!wrap.chapter.classList.contains("hidden")) return el.chapter.value ? c[el.chapter.value] : null;
    return c[""] || c[keys(c)[0]];
  }
  function divisionsNode() { const r = regionsNode(); return r && el.region.value ? r[el.region.value] : null; }
  function unitsList() {
    const d = divisionsNode(); if (!d) return [];
    if (!wrap.division.classList.contains("hidden")) {
      if (!el.division.value) return [];
      return d[val(el.division)] || [];
    }
    return d[""] || d[keys(d)[0]] || [];
  }

  function onCountry() {
    const c = chaptersNode();
    const chapters = realKeys(c);
    if (c && chapters.length) {
      wrap.chapter.classList.remove("hidden");
      fill(el.chapter, chapters, "ചാപ്റ്റർ · Select chapter");
    } else {
      wrap.chapter.classList.add("hidden");
      fill(el.chapter, [], "");
    }
    onChapter();
  }
  function onChapter() {
    const r = regionsNode();
    fill(el.region, keys(r), "റീജിയൻ · Select region");
    onRegion();
  }
  function onRegion() {
    const d = divisionsNode();
    const divs = keys(d);
    const hasDivisions = realKeys(d).length > 0;
    if (hasDivisions) {
      wrap.division.classList.remove("hidden");
      // "" (no division) is kept as an explicit choice if a region mixes both
      fill(el.division, divs.sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b))), "ഡിവിഷൻ · Select division");
    } else {
      wrap.division.classList.add("hidden");
      fill(el.division, [], "");
    }
    renumber();
    onDivision();
  }
  function onDivision() { fill(el.unit, unitsList(), "യൂണിറ്റ് · Select unit"); }

  function renumber() {
    const divShown = !wrap.division.classList.contains("hidden");
    $("unitNum").textContent = divShown ? "9" : "8";
    $("posNum").textContent = divShown ? "10" : "9";
  }

  el.country.addEventListener("change", onCountry);
  el.chapter.addEventListener("change", onChapter);
  el.region.addEventListener("change", onRegion);
  el.division.addEventListener("change", onDivision);

  // ---------- ICF membership toggle ----------
  form.querySelectorAll('input[name="has_icf_membership"]').forEach((r) =>
    r.addEventListener("change", () => {
      const yes = form.has_icf_membership.value === "yes";
      wrap.icfNo.classList.toggle("hidden", !yes);
      if (yes) $("icf_membership_no").focus();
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
    const data = {
      samastha_membership_no: clean($("samastha_membership_no").value),
      name: clean($("name").value),
      whatsapp: phone,
      mekhala: clean($("mekhala").value),
      has_icf_membership: has === "yes",
      icf_membership_no: has === "yes" ? clean($("icf_membership_no").value) : null,
      country: el.country.value,
      chapter: wrap.chapter.classList.contains("hidden") ? null : el.chapter.value,
      region: el.region.value,
      division: wrap.division.classList.contains("hidden") ? null : (val(el.division) || null),
      unit: el.unit.value,
      position: clean(positionValue()),
    };
    const checks = [
      setInvalid("samastha_membership_no", !data.samastha_membership_no),
      setInvalid("name", data.name.length < 2),
      setInvalid("whatsapp", !/^\+?[\d\s\-()]+$/.test(phone) || digits.length < 8 || digits.length > 15),
      setInvalid("mekhala", !data.mekhala),
      setInvalid("has_icf_membership", !has),
      setInvalid("icf_membership_no", has === "yes" && !data.icf_membership_no),
      setInvalid("country", !data.country),
      setInvalid("chapter", data.chapter !== null && !data.chapter),
      setInvalid("region", !data.region),
      setInvalid("division", !wrap.division.classList.contains("hidden") && !el.division.value),
      setInvalid("unit", !data.unit),
      setInvalid("position", !data.position || data.position === "__other__"),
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
      ["യൂണിറ്റ്", d.unit],
      ["സ്ഥാനം", d.position],
    ];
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
    onCountry();
    $("successBox").classList.add("hidden");
    form.classList.remove("hidden");
    window.scrollTo({ top: 0 });
  });
})();
