import { useId, useState, type FormEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Pencil, Plus } from 'lucide-react';
import { judgeSampleTasks } from '../decision/judgeSamples';
import { dateKey, taskTitleLimit, useDecisionTasks, validDate, type DecisionTask } from '../decision/taskStore';
import { isDemoSession } from '../decision/workspaceStorage';
import type { AppLanguage } from '../types';
import './workspaceCalendar.css';

function formatHour(hour: number) {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function WorkspaceCalendar({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const locale = id ? 'id-ID' : 'en-US';
  const { tasks, addTask, updateTask, toggleTask, storageError } = useDecisionTasks();
  const [selected, setSelected] = useState(() => new Date());
  const [expanded, setExpanded] = useState(true);
  const today = dateKey(new Date());
  const [showExamples, setShowExamples] = useState(() => !tasks.some(task => task.date >= today));
  const [completedExamples, setCompletedExamples] = useState<Set<string>>(() => new Set());
  const [editor, setEditor] = useState<DecisionTask | 'new' | null>(null);
  const [formError, setFormError] = useState(false);
  const scheduleId = useId();
  const selectedDate = dateKey(selected);
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const day = selected.getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
  const dayLabel = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
  const weekdays = id ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const agenda = showExamples ? judgeSampleTasks(language).map((sample, index) => {
    const key = `sample-${sample.date}-${index}`;
    return { ...sample, id: key, done: completedExamples.has(key), createdAt: 0 };
  }) : tasks;
  const upcoming = agenda.filter((task) => task.date > selectedDate && !task.done)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '')).slice(0, 3);
  const taskCounts = new Map<string, number>();
  for (const task of agenda) {
    if (task.date) taskCounts.set(task.date, (taskCounts.get(task.date) ?? 0) + 1);
  }
  const selectedTasks = agenda.filter((task) => task.date === selectedDate)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  const completed = selectedTasks.filter((task) => task.done).length;

  function selectDate(date: Date) {
    setSelected(date);
    setEditor(null);
  }

  function switchAgenda(examples: boolean) {
    setShowExamples(examples);
    selectDate(new Date());
  }

  function completeTask(taskId: string) {
    if (!showExamples) {
      toggleTask(taskId);
      return;
    }
    setCompletedExamples(current => {
      const next = new Set(current);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }

  function moveMonth(direction: number) {
    const end = new Date(year, month + direction + 1, 0).getDate();
    selectDate(new Date(year, month + direction, Math.min(day, end), 12));
  }

  function openEditor(task: DecisionTask | 'new') {
    setFormError(false);
    setEditor(task);
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title') ?? '');
    const date = String(data.get('date') ?? '');
    const time = String(data.get('time') ?? '');
    if (!validDate(date)) {
      setFormError(true);
      return;
    }
    const saved = editor === 'new' ? addTask(title, date, time) : updateTask(editor.id, title, date, time);
    if (saved) selectDate(new Date(`${date}T12:00:00`));
    else setFormError(true);
  }

  const scheduled = new Map<number, DecisionTask[]>();
  let startHour = 8;
  let endHour = 19;
  for (const task of selectedTasks) {
    if (!task.time) continue;
    const hour = Number(task.time.slice(0, 2));
    startHour = Math.min(startHour, hour);
    endHour = Math.max(endHour, hour);
    const entries = scheduled.get(hour) ?? [];
    entries.push(task);
    scheduled.set(hour, entries);
  }
  const allDay = selectedTasks.filter((task) => !task.time);
  const editorTask = editor && editor !== 'new' ? editor : undefined;
  function timelineTask(task: DecisionTask) {
    const label = <>{task.time && <time dateTime={task.time}>{task.time}</time>} {task.title}</>;
    return showExamples
      ? <span className="wc-example-event" data-done={task.done} key={task.id}>{label}</span>
      : <button type="button" key={task.id} data-done={task.done} onClick={() => openEditor(task)}>{label}</button>;
  }
  const expandLabel = expanded
    ? (id ? 'Tutup jadwal harian' : 'Close day schedule')
    : (id ? 'Buka jadwal harian' : 'Open day schedule');

  return (
    <div className="workspace-calendar">
      <div className="wc-toolbar">
        <div className="wc-toolbar-leading">
          <CalendarDays size={17} aria-hidden="true" />
          <strong>Agenda</strong>
          <button className="wc-today" type="button" aria-pressed={selectedDate === today} onClick={() => selectDate(new Date())}>
            {id ? 'Hari ini' : 'Today'}
          </button>
        </div>
        <button className="wc-icon" type="button" aria-label={expandLabel} title={expandLabel} aria-expanded={expanded}
          aria-controls={scheduleId} onClick={() => setExpanded(!expanded)}>
          {expanded ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}
        </button>
      </div>

      <div className="wc-agenda-sources" role="group" aria-label={id ? 'Sumber agenda' : 'Schedule source'}>
        <button type="button" aria-pressed={!showExamples} onClick={() => switchAgenda(false)}>
          {isDemoSession ? (id ? 'Tugas demo' : 'Demo tasks') : (id ? 'Tugas saya' : 'My tasks')}
        </button>
        <button type="button" aria-pressed={showExamples} onClick={() => switchAgenda(true)}>
          {id ? 'Contoh kampanye' : 'Sample campaign'}
        </button>
      </div>

      {editor && (
        <form className="wc-editor" key={editorTask?.id ?? 'new'} onSubmit={saveTask}>
          <h3>{editorTask ? (id ? 'Ubah tugas' : 'Edit task') : (id ? 'Tugas baru' : 'New task')}</h3>
          <div className="wc-editor-fields">
            <label>{id ? 'Nama tugas' : 'Task name'}<input name="title" maxLength={taskTitleLimit} defaultValue={editorTask?.title} required autoFocus /></label>
            <label>{id ? 'Tanggal' : 'Date'}<input type="date" name="date" defaultValue={editorTask?.date ?? selectedDate} required /></label>
            <label>{id ? 'Jam (opsional)' : 'Time (optional)'}<input type="time" name="time" defaultValue={editorTask?.time} /></label>
          </div>
          {formError && <p className="wc-form-error" role="alert">{id ? 'Periksa nama, tanggal, dan jam tugas.' : 'Check the task name, date, and time.'}</p>}
          <div className="wc-editor-actions">
            <button type="button" className="wc-add" onClick={() => setEditor(null)}>{id ? 'Batal' : 'Cancel'}</button>
            <button type="submit" className="wc-add wc-save">{id ? 'Simpan tugas' : 'Save task'}</button>
          </div>
        </form>
      )}

      <div className={expanded ? 'wc-body is-expanded' : 'wc-body'}>
        <div className="wc-month-and-agenda">
          <section className="wc-month" aria-label={id ? 'Pilih tanggal' : 'Choose a date'}>
            <header className="wc-month-head">
              <h3 aria-live="polite">{monthLabel.format(selected)}</h3>
              <div>
                <button className="wc-icon" type="button" aria-label={id ? 'Bulan sebelumnya' : 'Previous month'} onClick={() => moveMonth(-1)}><ChevronLeft size={16} aria-hidden="true" /></button>
                <button className="wc-icon" type="button" aria-label={id ? 'Bulan berikutnya' : 'Next month'} onClick={() => moveMonth(1)}><ChevronRight size={16} aria-hidden="true" /></button>
              </div>
            </header>
            <div className="wc-month-grid">
              {weekdays.map((weekday) => <span key={weekday} className="wc-weekday" aria-hidden="true">{weekday}</span>)}
              {Array.from({ length: cellCount }, (_, index) => {
                const number = index - offset + 1;
                if (number < 1 || number > daysInMonth) return <span key={index} aria-hidden="true" />;
                const date = new Date(year, month, number, 12);
                const key = dateKey(date);
                const count = taskCounts.get(key) ?? 0;
                const countLabel = id ? `${count} tugas` : `${count} ${count === 1 ? 'task' : 'tasks'}`;
                return <button key={index} type="button" aria-label={`${dateLabel.format(date)}, ${countLabel}`} aria-pressed={day === number}
                  aria-current={key === today ? 'date' : undefined} className="wc-date" onClick={() => selectDate(date)}>
                  {number}{count > 0 && <i aria-hidden="true" />}
                </button>;
              })}
            </div>
          </section>

          <section className="wc-agenda" aria-label={id ? 'Daftar tugas' : 'Task list'}>
            <header className="wc-agenda-head">
              <div><h3>{showExamples ? (id ? 'Agenda contoh' : 'Sample agenda') : (id ? 'Daftar tugas' : 'To-do list')}</h3><p aria-live="polite">{dateLabel.format(selected)}</p></div>
              <button type="button" className="wc-add" onClick={() => { setShowExamples(false); openEditor('new'); }}>
                <Plus size={16} aria-hidden="true" />{id ? 'Tambah tugas' : 'Add task'}
              </button>
            </header>
            {selectedTasks.length > 0 ? (
              <>
                <p className="wc-progress">{id ? `${completed} dari ${selectedTasks.length} selesai` : `${completed} of ${selectedTasks.length} complete`}</p>
                <ul className="wc-tasks">
                  {selectedTasks.map((task) => <li key={task.id} className="wc-task-row">
                    <label><input type="checkbox" checked={task.done} onChange={() => completeTask(task.id)} /><span>{task.title}</span></label>
                    {task.time && <time dateTime={task.time}>{task.time}</time>}
                    {!showExamples && <button type="button" className="wc-icon wc-edit" aria-label={`${id ? 'Ubah' : 'Edit'} ${task.title}`} onClick={() => openEditor(task)}><Pencil size={14} aria-hidden="true" /></button>}
                  </li>)}
                </ul>
              </>
            ) : <p className="wc-empty">{id ? 'Belum ada tugas untuk tanggal ini.' : 'No tasks scheduled for this date.'}</p>}
            {upcoming.length > 0 && <div className="wc-upcoming">
              <h4>{id ? 'Berikutnya' : 'Coming up'}</h4>
              <ul>{upcoming.map(task => {
                const date = new Date(`${task.date}T12:00:00`);
                return <li key={task.id}><button type="button" onClick={() => selectDate(date)}>
                  <time dateTime={task.date}>{dayLabel.format(date)}</time><span>{task.title}</span><ChevronRight size={14} aria-hidden="true" />
                </button></li>;
              })}</ul>
            </div>}
          </section>
        </div>

        <section id={scheduleId} className="wc-schedule" hidden={!expanded} aria-label={id ? 'Jadwal harian' : 'Day schedule'}>
          {expanded && <>
            <header className="wc-schedule-head">
              <div><Clock3 size={18} aria-hidden="true" /><h3>{id ? 'Jadwal harian' : 'Day schedule'}</h3></div>
              <div>
                <button className="wc-icon" type="button" aria-label={id ? 'Hari sebelumnya' : 'Previous day'} onClick={() => selectDate(new Date(year, month, day - 1, 12))}><ChevronLeft size={16} aria-hidden="true" /></button>
                <strong>{dayLabel.format(selected)}</strong>
                <button className="wc-icon" type="button" aria-label={id ? 'Hari berikutnya' : 'Next day'} onClick={() => selectDate(new Date(year, month, day + 1, 12))}><ChevronRight size={16} aria-hidden="true" /></button>
              </div>
            </header>
            <div className="wc-time-grid">
              <div className="wc-time-row">
                <span>{id ? 'Seharian' : 'All day'}</span>
                <div>{allDay.map(timelineTask)}</div>
              </div>
              {Array.from({ length: endHour - startHour + 1 }, (_, index) => {
                const hour = startHour + index;
                return <div className="wc-time-row" key={hour}>
                  <time dateTime={formatHour(hour)}>{formatHour(hour)}</time>
                  <div>{scheduled.get(hour)?.map(timelineTask)}</div>
                </div>;
              })}
            </div>
          </>}
        </section>
      </div>
      {storageError && <p className="wc-empty" role="status">{id
        ? 'Penyimpanan browser gagal. Perubahan tugas hanya berlaku selama halaman ini terbuka.'
        : 'Browser storage failed. Task changes are available until this page closes.'}</p>}
    </div>
  );
}
