const $ = (selector, root = document) => root.querySelector(selector);

/*----- Data dan penyimpanan ----- */
const KEY_TASKS = "letstodo.tasks";
const KEY_SETTINGS = "letstodo.setting";
const CATEGORIES = ["Study", "Work", "Personal", "Health"];
const PRIORITIES = ["High", "Medium", "Low"];
const REMINDERS = [
  "No reminder",
  "At deadline",
  "1 hour before",
  "1 day before",
];

function dateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

function sampleTasks() {
  return [
    {
      id: 1,
      title: "Submit statistics assignment",
      category: "Study",
      priority: "High",
      due: dateOffset(1),
      reminder: "1 day before",
      progress: 75,
      done: false,
    },
    {
      id: 2,
      title: "Prepare Monday meeting notes",
      category: "Work",
      priority: "High",
      due: dateOffset(3),
      reminder: "1 hour before",
      progress: 25,
      done: false,
    },
    {
      id: 3,
      title: "Buy groceries",
      category: "Personal",
      priority: "Low",
      due: dateOffset(0),
      reminder: "At deadline",
      progress: 0,
      done: false,
    },
    {
      id: 4,
      title: "Test task 2",
      category: "Study",
      priority: "Medium",
      due: dateOffset(6),
      reminder: "No reminder",
      progress: 50,
      done: false,
    },
    {
      id: 5,
      title: "Test task 3",
      category: "Health",
      priority: "Medium",
      due: dateOffset(-1),
      reminder: "No reminder",
      progress: 0,
      done: false,
    },
    {
      id: 6,
      title: "Pay internet bill",
      category: "Personal",
      priority: "Medium",
      due: dateOffset(-3),
      reminder: "No reminder",
      progress: 100,
      done: true,
    },
  ];
}

function saveTasks() {
  try {
    localStorage.setItem(KEY_TASKS, JSON.stringify(tasks));
  } catch (e) {}
}
function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_TASKS));
    if (Array.isArray(saved)) return saved;
  } catch (e) {}
  return sampleTasks();
}

const defaultSettings = {
  name: "User",
  email: "user@example.com",
  defaultReminder: "1 day before",
  emailReminders: true,
};
function loadSettings() {
  try {
    return Object.assign(
      {},
      defaultSettings,
      JSON.parse(localStorage.getItem(KEY_SETTINGS)),
    );
  } catch (e) {
    return Object.assign({}, defaultSettings);
  }
}
function saveSettings() {
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
  } catch (e) {}
}

let tasks = loadTasks();
const settings = loadSettings();
const filters = { category: "All", priority: "All" };
let editingId = null;

const pageName = document.body.dataset.page;
const content = $("#content");

/* ---------- 2. Fungsi bantu ---------- */
// Mengubah karakter berbahaya agar teks pengguna tidak dijalankan sebagai HTML
const esc = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

function daysLeft(due) {
  const target = new Date(due + "T00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
}
const formatDate = (due) =>
  new Date(due + "T00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
const isOverdue = (t) => !t.done && daysLeft(t.due) < 0;
const byDue = (a, b) => a.due.localeCompare(b.due);
const nextId = () => Math.max(0, ...tasks.map((t) => t.id)) + 1;

function dueText(t) {
  if (t.done) return "Completed";
  const n = daysLeft(t.due);
  if (n < 0) return "Overdue, " + formatDate(t.due);
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  return "Due " + formatDate(t.due);
}

function pills(t) {
  return (
    `<span class="pill">${esc(t.category)}</span>` +
    `<span class="pill pill-${esc(t.priority).toLowerCase()}">${esc(t.priority)}</span>` +
    `<span class="due ${isOverdue(t) ? "overdue" : ""}">${dueText(t)}</span>`
  );
}

function taskItem(t) {
  return `<li data-id="${t.id}">
    <input type="checkbox" data-action="toggle" ${t.done ? "checked" : ""}
      aria-label="${t.done ? "Mark as not completed" : "Mark as completed"}: ${esc(t.title)}">
    <div>
      <p class="task-title">${esc(t.title)}</p>
      <p class="meta">${pills(t)}</p>
      <div class="bar small" role="img" aria-label="Progress ${t.progress}%"><i style="width:${t.progress}%"></i></div>
    </div>
    <div class="row-actions">
      <button type="button" class="btn-ghost" data-action="edit">Edit</button>
      <button type="button" class="btn-ghost danger" data-action="delete">Delete</button>
    </div>
  </li>`;
}

function toast(message, undo) {
  const box = $("#toast");
  box.textContent = message;
  if (undo) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Undo";
    button.addEventListener("click", () => {
      undo();
      box.hidden = true;
    });
    box.append(button);
  }
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    box.hidden = true;
  }, 4500);
}

function setError(input, message) {
  const box = $("#err-" + input.id);
  if (box) box.textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
}

/* ---------- 3. Isi tiap halaman ---------- */
function pageDashboard() {
  const active = tasks.filter((t) => !t.done).sort(byDue);
  const completed = tasks.filter((t) => t.done);
  const overdue = active.filter(isOverdue).length;
  const dueToday = active.filter((t) => daysLeft(t.due) === 0).length;
  const avg = tasks.length
    ? Math.round(tasks.reduce((sum, t) => sum + t.progress, 0) / tasks.length)
    : 0;
  const next = active[0];
  const hour = new Date().getHours();
  const greet =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const sub = active.length
    ? `You have ${active.length} active task${active.length > 1 ? "s" : ""}${overdue ? `, ${overdue} overdue` : ""}.`
    : "You’re all caught up.";

  const nextHtml = next
    ? `<p class="task-title big-title">${esc(next.title)}</p>
       <p class="meta">${pills(next)}</p>
       <p class="muted">Reminder: ${esc(next.reminder)}</p>
       <p><button type="button" class="btn btn-outline btn-sm" data-action="edit" data-id="${next.id}">Edit task</button></p>`
    : '<p class="empty"><strong>No upcoming deadlines</strong>Create a task to get started.</p>';

  const catRows = CATEGORIES.map((c) => {
    const n = active.filter((t) => t.category === c).length;
    const pct = active.length ? Math.round((n / active.length) * 100) : 0;
    return `<div class="cat-row"><span>${c}</span><div class="bar"><i style="width:${pct}%"></i></div><span>${n}</span></div>`;
  }).join("");

  const upcoming = active.slice(0, 4);
  const comingHtml = upcoming.length
    ? `<ul class="task-list full">${upcoming.map(taskItem).join("")}</ul>`
    : '<p class="empty"><strong>Nothing planned</strong>Your next tasks will show up here.</p>';

  return `
    <h1 class="greeting">${greet}, ${esc(settings.name)}</h1>
    <p class="greeting-sub">${sub}</p>
    <section class="stats" data-tour="overview">
      <div class="stat"><strong>${active.length}</strong><span>Active tasks</span></div>
      <div class="stat"><strong>${completed.length}</strong><span>Completed</span></div>
      <div class="stat"><strong>${dueToday}</strong><span>Due today</span></div>
      <div class="stat ${overdue ? "stat-alert" : ""}"><strong>${overdue}</strong><span>Overdue</span></div>
    </section>
    <section class="cols">
      <div class="panel" data-tour="deadline"><h3>Nearest deadline</h3>${nextHtml}</div>
      <div class="panel" data-tour="progress">
        <h3>Task progress</h3>
        <p class="percent">${avg}%</p>
        <div class="bar" role="img" aria-label="Overall progress ${avg}%"><i style="width:${avg}%"></i></div>
        <p class="muted">${completed.length} of ${tasks.length} tasks completed</p>
      </div>
    </section>
    <section class="cols">
      <div class="panel" data-tour="categories"><h3>Categories</h3>${catRows}</div>
      <div class="panel"><h3>Coming up</h3>${comingHtml}</div>
    </section>`;
}

function pageMyTasks() {
  const options = (list, current) =>
    list
      .map((o) => `<option ${current === o ? "selected" : ""}>${o}</option>`)
      .join("");
  return `
    <h1 class="greeting">My Tasks</h1>
    <p class="greeting-sub">Everything you still need to do.</p>
    <div class="toolbar">
      <select class="select" data-filter="category" aria-label="Filter by category">
        <option value="All">All categories</option>${options(CATEGORIES, filters.category)}
      </select>
      <select class="select" data-filter="priority" aria-label="Filter by priority">
        <option value="All">All priorities</option>${options(PRIORITIES, filters.priority)}
      </select>
    </div>
    <div class="panel"><ul class="task-list full" id="task-list"></ul></div>`;
}

function pageCompleted() {
  return `
    <h1 class="greeting">Completed Tasks</h1>
    <p class="greeting-sub">Nice work. Here’s what you’ve finished.</p>
    <div class="panel"><ul class="task-list full done-list" id="task-list"></ul></div>`;
}

function pageSettings() {
  const options = REMINDERS.map(
    (r) =>
      `<option ${settings.defaultReminder === r ? "selected" : ""}>${r}</option>`,
  ).join("");
  return `
    <h1 class="greeting">Settings</h1>
    <p class="greeting-sub">Choose how LetsToDo! works for you.</p>
    <div class="panel narrow">
      <div class="setting">
        <div><p class="task-title">Default reminder</p><p class="muted tight">Applied to new tasks.</p></div>
        <select class="select" data-setting="defaultReminder" aria-label="Default reminder">${options}</select>
      </div>
      <div class="setting">
        <div><p class="task-title">Email reminders</p><p class="muted tight">Saved as a preference. Emails arrive in version 2.</p></div>
        <input type="checkbox" class="check" data-setting="emailReminders" ${settings.emailReminders ? "checked" : ""} aria-label="Email reminders">
      </div>
      <div class="setting">
        <div><p class="task-title">Product tour</p><p class="muted tight">See the walkthrough again.</p></div>
        <button type="button" class="btn btn-outline btn-sm" id="replay-tour">Replay Tour</button>
      </div>
      <div class="setting">
        <div><p class="task-title">Demo data</p><p class="muted tight">Bring back the sample tasks.</p></div>
        <button type="button" class="btn btn-outline btn-sm" data-action="reset-demo">Reset</button>
      </div>
    </div>`;
}

function pageProfile() {
  const active = tasks.filter((t) => !t.done).length;
  const done = tasks.length - active;
  return `
    <h1 class="greeting">Profile</h1>
    <p class="greeting-sub">Your account details.</p>
    <div class="panel narrow">
      <div class="profile-head">
        <span class="avatar avatar-lg" aria-hidden="true">${esc(settings.name.charAt(0).toUpperCase() || "A")}</span>
        <div>
          <p class="task-title big-title">${esc(settings.name)}</p>
          <p class="muted tight">${esc(settings.email)}</p>
        </div>
      </div>
      <form id="profile-form" novalidate>
        <div class="field">
          <label for="p-name">Name</label>
          <input type="text" id="p-name" value="${esc(settings.name)}" maxlength="40">
          <p class="error" id="err-p-name"></p>
        </div>
        <div class="field">
          <label for="p-email">Email</label>
          <input type="email" id="p-email" value="${esc(settings.email)}" disabled>
        </div>
        <button type="submit" class="btn btn-primary btn-sm">Save changes</button>
      </form>
      <p class="muted">${done} completed, ${active} active tasks.</p>
    </div>`;
}

const pages = {
  dashboard: pageDashboard,
  my_tasks: pageMyTasks,
  completed_tasks: pageCompleted,
  settings: pageSettings,
  profile: pageProfile,
};

function fillList() {
  const list = $("#task-list");
  if (!list) return;
  let items;
  let emptyText;
  if (pageName === "completed_tasks") {
    items = tasks.filter((t) => t.done);
    emptyText = "Nothing completed yet|Finished tasks will show up here.";
  } else {
    items = tasks
      .filter((t) => !t.done)
      .filter(
        (t) => filters.category === "All" || t.category === filters.category,
      )
      .filter(
        (t) => filters.priority === "All" || t.priority === filters.priority,
      )
      .sort(byDue);
    emptyText = "No tasks here|Create a task or change the filters.";
  }
  const [title, hint] = emptyText.split("|");
  list.innerHTML = items.length
    ? items.map(taskItem).join("")
    : `<li class="empty"><strong>${title}</strong>${hint}</li>`;
}

function render() {
  if (pages[pageName]) content.innerHTML = pages[pageName]();
  fillList();
  const avatar = $("#avatar");
  if (avatar) avatar.textContent = settings.name.charAt(0).toUpperCase() || "A";
}

/* ---------- 4. Aksi pada task ---------- */
function toggleTask(id) {
  const t = tasks.find((x) => x.id === id);
  t.done = !t.done;
  t.progress = t.done ? 100 : t.progress === 100 ? 0 : t.progress;
  saveTasks();
  render();
  toast(t.done ? "Task completed." : "Task moved back to active.");
}

function deleteTask(id) {
  const index = tasks.findIndex((t) => t.id === id);
  const [removed] = tasks.splice(index, 1);
  saveTasks();
  render();
  toast("Task deleted.", () => {
    tasks.splice(index, 0, removed);
    saveTasks();
    render();
  });
}

/* ---------- 5. Form task (dialog) ---------- */
document.body.insertAdjacentHTML(
  "beforeend",
  `
  <dialog class="dialog" id="task-dialog">
    <form id="task-form" novalidate>
      <h2 id="dialog-title">New task</h2>
      <div class="field">
        <label for="task-title">Title</label>
        <input type="text" id="task-title" maxlength="80" autocomplete="off">
        <p class="error" id="err-task-title"></p>
      </div>
      <div class="two">
        <div class="field">
          <label for="task-category">Category</label>
          <select id="task-category">${CATEGORIES.map((c) => `<option>${c}</option>`).join("")}</select>
        </div>
        <div class="field">
          <label for="task-priority">Priority</label>
          <select id="task-priority">${PRIORITIES.map((p) => `<option>${p}</option>`).join("")}</select>
        </div>
      </div>
      <div class="two">
        <div class="field">
          <label for="task-due">Deadline</label>
          <input type="date" id="task-due">
          <p class="error" id="err-task-due"></p>
        </div>
        <div class="field">
          <label for="task-reminder">Reminder</label>
          <select id="task-reminder">${REMINDERS.map((r) => `<option>${r}</option>`).join("")}</select>
        </div>
      </div>
      <div class="field">
        <label for="task-progress">Progress: <b id="progress-value">0%</b></label>
        <input type="range" id="task-progress" min="0" max="100" step="25" value="0">
      </div>
      <div class="dialog-actions">
        <button type="button" class="btn btn-outline" id="cancel-task">Cancel</button>
        <button type="submit" class="btn btn-primary">Save task</button>
      </div>
    </form>
  </dialog>
  <div class="toast" id="toast" role="status" hidden></div>`,
);

const dialog = $("#task-dialog");

function openDialog(task) {
  editingId = task ? task.id : null;
  $("#dialog-title").textContent = task ? "Edit task" : "New task";
  $("#task-title").value = task ? task.title : "";
  $("#task-category").value = task ? task.category : CATEGORIES[0];
  $("#task-priority").value = task ? task.priority : "Medium";
  $("#task-due").value = task ? task.due : dateOffset(1);
  $("#task-reminder").value = task ? task.reminder : settings.defaultReminder;
  $("#task-progress").value = task ? task.progress : 0;
  $("#progress-value").textContent = (task ? task.progress : 0) + "%";
  setError($("#task-title"), "");
  setError($("#task-due"), "");
  dialog.showModal();
  $("#task-title").focus();
}

$("#task-progress").addEventListener("input", (e) => {
  $("#progress-value").textContent = e.target.value + "%";
});
$("#cancel-task").addEventListener("click", () => dialog.close());

$("#task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("#task-title");
  const due = $("#task-due");
  const titleMsg = title.value.trim() ? "" : "Give your task a title.";
  const dueMsg = due.value ? "" : "Choose a deadline.";
  setError(title, titleMsg);
  setError(due, dueMsg);
  if (titleMsg || dueMsg) {
    (titleMsg ? title : due).focus();
    return;
  }

  const data = {
    title: title.value.trim(),
    category: $("#task-category").value,
    priority: $("#task-priority").value,
    due: due.value,
    reminder: $("#task-reminder").value,
    progress: Number($("#task-progress").value),
  };
  data.done = data.progress === 100;

  const wasEditing = editingId !== null;
  if (wasEditing)
    Object.assign(
      tasks.find((t) => t.id === editingId),
      data,
    );
  else tasks.push({ id: nextId(), ...data });

  saveTasks();
  dialog.close();
  render();
  toast(wasEditing ? "Task updated." : "Task created.");
});

// Pesan error hilang begitu pengguna mengetik lagi
document.addEventListener("input", (e) => {
  if (e.target.matches(".field input")) setError(e.target, "");
});

/* ---------- 6. Klik dan perubahan di halaman ---------- */
const idOf = (el) => Number(el.closest("[data-id]").dataset.id);

content.addEventListener("click", (e) => {
  const button = e.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "reset-demo") {
    tasks = sampleTasks();
    saveTasks();
    render();
    toast("Sample tasks restored.");
    return;
  }
  const id = idOf(button);
  if (action === "edit") openDialog(tasks.find((t) => t.id === id));
  if (action === "delete") deleteTask(id);
});

content.addEventListener("change", (e) => {
  const el = e.target;
  if (el.matches('[data-action="toggle"]')) {
    toggleTask(idOf(el));
  } else if (el.matches("[data-filter]")) {
    filters[el.dataset.filter] = el.value;
    fillList();
  } else if (el.matches("[data-setting]")) {
    settings[el.dataset.setting] =
      el.type === "checkbox" ? el.checked : el.value;
    saveSettings();
    toast("Saved.");
  }
});

content.addEventListener("submit", (e) => {
  if (e.target.id !== "profile-form") return;
  e.preventDefault();
  const name = $("#p-name");
  if (!name.value.trim()) {
    setError(name, "Enter your name.");
    name.focus();
    return;
  }
  settings.name = name.value.trim();
  saveSettings();
  render();
  toast("Profile saved.");
});

$("#new-tasks")?.addEventListener("click", () => openDialog());

// Tombol "Replay Tour" dihubungkan di Tahap 5C

render();
