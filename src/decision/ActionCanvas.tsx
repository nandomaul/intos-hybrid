import { createContext, useContext, useId, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight, CalendarDays, Check, CheckCheck, ChevronLeft, ChevronRight,
  FlaskConical, Image as ImageIcon, ListChecks, Maximize2, MessageCircle, Pencil, Plus, Quote, Sprout,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import type { DecisionReply, PanelKind } from './chatRuntime';
import { dateKey, taskTitleLimit, useDecisionTasks, type DecisionTask } from './taskStore';
import './canvas.css';

export { useDecisionTasks } from './taskStore';
type TaskState = ReturnType<typeof useDecisionTasks>;
type ActionOption = NonNullable<DecisionReply['options']>[number];

const CanvasLanguage = createContext<AppLanguage>('id');

function canvasCopy(language: AppLanguage) {
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  return {
    locale,
    tx: (indonesian: string, english: string) => language === 'id' ? indonesian : english,
  };
}

function useCanvasCopy() { return canvasCopy(useContext(CanvasLanguage)); }

function fullDate(key: string, locale: string, weekday = false) {
  return new Date(key + 'T12:00:00').toLocaleDateString(locale, {
    ...(weekday ? { weekday: 'long' as const } : {}), day: 'numeric', month: 'long', year: 'numeric',
  });
}

function PanelHeading({ icon, title, children }: {icon: ReactNode; title: string; children?: ReactNode}) {
  return <header className="dc-heading"><span className="dc-identity">{icon}</span><h3>{title}</h3>{children}</header>;
}

// Percentages must be attached to an explicitly named variant in the source quote.
function variantRates(text: string) {
  const rates = new Map<string, number>();
  const sample = /(?:\b(?:varian(?:t)?|versi)\s+([AB])\s*[:=–-]?\s*|\b([AB])\s*[:=]\s*)(\d{1,3}(?:[.,]\d+)?)\s*%/gi;
  for (const entry of text.matchAll(sample)) {
    const name = (entry[1] ?? entry[2]).toUpperCase();
    const value = Number(entry[3].replace(',', '.'));
    if (value > 100 || rates.has(name)) return;
    rates.set(name, value);
  }
  if (rates.size !== 2) return;
  return ['A','B'].map(name=>({name,rate:rates.get(name)!}));
}

function Evidence({ text }: {text: string}) {
  const { locale, tx } = useCanvasCopy();
  // Visualize only explicit counts about non-replies. Other evidence remains an exact quote.
  const idMatch = /(?:dari\s+)(\d+)\s+(?:calon pelanggan|prospek|pelanggan|inquir(?:y|ies))[^.!?]{0,65}?\b(\d+)\s+(?:orang\s+)?(?:berhenti|tidak|nggak|gak)\s+(?:membalas|balas|merespon|merespons)/i.exec(text);
  const enMatch = /(?:of\s+)(\d+)\s+(?:recent\s+)?(?:inquiries|prospects|customers)[^.!?]{0,25}?\b(\d+)\s+(?:stopped replying|did not reply)/i.exec(text);
  const ratioMatch = /(\d+)\s+(?:out of|of|dari)\s+(\d+)\s+(?:(?:recent\s+)?(?:prospects|inquiries|customers|prospek|calon pelanggan|pelanggan)\s+)?(?:stopped replying|berhenti membalas)/i.exec(text);
  const match = idMatch ?? enMatch;
  const numerator = Number(match?.[2] ?? ratioMatch?.[1]);
  const denominator = Number(match?.[1] ?? ratioMatch?.[2]);
  const showRate = Number.isFinite(numerator) && denominator > 0 && numerator <= denominator;
  const variants = variantRates(text);
  return <figure className="dc-evidence">
    <figcaption><Quote size={15} aria-hidden="true" />{tx('Catatan percakapan','Conversation note')}</figcaption>
    <blockquote>{text}</blockquote>
    {variants?.map(({name,rate})=><div className="dc-rate" key={name}>
      <div><span>{tx('Varian','Variant')} {name}</span><strong>{rate.toLocaleString(locale)}%</strong></div>
      <span className="dc-bar" aria-hidden="true"><i style={{width:rate+'%'}} /></span>
    </div>)}
    {!variants && showRate && <div className="dc-rate">
      <div><span>{tx('Berhenti membalas','Stopped replying')}</span><strong>{tx(`${numerator} dari ${denominator}`,`${numerator} of ${denominator}`)}</strong></div>
      <span className="dc-bar" aria-hidden="true"><i style={{width: String(100 * numerator / denominator) + '%'}} /></span>
    </div>}
  </figure>;
}

function TaskEditor({ initial, defaultDate = '', onSave, onCancel, onDelete }: {
  initial?: DecisionTask; defaultDate?: string; onSave:(title:string,date:string)=>void; onCancel:()=>void; onDelete?:()=>void;
}) {
  const { tx } = useCanvasCopy();
  const [title,setTitle] = useState(initial?.title ?? '');
  const [due,setDue] = useState(initial?.date ?? defaultDate);
  const [confirmRemove,setConfirmRemove] = useState(false);
  const id = useId();
  function save(event: FormEvent) {
    event.preventDefault();
    if (title.trim()) onSave(title.trim(),due);
  }
  return <form className="dc-editor" onSubmit={save} onKeyDown={event => {
    if (event.key === 'Escape') onCancel();
  }}>
    <label htmlFor={id + '-task'}>{tx('Nama tugas','Task name')}</label>
    <input id={id + '-task'} autoFocus autoComplete="off" value={title} maxLength={taskTitleLimit} required
      placeholder={tx('Mis. Hubungi tiga calon pelanggan','E.g. Contact three prospects')} onChange={event=>setTitle(event.target.value)} />
    <label htmlFor={id + '-date'}>{tx('Tanggal','Date')} <small>{tx('(opsional)','(optional)')}</small></label>
    <input id={id + '-date'} type="date" value={due} onChange={event=>setDue(event.target.value)} />
    <div className="dc-buttons">
      <button type="submit" className="dc-primary" disabled={!title.trim()}><Check size={15} />{tx('Simpan tugas','Save task')}</button>
      <button type="button" className="dc-secondary" onClick={onCancel}>{tx('Batal','Cancel')}</button>
      {onDelete && <button type="button" className="dc-danger" onClick={()=>confirmRemove ? onDelete() : setConfirmRemove(true)}>{confirmRemove ? tx('Konfirmasi hapus','Confirm removal') : tx('Hapus','Delete')}</button>}
    </div>
  </form>;
}

function TaskRow({task, state}: {task:DecisionTask;state:TaskState}) {
  const { locale, tx } = useCanvasCopy();
  const [editing, setEditing] = useState(false);
  if (editing) return <li><TaskEditor initial={task} onSave={(title,date)=>{
    state.updateTask(task.id, title, date);
    setEditing(false);
  }} onCancel={()=>setEditing(false)} onDelete={()=>state.removeTask(task.id)} /></li>;
  return <li className={'dc-task' + (task.done ? ' is-done' : '')}>
    <label className="dc-task-check">
      <input type="checkbox" checked={task.done} onChange={()=>state.toggleTask(task.id)} />
      <span className="dc-checkbox" aria-hidden="true">{task.done && <Check size={13} strokeWidth={3}/>}</span>
      <span className="dc-task-text"><strong>{task.title}</strong>
        {task.date && <small><CalendarDays size={12}/><time dateTime={task.date}>{fullDate(task.date,locale)}</time></small>}
      </span>
    </label>
    <button className="dc-icon" aria-label={tx('Ubah tugas ','Edit task ') + task.title} title={tx('Ubah tugas dan jadwal','Edit task and schedule')} onClick={()=>setEditing(true)}><Pencil size={15}/></button>
  </li>;
}

function TaskList({tasks,state, label}: {tasks:DecisionTask[];state:TaskState;label:string}) {
  return <ul className="dc-task-list" aria-label={label}>{tasks.map(task=><TaskRow key={task.id} task={task} state={state}/>)}</ul>;
}

function TaskBoard({state,options}: {state:TaskState;options:ActionOption[]}) {
  const { tx } = useCanvasCopy();
  const [editing,setEditing]=useState(false);
  const [filter,setFilter]=useState<'open'|'done'>('open');
  const completed = state.tasks.filter(task=>task.done).length;
  const filtered = state.tasks.filter(task=>task.done === (filter === 'done')).sort((a,b)=>(a.date || '9999').localeCompare(b.date || '9999') || a.createdAt-b.createdAt);
  return <>
    <PanelHeading icon={<ListChecks/>} title={tx('Daftar tugas','Tasks')}><button className="dc-mini" onClick={()=>setEditing(true)} aria-label={tx('Tambah tugas','Add task')}><Plus size={15}/>{tx('Tambah','Add')}</button></PanelHeading>
    <div className="dc-body">
      {!!state.tasks.length && <div className="dc-progress">
        <span>{tx(`${completed} dari ${state.tasks.length} tugas selesai`,`${completed} of ${state.tasks.length} tasks completed`)}</span>
        <progress max={state.tasks.length} value={completed} aria-label={tx('Tugas selesai','Completed tasks')}/>
      </div>}
      <div className="dc-filters" role="group" aria-label={tx('Tampilkan tugas','Filter tasks')}>
        <button aria-pressed={filter==='open'} onClick={()=>setFilter('open')}>{tx('Aktif','Active')} <b>{state.tasks.length-completed}</b></button>
        <button aria-pressed={filter==='done'} onClick={()=>setFilter('done')}>{tx('Selesai','Completed')} <b>{completed}</b></button>
      </div>
      {editing && <TaskEditor onSave={(label,due)=>{if(state.addTask(label,due)){setEditing(false);setFilter('open');}}} onCancel={()=>setEditing(false)} />}
      {filtered.length ? <TaskList tasks={filtered} state={state} label={filter==='done'?tx('Tugas selesai','Completed tasks'):tx('Tugas aktif','Active tasks')}/> :
        <p className="dc-empty">{filter === 'done' ? tx('Tugas yang sudah kamu centang akan muncul di sini.','Completed tasks will appear here.') : tx('Belum ada tugas aktif. Tambahkan satu langkah yang bisa kamu kerjakan.','No active tasks. Add one step you can take.')}</p>}
      {!!options.length && <div className="dc-proposals"><h4>{tx('Usulan langkah','Suggested steps')}</h4>{options.map((option,i)=><OptionRow key={i} option={option} state={state}/>)}</div>}
    </div>
  </>;
}

function Schedule({state}: {state:TaskState}) {
  const { locale, tx } = useCanvasCopy();
  const weekdays = Array.from({length:7}, (_,i)=>new Date(2024,0,1+i,12).toLocaleDateString(locale,{weekday:'short'}));
  const today = dateKey(new Date());
  const [selected,setSelected]=useState(today);
  const [editing,setEditing]=useState(false);
  const day = new Date(selected+'T12:00:00');
  const year = day.getFullYear(), month = day.getMonth();
  const first = new Date(year,month,1,12);
  const last = new Date(year,month+1,0,12).getDate();
  const offset = (first.getDay()+6)%7;
  const dots = new Set(state.tasks.filter(task=>!task.done && task.date).map(task=>task.date));
  const entries = state.tasks.filter(task=>task.date===selected);
  function select(key:string) { setSelected(key);setEditing(false); }
  function changeMonth(delta:number) {
    const target = new Date(year,month+delta,1,12);
    target.setDate(Math.min(day.getDate(),new Date(year,month+delta+1,0,12).getDate()));
    select(dateKey(target));
  }
  return <>
    <PanelHeading icon={<CalendarDays/>} title={tx('Kalender tugas','Task calendar')}><button className="dc-mini" onClick={()=>select(today)}>{tx('Hari ini','Today')}</button></PanelHeading>
    <div className="dc-body">
      <div className="dc-month"><h4 aria-live="polite">{first.toLocaleDateString(locale,{month:'long',year:'numeric'})}</h4>
        <button className="dc-icon" aria-label={tx('Bulan sebelumnya','Previous month')} onClick={()=>changeMonth(-1)}><ChevronLeft size={17}/></button>
        <button className="dc-icon" aria-label={tx('Bulan berikutnya','Next month')} onClick={()=>changeMonth(1)}><ChevronRight size={17}/></button>
      </div>
      <div className="dc-month-grid" role="group" aria-label={tx('Pilih tanggal','Choose a date')}>
        {weekdays.map(label=><small key={label}>{label}</small>)}
        {Array.from({length:offset},(_,i)=><span key={'empty'+i} aria-hidden="true"/>)}
        {Array.from({length:last},(_,i)=>{
          const key=dateKey(new Date(year,month,i+1,12)), hasTask=dots.has(key);
          return <button key={key} aria-label={fullDate(key,locale)+(hasTask?tx(', ada tugas aktif',', has active tasks'):'')} aria-pressed={key===selected} aria-current={key===today?'date':undefined}
            className={'dc-day'+(hasTask?' has-task':'')} onClick={()=>select(key)}>{i+1}</button>;
        })}
      </div>
      <div className="dc-agenda">
        <h4>{fullDate(selected,locale,true)}</h4>
        {entries.length ? <TaskList state={state} tasks={entries} label={tx('Agenda tanggal terpilih','Agenda for the selected date')}/> : <p className="dc-empty">{tx('Belum ada tugas terjadwal.','No tasks scheduled.')}</p>}
        {editing ? <TaskEditor defaultDate={selected} onSave={(label,due)=>{
          if (state.addTask(label,due)) { if(due) setSelected(due); setEditing(false); }
        }} onCancel={()=>setEditing(false)}/> :
          <button className="dc-secondary" onClick={()=>setEditing(true)}><Plus size={15}/>{tx('Jadwalkan tugas','Schedule a task')}</button>}
      </div>
    </div>
  </>;
}

function OptionRow({option,state,onDiscuss}: {option:ActionOption;state:TaskState;onDiscuss?:()=>void}) {
  const { tx } = useCanvasCopy();
  const title = option.action.trim().slice(0,taskTitleLimit);
  const task = state.tasks.find(t=>t.title.toLocaleLowerCase() === title.toLocaleLowerCase());
  const [editing,setEditing] = useState(false);
  const dateField = useId();
  return <article className="dc-option">
    <h4>{option.title}</h4>
    {option.detail && <p>{option.detail}</p>}
    {option.action && option.action !== option.title && option.action !== option.detail && <p className="dc-action-title"><ArrowRight size={13}/>{option.action}</p>}
    {option.action && (editing && task ? <form className="dc-editor" onSubmit={event=>{
      event.preventDefault();
      const value = new FormData(event.currentTarget).get('due');
      if (typeof value==='string' && state.scheduleTask(task.id,value)) setEditing(false);
    }}>
      <label htmlFor={dateField}>{tx('Tanggal tugas','Task date')}</label>
      <input id={dateField} name="due" type="date" autoFocus defaultValue={task.date} />
      <div className="dc-buttons"><button className="dc-primary" type="submit">{tx('Simpan jadwal','Save schedule')}</button>
        <button className="dc-secondary" type="button" onClick={()=>setEditing(false)}>{tx('Batal','Cancel')}</button></div>
    </form> :
    <div className="dc-buttons">
      <button className={task?'dc-added':'dc-secondary'} onClick={()=>{
        if(task) setEditing(true);
        else { setEditing(false); state.addTask(title); }
      }}>{task?<CheckCheck size={15}/>:<Plus size={15}/>}
        {task?(task.date?tx('Ubah jadwal','Edit schedule'):tx('Tersimpan · Atur jadwal','Saved · Schedule')):tx('Tambah ke tugas','Add to tasks')}
      </button>
      {onDiscuss && <button className="dc-link" onClick={onDiscuss}><MessageCircle size={14}/>{tx('Bahas','Discuss')}</button>}
    </div>)}
  </article>;
}

export interface CanvasImageRef { url: string; name: string }

function localImageUrl(url: string): boolean {
  if (/^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(url)) return true;
  if (!url.startsWith('blob:') || typeof location === 'undefined') return false;
  try { return new URL(url).origin === location.origin; } catch { return false; }
}

function ReferenceImage({ image }: { image: CanvasImageRef }) {
  const { tx } = useCanvasCopy();
  const [failed,setFailed] = useState(false);
  return <figure className="dc-media">
    <figcaption><ImageIcon size={14} aria-hidden="true"/> <span>{image.name || tx('Gambar acuan','Reference image')}</span></figcaption>
    {failed ? <p className="dc-media-error" role="status">{tx('Gambar lokal ini tidak dapat dibuka.','This local image could not be opened.')}</p> : <>
      <img className="dc-preview-image" src={image.url} alt={image.name || tx('Gambar acuan yang kamu lampirkan','Your attached reference image')}
        onError={()=>setFailed(true)} />
      <details className="dc-full-image"><summary><Maximize2 size={13} aria-hidden="true"/>
        <span className="dc-open-label">{tx('Lihat gambar utuh','View full image')}</span><span className="dc-close-label">{tx('Kembali ke pratinjau','Back to preview')}</span>
      </summary><img src={image.url} alt={image.name || tx('Gambar acuan yang kamu lampirkan','Your attached reference image')} loading="lazy"/></details>
    </>}
  </figure>;
}

interface CanvasProps {
  imageRef?: CanvasImageRef;
  language?: AppLanguage;
  kind: PanelKind;
  reply?: DecisionReply;
  taskState: TaskState;
  onExperiment:()=>void;
  onDiscuss:(prompt:string)=>void;
}

export function ActionCanvas({kind,reply,taskState,onExperiment,onDiscuss,imageRef,language='id'}:CanvasProps) {
  const { tx } = canvasCopy(language);
  const image = imageRef && localImageUrl(imageRef.url) ? imageRef : undefined;
  if(kind==='none' && !image) return null;
  const options = (reply?.options ?? []).filter(option => option &&
    [option.title,option.action].every(value => typeof value === 'string' && /[\p{L}\p{N}]/u.test(value)));
  const layout = reply?.layout === 'split' || reply?.layout === 'compact' || reply?.layout === 'stack'
    ? reply.layout : (kind==='calendar' || options.length > 1 || image ? 'split' : kind==='tasks' ? 'compact' : 'stack');
  const focus = reply?.focus === 'top' || reply?.focus === 'bottom' ? reply.focus : 'center';
  const tone = reply?.tone === 'sand' || reply?.tone === 'slate' ? reply.tone : 'sage';
  const taskProblem = taskState.storageError && (kind==='tasks'||kind==='calendar'||kind==='opportunities');
  return <CanvasLanguage.Provider value={language}><section className={'dc-canvas dc-kind-'+kind} data-layout={layout} data-tone={tone} data-focus={focus}>
    <div className={'dc-stage' + (image ? ' dc-with-image' : '')}>
    {image && <ReferenceImage key={image.url} image={image}/>}
    {kind!=='none' && <div className="dc-content">
    {kind==='tasks' && <TaskBoard state={taskState} options={options}/>}
    {kind==='calendar' && <Schedule state={taskState}/>}
    {kind==='opportunities' && <>
      <PanelHeading icon={<Sprout/>} title={tx('Peluang untuk ditelusuri','Opportunities to explore')}/>
      <div className="dc-body">
        {reply?.evidence && <Evidence text={reply.evidence}/>}
        {options.length ? <div className="dc-options">{options.map((option,i)=><OptionRow key={i} option={option} state={taskState}
          onDiscuss={()=>onDiscuss(tx('Bahas lebih lanjut: ','Discuss: ') + option.title)}/>)}</div> :
          <button className="dc-secondary" onClick={()=>onDiscuss(tx('Bantu pilih satu peluang berdasarkan situasi saya.','Help me choose an opportunity for my situation.'))}><MessageCircle size={15}/>{tx('Bahas situasiku','Discuss my situation')}</button>}
      </div>
    </>}
    {kind==='experiment' && <>
      <PanelHeading icon={<FlaskConical/>} title={tx('Rencana eksperimen','Experiment plan')}/>
      <div className="dc-body">{reply?.evidence && <Evidence text={reply.evidence}/>}
        <p className="dc-intro">{tx('Tinjau pertanyaan dan catatan dari obrolan, lalu pilih apa yang mau diuji.','Review your question and notes, then choose what to test.')}</p>
        <button className="dc-primary" onClick={onExperiment}>{tx('Buat eksperimen','Create experiment')}<ArrowRight size={16}/></button>
      </div>
    </>}
    </div>}
    </div>
    {taskProblem && <p className="dc-warning" role="status">{tx('Penyimpanan browser belum tersedia. Perubahan tugas hanya tersimpan di tab ini.','Browser storage is unavailable. Task changes will last only in this tab.')}</p>}
  </section></CanvasLanguage.Provider>;
}
