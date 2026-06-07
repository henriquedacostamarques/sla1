import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, Apple, ArrowLeft, ArrowRight, BarChart3, Bell, Brain, CalendarDays,
  Check, ChevronDown, Clock3, CloudSun, Dumbbell, Droplets, HeartPulse, Home,
  Leaf, LogOut, Menu, Moon, MoreHorizontal, Plus, Search, Settings, Sparkles,
  Target, TrendingUp, UserPlus, Utensils,
  X, Zap
} from 'lucide-react';
import './styles.css';

const initialMeals = [
  { id: 1, type: 'Café da manhã', time: '07:40', title: 'Omelete verde & frutas vermelhas', kcal: 420, protein: 32, carbs: 28, fat: 21, color: 'sage', icon: 'breakfast' },
  { id: 2, type: 'Almoço', time: '12:30', title: 'Salmão, quinoa & vegetais', kcal: 610, protein: 45, carbs: 52, fat: 24, color: 'gold', icon: 'lunch' },
  { id: 3, type: 'Lanche', time: '16:00', title: 'Iogurte, chia & castanhas', kcal: 260, protein: 18, carbs: 19, fat: 13, color: 'lavender', icon: 'snack' },
];

const weekDays = [
  { day: 'SEG', date: 1, status: 'done' }, { day: 'TER', date: 2, status: 'done' },
  { day: 'QUA', date: 3, status: 'done' }, { day: 'QUI', date: 4, status: 'done' },
  { day: 'SEX', date: 5, status: 'done' }, { day: 'SÁB', date: 6, status: 'done' },
  { day: 'DOM', date: 7, status: 'active' },
];

const nav = [
  { id: 'dashboard', label: 'Hoje', icon: Home },
  { id: 'meals', label: 'Alimentação', icon: Utensils },
  { id: 'hydration', label: 'Hidratação', icon: Droplets },
  { id: 'workout', label: 'Treinos', icon: Dumbbell },
  { id: 'progress', label: 'Evolução', icon: BarChart3 },
];

function Logo({ light = false }) {
  return <div className={`logo ${light ? 'logo-light' : ''}`}><span className="logo-mark"><Leaf size={18} strokeWidth={2.3} /></span><span>vitae</span></div>;
}

function Login({ onLogin, onRegister }) {
  const [email, setEmail] = useState('ana@vitae.com');
  const [password, setPassword] = useState('123456');
  const [loading, setLoading] = useState(false);
  const submit = (e) => {
    e.preventDefault(); setLoading(true);
    setTimeout(() => { setLoading(false); onLogin(); }, 550);
  };
  return <main className="login-shell">
    <section className="login-brand-panel">
      <div className="brand-noise" />
      <Logo light />
      <div className="brand-copy">
        <span className="eyebrow light"><Sparkles size={14} /> Saúde que faz sentido</span>
        <h1>Pequenas escolhas.<br/><em>Uma vida inteira.</em></h1>
        <p>Transforme seus dados de saúde em uma rotina simples, consciente e feita para você.</p>
      </div>
      <div className="brand-proof">
        <div className="avatar-stack"><span>AM</span><span>RC</span><span>LM</span><span>+2k</span></div>
        <div><strong>Uma rotina mais leve</strong><small>acompanhada por pessoas reais</small></div>
      </div>
      <div className="orb orb-one"/><div className="orb orb-two"/>
    </section>
    <section className="login-form-panel">
      <form className="login-card" onSubmit={submit}>
        <div className="mobile-logo"><Logo /></div>
        <div className="login-heading"><span>Bem-vinda de volta</span><h2>Entre na sua conta</h2><p>Seu dia saudável começa aqui.</p></div>
        <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@email.com" required /></label>
        <label>Senha<div className="password-wrap"><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Sua senha" required/><button type="button">Esqueceu?</button></div></label>
        <button className="primary-button login-button" type="submit" disabled={loading}>{loading ? <span className="spinner"/> : <>Entrar <ArrowRight size={18}/></>}</button>
        <div className="divider"><span>ou</span></div>
        <button className="outline-button" type="button" onClick={onRegister}><UserPlus size={18}/> Criar minha conta</button>
        <p className="terms">Ao continuar, você concorda com nossos <a>Termos de Uso</a> e <a>Política de Privacidade</a>.</p>
      </form>
    </section>
  </main>;
}

function Register({ onBack, onComplete }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ name: '', email: '', birth: '', goal: 'Mais energia no dia a dia' });
  const update = e => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = e => { e.preventDefault(); if (step === 1) setStep(2); else onComplete(form); };
  return <main className="register-shell">
    <header><Logo/><button className="text-button" onClick={onBack}><ArrowLeft size={17}/> Voltar para o login</button></header>
    <section className="register-layout">
      <aside className="register-aside"><span className="eyebrow"><Leaf size={14}/> Comece no seu ritmo</span><h1>Vamos conhecer<br/>um pouco sobre você.</h1><p>Essas informações ajudam a criar uma experiência mais pessoal desde o primeiro dia.</p>
        <div className="step-list"><div className={step >= 1 ? 'active' : ''}><span>{step > 1 ? <Check size={15}/> : '1'}</span><div><strong>Seus dados</strong><small>Informações básicas</small></div></div><div className={step === 2 ? 'active' : ''}><span>2</span><div><strong>Seu objetivo</strong><small>O que importa para você</small></div></div></div>
      </aside>
      <form className="register-card" onSubmit={submit}>
        <div className="form-progress"><span style={{width: `${step * 50}%`}}/></div>
        {step === 1 ? <>
          <div className="form-title"><span>Passo 1 de 2</span><h2>Conte-nos sobre você</h2><p>Você poderá editar tudo isso mais tarde.</p></div>
          <label>Como podemos te chamar?<input name="name" value={form.name} onChange={update} placeholder="Seu primeiro nome" required/></label>
          <label>Seu melhor e-mail<input name="email" type="email" value={form.email} onChange={update} placeholder="voce@email.com" required/></label>
          <label>Data de nascimento<input name="birth" type="date" value={form.birth} onChange={update} required/></label>
        </> : <>
          <div className="form-title"><span>Passo 2 de 2</span><h2>Qual é o seu foco agora?</h2><p>Escolha o que mais combina com seu momento.</p></div>
          <div className="goal-grid">{['Mais energia no dia a dia','Melhorar minha alimentação','Dormir melhor','Ganhar força e disposição'].map((g, i) => <button type="button" key={g} onClick={() => setForm({...form, goal:g})} className={form.goal === g ? 'selected' : ''}><span>{[<Zap/>,<Apple/>,<Moon/>,<Dumbbell/>][i]}</span>{g}<Check size={16}/></button>)}</div>
        </>}
        <div className="form-actions">{step === 2 && <button type="button" className="back-button" onClick={() => setStep(1)}>Voltar</button>}<button className="primary-button" type="submit">{step === 1 ? 'Continuar' : 'Criar minha jornada'} <ArrowRight size={18}/></button></div>
      </form>
    </section>
  </main>;
}

function Sidebar({ active, setActive, user, open, close, logout }) {
  return <><div className={`sidebar-overlay ${open ? 'show' : ''}`} onClick={close}/><aside className={`sidebar ${open ? 'open' : ''}`}>
    <div className="sidebar-top"><Logo/><button className="sidebar-close" onClick={close}><X/></button></div>
    <div className="profile-mini"><div className="profile-avatar">{user.name.slice(0,2).toUpperCase()}</div><div><strong>{user.name}</strong><span>Plano Essencial</span></div><ChevronDown size={16}/></div>
    <nav><span className="nav-label">MINHA JORNADA</span>{nav.map(({id,label,icon:Icon}) => <button key={id} className={active === id ? 'active' : ''} onClick={() => {setActive(id); close();}}><Icon size={19}/><span>{label}</span>{id === 'dashboard' && <i/>}</button>)}</nav>
    <div className="sidebar-bottom"><div className="insight-card"><span><Brain size={18}/></span><strong>Insight do dia</strong><p>Seu sono melhorou 12% esta semana.</p><button onClick={() => setActive('progress')}>Ver evolução <ArrowRight size={13}/></button></div><button onClick={() => setActive('settings')}><Settings size={18}/> Configurações</button><button onClick={logout}><LogOut size={18}/> Sair</button></div>
  </aside></>;
}

function Topbar({ user, menu }) {
  return <header className="topbar"><button className="mobile-menu" onClick={menu}><Menu/></button><div className="search"><Search size={18}/><input placeholder="Buscar na sua jornada..."/></div><div className="top-actions"><button className="icon-button"><CalendarDays size={19}/></button><button className="icon-button notification"><Bell size={19}/><i/></button><div className="top-avatar">{user.name.slice(0,2).toUpperCase()}</div></div></header>;
}

function ProgressRing({ value, total, color = '#315b45', children, size = 126 }) {
  const r = 52; const c = 2 * Math.PI * r; const p = Math.min(value / total, 1);
  return <div className="ring" style={{width:size,height:size}}><svg viewBox="0 0 120 120"><circle className="ring-bg" cx="60" cy="60" r={r}/><circle className="ring-value" cx="60" cy="60" r={r} style={{stroke:color, strokeDasharray:c, strokeDashoffset:c*(1-p)}}/></svg><div>{children}</div></div>;
}

function WeekStrip() { return <div className="week-strip"><div className="week-title"><div><strong>Junho, 2026</strong><span>Semana 23</span></div><button><CalendarDays size={17}/> Calendário</button></div><div className="days">{weekDays.map(d => <div key={d.day} className={d.status}><span>{d.day}</span><strong>{d.date}</strong>{d.status === 'done' && <i><Check size={10}/></i>}{d.status === 'active' && <i/>}</div>)}</div></div> }

function WellnessScore() { return <section className="wellness-card card"><div className="card-title"><div><span className="eyebrow"><Sparkles size={13}/> SEU DIA EM EQUILÍBRIO</span><h3>Índice de bem-estar</h3></div><button><MoreHorizontal/></button></div><div className="wellness-body"><ProgressRing value={84} total={100} color="#d19b45" size={148}><strong>84</strong><span>Excelente</span></ProgressRing><div className="wellness-metrics"><div><span className="metric-icon sleep"><Moon size={16}/></span><p><strong>Sono</strong><small>7h 42min</small></p><b>92</b></div><div><span className="metric-icon energy"><Zap size={16}/></span><p><strong>Energia</strong><small>Check-in matinal</small></p><b>81</b></div><div><span className="metric-icon recovery"><HeartPulse size={16}/></span><p><strong>Recuperação</strong><small>Pronto para o treino</small></p><b>78</b></div></div></div><div className="soft-note"><TrendingUp size={16}/><span><strong>Você está no caminho certo.</strong> Seu índice subiu 6 pontos desde a semana passada.</span></div></section> }

function WaterCard({ water, setWater }) {
  const pct = Math.round(water / 2800 * 100);
  return <section className="water-card card"><div className="card-title"><div><span className="eyebrow blue"><Droplets size={13}/> HIDRATAÇÃO</span><h3>Meta de água</h3></div><span className="status-pill">No ritmo</span></div><div className="water-main"><div className="water-visual"><div className="water-wave" style={{height:`${Math.min(pct,100)}%`}}/><Droplets size={25}/></div><div><strong>{(water/1000).toFixed(1).replace('.',',')}<small>L</small></strong><span>de 2,8 L hoje</span></div></div><div className="progress-line"><span style={{width:`${Math.min(pct,100)}%`}}/></div><div className="water-footer"><span><b>{pct}%</b> da meta</span><button onClick={() => setWater(Math.min(water+250, 3500))}><Plus size={15}/> 250 ml</button></div><p className="micro-copy"><Clock3 size={14}/> Faltam {Math.max(0, Math.ceil((1960-water)/250))} copos para 70% até as 16h</p></section>
}

function WorkoutCard({ completed, setCompleted }) { return <section className={`workout-card card ${completed?'workout-done':''}`}><div className="card-title"><div><span className="eyebrow orange"><Dumbbell size={13}/> TREINO DO DIA</span><h3>Recuperação — OFF total</h3></div><span className="time-pill"><Clock3 size={13}/> Dia livre</span></div><div className="workout-illustration"><div className="workout-number">03</div><div className="bars"><i/><i/><i/><i/><i/></div><Dumbbell size={48}/></div><div className="workout-info"><div><span>Séries</span><strong>Descanso</strong></div><div><span>Intensidade</span><strong>Leve</strong></div><div><span>Foco</span><strong>Recuperar</strong></div></div><button className={completed ? 'completed-button' : 'dark-button'} onClick={() => setCompleted(!completed)}>{completed ? <><Check size={18}/> Treino concluído</> : <>Ver rotina leve <ArrowRight size={17}/></>}</button></section> }

function NutritionCard({ meals }) {
  const totals = meals.reduce((a,m) => ({kcal:a.kcal+m.kcal,protein:a.protein+m.protein,carbs:a.carbs+m.carbs,fat:a.fat+m.fat}), {kcal:0,protein:0,carbs:0,fat:0});
  return <section className="nutrition-card card"><div className="card-title"><div><span className="eyebrow green"><Apple size={13}/> NUTRIÇÃO</span><h3>Resumo de hoje</h3></div><button className="link-button">Ver detalhes <ArrowRight size={14}/></button></div><div className="calorie-row"><ProgressRing value={totals.kcal} total={2100} color="#799a6e" size={120}><strong>{totals.kcal.toLocaleString('pt-BR')}</strong><span>de 2.100 kcal</span></ProgressRing><div className="macro-list"><Macro label="Proteínas" value={totals.protein} total={140} color="#c58553"/><Macro label="Carboidratos" value={totals.carbs} total={210} color="#d5aa55"/><Macro label="Gorduras" value={totals.fat} total={70} color="#7b8fac"/></div></div><div className="nutrition-tip"><span><Leaf size={16}/></span><p><strong>Boa distribuição!</strong><br/>Priorize fibras antes do jantar para manter sua curva glicêmica estável.</p></div></section>
}
function Macro({label,value,total,color}) { return <div><p><span>{label}</span><b>{value}g <small>/ {total}g</small></b></p><i><span style={{width:`${Math.min(value/total*100,100)}%`,background:color}}/></i></div> }

function MealsTimeline({ meals, onAdd }) { return <section className="meals-card card"><div className="card-title"><div><span className="eyebrow"><Utensils size={13}/> REFEIÇÕES</span><h3>Seu dia à mesa</h3></div><button className="add-outline" onClick={onAdd}><Plus size={15}/> Registrar</button></div><div className="meal-list">{meals.map((m, idx) => <div className="meal-item" key={m.id}><div className={`meal-thumb ${m.color}`}><span>{m.icon === 'breakfast' ? '🍳' : m.icon === 'lunch' ? '🥗' : '🥣'}</span></div><div className="meal-copy"><span>{m.type} • {m.time}</span><strong>{m.title}</strong><small>{m.kcal} kcal · {m.protein}g proteína</small></div><button><MoreHorizontal size={19}/></button>{idx < meals.length-1 && <i className="timeline-line"/>}</div>)}</div></section> }

function Dashboard({ user, meals, onAddMeal, water, setWater, completed, setCompleted, setPage }) {
  return <><div className="welcome"><div><span className="date-line"><CloudSun size={17}/> Domingo, 7 de junho</span><h1>Bom dia, {user.name.split(' ')[0]}. <em>Como você está?</em></h1><p>Seu corpo respondeu bem à rotina de ontem. Hoje é dia de consistência, sem pressa.</p></div><button className="checkin-button"><Activity size={18}/> Fazer check-in</button></div><WeekStrip/><div className="dashboard-grid"><div className="main-column"><WellnessScore/><MealsTimeline meals={meals} onAdd={onAddMeal}/></div><div className="side-column"><WaterCard water={water} setWater={setWater}/><WorkoutCard completed={completed} setCompleted={setCompleted}/><NutritionCard meals={meals}/></div></div><section className="ai-banner"><div className="ai-icon"><Sparkles/></div><div><span>VITAE INSIGHT</span><strong>Seu plano se adapta ao seu dia — não o contrário.</strong><p>Com base no seu sono e recuperação, mantivemos o treino moderado e adicionamos uma pausa de respiração às 15h.</p></div><button onClick={() => setPage('progress')}>Entender meu dia <ArrowRight size={16}/></button></section></>;
}

function PageHeader({ eyebrow, title, copy, action }) { return <div className="page-header"><div><span className="eyebrow"><Leaf size={13}/>{eyebrow}</span><h1>{title}</h1><p>{copy}</p></div>{action}</div> }

function MealsPage({ meals, onAdd }) { return <><PageHeader eyebrow="ALIMENTAÇÃO CONSCIENTE" title="Seu diário alimentar" copy="Registre suas refeições e acompanhe como suas escolhas nutrem o seu dia." action={<button className="primary-button" onClick={onAdd}><Plus size={17}/> Nova refeição</button>}/><div className="feature-grid meals-page-grid"><MealsTimeline meals={meals} onAdd={onAdd}/><NutritionCard meals={meals}/></div><section className="card sequence-card"><div><span className="eyebrow green"><Target size={13}/> SEQUENCIAMENTO</span><h3>Uma ordem simples, um impacto positivo</h3><p>Comece pelas fibras, siga com proteínas e gorduras, e deixe os carboidratos por último.</p></div><div className="sequence"><span><b>1</b>Fibras</span><i/><span><b>2</b>Proteínas</span><i/><span><b>3</b>Carboidratos</span></div></section></> }

function HydrationPage({ water, setWater }) { const glasses = Math.round(water/250); return <><PageHeader eyebrow="HIDRATAÇÃO INTELIGENTE" title="Água no ritmo do seu corpo" copy="Sua meta considera seu peso atual e o treino programado para hoje."/><div className="hydration-hero"><div className="big-water"><div className="water-level" style={{height:`${Math.min(water/2800*100,100)}%`}}/><Droplets size={52}/><strong>{(water/1000).toFixed(1).replace('.',',')} L</strong><span>de 2,8 L</span></div><div className="hydration-copy"><span className="status-pill">Meta personalizada</span><h2>Você está indo muito bem.</h2><p>Mais <strong>{Math.max(0, (2800-water)/1000).toFixed(1).replace('.',',')} litro</strong> e sua meta estará completa. Procure distribuir os próximos copos até o início da noite.</p><button className="primary-button" onClick={() => setWater(Math.min(water+250,3500))}><Plus size={18}/> Adicionar 250 ml</button></div></div><section className="card glasses-card"><div className="card-title"><div><span className="eyebrow blue"><Clock3 size={13}/> HISTÓRICO DE HOJE</span><h3>Seus copos</h3></div><strong>{glasses} de 11</strong></div><div className="glasses">{Array.from({length:11}).map((_,i)=><button key={i} className={i<glasses?'filled':''} onClick={()=>setWater((i+1)*250)}><Droplets size={20}/><span>{i+1}</span></button>)}</div><div className="hydration-timeline"><span><b>07:15</b> Primeiro copo</span><i/><span><b>Agora</b> {water} ml registrados</span><i/><span><b>16:00</b> Meta de 70%</span></div></section></> }

function WorkoutPage({ completed, setCompleted }) { const exercises=[['Respiração consciente','1 × 5 min','Opcional'],['Mobilidade suave','1 × 8 min','Opcional'],['Caminhada ao ar livre','1 × 20 min','Leve'],['Preparar a semana','1 × 10 min','Livre']]; return <><PageHeader eyebrow="MOVIMENTO & FORÇA" title="Recuperação de hoje" copy="Domingo é seu dia de descanso total. Estas ações são opcionais e sem cobrança." action={<span className="large-status"><Zap size={17}/> Dia de recuperar</span>}/><div className="workout-page-grid"><section className="workout-hero-card"><div className="workout-hero-copy"><span>DOMINGO • OFF</span><h2>Descanso total</h2><p>Hoje, recuperar também faz parte do plano. Descanse sem culpa e prepare o corpo para uma nova semana.</p><div><b><Clock3/> Livre</b><b><Moon/> Recuperação</b><b><Activity/> Sem esforço</b></div><button className={completed?'completed-button':'light-button'} onClick={()=>setCompleted(!completed)}>{completed?<><Check/> Treino concluído</>:<>Ver opções leves <ArrowRight/></>}</button></div><div className="hero-dumbbell"><Dumbbell size={94}/><span>FORÇA</span></div></section><section className="card exercise-list"><div className="card-title"><div><span className="eyebrow orange"><Dumbbell size={13}/> SÉRIE DE HOJE</span><h3>Ações opcionais</h3></div><span>Sem obrigação</span></div>{exercises.map((e,i)=><div className="exercise" key={e[0]}><span>{String(i+1).padStart(2,'0')}</span><div><strong>{e[0]}</strong><small>{e[1]} repetições</small></div><b>{e[2]}</b><button><ArrowRight size={16}/></button></div>)}</section></div></> }

function ProgressPage() { return <><PageHeader eyebrow="SUA EVOLUÇÃO" title="Consistência que aparece" copy="Uma visão simples das mudanças que você vem construindo."/><div className="stats-grid"><Stat icon={Moon} label="Sono médio" value="7h 38" trend="+12%"/><Stat icon={Droplets} label="Hidratação" value="86%" trend="+8%"/><Stat icon={Dumbbell} label="Treinos" value="4/5" trend="+1"/><Stat icon={HeartPulse} label="Bem-estar" value="84" trend="+6"/></div><section className="card chart-card"><div className="card-title"><div><span className="eyebrow"><TrendingUp size={13}/> ÚLTIMOS 7 DIAS</span><h3>Seu índice de bem-estar</h3></div><select><option>Esta semana</option></select></div><div className="chart"><div className="chart-lines"><i/><i/><i/><i/></div><svg viewBox="0 0 700 210" preserveAspectRatio="none"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d947a" stopOpacity=".32"/><stop offset="1" stopColor="#6d947a" stopOpacity="0"/></linearGradient></defs><path d="M0,150 C80,145 90,110 180,120 S300,85 360,100 S450,68 520,82 S620,45 700,56 L700,210 L0,210 Z" fill="url(#fill)"/><path d="M0,150 C80,145 90,110 180,120 S300,85 360,100 S450,68 520,82 S620,45 700,56" fill="none" stroke="#54745f" strokeWidth="4" strokeLinecap="round"/></svg><div className="chart-labels">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(x=><span key={x}>{x}</span>)}</div></div></section></> }
function Stat({icon:Icon,label,value,trend}) { return <div className="stat-card card"><span><Icon/></span><div><small>{label}</small><strong>{value}</strong></div><b>{trend}</b></div> }

function SettingsPage({ user }) { return <><PageHeader eyebrow="PERFIL & PREFERÊNCIAS" title="Sua conta" copy="Gerencie as informações básicas usadas nesta demonstração."/><section className="card settings-card"><div className="settings-avatar">{user.name.slice(0,2).toUpperCase()}</div><div><span>Nome</span><strong>{user.name}</strong></div><div><span>E-mail</span><strong>{user.email}</strong></div><div><span>Plano</span><strong>Essencial · Demonstração</strong></div><div className="privacy-note"><ShieldCheckIcon/><p><strong>Ambiente de pré-visualização</strong><br/>Os dados desta versão ficam somente no armazenamento local do navegador. Não use informações reais de saúde.</p></div></section></> }
function ShieldCheckIcon(){ return <span className="shield-icon"><Check size={18}/></span> }

function AddMealModal({ close, add }) {
  const [form,setForm]=useState({type:'Jantar',time:'19:30',title:'',kcal:'',protein:'',carbs:'',fat:''});
  const submit=e=>{e.preventDefault();add({...form,id:Date.now(),kcal:+form.kcal,protein:+form.protein,carbs:+form.carbs,fat:+form.fat,color:'sage',icon:'lunch'});close();};
  return <div className="modal-backdrop" onMouseDown={close}><form className="modal" onSubmit={submit} onMouseDown={e=>e.stopPropagation()}><div className="modal-header"><div><span className="eyebrow"><Utensils size={13}/> NOVO REGISTRO</span><h2>Adicionar refeição</h2></div><button type="button" onClick={close}><X/></button></div><div className="two-fields"><label>Refeição<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option>Café da manhã</option><option>Almoço</option><option>Lanche</option><option>Jantar</option></select></label><label>Horário<input type="time" value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/></label></div><label>O que você comeu?<input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ex: Frango, arroz integral e salada" required/></label><div className="macro-fields"><label>Calorias<input type="number" min="0" value={form.kcal} onChange={e=>setForm({...form,kcal:e.target.value})} placeholder="kcal" required/></label><label>Proteína<input type="number" min="0" value={form.protein} onChange={e=>setForm({...form,protein:e.target.value})} placeholder="g" required/></label><label>Carbos<input type="number" min="0" value={form.carbs} onChange={e=>setForm({...form,carbs:e.target.value})} placeholder="g" required/></label><label>Gorduras<input type="number" min="0" value={form.fat} onChange={e=>setForm({...form,fat:e.target.value})} placeholder="g" required/></label></div><div className="modal-actions"><button className="back-button" type="button" onClick={close}>Cancelar</button><button className="primary-button" type="submit">Salvar refeição <Check size={17}/></button></div></form></div>
}

function App() {
  const [auth,setAuth]=useState(()=>localStorage.getItem('vitae-auth')==='true');
  const [register,setRegister]=useState(false);
  const [page,setPage]=useState('dashboard');
  const [sidebar,setSidebar]=useState(false);
  const [modal,setModal]=useState(false);
  const [user,setUser]=useState(()=>JSON.parse(localStorage.getItem('vitae-user')||'{"name":"Ana Martins","email":"ana@vitae.com"}'));
  const [meals,setMeals]=useState(()=>JSON.parse(localStorage.getItem('vitae-meals')||JSON.stringify(initialMeals)));
  const [water,setWater]=useState(()=>+(localStorage.getItem('vitae-water')||1750));
  const [completed,setCompleted]=useState(()=>localStorage.getItem('vitae-workout')==='true');
  useEffect(()=>localStorage.setItem('vitae-meals',JSON.stringify(meals)),[meals]);
  useEffect(()=>localStorage.setItem('vitae-water',water),[water]);
  useEffect(()=>localStorage.setItem('vitae-workout',completed),[completed]);
  const login=()=>{localStorage.setItem('vitae-auth','true');setAuth(true)};
  const logout=()=>{localStorage.removeItem('vitae-auth');setAuth(false);setPage('dashboard')};
  const completeRegistration=f=>{const u={name:f.name,email:f.email};setUser(u);localStorage.setItem('vitae-user',JSON.stringify(u));setRegister(false);login();};
  if(!auth) return register?<Register onBack={()=>setRegister(false)} onComplete={completeRegistration}/>:<Login onLogin={login} onRegister={()=>setRegister(true)}/>;
  const pages={dashboard:<Dashboard user={user} meals={meals} onAddMeal={()=>setModal(true)} water={water} setWater={setWater} completed={completed} setCompleted={setCompleted} setPage={setPage}/>,meals:<MealsPage meals={meals} onAdd={()=>setModal(true)}/>,hydration:<HydrationPage water={water} setWater={setWater}/>,workout:<WorkoutPage completed={completed} setCompleted={setCompleted}/>,progress:<ProgressPage/>,settings:<SettingsPage user={user}/>};
  return <div className="app-shell"><Sidebar active={page} setActive={setPage} user={user} open={sidebar} close={()=>setSidebar(false)} logout={logout}/><div className="app-main"><Topbar user={user} menu={()=>setSidebar(true)}/><main className="content">{pages[page]||<ProgressPage/>}<footer><Logo/><span>Seu bem-estar, todos os dias.</span><small>Vitae não substitui acompanhamento médico.</small></footer></main></div>{modal&&<AddMealModal close={()=>setModal(false)} add={m=>setMeals([...meals,m])}/>}</div>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
