/**
 * JKB (Jordan Kuwait Bank) CliQ SMS Parser
 * Supports common English and Arabic JKB CliQ transfer SMS formats.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.JKBParser = factory();
  }
}(typeof self !== "undefined" ? self : this, function () {
  const ARABIC_DIGITS = {
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
    "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
    "٫": ".", "٬": ","
  };

  function normalizeText(text) {
    return (text || "")
      .replace(/[٠-٩٫٬]/g, (ch) => ARABIC_DIGITS[ch] || ch)
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeCurrency(raw) {
    if (!raw) return "JOD";
    const upper = raw.toUpperCase().trim();
    if (["JOD", "JD", "دينار", "د.أ", "د.ا", "دينار أردني", "دينار اردني"].includes(raw.trim()) || upper === "JOD" || upper === "JD") {
      return "JOD";
    }
    if (["USD", "دولار"].includes(raw.trim()) || upper === "USD") return "USD";
    if (["EUR", "يورو"].includes(raw.trim()) || upper === "EUR") return "EUR";
    if (["SAR", "ريال"].includes(raw.trim()) || upper === "SAR") return "SAR";
    if (["AED", "درهم"].includes(raw.trim()) || upper === "AED") return "AED";
    return upper;
  }

  function detectDirection(text) {
    const incomingPattern = /\b(received|credited|credit|incoming|deposited|transfer\s+from)\b|(تم\s*(ايداع|إيداع|استلام|قيد)|حوالة\s*واردة|تحويل\s*وارد|اضافة|إضافة)/i;
    const outgoingPattern = /\b(sent|debited|debit|outgoing|transferred\s+to|transfer\s+to|paid)\b|(تم\s*(خصم|تحويل|ارسال|إرسال)|حوالة\s*صادرة|تحويل\s*صادر)/i;

    if (incomingPattern.test(text) && !outgoingPattern.test(text)) return "Incoming";
    if (outgoingPattern.test(text) && !incomingPattern.test(text)) return "Outgoing";
    if (/\bfrom\b|من\s+/i.test(text) && !/\bto\b|الى|إلى/i.test(text)) return "Incoming";
    return "Outgoing";
  }

  function extractAmountAndCurrency(text) {
    // Pattern 1: Currency before number (e.g. JOD 125.500, JD 50)
    const curBefore = text.match(/(?:amount|amt|مبلغ|بمبلغ)?\s*(JOD|JD|USD|EUR|SAR|AED|دينار|د\.أ|د\.ا)\s*[:\-]?\s*([0-9][0-9,]*(?:\.[0-9]{1,3})?)/i);
    if (curBefore) {
      return {
        amount: curBefore[2].replace(/,/g, ""),
        currency: normalizeCurrency(curBefore[1])
      };
    }

    // Pattern 2: Number before currency (e.g. 125.500 JOD, 50.00 دينار)
    const curAfter = text.match(/([0-9][0-9,]*(?:\.[0-9]{1,3})?)\s*(JOD|JD|USD|EUR|SAR|AED|دينار\s*أردني|دينار\s*اردني|دينار|د\.أ|د\.ا)/i);
    if (curAfter) {
      return {
        amount: curAfter[1].replace(/,/g, ""),
        currency: normalizeCurrency(curAfter[2])
      };
    }

    return { amount: "", currency: "JOD" };
  }

  function extractBalance(text) {
    const balMatch = text.match(/(?:avail(?:able)?\.?\s*bal(?:ance)?|bal(?:ance)?|الرصيد(?:\s*المتاح)?)\s*[:\-]?\s*(?:JOD|JD|USD|EUR|SAR|AED|دينار|د\.أ|د\.ا)?\s*([0-9][0-9,]*(?:\.[0-9]{1,3})?)/i);
    return balMatch ? balMatch[1].replace(/,/g, "") : "";
  }

  function extractReference(text) {
    const refMatch = text.match(/(?:ref(?:erence)?\.?\s*(?:no\.?|#|num(?:ber)?)?|رقم\s*المرجع|المرجع)\s*[:\-#]?\s*([A-Za-z0-9\-_/]{4,32})/i);
    return refMatch ? refMatch[1].trim() : "";
  }

  function extractDateTime(text) {
    let date = "";
    let time = "";

    // YYYY-MM-DD or YYYY/MM/DD
    const isoDate = text.match(/\b(20\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
    if (isoDate) {
      date = `${isoDate[1]}-${isoDate[2].padStart(2, "0")}-${isoDate[3].padStart(2, "0")}`;
    } else {
      // DD/MM/YYYY or DD-MM-YYYY
      const dmyDate = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
      if (dmyDate) {
        date = `${dmyDate[3]}-${dmyDate[2].padStart(2, "0")}-${dmyDate[1].padStart(2, "0")}`;
      }
    }

    const timeMatch = text.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?\b/i);
    if (timeMatch) {
      let hours = parseInt(timeMatch[1], 10);
      const mins = timeMatch[2];
      const ampm = timeMatch[3] ? timeMatch[3].toUpperCase() : "";
      if (ampm === "PM" && hours < 12) hours += 12;
      if (ampm === "AM" && hours === 12) hours = 0;
      time = `${String(hours).padStart(2, "0")}:${mins}`;
    }

    return { date, time };
  }

  function extractCounterparty(text, direction) {
    const patterns = direction === "Incoming"
      ? [
          /(?:from|sender|by)\s*[:\-]?\s*([A-Za-z\u0600-\u06FF0-9@._\- ]{2,50}?)(?=\s+(?:was|has|is|on|at|via|ref|reference|bal|balance|date|your|acct|account)\b|[.,;\n]|$)/i,
          /(?:^|\s)(?:من)\s*[:\-]?\s*([A-Za-z\u0600-\u06FF0-9@._\- ]{2,50}?)(?=\s+(?:بتاريخ|عبر|بواسطة|المرجع|رقم|الرصيد|في|الساعة)(?:\s|$)|[.,;\n]|$)/i
        ]
      : [
          /(?:to|beneficiary|recipient)\s*[:\-]?\s*([A-Za-z\u0600-\u06FF0-9@._\- ]{2,50}?)(?=\s+(?:was|has|is|on|at|via|ref|reference|bal|balance|date|your|acct|account)\b|[.,;\n]|$)/i,
          /(?:^|\s)(?:الى|إلى|للمستفيد)\s*[:\-]?\s*([A-Za-z\u0600-\u06FF0-9@._\- ]{2,50}?)(?=\s+(?:بتاريخ|عبر|بواسطة|المرجع|رقم|الرصيد|في|الساعة)(?:\s|$)|[.,;\n]|$)/i
        ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const cleaned = match[1].replace(/\b(CliQ|alias|account|حساب)\b/gi, "").trim();
        if (cleaned.length >= 2) return cleaned;
      }
    }
    return "";
  }

  function parseJKBSms(rawSms) {
    const text = normalizeText(rawSms);
    if (!text) {
      return { ok: false, error: "Please paste a JKB SMS message first." };
    }

    const direction = detectDirection(text);
    const { amount, currency } = extractAmountAndCurrency(text);
    const counterparty = extractCounterparty(text, direction);
    const { date, time } = extractDateTime(text);
    const reference = extractReference(text);
    const balance = extractBalance(text);

    return {
      ok: Boolean(amount || counterparty || reference),
      direction,
      amount,
      currency,
      counterparty,
      date,
      time,
      reference,
      balance,
      rawSms: text
    };
  }

  return { parseJKBSms };
}));
