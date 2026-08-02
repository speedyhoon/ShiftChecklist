const STORAGE_KEY = 'shift-checklist:tasks';
let tasks = [];
let manageMode = false;
let showAddFor = null;
let loaded = false;

function todayISO() {
	const d = new Date();
	return d.toISOString().slice(0, 10);
}

function fmtDate(iso) {
	const d = new Date(iso + 'T00:00:00');
	return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

async function loadTasks() {
	try {
		const res = await window.storage.get(STORAGE_KEY, true);
		tasks = res ? JSON.parse(res.value) : [];
	} catch (e) {
		tasks = [];
	}
	loaded = true;
	render();
}

async function saveTasks() {
	try {
		await window.storage.set(STORAGE_KEY, JSON.stringify(tasks), true);
	} catch (e) {
		console.error('Save failed', e);
	}
}

function addTask(text, date) {
	if (!text.trim()) return;
	tasks.push({
		id: 't' + Date.now() + Math.random().toString(36).slice(2, 7),
		text: text.trim(),
		date: date || null,
		done: false
	});
	saveTasks();
	render();
}

function toggleDone(id) {
	const t = tasks.find(t => t.id === id);
	if (t) t.done = !t.done;
	saveTasks();
	render();
}

function deleteTask(id) {
	tasks = tasks.filter(t => t.id !== id);
	saveTasks();
	render();
}

function clearCompleted() {
	tasks.forEach(t => {
		t.done = false;
	});
	saveTasks();
	render();
}

function backupCSV() {
	const rows = [['Task', 'Date', 'Done']];
	tasks.forEach(t => {
		rows.push([t.text, t.date || '', t.done ? 'Yes' : 'No']);
	});
	const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
	const blob = new Blob([csv], {type: 'text/csv'});
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `checklist-backup-${todayISO()}.csv`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

function splitTasks() {
	const today = todayISO();
	const todayList = tasks.filter(t => !t.date || t.date <= today);
	const upcoming = tasks.filter(t => t.date && t.date > today)
	.sort((a, b) => a.date.localeCompare(b.date));
	return {todayList, upcoming};
}

function progressRing(done, total) {
	const pct = total === 0 ? 0 : done / total;
	const r = 23, c = 2 * Math.PI * r;
	const offset = c * (1 - pct);
	return `
		<div class="ring-wrap">
			<svg width="60" height="60">
				<circle cx="30" cy="30" r="${r}" stroke="#3D3D3B" stroke-width="6" fill="none"/>
				<circle cx="30" cy="30" r="${r}" stroke="#8FD19E" stroke-width="6" fill="none"
					stroke-dasharray="${c}" stroke-dashoffset="${offset}" stroke-linecap="round"/>
			</svg>
			<div class="ring-label">${done}/${total}</div>
		</div>
	`;
}

function taskRow(t, isOverdue) {
	const doneClass = t.done ? 'done' : '';
	let tag = '';
	if (t.date) {
		const cls = isOverdue ? 'overdue' : 'upcoming';
		tag = `<span class="tag ${cls}">${fmtDate(t.date)}</span>`;
	}
	const delBtn = manageMode ? `<button class="del" onclick="deleteTask('${t.id}')" aria-label="Remove task: ${escapeHtml(t.text)}">×</button>` : '';
	return `
		<div class="row ${doneClass}">
			<input type="checkbox" class="check" ${t.done ? 'checked' : ''} onchange="toggleDone('${t.id}')" aria-label="${escapeHtml(t.text)}${t.done ? ', done' : ', not done'}">
			<div class="row-text">
				<div class="label">${escapeHtml(t.text)}</div>
				${tag}
			</div>
			${delBtn}
		</div>
	`;
}

function escapeHtml(s) {
	const div = document.createElement('div');
	div.textContent = s;
	return div.innerHTML;
}

function addFormHtml(section) {
	const open = showAddFor === section ? 'open' : '';
	const dateField = section === 'today'
		? ''
		: `<input type="date" id="date-${section}" min="${todayISO()}" aria-label="Due date">`;
	return `
		<button class="add-toggle" onclick="toggleAddForm('${section}')" aria-expanded="${showAddFor === section}">+ Add task</button>
		<div class="add-form ${open}" id="form-${section}">
			<input type="text" id="text-${section}" placeholder="Task" aria-label="Task description">
			<div class="add-form-row">
				${dateField}
				<button onclick="submitAdd('${section}')">Add</button>
			</div>
		</div>
	`;
}

window.toggleAddForm = function (section) {
	showAddFor = showAddFor === section ? null : section;
	render();
	setTimeout(() => {
		const el = document.getElementById('text-' + section);
		if (el) el.focus();
	}, 0);
};

window.submitAdd = function (section) {
	const textEl = document.getElementById('text-' + section);
	const dateEl = document.getElementById('date-' + section);
	const text = textEl ? textEl.value : '';
	const date = dateEl ? dateEl.value : null;
	addTask(text, section === 'upcoming' ? date : null);
	showAddFor = null;
};

window.toggleDone = toggleDone;
window.deleteTask = deleteTask;
window.clearCompleted = clearCompleted;
window.backupCSV = backupCSV;
window.toggleManage = function () {
	manageMode = !manageMode;
	render();
};

function render() {
	const app = document.getElementById('app');
	if (!loaded) {
		app.innerHTML = `<div class="loading">Loading list…</div>`;
		return;
	}
	const {todayList, upcoming} = splitTasks();
	const doneCount = todayList.filter(t => t.done).length;
	const today = todayISO();

	const todayRows = todayList.length
		? todayList.map(t => taskRow(t, t.date && t.date < today && !t.done)).join('')
		: `<div class="empty">Nothing yet.</div>`;

	const upcomingRows = upcoming.length
		? upcoming.map(t => taskRow(t, false)).join('')
		: `<div class="empty">Nothing scheduled.</div>`;

	app.innerHTML = `
		<header>
			<div>
				<h1>Shift Checklist</h1>
				<p class="sub">Shared list. No names attached.</p>
			</div>
			${progressRing(doneCount, todayList.length)}
		</header>

		<section aria-label="Today's tasks">
			<div class="section-head">
				<h2>Today</h2>
				<span class="count">${doneCount}/${todayList.length} done</span>
			</div>
			<div class="card">
				${todayRows}
				${addFormHtml('today')}
			</div>
		</section>

		<section aria-label="Upcoming tasks">
			<div class="section-head">
				<h2>Coming up</h2>
			</div>
			<div class="card">
				${upcomingRows}
				${addFormHtml('upcoming')}
			</div>
		</section>

		<footer>
			<button class="ghost-btn" onclick="clearCompleted()">Clear ticks</button>
			<div class="footer-group">
				<button class="ghost-btn" onclick="backupCSV()">Backup</button>
				<button class="ghost-btn ${manageMode ? 'manage-on' : ''}" onclick="toggleManage()">
					${manageMode ? 'Done' : 'Manage'}
				</button>
			</div>
		</footer>
	`;
}

loadTasks();
