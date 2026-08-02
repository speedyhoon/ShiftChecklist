const STORAGE_KEY = 'shift-checklist:tasks', MANAGE_KEY = 'shift-checklist:manage';
// HTML attributes.
const nameTaskDue = 'due', nameTaskName = 'name';
const idLoading = 'loading', idToday = 'today', idUpcoming = 'upcoming';
const cssManage = '.manage', cssOn = 'on', cssOverdue = 'overdue';
const cssVar = {delVisible: {name: '--del_visibility', true: 'visible', false: 'hidden'}};

let tasks = [];
let manageMode = false;
let loaded = false;

function todayISO() {
	const d = new Date();
	return d.toISOString().slice(0, 10);
}

function tomorrowISO() {
	const d = new Date();
	d.setDate(d.getDate() + 1);
	return d.toISOString().slice(0, 10);
}

function fmtDate(iso) {
	const d = new Date(iso + 'T00:00:00'), now = new Date(), options = {month: 'short', day: 'numeric'};
	if (d.getFullYear() !== now.getFullYear()) {
		options.year = '2-digit';
	}
	return d.toLocaleDateString(undefined, options);
}

async function loadTasks() {
	const data = localStorage.getItem(STORAGE_KEY);
	tasks = data ? JSON.parse(data) : [];

	loaded = true;
	manageMode = localStorage.getItem(MANAGE_KEY) === 'true';
	showManage(document.querySelector(cssManage));
	// showManage(document.queryClassName('manage'));
	document.getElementById(idLoading).hidden = true;
	document.querySelectorAll('details[hidden]').forEach(element => {
		element.hidden = false;
	});
	render();
}

async function saveTasks() {
	render();
	localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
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
}

window.toggleDone = function () {
	const id = event.target.parentElement.getAttribute('data-id');
	const t = tasks.find(t => t.id === id);
	if (t) t.done = !t.done;
	saveTasks();
}

window.deleteTask = function () {
	const id = event.target.parentElement.getAttribute('data-id');
	tasks = tasks.filter(t => t.id !== id);
	saveTasks();
}

window.clearCompleted = function () {
	tasks.forEach(t => {
		t.done = false;
	});
	saveTasks();
}

window.backupCSV = function () {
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

	const progress = document.querySelector('#progress');
	progress.setAttribute('stroke-dasharray', c.toString());
	progress.setAttribute('stroke-dashoffset', offset.toString());

	document.querySelector('#ring-label').textContent = `${done}/${total}`;
}

function taskRow(taskList, now, destination) {
	const template = document.getElementById('task');
	const fragment = document.createDocumentFragment();

	taskList.forEach(t => {
		const row = template.content.cloneNode(true).firstElementChild;
		row.setAttribute('data-id', t.id);
		row.querySelector('label').textContent = escapeHtml(t.text);

		if (t.done) {
			row.classList.add('done');
			row.querySelector('[type=checkbox]').checked = true;
		}

		if (t.date) {
			let tag = document.createElement('span');
			tag.classList.add('tag');
			if(t.date < now && !t.done) {
				tag.classList.add(cssOverdue);
			}
			tag.textContent = fmtDate(t.date);
			row.querySelector('div').appendChild(tag);
		}

		fragment.appendChild(row);
	})
	destination.replaceChildren(fragment);
}

function escapeHtml(s) {
	const div = document.createElement('div');
	div.textContent = s;
	return div.innerHTML;
}

document.getElementsByName(nameTaskDue).forEach(element => {
	element.min = todayISO();
	element.value = tomorrowISO();
})

document.querySelectorAll('.card details').forEach(element => {
	element.addEventListener('toggle', () => {
		if (element.open) {
			element.querySelector('form').elements[0].focus();
		}
	});
})

window.submitAdd = function () {
	const form = event.target;
	const dateElement = form.elements[nameTaskDue];
	addTask(form.elements[nameTaskName].value, dateElement ? dateElement.value : null)
	form.elements[nameTaskName].value = '';
	event.preventDefault();
};

window.toggleManage = function () {
	manageMode = !manageMode;
	showManage(event.target);
	localStorage.setItem(MANAGE_KEY, JSON.stringify(manageMode));
};
function showManage(element){
	document.documentElement.style.setProperty(cssVar.delVisible.name, cssVar.delVisible[manageMode]);
	manageMode ? element.classList.add(cssOn) : element.classList.remove(cssOn);
}

function render() {
	if (!loaded) {
		return;
	}
	const {todayList, upcoming} = splitTasks();
	const doneCount = todayList.filter(t => t.done).length;
	const now = todayISO();

	taskRow(todayList, now, document.getElementById(idToday));
	taskRow(upcoming, now, document.getElementById(idUpcoming));
	progressRing(doneCount, todayList.length);
}

loadTasks();
