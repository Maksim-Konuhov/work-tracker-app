const STORAGE_KEY = "work-log-entries-v1";
const RATE_STORAGE_KEY = "work-log-last-rate";

let entries = loadEntries();
let selectedDate = new Date().toISOString().slice(0, 10);
let currentMonth = new Date().toISOString().slice(0, 7);
let showAllEntriesForMonth = false;

const form = document.getElementById("entry-form");
const monthPicker = document.getElementById("month-picker");
const calendarGrid = document.getElementById("calendar-grid");
const entriesList = document.getElementById("entries-list");
const selectedDayLabel = document.getElementById("selected-day-label");
const toggleViewButton = document.getElementById("toggle-view");
const profileOpenButton = document.getElementById("profile-open");
const profileCloseButton = document.getElementById("profile-close");
const mainView = document.getElementById("main-view");
const profileView = document.getElementById("profile-view");
const startHourSelect = document.getElementById("entry-start-hour");
const startMinuteSelect = document.getElementById("entry-start-minute");
const endHourSelect = document.getElementById("entry-end-hour");
const endMinuteSelect = document.getElementById("entry-end-minute");

function loadEntries() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch (error) {
    console.error("Не удалось загрузить записи", error);
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function loadLastRate() {
  try {
    return localStorage.getItem(RATE_STORAGE_KEY) || "1000";
  } catch (error) {
    console.error("Не удалось загрузить ставку", error);
    return "1000";
  }
}

function saveLastRate(rate) {
  localStorage.setItem(RATE_STORAGE_KEY, String(rate));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatHours(value) {
  return `${value.toFixed(2)} ч`;
}

function parseTimeToMinutes(value) {
  if (!value) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function isValidTimeValue(value) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value.trim());
}

function normalizeTimeInput(value) {
  const trimmed = (value || "").trim();
  if (!trimmed) return "";

  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  let hours = "";
  let minutes = "";

  if (digits.length <= 2) {
    hours = digits;
    minutes = "00";
  } else if (digits.length === 3) {
    hours = digits.slice(0, 1);
    minutes = digits.slice(1, 3);
  } else if (digits.length === 4) {
    hours = digits.slice(0, 2);
    minutes = digits.slice(2, 4);
  } else {
    hours = digits.slice(0, 2);
    minutes = digits.slice(2, 4);
  }

  const safeHours = String(Math.min(Math.max(Number(hours), 0), 23)).padStart(2, "0");
  const safeMinutes = String(Math.min(Math.max(Number(minutes), 0), 59)).padStart(2, "0");

  return `${safeHours}:${safeMinutes}`;
}

function formatTimeInput(target) {
  target.value = normalizeTimeInput(target.value);
}

function calculateHours(start, end) {
  const startMinutes = parseTimeToMinutes(start);
  const endMinutes = parseTimeToMinutes(end);
  if (startMinutes === null || endMinutes === null) return 0;
  let diff = endMinutes - startMinutes;
  if (diff < 0) diff += 24 * 60;
  return diff / 60;
}

function sortEntries() {
  entries.sort((a, b) => {
    const aTime = new Date(`${a.date}T${a.start || "00:00"}`);
    const bTime = new Date(`${b.date}T${b.start || "00:00"}`);
    return bTime - aTime;
  });
}

function createEntryFromForm() {
  const rawHours = form.hours.value;
  const hours = rawHours
    ? Number(rawHours)
    : calculateHours(form.start.value, form.end.value);
  const rate = Number(form.rate.value || 0);
  saveLastRate(rate);
  const entry = {
    id: crypto.randomUUID(),
    date: form.date.value,
    start: form.start.value,
    end: form.end.value,
    hours,
    rate,
    earned: hours * rate,
    paid: form.paid.checked,
    note: form.note.value.trim(),
  };

  return entry;
}

function setTimeValue(prefix, value) {
  const [hours, minutes] = value.split(":");
  const hourSelect = document.getElementById(`entry-${prefix}-hour`);
  const minuteSelect = document.getElementById(`entry-${prefix}-minute`);
  const hiddenInput = document.getElementById(`entry-${prefix}`);

  if (hourSelect) hourSelect.value = hours;
  if (minuteSelect) minuteSelect.value = minutes;
  if (hiddenInput) hiddenInput.value = `${hours}:${minutes}`;
}

function syncTimeValues() {
  const startValue = `${startHourSelect.value}:${startMinuteSelect.value}`;
  const endValue = `${endHourSelect.value}:${endMinuteSelect.value}`;
  form.start.value = startValue;
  form.end.value = endValue;
}

function resetForm() {
  form.reset();
  const today = new Date().toISOString().slice(0, 10);
  form.date.value = today;
  setTimeValue("start", "09:00");
  setTimeValue("end", "18:00");
  form.rate.value = loadLastRate();
  selectedDate = today;
  render();
}

function updateMonthPicker() {
  monthPicker.value = currentMonth;
}

function getEntriesForDate(date) {
  return entries.filter((entry) => entry.date === date);
}

function getEntriesForMonth(month) {
  return entries.filter((entry) => entry.date.startsWith(month));
}

function renderSummary() {
  const dayEntries = getEntriesForDate(selectedDate);
  const monthEntries = getEntriesForMonth(currentMonth);

  const dayHours = dayEntries.reduce((sum, entry) => sum + entry.hours, 0);
  const dayEarned = dayEntries.reduce((sum, entry) => sum + entry.earned, 0);
  const monthHours = monthEntries.reduce((sum, entry) => sum + entry.hours, 0);
  const monthEarned = monthEntries.reduce((sum, entry) => sum + entry.earned, 0);
  const pending = monthEntries.reduce((sum, entry) => (entry.paid ? sum : sum + entry.earned), 0);
  const paid = monthEntries.reduce((sum, entry) => (entry.paid ? sum + entry.earned : sum), 0);

  document.getElementById("day-total").textContent = formatCurrency(dayEarned);
  document.getElementById("day-hours").textContent = formatHours(dayHours);
  document.getElementById("month-total").textContent = formatCurrency(monthEarned);
  document.getElementById("month-hours").textContent = formatHours(monthHours);
  document.getElementById("pending-total").textContent = formatCurrency(pending);
  document.getElementById("pending-note").textContent = pending > 0 ? "Осталось получить" : "Ничего не ожидается";
  document.getElementById("paid-total").textContent = formatCurrency(paid);
  document.getElementById("paid-note").textContent = `${monthEntries.filter((entry) => entry.paid).length} выплат`;
}

function renderCalendar() {
  const [year, month] = currentMonth.split("-").map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells = [];

  for (let i = 0; i < startOffset; i += 1) {
    cells.push(`<div class="day-cell muted"></div>`);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateString = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayEntries = getEntriesForDate(dateString);
    const dayTotal = dayEntries.reduce((sum, entry) => sum + entry.earned, 0);
    const dayHours = dayEntries.reduce((sum, entry) => sum + entry.hours, 0);
    const isSelected = dateString === selectedDate;
    const hasPending = dayEntries.some((entry) => !entry.paid);
    const hasPaid = dayEntries.some((entry) => entry.paid);

    cells.push(`
      <button class="day-cell ${isSelected ? "selected" : ""}" data-date="${dateString}" type="button">
        <div class="day-number">${day}</div>
        <div class="day-value">${formatCurrency(dayTotal)}</div>
        <div class="day-meta">${formatHours(dayHours)}</div>
        ${hasPending ? '<div class="day-meta"><span class="dot pending"></span>к выплате</div>' : ""}
        ${hasPaid && !hasPending ? '<div class="day-meta"><span class="dot paid"></span>оплачено</div>' : ""}
      </button>
    `);
  }

  calendarGrid.innerHTML = cells.join("");
}

function renderEntries() {
  const visibleEntries = showAllEntriesForMonth
    ? getEntriesForMonth(currentMonth)
    : getEntriesForDate(selectedDate);

  if (!visibleEntries.length) {
    entriesList.innerHTML = '<div class="empty-state">Пока нет записей. Добавьте первую смену.</div>';
    selectedDayLabel.textContent = showAllEntriesForMonth ? currentMonth : selectedDate;
    return;
  }

  sortEntries();
  const rendered = visibleEntries
    .slice()
    .sort((a, b) => {
      const aTime = new Date(`${a.date}T${a.start || "00:00"}`);
      const bTime = new Date(`${b.date}T${b.start || "00:00"}`);
      return bTime - aTime;
    })
    .map((entry) => {
      const paidBadge = entry.paid ? "Оплачено" : "К выплате";
      return `
        <article class="entry-item">
          <div class="entry-main">
            <strong>${entry.note || "Рабочая смена"}</strong>
            <div class="entry-time">${entry.date} · ${entry.start}–${entry.end}</div>
            <div class="entry-meta">${formatHours(entry.hours)} · ${formatCurrency(entry.rate)}/ч · ${formatCurrency(entry.earned)}</div>
          </div>
          <div class="entry-actions">
            <label class="checkbox-row">
              <input data-action="toggle-paid" data-id="${entry.id}" type="checkbox" ${entry.paid ? "checked" : ""} />
              <span>${paidBadge}</span>
            </label>
            <button data-action="delete" data-id="${entry.id}" class="ghost-btn" type="button">Удалить</button>
          </div>
        </article>
      `;
    })
    .join("");

  entriesList.innerHTML = rendered;
  selectedDayLabel.textContent = showAllEntriesForMonth ? `месяц ${currentMonth}` : selectedDate;
}

function render() {
  updateMonthPicker();
  renderSummary();
  renderCalendar();
  renderEntries();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const startValue = normalizeTimeInput(form.start.value);
  const endValue = normalizeTimeInput(form.end.value);
  form.start.value = startValue;
  form.end.value = endValue;

  if (!isValidTimeValue(startValue) || !isValidTimeValue(endValue)) {
    alert("Введите время в формате 24 часов: HH:MM или без двоеточия, например 1500");
    return;
  }

  const newEntry = createEntryFromForm();
  entries.push(newEntry);
  sortEntries();
  saveEntries();
  selectedDate = newEntry.date;
  currentMonth = newEntry.date.slice(0, 7);
  showAllEntriesForMonth = false;
  render();
  form.reset();
  form.date.value = selectedDate;
  setTimeValue("start", "09:00");
  setTimeValue("end", "18:00");
  form.rate.value = loadLastRate();
});

monthPicker.addEventListener("change", (event) => {
  currentMonth = event.target.value;
  showAllEntriesForMonth = true;
  render();
});

calendarGrid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-date]");
  if (!button) return;
  selectedDate = button.dataset.date;
  showAllEntriesForMonth = false;
  render();
});

entriesList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action='delete']");
  if (!button) return;
  entries = entries.filter((entry) => entry.id !== button.dataset.id);
  saveEntries();
  render();
});

entriesList.addEventListener("change", (event) => {
  const checkbox = event.target.closest("input[data-action='toggle-paid']");
  if (!checkbox) return;
  entries = entries.map((entry) => (entry.id === checkbox.dataset.id ? { ...entry, paid: checkbox.checked } : entry));
  saveEntries();
  render();
});

toggleViewButton.addEventListener("click", () => {
  showAllEntriesForMonth = !showAllEntriesForMonth;
  toggleViewButton.textContent = showAllEntriesForMonth ? "Показать выбранный день" : "Показать все за месяц";
  render();
});

[startHourSelect, startMinuteSelect, endHourSelect, endMinuteSelect].forEach((element) => {
  element.addEventListener("change", syncTimeValues);
});

profileOpenButton.addEventListener("click", () => {
  mainView.classList.add("hidden");
  profileView.classList.remove("hidden");
});

profileCloseButton.addEventListener("click", () => {
  profileView.classList.add("hidden");
  mainView.classList.remove("hidden");
});

resetForm();
