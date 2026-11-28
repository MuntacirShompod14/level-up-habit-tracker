const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data.json');
const XP_PER_CHECKIN = 10;
const XP_PER_LEVEL = 100;

let data = loadData();

// ---------- Storage ----------
function loadData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (err) {
    return { habits: [], xp: 0 }; // first run or unreadable file
  }
}
function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ---------- Date helpers ----------
function dateKey(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
const todayKey = () => dateKey(new Date());

function lastDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(dateKey(d));
  }
  return days;
}

// ---------- Streak logic ----------
function currentStreak(log) {
  const done = new Set(log);
  const d = new Date();
  if (!done.has(dateKey(d))) d.setDate(d.getDate() - 1); // today not done yet: streak is still alive
  let count = 0;
  while (done.has(dateKey(d))) {
    count++;
    d.setDate(d.getDate() - 1);
  }
  return count;
}

function longestStreak(log) {
  const sorted = [...new Set(log)].sort();
  let best = 0, run = 0, prev = null;
  for (const key of sorted) {
    const [y, m, d] = key.split('-').map(Number);
    const day = Date.UTC(y, m - 1, d) / 86400000;
    run = prev !== null && day - prev === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

// ---------- Actions ----------
function addHabit(name, goal) {
  data.habits.push({ id: Date.now(), name, goal, log: [] });
  saveData();
  render();
}

function toggleToday(id) {
  const habit = data.habits.find(h => h.id === id);
  const today = todayKey();
  if (habit.log.includes(today)) {
    habit.log = habit.log.filter(k => k !== today);
    data.xp = Math.max(0, data.xp - XP_PER_CHECKIN); // undo gives the XP back
  } else {
    habit.log.push(today);
    data.xp += XP_PER_CHECKIN;
  }
  saveData();
  render();
}

function deleteHabit(id) {
  if (!confirm('Delete this habit and its history?')) return;
  data.habits = data.habits.filter(h => h.id !== id);
  saveData();
  render();
}

// ---------- Rendering ----------
function render() {
  const today = todayKey();
  const week = lastDays(7);

  // Level and XP
  const level = Math.floor(data.xp / XP_PER_LEVEL) + 1;
  const xpInLevel = data.xp % XP_PER_LEVEL;
  document.getElementById('level').textContent = level;
  document.getElementById('xpFill').style.width = `${xpInLevel}%`;
  document.getElementById('xpText').textContent =
    `${xpInLevel} / ${XP_PER_LEVEL} XP to level ${level + 1}`;

  // Stats
  const total = data.habits.length;
  const done = data.habits.filter(h => h.log.includes(today)).length;
  document.getElementById('doneToday').textContent = `${done}/${total}`;
  document.getElementById('percent').textContent =
    total ? `${Math.round((done / total) * 100)}%` : '0%';
  document.getElementById('bestStreak').textContent =
    data.habits.reduce((max, h) => Math.max(max, longestStreak(h.log)), 0);

  // Habit list
  const list = document.getElementById('habitList');
  list.innerHTML = '';
  if (!total) {
    list.innerHTML = '<p class="empty">No habits yet. Add your first one above.</p>';
    return;
  }

  data.habits.forEach(habit => {
    const isDone = habit.log.includes(today);
    const row = document.createElement('div');
    row.className = 'habit' + (isDone ? ' done' : '');

    const check = document.createElement('button');
    check.className = 'check';
    check.textContent = '✓';
    check.title = isDone ? 'Undo today' : 'Mark done today';
    check.onclick = () => toggleToday(habit.id);

    const info = document.createElement('div');
    info.className = 'info';
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = habit.name;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent =
      `Streak ${currentStreak(habit.log)} · Best ${longestStreak(habit.log)}` +
      (habit.goal ? ` · Goal: ${habit.goal}` : '');
    info.append(name, meta);

    const strip = document.createElement('div');
    strip.className = 'week';
    week.forEach(key => {
      const cell = document.createElement('i');
      if (habit.log.includes(key)) cell.classList.add('on');
      if (key === today) cell.classList.add('today');
      cell.title = key;
      strip.appendChild(cell);
    });

    const del = document.createElement('button');
    del.className = 'delete';
    del.textContent = 'Delete';
    del.onclick = () => deleteHabit(habit.id);

    row.append(check, info, strip, del);
    list.appendChild(row);
  });
}

document.getElementById('habitForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('habitName').value.trim();
  const goal = document.getElementById('habitGoal').value.trim();
  if (!name) return;
  addHabit(name, goal);
  e.target.reset();
});

render();
