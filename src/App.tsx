import { useEffect, useMemo, useState } from 'react';
import { Apple, Camera, ChartNoAxesColumn, ChevronRight, CircleHelp, Clock3, Download, Flame, Heart, Home, Leaf, Plus, Search, Settings, Sparkles, Utensils, X } from 'lucide-react';

type Meal = { id: number; name: string; calories: number; type: string; time: string };
const foods = [
  { name: 'Manzana', portion: '1 pieza mediana', calories: 95, protein: 0.5, carbs: 25, fat: 0.3 },
  { name: 'Plátano', portion: '1 pieza mediana', calories: 105, protein: 1.3, carbs: 27, fat: 0.4 },
  { name: 'Huevo cocido', portion: '1 pieza', calories: 78, protein: 6, carbs: 0.6, fat: 5 },
  { name: 'Avena cocida', portion: '1 taza', calories: 154, protein: 6, carbs: 27, fat: 3 },
  { name: 'Arroz cocido', portion: '1 taza', calories: 205, protein: 4.3, carbs: 45, fat: 0.4 },
  { name: 'Pechuga de pollo', portion: '100 g', calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  { name: 'Aguacate', portion: '½ pieza', calories: 120, protein: 1.5, carbs: 6, fat: 11 },
  { name: 'Yogur natural', portion: '1 taza', calories:  yoghurtCalories(), protein: 8.5, carbs: 12, fat: 4 },
  { name: 'Tortilla de maíz', portion: '1 pieza', calories:  tortillaCalories(), protein: 1.5, carbs: 12, fat: 1 },
  { name: 'Ensalada mixta', portion: '1 plato', calories: 85, protein: 3, carbs: 14, fat: 2 }
];
function yoghurtCalories(){ return 149; }
function tortillaCalories(){ return 60; }
const initialMeals: Meal[] = [
  { id: 1, name: 'Avena cocida', calories: 154, type: 'Desayuno', time: '08:15' },
  { id: 2, name: 'Manzana', calories: 95, type: 'Colación', time: '10:30' },
  { id: 3, name: 'Pechuga de pollo', calories: 165, type: 'Comida', time: '14:00' }
];
export default function App() {
  const [meals, setMeals] = useState<Meal[]>(() => { try { return JSON.parse(localStorage.getItem('caloriapp-meals') || 'null') || initialMeals; } catch { return initialMeals; } });
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('Inicio');
  const [showAdd, setShowAdd] = useState(false);
  const [mealType, setMealType] = useState('Desayuno');
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [photoName, setPhotoName] = useState('');
  useEffect(() => { localStorage.setItem('caloriapp-meals', JSON.stringify(meals)); }, [meals]);
  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => setInstalled(true));
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  const total = meals.reduce((sum, m) => sum + m.calories, 0);
  const results = useMemo(() => foods.filter(f => f.name.toLowerCase().includes(query.toLowerCase())), [query]);
  const addFood = (food: typeof foods[number]) => { setMeals([...meals, { id: Date.now(), name: food.name, calories: food.calories, type: mealType, time: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) }]); setShowAdd(false); setQuery(''); };
  const install = async () => { if (installPrompt) { await installPrompt.prompt(); setInstallPrompt(null); } else alert('En Android: abre el menú ⋮ de tu navegador y selecciona “Instalar aplicación” o “Agregar a pantalla de inicio”.'); };
  const removeMeal = (id: number) => setMeals(meals.filter(m => m.id !== id));
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><span className="brand-icon"><Apple size={22}/></span><span>calori<span>app</span></span></div>
      <div className="side-label">MENÚ</div>{[['Inicio',Home],['Alimentos',Utensils],['Progreso',ChartNoAxesColumn],['Favoritos',Heart]].map(([label,Icon]: any) => <button key={label} className={activeTab===label?'nav-item active':'nav-item'} onClick={()=>{setActiveTab(label); if(label==='Alimentos')setShowAdd(true);}}><Icon size={18}/>{label}</button>)}
      <div className="side-bottom"><div className="side-label">TU APLICACIÓN</div><button className="nav-item" onClick={install}><Download size={18}/>Descargar app</button><button className="nav-item" onClick={()=>setActiveTab('Configuración')}><Settings size={18}/>Configuración</button><div className="tip"><Sparkles size={18}/><b>Pequeños pasos, grandes cambios.</b><p>Conoce tus alimentos y construye hábitos a tu ritmo.</p></div></div>
    </aside>
    <main className="main"><header className="topbar"><div><div className="eyebrow">TU ESPACIO DE BIENESTAR</div><h1>{activeTab==='Inicio'?'¡Hola! Qué bueno verte.':activeTab}</h1><p>Conoce lo que comes, cuida tu bienestar.</p></div><button className="download-btn" onClick={install}><Download size={17}/>{installed?'Aplicación instalada':'Descargar aplicación'}</button></header>
      {activeTab==='Inicio' ? <>
        <section className="welcome-card"><div><span className="pill"><Leaf size={14}/> TU RESUMEN DE HOY</span><h2>Un día a la vez,<br/><em>un hábito a la vez.</em></h2><p>Registra tus alimentos y consulta sus datos nutricionales aproximados.</p><button className="primary-btn" onClick={()=>setShowAdd(true)}><Plus size={18}/> Registrar alimento</button></div><div className="welcome-art"><div className="sun"></div><div className="fruit">🍏</div><span className="leaf-one">✦</span><span className="leaf-two">✧</span></div></section>
        <div className="section-heading"><div><h3>Tu resumen nutricional</h3><p>Información registrada durante el día</p></div><span className="date-label"><Clock3 size={15}/>{new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})}</span></div>
        <section className="stats-grid"><div className="stat-card calories"><div className="stat-top"><span>Calorías registradas</span><span className="stat-icon"><Flame size={18}/></span></div><div className="stat-number">{total.toLocaleString('es-MX')} <small>kcal</small></div><div className="stat-note">Suma aproximada de tus alimentos</div><div className="progress"><span style={{width:Math.min(total/2200*100,100)+'%'}}/></div></div><div className="stat-card"><div className="stat-top"><span>Alimentos</span><span className="stat-icon green"><Apple size={18}/></span></div><div className="stat-number">{meals.length} <small>registros</small></div><div className="stat-note">Alimentos agregados hoy</div></div><div className="stat-card"><div className="stat-top"><span>Comidas</span><span className="stat-icon peach"><Utensils size={18}/></span></div><div className="stat-number">{new Set(meals.map(m=>m.type)).size} <small>momentos</small></div><div className="stat-note">Momentos de comida registrados</div></div></section>
        <div className="content-grid"><section className="panel"><div className="panel-heading"><div><h3>Registro de alimentos</h3><p>Lo que has agregado hoy</p></div><button className="text-btn" onClick={()=>setShowAdd(true)}>Ver alimentos <ChevronRight size={16}/></button></div>{meals.length===0?<div className="empty">Aún no agregas alimentos. ¡Comienza con el primero!</div>:meals.map(m=><div className="meal-row" key={m.id}><div className="meal-emoji">{m.type==='Desayuno'?'🥣':m.type==='Comida'?'🥗':m.type==='Cena'?'🍲':'🍎'}</div><div className="meal-info"><b>{m.name}</b><span>{m.type} · {m.time}</span></div><strong>{m.calories} <small>kcal</small></strong><button className="remove-btn" title="Eliminar" onClick={()=>removeMeal(m.id)}><X size={15}/></button></div>)}</section>
        <section className="panel side-panel"><div className="panel-heading"><div><h3>Explora alimentos</h3><p>Encuentra información aproximada</p></div><span className="round-leaf"><Leaf size={18}/></span></div><div className="search-box"><Search size={17}/><input placeholder="Buscar un alimento..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="food-list">{(query?results:foods.slice(0,4)).slice(0,5).map(f=><button className="food-result" key={f.name} onClick={()=>addFood(f)}><span>🥑</span><div><b>{f.name}</b><small>{f.portion}</small></div><strong>{f.calories} kcal</strong><Plus size={16}/></button>)}{query&&results.length===0&&<p className="empty">No encontramos ese alimento en la lista de ejemplo.</p>}</div><button className="outline-btn" onClick={()=>setShowAdd(true)}>Ver buscador completo <ChevronRight size={16}/></button></section></div>
      </> : activeTab==='Alimentos' ? <section className="panel page-panel"><h3>Busca y registra alimentos</h3><p>Selecciona un alimento para agregar su estimación nutricional al registro.</p><div className="search-box"><Search size={17}/><input placeholder="Escribe el nombre de un alimento..." value={query} onChange={e=>setQuery(e.target.value)}/></div>{results.map(f=><button className="food-result" key={f.name} onClick={()=>addFood(f)}><span>🥑</span><div><b>{f.name}</b><small>{f.portion} · Proteína {f.protein} g · Carbohidratos {f.carbs} g</small></div><strong>{f.calories} kcal</strong><Plus size={16}/></button>)}</section> : activeTab==='Progreso' ? <section className="panel page-panel"><h3>Tu actividad</h3><p>Un resumen de los alimentos que has registrado en esta sesión.</p><div className="big-total">{total.toLocaleString('es-MX')} <small>kcal registradas</small></div><p>{meals.length} alimentos en tu historial local.</p><button className="primary-btn" onClick={()=>setShowAdd(true)}><Plus size={17}/> Agregar alimento</button></section> : activeTab==='Favoritos' ? <section className="panel page-panel"><h3>Alimentos favoritos</h3><p>En la siguiente etapa podrás guardar tus alimentos preferidos.</p></section> : <section className="panel page-panel"><h3>Configuración</h3><p>Tus registros de esta primera versión se guardan en este dispositivo.</p><button className="outline-btn" onClick={()=>{if(confirm('¿Deseas borrar todos los registros de este dispositivo?'))setMeals([])}}>Borrar registros locales</button></section>}
      <footer>CaloriApp · Información nutricional aproximada · Cuida tu bienestar <span><CircleHelp size={14}/> Los valores pueden variar según la preparación y porción.</span></footer>
    </main>
    {showAdd&&<div className="modal-backdrop" onClick={()=>setShowAdd(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">AGREGA A TU DÍA</span><h2>Registrar alimento</h2></div><button className="close-btn" onClick={()=>setShowAdd(false)}><X/></button></div><label className="field-label">Tipo de comida</label><select value={mealType} onChange={e=>setMealType(e.target.value)}><option>Desayuno</option><option>Colación</option><option>Comida</option><option>Cena</option></select><label className="field-label">Buscar alimento</label><div className="search-box"><Search size={17}/><input autoFocus placeholder="Ej. manzana, huevo, arroz..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="modal-results">{results.map(f=><button className="food-result" key={f.name} onClick={()=>addFood(f)}><span>🍽️</span><div><b>{f.name}</b><small>{f.portion}</small></div><strong>{f.calories} kcal</strong><Plus size={16}/></button>)}</div><div className="photo-area"><Camera size={19}/><div><b>¿Quieres usar una fotografía?</b><small>El reconocimiento automático de alimentos se integrará en una siguiente etapa.</small><input type="file" accept="image/*" capture="environment" onChange={e=>setPhotoName(e.target.files?.[0]?.name||'')}/>{photoName&&<small>{photoName}</small>}</div></div><p className="disclaimer">Las calorías son estimaciones de referencia, no una indicación médica o meta diaria.</p></div></div>}
  </div>;
}