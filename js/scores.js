// scores.js: Consolidated student marklist (single/multi-exam, language eligibility, AB, sort, Excel & PDF export)

let selectedScoreExamIds = new Set();
let scoreExamSelectionInitialized = false;

function normalizeLanguageLabel(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const low = s.toLowerCase();
  if (low.startsWith("mal")) return "Malayalam";
  if (low.startsWith("ara")) return "Arabic";
  if (low.startsWith("urd")) return "Urdu";
  if (low.startsWith("san")) return "Sanskrit";
  if (low.startsWith("kan")) return "Kannada";
  if (low.startsWith("tam")) return "Tamil";
  if (low.startsWith("hin")) return "Hindi";
  if (low.startsWith("eng")) return "English";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function isStudentEligibleForExam(stu, exam) {
  const target = normalizeLanguageLabel(exam && exam.targetLanguage);
  if (!target) return true;
  const stuLang = normalizeLanguageLabel(stu && stu.first_language);
  return stuLang !== "" && stuLang.toLowerCase() === target.toLowerCase();
}

function initScoresTab() {
  const batchSel = document.getElementById("scBatchSelect");
  const mentorSel = document.getElementById("scMentorSelect");
  const langSel = document.getElementById("scLanguageSelect");
  if (!batchSel) return;

  // Populate Batch dropdown
  const batches = new Set([activeBatchYear, "2026-27"]);
  allProfiles.forEach(p => {
    if (p.role === "student" && p.batch_year) batches.add(p.batch_year);
  });
  const prevBatch = batchSel.value || selectedBatchFilter || activeBatchYear;
  batchSel.innerHTML = Array.from(batches).sort().reverse()
    .map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}${b === activeBatchYear ? " (Active)" : ""}</option>`).join("");
  batchSel.value = batches.has(prevBatch) ? prevBatch : activeBatchYear;

  // Populate Mentor dropdown
  const mentors = allProfiles.filter(p => p.role === "mentor");
  const prevMentor = mentorSel.value;
  mentorSel.innerHTML = `<option value="">All Mentors</option><option value="__none">Unassigned</option>` +
    mentors.map(m => `<option value="${m.id}">${escapeHtml(m.full_name)}</option>`).join("");
  mentorSel.value = Array.from(mentorSel.options).some(o => o.value === prevMentor) ? prevMentor : "";

  // Populate Language dropdown
  const langs = new Set(["Malayalam", "Arabic", "Urdu", "Sanskrit", "Kannada", "Tamil"]);
  allProfiles.forEach(p => {
    const l = normalizeLanguageLabel(p.first_language);
    if (l) langs.add(l);
  });
  const prevLang = langSel ? langSel.value : "";
  if (langSel) {
    langSel.innerHTML = `<option value="">All Languages</option><option value="__none">Not Set</option>` +
      Array.from(langs).map(l => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join("");
    langSel.value = Array.from(langSel.options).some(o => o.value === prevLang) ? prevLang : "";
  }

  // Default selection: select the newest live exam on first open
  const validIds = new Set(allExams.map(e => e.id));
  selectedScoreExamIds = new Set(Array.from(selectedScoreExamIds).filter(id => validIds.has(id)));
  if (!scoreExamSelectionInitialized && allExams.length > 0) {
    const defaultEx = allExams.find(e => e.isActive) || allExams[0];
    if (defaultEx) selectedScoreExamIds.add(defaultEx.id);
    scoreExamSelectionInitialized = true;
  }

  renderScoreExamCheckboxes();
  renderScoresTable();
}

function toggleScoreExamDropdown(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById("scExamDropdownMenu");
  if (!menu) return;
  menu.classList.toggle("hidden");
  if (!menu.classList.contains("hidden")) {
    const searchEl = document.getElementById("scExamDropdownSearch");
    if (searchEl) searchEl.focus();
  }
}

document.addEventListener("click", (e) => {
  const wrapper = document.getElementById("scExamDropdownWrapper");
  const menu = document.getElementById("scExamDropdownMenu");
  if (wrapper && menu && !wrapper.contains(e.target)) {
    menu.classList.add("hidden");
  }
});

function updateScoreDropdownSummaryLabel() {
  const labelEl = document.getElementById("scExamDropdownLabel");
  if (!labelEl) return;
  const chosen = allExams.filter(e => selectedScoreExamIds.has(e.id));
  if (chosen.length === 0) {
    labelEl.innerText = "No exams selected — click to choose exams";
  } else if (chosen.length === 1) {
    labelEl.innerText = `1 Exam Selected: ${chosen[0].title} (${chosen[0].subject})`;
  } else {
    labelEl.innerText = `${chosen.length} Exams Selected: ${chosen.map(e => e.title).join(", ")}`;
  }
}

function renderScoreExamCheckboxes() {
  const container = document.getElementById("scExamChecklist");
  updateScoreDropdownSummaryLabel();
  if (!container) return;

  if (allExams.length === 0) {
    container.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">No exams published yet.</p>`;
    return;
  }

  const q = (document.getElementById("scExamDropdownSearch")?.value || "").trim().toLowerCase();
  const filtered = q
    ? allExams.filter(ex =>
        String(ex.title || "").toLowerCase().includes(q) ||
        String(ex.subject || "").toLowerCase().includes(q) ||
        String(ex.targetLanguage || "").toLowerCase().includes(q)
      )
    : allExams;

  if (filtered.length === 0) {
    container.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">No exams match "${escapeHtml(q)}".</p>`;
    return;
  }

  container.innerHTML = filtered.map(ex => {
    const checked = selectedScoreExamIds.has(ex.id);
    const langTag = ex.targetLanguage
      ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">${escapeHtml(ex.targetLanguage)}</span>`
      : "";
    return `
      <label class="flex items-center justify-between gap-3 px-3 py-2.5 text-xs cursor-pointer hover:bg-slate-50 transition ${
        checked ? "bg-blue-50/70 font-bold text-blue-950" : "text-slate-700"
      }">
        <span class="flex items-center space-x-2.5 min-w-0">
          <input type="checkbox" value="${ex.id}" ${checked ? "checked" : ""} onchange="toggleScoreExamSelection('${ex.id}', this.checked)" class="rounded text-blue-600 shrink-0" />
          <span class="truncate" title="${escapeHtml(ex.title)}">${escapeHtml(ex.title)}</span>
        </span>
        <span class="flex items-center space-x-1.5 shrink-0">
          <span class="text-[11px] text-slate-500">${escapeHtml(ex.subject)} (${ex.questions.length}M)</span>
          ${langTag}
          ${ex.isActive ? `<span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black">LIVE</span>` : ""}
        </span>
      </label>
    `;
  }).join("");
}

function toggleScoreExamSelection(examId, isChecked) {
  if (isChecked) selectedScoreExamIds.add(examId);
  else selectedScoreExamIds.delete(examId);
  renderScoreExamCheckboxes();
  renderScoresTable();
}

function selectAllScoreExams(mode) {
  selectedScoreExamIds.clear();
  if (mode === "all") {
    allExams.forEach(e => selectedScoreExamIds.add(e.id));
  } else if (mode === "live") {
    allExams.filter(e => e.isActive).forEach(e => selectedScoreExamIds.add(e.id));
  } else if (mode === "latest" && allExams.length > 0) {
    selectedScoreExamIds.add((allExams.find(e => e.isActive) || allExams[0]).id);
  }
  renderScoreExamCheckboxes();
  renderScoresTable();
}

function computeConsolidatedScoresData() {
  const batchVal = document.getElementById("scBatchSelect")?.value || activeBatchYear;
  const mentorVal = document.getElementById("scMentorSelect")?.value || "";
  const langVal = document.getElementById("scLanguageSelect")?.value || "";
  const searchVal = (document.getElementById("scSearchInput")?.value || "").trim().toLowerCase();
  const sortMode = document.getElementById("scSortSelect")?.value || "rank_desc";

  // Preserve chronological order (oldest -> newest) for multi-exam columns
  const chosenExams = [...allExams]
    .filter(e => selectedScoreExamIds.has(e.id))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  let students = allProfiles.filter(
    p => p.role === "student" && (p.batch_year || "2026-27") === batchVal
  );

  if (mentorVal === "__none") students = students.filter(s => !s.mentor_id);
  else if (mentorVal) students = students.filter(s => s.mentor_id === mentorVal);

  if (langVal === "__none") students = students.filter(s => !normalizeLanguageLabel(s.first_language));
  else if (langVal) students = students.filter(s => normalizeLanguageLabel(s.first_language).toLowerCase() === langVal.toLowerCase());

  const mentorMap = new Map(allProfiles.filter(m => m.role === "mentor").map(m => [m.id, m.full_name]));

  if (searchVal) {
    students = students.filter(s =>
      String(s.admission_no || "").toLowerCase().includes(searchVal) ||
      String(s.full_name || "").toLowerCase().includes(searchVal) ||
      String(s.class_div || "").toLowerCase().includes(searchVal) ||
      String(s.first_language || "").toLowerCase().includes(searchVal) ||
      String(mentorMap.get(s.mentor_id) || "unassigned").toLowerCase().includes(searchVal)
    );
  }

  const latestAttempts = latestPerStudentExam(allAttempts);
  const attemptLookup = new Map(latestAttempts.map(a => [`${a.student_id}|${a.exam_id}`, a]));

  const rows = students.map(stu => {
    const mentorName = stu.mentor_id ? (mentorMap.get(stu.mentor_id) || "Unassigned") : "Unassigned";
    const stuLang = normalizeLanguageLabel(stu.first_language) || "-";

    let totalScored = 0;
    let totalMaxMarks = 0;
    let eligibleCount = 0;
    let attendedCount = 0;
    let absentCount = 0;

    const cells = chosenExams.map(ex => {
      const eligible = isStudentEligibleForExam(stu, ex);
      const maxM = (ex.questions || []).length;
      if (!eligible) {
        return { status: "NA", display: "N/A", score: 0, max: 0, attemptId: null };
      }
      eligibleCount++;
      totalMaxMarks += maxM;
      const att = attemptLookup.get(`${stu.id}|${ex.id}`);
      if (att) {
        attendedCount++;
        const sc = Number(att.score || 0);
        totalScored += sc;
        return { status: "PRESENT", display: `${sc}/${att.total_questions || maxM}`, score: sc, max: att.total_questions || maxM, attemptId: att.id };
      } else {
        absentCount++;
        return { status: "AB", display: "AB", score: 0, max: maxM, attemptId: null };
      }
    });

    const pct = totalMaxMarks > 0 ? Math.round((totalScored / totalMaxMarks) * 100) : null;

    return {
      stu,
      mentorName,
      stuLang,
      cells,
      totalScored,
      totalMaxMarks,
      eligibleCount,
      attendedCount,
      absentCount,
      pct
    };
  });

  // Sort rows
  rows.sort((a, b) => {
    if (sortMode === "marks_desc" || sortMode === "rank_desc") {
      if (b.totalScored !== a.totalScored) return b.totalScored - a.totalScored;
      const ap = a.pct === null ? -1 : a.pct;
      const bp = b.pct === null ? -1 : b.pct;
      if (bp !== ap) return bp - ap;
      return String(a.stu.admission_no || "").localeCompare(String(b.stu.admission_no || ""), undefined, { numeric: true });
    }
    if (sortMode === "marks_asc") {
      if (a.totalScored !== b.totalScored) return a.totalScored - b.totalScored;
      return String(a.stu.admission_no || "").localeCompare(String(b.stu.admission_no || ""), undefined, { numeric: true });
    }
    if (sortMode === "pct_desc") {
      const ap = a.pct === null ? -1 : a.pct;
      const bp = b.pct === null ? -1 : b.pct;
      if (bp !== ap) return bp - ap;
      return b.totalScored - a.totalScored;
    }
    if (sortMode === "attended_desc") {
      if (b.attendedCount !== a.attendedCount) return b.attendedCount - a.attendedCount;
      return b.totalScored - a.totalScored;
    }
    if (sortMode === "name_asc") {
      return String(a.stu.full_name || "").localeCompare(String(b.stu.full_name || ""));
    }
    if (sortMode === "class_adm") {
      const c = String(a.stu.class_div || "").localeCompare(String(b.stu.class_div || ""), undefined, { numeric: true });
      if (c !== 0) return c;
      return String(a.stu.admission_no || "").localeCompare(String(b.stu.admission_no || ""), undefined, { numeric: true });
    }
    // adm_asc
    return String(a.stu.admission_no || "").localeCompare(String(b.stu.admission_no || ""), undefined, { numeric: true });
  });

  // Assign dense competition rank based on totalScored (only for students with eligibleCount > 0 & attendedCount > 0)
  const sortedByScore = [...rows]
    .filter(r => r.attendedCount > 0)
    .sort((a, b) => b.totalScored - a.totalScored || (b.pct || 0) - (a.pct || 0));
  const rankMap = new Map();
  let currentRank = 0;
  let prevKey = null;
  sortedByScore.forEach((r, idx) => {
    const key = `${r.totalScored}|${r.pct}`;
    if (key !== prevKey) {
      currentRank = idx + 1;
      prevKey = key;
    }
    rankMap.set(r.stu.id, currentRank);
  });
  rows.forEach(r => { r.rank = rankMap.get(r.stu.id) || "-"; });

  return { batchVal, chosenExams, rows };
}

function renderScoresTable() {
  const thead = document.getElementById("scTableHead");
  const tbody = document.getElementById("scTableBody");
  const summaryEl = document.getElementById("scSummaryStrip");
  if (!thead || !tbody) return;

  const { batchVal, chosenExams, rows } = computeConsolidatedScoresData();

  if (summaryEl) {
    const totalStudents = rows.length;
    const activeRows = rows.filter(r => r.attendedCount > 0);
    const avgPct = activeRows.length > 0
      ? Math.round(activeRows.reduce((s, r) => s + (r.pct || 0), 0) / activeRows.length)
      : null;
    summaryEl.innerHTML = `
      <span>Batch: <b>${escapeHtml(batchVal)}</b></span>
      <span>•</span>
      <span>Exams Selected: <b>${chosenExams.length}</b></span>
      <span>•</span>
      <span>Students Shown: <b>${totalStudents}</b></span>
      <span>•</span>
      <span>Batch Avg (Attended): <b>${avgPct !== null ? avgPct + "%" : "--"}</b></span>
    `;
  }

  const examHeaders = chosenExams.map(ex => `
    <th class="p-3 text-center whitespace-nowrap" title="${escapeHtml(ex.title)} (${escapeHtml(ex.subject)})">
      <div class="font-bold text-slate-800">${escapeHtml(shortText(ex.title, 18))}</div>
      <div class="text-[10px] font-semibold text-slate-400 normal-case">${escapeHtml(ex.subject)}${ex.targetLanguage ? ` • ${escapeHtml(ex.targetLanguage)}` : ""} (${ex.questions.length})</div>
    </th>
  `).join("");

  thead.innerHTML = `
    <tr>
      <th class="p-3 text-center">Rank</th>
      <th class="p-3">Adm No.</th>
      <th class="p-3">Student Name</th>
      <th class="p-3">Class</th>
      <th class="p-3">1st Lang</th>
      <th class="p-3">Mentor</th>
      ${examHeaders}
      <th class="p-3 text-center">Attended</th>
      <th class="p-3 text-center">Total Marks</th>
      <th class="p-3 text-center">Overall %</th>
    </tr>
  `;

  if (chosenExams.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="p-8 text-center text-slate-400">Select one or more exams above to view the consolidated marklist.</td></tr>`;
    return;
  }

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${9 + chosenExams.length}" class="p-8 text-center text-slate-400">No students match the current filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const examCellsHtml = r.cells.map(c => {
      if (c.status === "NA") {
        return `<td class="p-3 text-center text-[11px] font-semibold text-slate-400">N/A</td>`;
      }
      if (c.status === "AB") {
        return `<td class="p-3 text-center"><span class="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-black text-[11px]">AB</span></td>`;
      }
      return `<td class="p-3 text-center font-bold text-slate-900 whitespace-nowrap">
        <button type="button" onclick="openStudentAnswerSheet('${c.attemptId}')" class="hover:underline text-blue-700" title="View Answer Sheet">${escapeHtml(c.display)}</button>
      </td>`;
    }).join("");

    return `
      <tr class="hover:bg-slate-50">
        <td class="p-3 text-center font-black text-slate-700">${r.rank}</td>
        <td class="p-3 font-mono font-bold">${escapeHtml(r.stu.admission_no)}</td>
        <td class="p-3 font-bold text-slate-900 whitespace-nowrap">${escapeHtml(r.stu.full_name)}</td>
        <td class="p-3 whitespace-nowrap">${escapeHtml(r.stu.class_div || "-")}</td>
        <td class="p-3 whitespace-nowrap">
          ${r.stuLang !== "-"
            ? `<span class="px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 font-bold text-[10px]">${escapeHtml(r.stuLang)}</span>`
            : `<span class="text-slate-400">-</span>`}
        </td>
        <td class="p-3 whitespace-nowrap text-slate-600">${escapeHtml(r.mentorName)}</td>
        ${examCellsHtml}
        <td class="p-3 text-center font-semibold whitespace-nowrap">${r.attendedCount} / ${r.eligibleCount}</td>
        <td class="p-3 text-center font-black text-slate-900 whitespace-nowrap">${r.totalScored} / ${r.totalMaxMarks}</td>
        <td class="p-3 text-center font-black ${r.pct !== null && r.pct >= 60 ? "text-emerald-600" : r.pct !== null ? "text-amber-700" : "text-slate-400"}">
          ${r.pct !== null ? r.pct + "%" : "AB"}
        </td>
      </tr>
    `;
  }).join("");
}

function exportScoresExcel() {
  if (!window.XLSX) {
    alert("Excel library not loaded. Please check your internet connection and reload.");
    return;
  }
  const { batchVal, chosenExams, rows } = computeConsolidatedScoresData();
  if (chosenExams.length === 0 || rows.length === 0) {
    alert("No scores available to export.");
    return;
  }

  const sheetData = rows.map(r => {
    const obj = {
      "Rank": r.rank,
      "Admission No": r.stu.admission_no,
      "Student Name": r.stu.full_name,
      "Class": r.stu.class_div || "",
      "First Language": r.stuLang === "-" ? "" : r.stuLang,
      "Mentor": r.mentorName
    };
    chosenExams.forEach((ex, i) => {
      const colLabel = `${ex.title} (${ex.questions.length}M)`;
      obj[colLabel] = r.cells[i].display;
    });
    obj["Attended"] = `${r.attendedCount}/${r.eligibleCount}`;
    obj["Total Scored"] = r.totalScored;
    obj["Max Marks"] = r.totalMaxMarks;
    obj["Overall %"] = r.pct !== null ? `${r.pct}%` : "AB";
    return obj;
  });

  const ws = XLSX.utils.json_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "CMKids_Marklist");
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `CMKids_Marklist_${batchVal}_${dateTag}.xlsx`);
}

function printScoresMarklist() {
  const { batchVal, chosenExams, rows } = computeConsolidatedScoresData();
  if (chosenExams.length === 0 || rows.length === 0) {
    alert("No scores available to print.");
    return;
  }

  const win = window.open("", "_blank");
  if (!win) {
    alert("Popup blocked. Please allow popups for this site to print or save PDF.");
    return;
  }

  const examThs = chosenExams.map(ex =>
    `<th>${escapeHtml(ex.title)}<br><small>${escapeHtml(ex.subject)} (${ex.questions.length}M)</small></th>`
  ).join("");

  const bodyTrs = rows.map(r => {
    const tds = r.cells.map(c => `<td style="text-align:center;${c.status === "AB" ? "color:#b91c1c;font-weight:bold;" : ""}">${escapeHtml(c.display)}</td>`).join("");
    return `<tr>
      <td style="text-align:center;font-weight:bold;">${r.rank}</td>
      <td>${escapeHtml(r.stu.admission_no)}</td>
      <td style="font-weight:bold;">${escapeHtml(r.stu.full_name)}</td>
      <td>${escapeHtml(r.stu.class_div || "-")}</td>
      <td>${escapeHtml(r.stuLang)}</td>
      <td>${escapeHtml(r.mentorName)}</td>
      ${tds}
      <td style="text-align:center;">${r.attendedCount}/${r.eligibleCount}</td>
      <td style="text-align:center;font-weight:bold;">${r.totalScored}/${r.totalMaxMarks}</td>
      <td style="text-align:center;font-weight:bold;">${r.pct !== null ? r.pct + "%" : "AB"}</td>
    </tr>`;
  }).join("");

  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>CMKids Consolidated Marklist - Batch ${escapeHtml(batchVal)}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; color: #0f172a; }
    h2 { margin: 0 0 4px 0; font-size: 18px; }
    p { margin: 0 0 14px 0; font-size: 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: bold; }
    @media print { @page { size: landscape; margin: 10mm; } }
  </style>
</head>
<body>
  <h2>AKHMUP School Chathrathody — CMKids Scholarship Consolidated Marklist</h2>
  <p>Batch: ${escapeHtml(batchVal)} • Exams Included: ${chosenExams.length} • Generated: ${escapeHtml(fmtDateTime(new Date().toISOString()))}</p>
  <table>
    <thead>
      <tr>
        <th>Rank</th>
        <th>Adm No</th>
        <th>Student Name</th>
        <th>Class</th>
        <th>1st Lang</th>
        <th>Mentor</th>
        ${examThs}
        <th>Attended</th>
        <th>Total</th>
        <th>%</th>
      </tr>
    </thead>
    <tbody>${bodyTrs}</tbody>
  </table>
  <script>window.onload = function(){ window.print(); };<\/script>
</body>
</html>`);
  win.document.close();
}