(function () {
  "use strict";

  const cfg = window.APP_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle("hidden", !on);

  if (!cfg.SUPABASE_URL || /YOUR-PROJECT/.test(cfg.SUPABASE_URL)) {
    $("loading").textContent = "Setup pending: add your Supabase URL and anon key in js/config.js";
    return;
  }
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  const PAGE = 50;
  let all = [], view = [], page = 0, sortKey = "created_at", sortDir = -1;

  const COLS = [
    ["created_at", "Date / തീയതി"],
    ["samastha_membership_no", "Membership No / മെമ്പർഷിപ്പ് നമ്പർ"],
    ["name", "Name / പേര്"],
    ["whatsapp", "WhatsApp / വാട്സ്ആപ്പ്"],
    ["active_whatsapp", "Current WhatsApp / നിലവിലെ വാട്സ്ആപ്പ്"],
    ["mekhala", "Mekhala / മേഖല"],
    ["has_icf_membership", "ICF Membership? / ഐസിഎഫ് മെമ്പർഷിപ്പ്"],
    ["icf_membership_no", "ICF Membership No / ഐസിഎഫ് നമ്പർ"],
    ["country", "Country / രാജ്യം"],
    ["chapter", "Chapter / ചാപ്റ്റർ"],
    ["region", "Region / റീജിയൻ"],
    ["division", "Division / ഡിവിഷൻ"],
    ["unit", "Unit / യൂണിറ്റ്"],
    ["position", "Position / സ്ഥാനം"],
    ["updated_at", "Last edited by participant / തിരുത്തിയത്"],
  ];

  // ---------- auth ----------
  async function boot() {
    const { data: { session } } = await sb.auth.getSession();
    if (session) await enter(session); else showLogin();
  }
  function showLogin(msg) {
    show("loading", false); show("dashView", false); show("loginView", true);
    if (msg) { $("loginError").textContent = msg; show("loginError", true); }
  }
  async function enter(session) {
    const { data: ok, error } = await sb.rpc("sm_is_admin");
    if (error || !ok) {
      await sb.auth.signOut();
      return showLogin("This account is not an admin. Ask the owner to add your email to sm_admin_users.");
    }
    $("whoami").textContent = session.user.email;
    show("loginView", false); show("dashView", true);
    await load();
  }
  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    show("loginError", false);
    $("loginBtn").disabled = true;
    const { data, error } = await sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    $("loginBtn").disabled = false;
    if (error) return showLogin("Login failed: " + error.message);
    show("loading", true);
    await enter(data.session);
  });
  $("logoutBtn").addEventListener("click", async () => { await sb.auth.signOut(); all = []; showLogin(); });

  // ---------- data ----------
  async function load() {
    show("loading", true); show("dashError", false);
    try {
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from("sm_registrations").select("*")
          .order("created_at", { ascending: false }).range(from, from + 999);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 1000) break;
      }
      all = rows;
      buildFilters(true);
      render();
      stats();
    } catch (err) {
      $("dashError").textContent = "Could not load data: " + (err.message || err);
      show("dashError", true);
    } finally {
      show("loading", false);
    }
  }
  $("refreshBtn").addEventListener("click", load);

  // ---------- stats ----------
  function stats() {
    const today = new Date().toDateString();
    $("sTotal").textContent = all.length;
    $("sToday").textContent = all.filter((r) => new Date(r.created_at).toDateString() === today).length;
    $("sIcf").textContent = all.filter((r) => r.has_icf_membership).length;
    const byC = countBy(all, "country");
    $("sCountries").textContent = Object.keys(byC).length;
    const max = Math.max(1, ...Object.values(byC));
    const box = $("byCountry"); box.innerHTML = "";
    Object.entries(byC).sort((a, b) => b[1] - a[1]).forEach(([c, n]) => {
      const row = document.createElement("div"); row.className = "bar"; row.title = "Filter by " + c;
      row.innerHTML = `<span class="bar-name"></span><div class="bar-track"><div class="bar-fill" style="width:${(n / max) * 100}%"></div></div><span class="bar-n">${n}</span>`;
      row.querySelector(".bar-name").textContent = c;
      row.addEventListener("click", () => { $("fCountry").value = c; cascade("fCountry"); });
      box.append(row);
    });
    if (!all.length) box.innerHTML = '<div class="muted">No registrations yet.</div>';
  }
  function countBy(rows, key) {
    return rows.reduce((m, r) => { const k = r[key] || "—"; m[k] = (m[k] || 0) + 1; return m; }, {});
  }

  // ---------- filters ----------
  const F = [
    ["fCountry", "country", "All countries"],
    ["fChapter", "chapter", "All chapters"],
    ["fRegion", "region", "All regions"],
    ["fDivision", "division", "All divisions"],
    ["fUnit", "unit", "All units"],
  ];
  function filterRows(uptoIdx) {
    // apply hierarchy filters before index uptoIdx (for cascading option lists)
    return all.filter((r) => F.slice(0, uptoIdx).every(([id, key]) => !$(id).value || (r[key] || "") === $(id).value));
  }
  function setOptions(sel, values, label) {
    const cur = sel.value;
    sel.innerHTML = "";
    sel.add(new Option(label, ""));
    values.forEach((v) => sel.add(new Option(v, v)));
    sel.value = values.includes(cur) ? cur : "";
  }
  function buildFilters(includePositions) {
    F.forEach(([id, key, label], i) => {
      const vals = [...new Set(filterRows(i).map((r) => r[key]).filter(Boolean))].sort();
      setOptions($(id), vals, label);
      $(id).classList.toggle("hidden", vals.length === 0 && i > 0);
    });
    if (includePositions) {
      setOptions($("fPosition"), [...new Set(all.map((r) => r.position).filter(Boolean))].sort(), "All positions");
    }
  }
  function cascade(changedId) {
    const idx = F.findIndex(([id]) => id === changedId);
    F.slice(idx + 1).forEach(([id]) => ($(id).value = ""));
    buildFilters(false);
    page = 0; render();
  }
  F.forEach(([id]) => $(id).addEventListener("change", () => cascade(id)));
  ["fPosition", "fIcf"].forEach((id) => $(id).addEventListener("change", () => { page = 0; render(); }));
  let t; $("fSearch").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { page = 0; render(); }, 200); });
  $("clearBtn").addEventListener("click", () => {
    $("fSearch").value = ""; $("fPosition").value = ""; $("fIcf").value = "";
    F.forEach(([id]) => ($(id).value = "")); buildFilters(false); page = 0; render();
  });

  function applyFilters() {
    const q = $("fSearch").value.trim().toLowerCase();
    const pos = $("fPosition").value, icf = $("fIcf").value;
    return filterRows(F.length).filter((r) => {
      if (pos && r.position !== pos) return false;
      if (icf === "yes" && !r.has_icf_membership) return false;
      if (icf === "no" && r.has_icf_membership) return false;
      if (q) {
        const hay = [r.samastha_membership_no, r.name, r.whatsapp, r.active_whatsapp, r.mekhala, r.icf_membership_no, r.unit, r.region, r.position]
          .join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // ---------- table ----------
  const fmtDate = (s) => new Date(s).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  function render() {
    view = applyFilters().sort((a, b) => {
      const x = a[sortKey] ?? "", y = b[sortKey] ?? "";
      return (x > y ? 1 : x < y ? -1 : 0) * sortDir;
    });
    const pages = Math.max(1, Math.ceil(view.length / PAGE));
    page = Math.min(page, pages - 1);
    const tb = document.querySelector("#tbl tbody"); tb.innerHTML = "";
    view.slice(page * PAGE, page * PAGE + PAGE).forEach((r) => {
      const tr = document.createElement("tr");
      const cells = [fmtDate(r.created_at) + (r.updated_at ? "  ✎ edited" : ""), r.samastha_membership_no, r.name, r.whatsapp, r.active_whatsapp || "", r.mekhala,
        r.has_icf_membership ? r.icf_membership_no : "—", r.country, r.chapter || "", r.region, r.division || "", r.unit, r.position];
      cells.forEach((v, i) => { const td = document.createElement("td"); td.textContent = v ?? ""; if (i === 2 || i === 5) td.className = "wrap"; tr.append(td); });
      const td = document.createElement("td");
      const del = document.createElement("button"); del.className = "btn danger small del"; del.textContent = "Delete";
      del.addEventListener("click", () => remove(r));
      td.append(del); tr.append(td); tb.append(tr);
    });
    show("empty", view.length === 0);
    $("countLabel").textContent = view.length === all.length ? `${all.length} registrations` : `Showing ${view.length} of ${all.length} registrations`;
    $("pageLabel").textContent = `Page ${page + 1} of ${pages}`;
    $("prevBtn").disabled = page === 0; $("nextBtn").disabled = page >= pages - 1;
    document.querySelectorAll("th[data-sort]").forEach((th) => {
      th.classList.toggle("asc", th.dataset.sort === sortKey && sortDir === 1);
      th.classList.toggle("desc", th.dataset.sort === sortKey && sortDir === -1);
    });
    $("exportBtn").textContent = `⬇ Export to Excel (${view.length})`;
  }
  document.querySelectorAll("th[data-sort]").forEach((th) => th.addEventListener("click", () => {
    if (sortKey === th.dataset.sort) sortDir *= -1; else { sortKey = th.dataset.sort; sortDir = 1; }
    render();
  }));
  $("prevBtn").addEventListener("click", () => { page--; render(); });
  $("nextBtn").addEventListener("click", () => { page++; render(); });

  async function remove(r) {
    if (!confirm(`Delete registration of ${r.name} (${r.samastha_membership_no})? This cannot be undone.`)) return;
    const { error } = await sb.from("sm_registrations").delete().eq("id", r.id);
    if (error) { alert("Delete failed: " + error.message); return; }
    all = all.filter((x) => x.id !== r.id);
    buildFilters(true); stats(); render();
  }

  // ---------- export ----------
  $("exportBtn").addEventListener("click", () => {
    if (!view.length) { alert("Nothing to export."); return; }
    const wb = XLSX.utils.book_new();

    const header = ["#", ...COLS.map((c) => c[1])];
    const body = view.map((r, i) => [i + 1, ...COLS.map(([k]) =>
      (k === "created_at" || k === "updated_at") ? (r[k] ? fmtDate(r[k]) : "") : k === "has_icf_membership" ? (r[k] ? "Yes / ഉണ്ട്" : "No / ഇല്ല") : (r[k] ?? ""))]);
    const ws = XLSX.utils.aoa_to_sheet([header, ...body]);
    ws["!cols"] = header.map((h, i) => ({ wch: Math.min(40, Math.max(6, ...[h, ...body.map((b) => b[i])].map((v) => String(v).length))) + 2 }));
    ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: body.length, c: header.length - 1 } }) };
    ws["!freeze"] = { xSplit: 0, ySplit: 1 };
    XLSX.utils.book_append_sheet(wb, ws, "Registrations");

    // Summary: Country → Chapter → Region → Division → Unit counts
    const groups = {};
    view.forEach((r) => {
      const k = [r.country, r.chapter || "", r.region, r.division || "", r.unit].join("\u0001");
      groups[k] = (groups[k] || 0) + 1;
    });
    const sum = [["Country", "Chapter", "Region", "Division", "Unit", "Registrations"]];
    Object.keys(groups).sort().forEach((k) => sum.push([...k.split("\u0001"), groups[k]]));
    sum.push([], ["", "", "", "", "TOTAL", view.length]);
    const ws2 = XLSX.utils.aoa_to_sheet(sum);
    ws2["!cols"] = [16, 12, 24, 24, 28, 14].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws2, "Summary by Unit");

    const byCountry = [["Country", "Registrations"], ...Object.entries(countBy(view, "country")).sort((a, b) => b[1] - a[1])];
    const ws3 = XLSX.utils.aoa_to_sheet(byCountry);
    ws3["!cols"] = [{ wch: 20 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws3, "By Country");

    const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
    XLSX.writeFile(wb, `ulama-presitting-registrations-${stamp}.xlsx`);
  });

  sb.auth.onAuthStateChange((evt) => { if (evt === "SIGNED_OUT") showLogin(); });
  boot();
})();
