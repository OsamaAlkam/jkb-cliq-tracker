(() => {
  const STORAGE_KEY = "jkb_cliq_transfers_v1";

  const SAMPLES = {
    "en-out": "JKB: Your CliQ transfer of JOD 45.500 to Ahmad Al-Mansour was completed on 30/12/2026 at 14:25. Ref: CLIQ2612308841. Avail Bal: JOD 1,240.250",
    "en-in": "JKB: You have received a CliQ transfer of 120.000 JOD from Sarah Haddad on 30/12/2026 at 18:10. Reference: CLIQ2612309920. Balance: 1,360.250 JOD",
    "ar-in": "البنك الأردني الكويتي: تم إيداع حوالة واردة عبر CliQ بمبلغ 75.000 دينار من خالد العتيبي بتاريخ 30/12/2026 الساعة 19:40 المرجع: CLIQ2612307712 الرصيد: 1,435.250 دينار"
  };

  let transfers = loadTransfers();
  let lastParsedSmsMeta = { date: "", time: "" };

  // DOM Elements
  const smsInput = document.getElementById("smsInput");
  const parseBtn = document.getElementById("parseBtn");
  const pasteBtn = document.getElementById("pasteBtn");
  const parseStatus = document.getElementById("parseStatus");
  const transferForm = document.getElementById("transferForm");
  const formTitle = document.getElementById("formTitle");
  const editIdInput = document.getElementById("editId");
  const clearFormBtn = document.getElementById("clearFormBtn");
  const saveBtn = document.getElementById("saveBtn");

  const amountInput = document.getElementById("amount");
  const currencyInput = document.getElementById("currency");
  const counterpartyInput = document.getElementById("counterparty");
  const dateInput = document.getElementById("date");
  const timeInput = document.getElementById("time");
  const referenceInput = document.getElementById("reference");
  const balanceInput = document.getElementById("balance");
  const notesInput = document.getElementById("notes");

  const totalInEl = document.getElementById("totalIn");
  const totalOutEl = document.getElementById("totalOut");
  const recordCountTitle = document.getElementById("recordCountTitle");
  const transferListEl = document.getElementById("transferList");
  const searchInput = document.getElementById("searchInput");
  const directionFilter = document.getElementById("directionFilter");

  const headerExportBtn = document.getElementById("headerExportBtn");
  const exportXlsxBtn = document.getElementById("exportXlsxBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const clearAllBtn = document.getElementById("clearAllBtn");
  const shortcutUrlPreview = document.getElementById("shortcutUrlPreview");
  const copyShortcutUrlBtn = document.getElementById("copyShortcutUrlBtn");
  const toastEl = document.getElementById("toast");

  function loadTransfers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveTransfers() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transfers));
  }

  function setDefaultDateTime() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    dateInput.value = `${yyyy}-${mm}-${dd}`;
    timeInput.value = `${hh}:${min}`;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  function setDirection(dir) {
    const radio = document.querySelector(`input[name="direction"][value="${dir}"]`);
    if (radio) radio.checked = true;
  }

  function getDirection() {
    const checked = document.querySelector('input[name="direction"]:checked');
    return checked ? checked.value : "Outgoing";
  }

  function resetForm() {
    editIdInput.value = "";
    lastParsedSmsMeta = { date: "", time: "" };
    formTitle.textContent = "Transfer Details";
    saveBtn.textContent = "Save Transfer";
    transferForm.reset();
    setDirection("Outgoing");
    setDefaultDateTime();
    parseStatus.textContent = "";
    parseStatus.classList.remove("error");
  }

  function handleParseSms() {
    const result = window.JKBParser.parseJKBSms(smsInput.value);
    if (!result.ok) {
      parseStatus.textContent = result.error || "Could not detect transfer details. Please fill fields manually.";
      parseStatus.classList.add("error");
      return;
    }

    setDirection(result.direction);
    if (result.amount) amountInput.value = result.amount;
    if (result.currency) currencyInput.value = result.currency;
    if (result.counterparty) counterpartyInput.value = result.counterparty;
    if (result.date) dateInput.value = result.date;
    if (result.time) timeInput.value = result.time;
    if (result.reference) referenceInput.value = result.reference;
    if (result.balance) balanceInput.value = result.balance;

    lastParsedSmsMeta = {
      date: result.date || "",
      time: result.time || ""
    };

    parseStatus.textContent = "Parsed JKB SMS! Review the fields below and tap Save Transfer.";
    parseStatus.classList.remove("error");
  }

  function renderHistory() {
    const query = searchInput.value.trim().toLowerCase();
    const dirFilter = directionFilter.value;

    const filtered = transfers.filter((t) => {
      if (dirFilter !== "ALL" && t.direction !== dirFilter) return false;
      if (!query) return true;
      const hay = `${t.counterparty} ${t.reference} ${t.notes} ${t.amount} ${t.date}`.toLowerCase();
      return hay.includes(query);
    });

    // Totals (JOD primary, or sum of all)
    let sumIn = 0;
    let sumOut = 0;
    for (const t of transfers) {
      const val = parseFloat(t.amount) || 0;
      if (t.direction === "Incoming") sumIn += val;
      else sumOut += val;
    }
    totalInEl.textContent = `${sumIn.toFixed(3)} JOD`;
    totalOutEl.textContent = `${sumOut.toFixed(3)} JOD`;
    recordCountTitle.textContent = `Recorded Transfers (${transfers.length})`;

    if (filtered.length === 0) {
      transferListEl.innerHTML = `<div class="empty-state">No CliQ transfers recorded yet.</div>`;
      return;
    }

    transferListEl.innerHTML = filtered
      .map((t) => {
        const sign = t.direction === "Incoming" ? "+" : "-";
        const amt = (parseFloat(t.amount) || 0).toFixed(3);
        return `
          <article class="transfer-item" data-id="${t.id}">
            <div class="transfer-top">
              <span class="transfer-party">${escapeHtml(t.counterparty)}</span>
              <span class="transfer-amount ${t.direction}">${sign}${amt} ${escapeHtml(t.currency)}</span>
            </div>
            <div class="transfer-meta">
              <span class="badge ${t.direction}">${t.direction}</span>
              <span>${escapeHtml(t.date)}${t.time ? " " + escapeHtml(t.time) : ""}</span>
              ${t.reference ? `<span>Ref: ${escapeHtml(t.reference)}</span>` : ""}
              ${t.balance ? `<span>Bal: ${escapeHtml(t.balance)}</span>` : ""}
            </div>
            ${t.notes ? `<div class="transfer-notes">${escapeHtml(t.notes)}</div>` : ""}
            <div class="transfer-actions">
              <button type="button" class="edit-btn" data-action="edit" data-id="${t.id}">Edit</button>
              <button type="button" class="delete-btn" data-action="delete" data-id="${t.id}">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildExportRows(includeRawSmsColumn = false) {
    return transfers.map((t, idx) => {
      const smsDate = t.smsDate || t.date || "";
      const smsTime = t.smsTime || t.time || "";
      const row = {
        "#": idx + 1,
        "Date": t.date,
        "Time": t.time || "",
        "Original SMS Date": smsDate,
        "Original SMS Time": smsTime,
        "Direction": t.direction,
        "Amount": parseFloat(t.amount) || 0,
        "Currency": t.currency,
        "Sender / Recipient": t.counterparty,
        "Reference #": t.reference || "",
        "Balance After": t.balance ? parseFloat(t.balance) : "",
        "Notes": t.notes || ""
      };
      if (includeRawSmsColumn) {
        row["Original SMS"] = t.rawSms || "";
      }
      return row;
    });
  }

  function exportToExcel() {
    if (transfers.length === 0) {
      showToast("No transfers to export yet");
      return;
    }

    if (typeof window.XLSX === "undefined") {
      showToast("Excel library offline — exporting CSV instead");
      exportToCsv();
      return;
    }

    const rows = buildExportRows(false);
    const worksheet = window.XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 5 },  // #
      { wch: 12 }, // Date
      { wch: 8 },  // Time
      { wch: 18 }, // Original SMS Date
      { wch: 18 }, // Original SMS Time
      { wch: 12 }, // Direction
      { wch: 12 }, // Amount
      { wch: 10 }, // Currency
      { wch: 26 }, // Sender / Recipient (holds SMS comment)
      { wch: 20 }, // Reference
      { wch: 14 }, // Balance
      { wch: 24 }  // Notes
    ];

    // Attach the original SMS as an Excel cell comment on the "Sender / Recipient" cell (Column I)
    transfers.forEach((t, idx) => {
      if (!t.rawSms) return;
      const cellRef = window.XLSX.utils.encode_cell({ r: idx + 1, c: 8 });
      if (worksheet[cellRef]) {
        worksheet[cellRef].c = [
          {
            a: "JKB SMS",
            t: t.rawSms
          }
        ];
        worksheet[cellRef].c.hidden = true;
      }
    });

    const workbook = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(workbook, worksheet, "JKB CliQ Transfers");

    const stamp = new Date().toISOString().slice(0, 10);
    window.XLSX.writeFile(workbook, `JKB_CliQ_Transfers_${stamp}.xlsx`);
    showToast("Excel worksheet (.xlsx) downloaded!");
  }

  function exportToCsv() {
    if (transfers.length === 0) {
      showToast("No transfers to export yet");
      return;
    }
    const rows = buildExportRows(true);
    const headers = Object.keys(rows[0]);
    const csvLines = [
      headers.join(","),
      ...rows.map((row) =>
        headers.map((h) => `"${String(row[h] ?? "").replace(/"/g, '""')}"`).join(",")
      )
    ];
    // UTF-8 BOM so Excel opens Arabic characters cleanly
    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `JKB_CliQ_Transfers_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV downloaded!");
  }

  function switchTab(tabId) {
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === tabId));
    document.querySelectorAll(".tab-item").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
  }

  // Event Listeners
  document.querySelectorAll(".tab-item").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll(".pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      smsInput.value = SAMPLES[btn.dataset.sample] || "";
      handleParseSms();
    });
  });

  pasteBtn.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        smsInput.value = text;
        handleParseSms();
      } else {
        showToast("Clipboard is empty");
      }
    } catch {
      showToast("Tap inside the SMS box and choose Paste");
      smsInput.focus();
    }
  });

  parseBtn.addEventListener("click", handleParseSms);
  clearFormBtn.addEventListener("click", () => {
    smsInput.value = "";
    resetForm();
  });

  transferForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const record = {
      id: editIdInput.value || `cliq_${Date.now()}`,
      direction: getDirection(),
      amount: parseFloat(amountInput.value).toFixed(3),
      currency: currencyInput.value,
      counterparty: counterpartyInput.value.trim(),
      date: dateInput.value,
      time: timeInput.value,
      smsDate: lastParsedSmsMeta.date || dateInput.value,
      smsTime: lastParsedSmsMeta.time || timeInput.value,
      reference: referenceInput.value.trim(),
      balance: balanceInput.value ? parseFloat(balanceInput.value).toFixed(3) : "",
      notes: notesInput.value.trim(),
      rawSms: smsInput.value.trim()
    };

    const existingIdx = transfers.findIndex((t) => t.id === record.id);
    if (existingIdx >= 0) {
      transfers[existingIdx] = record;
      showToast("Transfer updated!");
    } else {
      transfers.unshift(record);
      showToast("Transfer saved!");
    }

    saveTransfers();
    renderHistory();
    smsInput.value = "";
    resetForm();
    switchTab("tab-history");
  });

  transferListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    const item = transfers.find((t) => t.id === id);
    if (!item) return;

    if (action === "delete") {
      if (confirm("Delete this transfer record?")) {
        transfers = transfers.filter((t) => t.id !== id);
        saveTransfers();
        renderHistory();
        showToast("Transfer deleted");
      }
    } else if (action === "edit") {
      editIdInput.value = item.id;
      setDirection(item.direction);
      amountInput.value = item.amount;
      currencyInput.value = item.currency;
      counterpartyInput.value = item.counterparty;
      dateInput.value = item.date;
      timeInput.value = item.time;
      referenceInput.value = item.reference;
      balanceInput.value = item.balance;
      notesInput.value = item.notes;
      smsInput.value = item.rawSms || "";
      formTitle.textContent = "Edit Transfer";
      saveBtn.textContent = "Update Transfer";
      switchTab("tab-record");
    }
  });

  searchInput.addEventListener("input", renderHistory);
  directionFilter.addEventListener("change", renderHistory);

  headerExportBtn.addEventListener("click", exportToExcel);
  exportXlsxBtn.addEventListener("click", exportToExcel);
  exportCsvBtn.addEventListener("click", exportToCsv);

  clearAllBtn.addEventListener("click", () => {
    if (transfers.length === 0) return;
    if (confirm("Delete ALL saved CliQ transfers from this device?")) {
      transfers = [];
      saveTransfers();
      renderHistory();
      showToast("All transfers cleared");
    }
  });

  // Setup Shortcut URL Preview
  const baseUrl = window.location.origin + window.location.pathname;
  const shortcutTemplate = `${baseUrl}?auto=1&sms=[URL Encoded Text]`;
  shortcutUrlPreview.textContent = shortcutTemplate;

  copyShortcutUrlBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${baseUrl}?auto=1&sms=`);
      showToast("Copied auto-record URL for Shortcuts!");
    } catch {
      showToast("Copy the URL shown above");
    }
  });

  // Check URL query parameter (?sms=...&auto=1) from iPhone Shortcuts
  function checkIncomingUrlSms() {
    const params = new URLSearchParams(window.location.search);
    const incomingSms = params.get("sms");
    const autoSave = params.get("auto") === "1" || params.get("auto") === "true";

    if (incomingSms) {
      smsInput.value = incomingSms;
      const isTransferSms = /\b(credited|debited)\b|(تم\s*(ايداع|إيداع|خصم|تحويل))/i.test(incomingSms);
      const result = window.JKBParser.parseJKBSms(incomingSms);

      if (autoSave && !isTransferSms) {
        smsInput.value = "";
        switchTab("tab-history");
        showToast("Ignored non-transfer JKB SMS (no credited/debited)");
        window.history.replaceState({}, document.title, window.location.pathname);
        return;
      }

      if (autoSave && result.ok && result.amount) {
        const now = new Date();
        const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const fallbackTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

        // Avoid duplicate auto-records for the same SMS or Reference #
        const isDuplicate = transfers.some(
          (t) =>
            (result.reference && t.reference === result.reference) ||
            (t.rawSms && t.rawSms === result.rawSms)
        );

        if (!isDuplicate) {
          const record = {
            id: `cliq_${Date.now()}`,
            direction: result.direction,
            amount: parseFloat(result.amount).toFixed(3),
            currency: result.currency || "JOD",
            counterparty: result.counterparty || "JKB CliQ Transfer",
            date: result.date || fallbackDate,
            time: result.time || fallbackTime,
            smsDate: result.date || fallbackDate,
            smsTime: result.time || fallbackTime,
            reference: result.reference || "",
            balance: result.balance ? parseFloat(result.balance).toFixed(3) : "",
            notes: "Auto-recorded from SMS",
            rawSms: result.rawSms
          };
          transfers.unshift(record);
          saveTransfers();
          renderHistory();
          smsInput.value = "";
          resetForm();
          switchTab("tab-history");
          showToast("Auto-recorded JKB CliQ transfer!");
        } else {
          switchTab("tab-history");
          showToast("Transfer already recorded");
        }
      } else {
        handleParseSms();
        switchTab("tab-record");
      }

      // Clean URL so refreshing doesn't re-trigger
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  // Init
  setDefaultDateTime();
  renderHistory();
  checkIncomingUrlSms();
})();
