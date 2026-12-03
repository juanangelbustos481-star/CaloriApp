import { useEffect, useMemo, useState } from 'react';
import { Menu, Apple, Camera, Barcode, Droplets, BookOpen, ShoppingBasket, CalendarDays, ChevronLeft, ChartNoAxesColumn, ChevronRight, CircleHelp, Clock3, Download, Flame, Heart, Home, Leaf, Plus, Search, Settings, Sparkles, Utensils, X, Trash2, FileDown, Pencil, Copy, MessageCircle, Send, Bot, Bell, BellRing, Cloud, CloudUpload, CloudDownload, LogOut, Activity, Save } from 'lucide-react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { isRecord, isValidFood, readJsonStorageSafely, serializeCsv, writeJsonStorageSafely } from './lib/quality.js';

type Food = { name: string; portion: string; calories: number; protein: number; carbs: number; fat: number };
type Meal = Food & { id: number; type: string; time: string; date: string; mealGroupId?: string };
type PhotoFood = Food & { confidence: number; note: string; amount: number; unit: 'g' | 'ml' | 'pieza' | 'porción'; referenceAmount: number; referenceCalories: number; referenceProtein: number; referenceCarbs: number; referenceFat: number };
type PhotoHistoryEntry = { id: number; date: string; filename: string; items: PhotoFood[] };
type WaterEntry = { id: number; date: string; time: string; amount: number };
type ShoppingItem = { id: number; name: string; checked: boolean; source?: string };
type ShoppingListArchive = { id: number; name: string; date: string; items: ShoppingItem[] };
type MealPlanEntry = { id: number; date: string; slot: string; recipeId: string; completed?: boolean; note?: string };
type MealPlanTemplate = { id: string; name: string; entries: { day: number; slot: string; recipeId: string; note?: string }[]; createdAt: string };
type AssistantMessage = { id: number; role: 'user' | 'assistant'; content: string };

const boundedPhotoNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};
const photoText = (value: unknown, fallback: string, maxLength: number): string =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : fallback;

type Recipe = { id: string; name: string; category: string; yield: string; time: string; ingredients: string[]; steps: string[]; allergens: string[]; note: string };
type SavedRecipeIngredient = { id: string; name: string; portion: string; quantity: number; calories: number; protein: number; carbs: number; fat: number };
type SavedRecipe = { id: string; name: string; category: string; servings: number; time: string; ingredients: SavedRecipeIngredient[]; steps: string[]; createdAt: string };
type FoodPreferences = { likedFoods: string[]; avoidFoods: string[]; allergens: string[] };
type Reminder = { id: number; label: string; time: string; enabled: boolean };
type ActivityNotice = { id: number; type: 'info' | 'success' | 'warning' | 'error'; title: string; message: string; date: string; read: boolean };
type AppSettings = { accent: 'sage' | 'ocean' | 'violet' | 'amber'; compact: boolean; highContrast: boolean; reduceMotion: boolean };
const recipes: Recipe[] = [
  { id:'frijoles-nopales', name:'Tostadas de frijoles y nopales', category:'Mexicana', yield:'2 porciones', time:'25 min', ingredients:['4 tostadas horneadas','1 taza de frijoles cocidos o refritos','1 taza de nopales cocidos','1 jitomate picado','Queso fresco y salsa al gusto','Limón y cilantro'], steps:['Calienta los frijoles y los nopales por separado.','Unta frijoles sobre cada tostada.','Agrega nopales, jitomate, queso, cilantro y salsa.','Sirve con limón al gusto.'], allergens:['Lácteos si agregas queso'], note:'Puedes cambiar o añadir verduras según lo que tengas disponible.' },
  { id:'quesadillas', name:'Quesadillas de champiñones', category:'Mexicana', yield:'2 porciones', time:'20 min', ingredients:['4 tortillas de maíz o harina','1 taza de champiñones rebanados','¼ de cebolla picada','Queso Oaxaca o panela','Una cucharadita de aceite','Epazote opcional'], steps:['Saltea cebolla y champiñones hasta que estén suaves.','Coloca queso y champiñones sobre las tortillas.','Dobla y calienta en un comal hasta que el queso se funda.','Acompaña con salsa o verduras frescas.'], allergens:['Lácteos si agregas queso','Gluten si usas tortillas de harina'], note:'También quedan bien con flor de calabaza o espinaca.' },
  { id:'lentejas', name:'Sopa casera de lentejas', category:'Sopas', yield:'4 porciones', time:'40 min', ingredients:['1 taza de lentejas enjuagadas','1 zanahoria en cubos','2 jitomates picados','¼ de cebolla','1 diente de ajo','5 tazas de agua o caldo','Cilantro al gusto'], steps:['En una olla coloca lentejas, agua o caldo, cebolla y ajo.','Cocina a fuego medio hasta que las lentejas comiencen a suavizarse.','Añade zanahoria y jitomate; cocina hasta que todo esté tierno.','Termina con cilantro y ajusta el sazón.'], allergens:['Revisa el caldo preparado por posibles alérgenos'], note:'Puedes añadir otras verduras o servir con tortillas.' },
  { id:'tostadas-atun', name:'Tostadas de atún fresco', category:'Rápidas', yield:'2 porciones', time:'15 min', ingredients:['1 lata de atún escurrido','4 tostadas','1 jitomate picado','½ pepino picado','¼ de cebolla picada','Jugo de limón','Aguacate y cilantro al gusto'], steps:['Mezcla el atún con jitomate, pepino y cebolla.','Agrega limón y cilantro.','Reparte la mezcla sobre las tostadas.','Añade aguacate y sirve al momento.'], allergens:['Pescado'], note:'Mantén el atún refrigerado hasta el momento de prepararlo.' },
  { id:'avena-fruta', name:'Avena con fruta', category:'Desayunos', yield:'2 porciones', time:'12 min', ingredients:['1 taza de avena','2 tazas de leche o bebida vegetal','1 plátano en rebanadas','½ taza de fresas','Canela al gusto','Nueces opcionales'], steps:['Calienta la leche o bebida vegetal en una olla.','Añade la avena y remueve hasta que esté suave.','Sirve y agrega plátano, fresas y canela.','Añade nueces si lo deseas.'], allergens:['Lácteos si usas leche','Frutos secos si agregas nueces'], note:'La fruta puede cambiarse por la que esté disponible.' },
  { id:'arroz-verduras', name:'Arroz con verduras', category:'Comidas', yield:'4 porciones', time:'30 min', ingredients:['1 taza de arroz','½ taza de zanahoria en cubos','½ taza de chícharos','¼ de cebolla picada','2 tazas de agua o caldo','Aceite y hierbas al gusto'], steps:['Enjuaga el arroz y escúrrelo.','Sofríe ligeramente la cebolla y el arroz.','Agrega verduras y agua o caldo.','Tapa y cocina a fuego bajo hasta que el arroz esté suave.'], allergens:['Revisa el caldo preparado por posibles alérgenos'], note:'Puedes variar las verduras de acuerdo con la temporada.' },
  { id:'huevos-nopales', name:'Huevos revueltos con nopales', category:'Desayunos', yield:'2 porciones', time:'15 min', ingredients:['4 huevos','1 taza de nopales cocidos','1 jitomate picado','¼ de cebolla','Aceite al gusto','Tortillas para acompañar'], steps:['Saltea cebolla y jitomate en un sartén.','Añade los nopales y mezcla.','Agrega los huevos batidos y cocina moviendo suavemente hasta que estén bien cocidos.','Sirve con tortillas.'], allergens:['Huevo'], note:'Si preparas para alguien con alergia al huevo, utiliza utensilios limpios y evita el contacto cruzado.' },
  { id:'ensalada-garbanzos', name:'Ensalada de garbanzos', category:'Rápidas', yield:'2 porciones', time:'15 min', ingredients:['1½ tazas de garbanzos cocidos','½ pepino picado','1 jitomate picado','¼ de cebolla morada','Jugo de limón','Cilantro y aceite de oliva al gusto'], steps:['Enjuaga y escurre los garbanzos si son de lata.','Mezcla con pepino, jitomate y cebolla.','Agrega limón, cilantro y aceite.','Refrigera unos minutos o sirve al momento.'], allergens:['Verifica la etiqueta de los garbanzos envasados'], note:'Puedes acompañar con pan o tortillas, según prefieras.' }
];
const foods: Food[] = [
  { name: 'Manzana', portion: '1 pieza mediana', calories: 95, protein: 0.5, carbs: 25, fat: 0.3 },
  { name: 'Plátano', portion: '1 pieza mediana', calories: 105, protein: 1.3, carbs: 27, fat: 0.4 },
  { name: 'Huevo cocido', portion: '1 pieza', calories: 78, protein: 6, carbs: 0.6, fat: 5 },
  { name: 'Avena cocida', portion: '1 taza', calories: 154, protein: 6, carbs: 27, fat: 3 },
  { name: 'Arroz cocido', portion: '1 taza', calories: 205, protein: 4.3, carbs: 45, fat: 0.4 },
  { name: 'Pechuga de pollo', portion: '100 g', calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  { name: 'Aguacate', portion: '½ pieza', calories: 120, protein: 1.5, carbs: 6, fat: 11 },
  { name: 'Yogur natural', portion: '1 taza', calories: 149, protein: 8.5, carbs: 12, fat: 4 },
  { name: 'Tortilla de maíz', portion: '1 pieza', calories: 60, protein: 1.5, carbs: 12, fat: 1 },
  { name: 'Ensalada mixta', portion: '1 plato', calories: 85, protein: 3, carbs: 14, fat: 2 },
  { name: 'Frijoles de olla', portion: '½ taza', calories: 114, protein: 7.5, carbs: 20, fat: 0.5 },
  { name: 'Leche entera', portion: '1 taza', calories: 149, protein: 7.7, carbs: 11.7, fat: 7.9 },
  { name: 'Naranja', portion: '1 pieza mediana', calories: 62, protein: 1.2, carbs: 15.4, fat: 0.2 },
  { name: 'Papa cocida', portion: '1 pieza mediana', calories:  potatoCalories(), protein: 4, carbs: 37, fat: 0.2 },
  { name: 'Queso panela', portion: '40 g', calories: 104, protein: 8, carbs: 1, fat: 7 },
  { name: 'Tortilla de harina', portion: '1 pieza mediana', calories: 140, protein: 4, carbs: 24, fat: 3.5 },
  { name: 'Tostada horneada', portion: '1 pieza', calories: 60, protein: 1.5, carbs: 12, fat: 1 },
  { name: 'Bolillo', portion: '½ pieza', calories: 135, protein: 4.5, carbs: 27, fat: 1 },
  { name: 'Pan integral', portion: '1 rebanada', calories: 80, protein: 4, carbs: 14, fat: 1.2 },
  { name: 'Pasta cocida', portion: '1 taza', calories: 220, protein: 8, carbs: 43, fat: 1.3 },
  { name: 'Camote cocido', portion: '½ taza', calories: 90, protein: 2, carbs: 21, fat: 0.1 },
  { name: 'Elote cocido', portion: '½ taza de granos', calories: 77, protein: 2.5, carbs: 17, fat: 1.2 },
  { name: 'Nopales cocidos', portion: '1 taza', calories: 22, protein: 1.5, carbs: 4, fat: 0.1 },
  { name: 'Jitomate', portion: '1 pieza mediana', calories: 22, protein: 1.1, carbs: 4.8, fat: 0.2 },
  { name: 'Pepino', portion: '1 taza', calories: 16, protein: 0.7, carbs: 3.8, fat: 0.1 },
  { name: 'Zanahoria', portion: '1 pieza mediana', calories: 25, protein: 0.6, carbs: 6, fat: 0.1 },
  { name: 'Brócoli cocido', portion: '1 taza', calories: 55, protein: 3.7, carbs: 11.2, fat: 0.6 },
  { name: 'Espinaca cocida', portion: '½ taza', calories: 21, protein: 2.7, carbs: 3.4, fat: 0.2 },
  { name: 'Mango', portion: '1 taza en cubos', calories: 99, protein: 1.4, carbs: 25, fat: 0.6 },
  { name: 'Papaya', portion: '1 taza en cubos', calories: 62, protein: 0.7, carbs: 16, fat: 0.4 },
  { name: 'Fresas', portion: '1 taza', calories: 49, protein: 1, carbs: 12, fat: 0.5 },
  { name: 'Piña', portion: '1 taza en cubos', calories: 82, protein: 0.9, carbs: 21.6, fat: 0.2 },
  { name: 'Atún en agua', portion: '½ lata escurrida (65 g)', calories: 75, protein: 17, carbs: 0, fat: 0.5 },
  { name: 'Salmón cocido', portion: '100 g', calories: 206, protein: 22, carbs: 0, fat: 12 },
  { name: 'Carne de res cocida', portion: '100 g', calories: 217, protein: 26, carbs: 0, fat: 12 },
  { name: 'Carne de cerdo cocida', portion: '100 g', calories: 242, protein: 27, carbs: 0, fat: 14 },
  { name: 'Queso Oaxaca', portion: '30 g', calories: 90, protein: 6, carbs: 1, fat: 7 },
  { name: 'Requesón', portion: '½ taza', calories: 110, protein: 14, carbs: 5, fat: 3 },
  { name: 'Frijoles refritos', portion: '½ taza', calories: 120, protein: 6, carbs: 18, fat: 3 },
  { name: 'Lentejas cocidas', portion: '½ taza', calories: 115, protein: 9, carbs: 20, fat: 0.4 },
  { name: 'Tamal de elote', portion: '1 pieza mediana', calories: 230, protein: 5, carbs: 38, fat: 7 },
  { name: 'Taco al pastor', portion: '1 taco mediano', calories: 150, protein: 9, carbs: 14, fat: 7 },
  { name: 'Quesadilla de queso', portion: '1 pieza mediana', calories: 280, protein: 12, carbs: 28, fat: 13 },
  { name: 'Enchiladas de pollo', portion: '2 piezas', calories: 390, protein: 25, carbs: 35, fat: 17 },
  { name: 'Sopa de verduras', portion: '1 taza', calories: 80, protein: 3, carbs: 14, fat: 2 },
  { name: 'Agua de jamaica endulzada', portion: '1 vaso (240 ml)', calories: 90, protein: 0, carbs: 23, fat: 0 },
  { name: 'Café con leche', portion: '1 taza (240 ml)', calories: 55, protein: 3, carbs: 6, fat: 2 }
];
function potatoCalories() { return 161; }
const today = () => new Date().toLocaleDateString('en-CA');
const foodSearchText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-MX').trim();
const normalizeFoodText = (value: string) => value.toLocaleLowerCase('es-MX').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const foodCategory = (name: string) => {
  const value = foodSearchText(name);
  if (/manzana|platano|naranja|mango|papaya|fresa|pina|uva|pera|melon|sandia|fruta/.test(value)) return 'Frutas';
  if (/jitomate|tomate|pepino|zanahoria|brocoli|espinaca|nopal|lechuga|calabaza|verdura|cebolla|champi/.test(value)) return 'Verduras';
  if (/queso|leche|yogur|requeson/.test(value)) return 'Lácteos';
  if (/huevo|pollo|atun|salmon|carne|res|cerdo|frijol|lenteja|garbanzo|pescado/.test(value)) return 'Proteínas';
  if (/arroz|avena|tortilla|pasta|camote|papa|bolillo|pan|tostada|elote|cereal/.test(value)) return 'Cereales y tubérculos';
  return 'Platillos y bebidas';
};
const safeRead = <T,>(key: string, fallback: T): T =>
  typeof window === 'undefined' ? fallback : readJsonStorageSafely(() => window.localStorage, key, fallback);
const safeWrite = (key: string, value: unknown): boolean => {
  const saved = typeof window !== 'undefined' && writeJsonStorageSafely(() => window.localStorage, key, value);
  if (!saved) console.error('CaloriApp no pudo guardar los datos locales:', key);
  return saved;
};
const downloadCsv = (rows: unknown[][], filename: string): void => {
  const csv = serializeCsv(rows);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function App() {
  const [meals, setMeals] = useState<Meal[]>(() => safeRead<Meal[]>('caloriapp-meals', []));
  const [favorites, setFavorites] = useState<string[]>(() => safeRead<string[]>('caloriapp-favorites', []));
  const [customFoods, setCustomFoods] = useState<Food[]>(() => safeRead<Food[]>('caloriapp-custom-foods', []));
  const [query, setQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('Todas');
  const [activeTab, setActiveTab] = useState('Inicio');
  const [showAdd, setShowAdd] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [editingCustomFood, setEditingCustomFood] = useState<Food | null>(null);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [editingMealGroup, setEditingMealGroup] = useState<Meal[] | null>(null);
  const [groupEditType, setGroupEditType] = useState('Desayuno');
  const [groupEditDate, setGroupEditDate] = useState(today());
  const [groupEditTime, setGroupEditTime] = useState('12:00');
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('Desayuno');
  const [editPortion, setEditPortion] = useState('');
  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');
  const [mealType, setMealType] = useState('Desayuno');
  const [currentMealGroupId, setCurrentMealGroupId] = useState('');
  const [portionCount, setPortionCount] = useState('1');
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [installMessage, setInstallMessage] = useState('');
  const [diagnostics, setDiagnostics] = useState<{label:string;status:'ok'|'warning'|'error';detail:string}[]>([]);
  const [diagnosticsBusy, setDiagnosticsBusy] = useState(false);
  const [diagnosticsAt, setDiagnosticsAt] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoResults, setPhotoResults] = useState<PhotoFood[]>([]);
  const [photoHistory, setPhotoHistory] = useState<PhotoHistoryEntry[]>(() => safeRead<PhotoHistoryEntry[]>('caloriapp-photo-history', []));
  const [photoAnalyzing, setPhotoAnalyzing] = useState(false);
  const [barcodeValue, setBarcodeValue] = useState('');
  const [barcodeFood, setBarcodeFood] = useState<Food | null>(null);
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeError, setBarcodeError] = useState('');
  const [barcodeMessage, setBarcodeMessage] = useState('');
  const [waterEntries, setWaterEntries] = useState<WaterEntry[]>(() => safeRead<WaterEntry[]>('caloriapp-water-entries', []));
  const [waterAmount, setWaterAmount] = useState('250');
  const [calendarDate, setCalendarDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedCalendarDay, setSelectedCalendarDay] = useState(today);
  const [recipeQuery, setRecipeQuery] = useState('');
  const [recipeCategory, setRecipeCategory] = useState('Todas');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [customRecipes, setCustomRecipes] = useState<SavedRecipe[]>(() => safeRead<SavedRecipe[]>('caloriapp-custom-recipes', []));
  const [showRecipeBuilder, setShowRecipeBuilder] = useState(false);
  const [editingCustomRecipeId, setEditingCustomRecipeId] = useState<string | null>(null);
  const [recipeNameDraft, setRecipeNameDraft] = useState('');
  const [recipeCategoryDraft, setRecipeCategoryDraft] = useState('Casera');
  const [recipeServingsDraft, setRecipeServingsDraft] = useState('2');
  const [recipeTimeDraft, setRecipeTimeDraft] = useState('');
  const [recipeStepsDraft, setRecipeStepsDraft] = useState('');
  const [recipeFoodDraft, setRecipeFoodDraft] = useState('');
  const [recipeQuantityDraft, setRecipeQuantityDraft] = useState('1');
  const [recipeIngredientsDraft, setRecipeIngredientsDraft] = useState<SavedRecipeIngredient[]>([]);
  const [favoriteRecipes, setFavoriteRecipes] = useState<string[]>(() => safeRead<string[]>('caloriapp-favorite-recipes', []));
  const [foodPreferences, setFoodPreferences] = useState<FoodPreferences>(() => safeRead<FoodPreferences>('caloriapp-food-preferences', {likedFoods:[],avoidFoods:[],allergens:[]}));
  const [likedInput,setLikedInput] = useState('');
  const [avoidInput,setAvoidInput] = useState('');
  const [allergenInput,setAllergenInput] = useState('');

  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>(() => safeRead<ShoppingItem[]>('caloriapp-shopping-items', []));
  const [shoppingArchives, setShoppingArchives] = useState<ShoppingListArchive[]>(() => safeRead<ShoppingListArchive[]>('caloriapp-shopping-archives', []));
  const [shoppingInput, setShoppingInput] = useState('');
  const [shoppingBulkInput, setShoppingBulkInput] = useState('');
  const [editingShoppingItemId, setEditingShoppingItemId] = useState<number | null>(null);
  const [shoppingEditDraft, setShoppingEditDraft] = useState('');
  const [shoppingListName, setShoppingListName] = useState('Mi lista de compras');
  const [editingShoppingArchiveId, setEditingShoppingArchiveId] = useState<number | null>(null);
  const [shoppingArchiveNameDraft, setShoppingArchiveNameDraft] = useState('');
  const [shoppingFilter, setShoppingFilter] = useState<'all'|'pending'|'checked'>('all');
  const [shoppingSort, setShoppingSort] = useState<'added'|'name'>('added');
  const [shoppingSearch, setShoppingSearch] = useState('');
  const filteredShoppingItems = useMemo(() => {
    const normalizedSearch=normalizeFoodText(shoppingSearch);
    const filtered=shoppingItems.filter(item=>(shoppingFilter==='all'||(shoppingFilter==='pending'?!item.checked:item.checked))&&(!normalizedSearch||normalizeFoodText(item.name).includes(normalizedSearch)));
    return shoppingSort==='name'?[...filtered].sort((a,b)=>a.name.localeCompare(b.name,'es-MX',{sensitivity:'base'})):filtered;
  },[shoppingItems,shoppingFilter,shoppingSort,shoppingSearch]);
  const [mealPlanEntries, setMealPlanEntries] = useState<MealPlanEntry[]>(() => safeRead<MealPlanEntry[]>('caloriapp-meal-plan', []));
  const [mealPlanTemplates, setMealPlanTemplates] = useState<MealPlanTemplate[]>(() => safeRead<MealPlanTemplate[]>('caloriapp-meal-plan-templates', []));
  const [mealPlanTemplateName, setMealPlanTemplateName] = useState('');
  const [planWeekStart, setPlanWeekStart] = useState(() => {
    const date = new Date(); const day = (date.getDay() + 6) % 7; date.setDate(date.getDate() - day);
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  });
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([{id:1,role:'assistant',content:'¡Hola! Soy el asistente de CaloriApp. Puedo explicarte información general de los alimentos, ayudarte a combinar ingredientes o encontrar recetas del recetario. No sustituyo la orientación de un profesional de salud.'}]);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState('');



  const [historyDate, setHistoryDate] = useState('');
  const [historyType, setHistoryType] = useState('Todas');
  const [historySearch, setHistorySearch] = useState('');
  const [historySort, setHistorySort] = useState<'recent' | 'oldest' | 'name'>('recent');
  const [compareMealA, setCompareMealA] = useState('');
  const [compareMealB, setCompareMealB] = useState('');
  const [historyPeriod, setHistoryPeriod] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [progressMonth, setProgressMonth] = useState(() => today().slice(0,7));
  const [dashboardRange, setDashboardRange] = useState<7 | 30>(7);
  const [reminders,setReminders] = useState<Reminder[]>(() => safeRead<Reminder[]>('caloriapp-reminders',[]));
  const [activityNotices,setActivityNotices] = useState<ActivityNotice[]>(() => safeRead<ActivityNotice[]>('caloriapp-activity-notices',[]));
  const [appSettings,setAppSettings] = useState<AppSettings>(() => { const saved=safeRead<Partial<AppSettings>>('caloriapp-settings',{}); return {accent:['sage','ocean','violet','amber'].includes(saved.accent||'')?(saved.accent as AppSettings['accent']):'sage',compact:saved.compact===true,highContrast:saved.highContrast===true,reduceMotion:saved.reduceMotion===true}; });
  const [reminderLabel,setReminderLabel] = useState('Registrar una comida');
  const [reminderTime,setReminderTime] = useState('09:00');
  const [notificationPermission,setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() => typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported');
  const [cloudEmail,setCloudEmail] = useState('');
  const [cloudUser,setCloudUser] = useState<{id:string;email:string|null}|null>(null);
  const [cloudBusy,setCloudBusy] = useState(false);
  const [cloudStatus,setCloudStatus] = useState('');
  const [cloudUpdatedAt,setCloudUpdatedAt] = useState('');
  const [cloudRemoteUpdatedAt,setCloudRemoteUpdatedAt] = useState('');


  const [customName, setCustomName] = useState('');
  const [customPortion, setCustomPortion] = useState('');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  useEffect(() => {
    if (!showMobileMore) return;
    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowMobileMore(false);
    };
    window.addEventListener('keydown', handleMenuKeyDown);
    return () => window.removeEventListener('keydown', handleMenuKeyDown);
  }, [showMobileMore]);
  useEffect(() => { safeWrite('caloriapp-meals', meals); }, [meals]);
  useEffect(() => { safeWrite('caloriapp-favorites', favorites); }, [favorites]);
  useEffect(() => { safeWrite('caloriapp-custom-foods', customFoods); }, [customFoods]);
  useEffect(() => { safeWrite('caloriapp-photo-history', photoHistory); }, [photoHistory]);
  useEffect(() => { safeWrite('caloriapp-water-entries', waterEntries); }, [waterEntries]);
  useEffect(() => { safeWrite('caloriapp-favorite-recipes', favoriteRecipes); }, [favoriteRecipes]);
  useEffect(() => { safeWrite('caloriapp-custom-recipes', customRecipes); }, [customRecipes]);
  useEffect(() => { safeWrite('caloriapp-food-preferences', foodPreferences); }, [foodPreferences]);
  useEffect(() => { safeWrite('caloriapp-reminders', reminders); }, [reminders]);
  useEffect(() => { safeWrite('caloriapp-activity-notices', activityNotices.slice(0,100)); }, [activityNotices]);
  useEffect(() => { safeWrite('caloriapp-settings', appSettings); }, [appSettings]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({data,error}) => {
      if (!active) return;
      if (error) setCloudStatus('No se pudo recuperar la sesión. Vuelve a solicitar un enlace de acceso.');
      const user = data.session?.user;
      setCloudUser(user ? {id:user.id,email:user.email ?? null} : null);
    });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,session) => {
      const user = session?.user;
      setCloudUser(user ? {id:user.id,email:user.email ?? null} : null);
      if (!user) setCloudUpdatedAt('');
    });
    return () => { active = false; subscription.unsubscribe(); };
  },[]);

  useEffect(() => {
    if (notificationPermission !== 'granted' || typeof window === 'undefined' || !('Notification' in window)) return;
    const checkReminders = () => {
      const now = new Date();
      const currentTime = [String(now.getHours()).padStart(2,'0'),String(now.getMinutes()).padStart(2,'0')].join(':');
      const dayKey = [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
      reminders.filter(reminder=>reminder.enabled && reminder.time===currentTime).forEach(reminder=>{
        const firedKey = 'caloriapp-reminder-fired-' + dayKey + '-' + reminder.id;
        if (localStorage.getItem(firedKey)==='1') return;
        try {
          new Notification('CaloriApp · '+reminder.label,{body:'Es el horario que configuraste. Puedes abrir CaloriApp cuando te venga bien.',icon:'/icon.svg',tag:firedKey});
          setActivityNotices(current=>[{id:Date.now()+reminder.id,type:'info' as const,title:'Recordatorio enviado',message:reminder.label+' · '+reminder.time,date:now.toISOString(),read:false},...current].slice(0,100));
          localStorage.setItem(firedKey,'1');
        } catch (error) { console.warn('No se pudo mostrar el recordatorio:',error); }
      });
    };
    checkReminders();
    const interval=window.setInterval(checkReminders,15000);
    return ()=>window.clearInterval(interval);
  },[reminders,notificationPermission]);

  useEffect(() => { safeWrite('caloriapp-shopping-items', shoppingItems); }, [shoppingItems]);
  useEffect(() => { safeWrite('caloriapp-shopping-archives', shoppingArchives); }, [shoppingArchives]);
  useEffect(() => { safeWrite('caloriapp-meal-plan', mealPlanEntries); }, [mealPlanEntries]);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  useEffect(() => {
    const updateOnlineStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
    };
  }, []);
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) setInstalled(true);
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> });
    };
    const installedHandler = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setInstallMessage('CaloriApp quedó instalada en este dispositivo.');
    };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', installedHandler);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, []);
  const todaysMeals = meals.filter(m => !m.date || m.date === today());
  const catalog = useMemo(() => [...foods, ...customFoods], [customFoods]);
  const catalogCategories = useMemo(() => ['Todas', ...Array.from(new Set(catalog.map(food => foodCategory(food.name)))).sort((a,b)=>a.localeCompare(b,'es-MX'))], [catalog]);
  const normalizedFoodQuery = foodSearchText(query);
  const results = useMemo(() => catalog.filter(food => (catalogCategory === 'Todas' || foodCategory(food.name) === catalogCategory) && (!normalizedFoodQuery || foodSearchText(food.name + ' ' + food.portion).includes(normalizedFoodQuery))).sort((a,b)=>a.name.localeCompare(b.name,'es-MX',{sensitivity:'base'})), [catalog, catalogCategory, normalizedFoodQuery]);
  const normalizedHistorySearch = normalizeFoodText(historySearch.trim());
  const historyToday = today();
  const historyWeekStart = useMemo(() => {
    const date = new Date();
    date.setHours(0,0,0,0);
    date.setDate(date.getDate()-6);
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  }, [historyPeriod]);
  const filteredHistory = useMemo(() => [...meals].filter(m => {
    const dateMatches = historyDate ? m.date === historyDate
      : historyPeriod === 'today' ? m.date === historyToday
      : historyPeriod === 'week' ? Boolean(m.date && m.date >= historyWeekStart && m.date <= historyToday)
      : historyPeriod === 'month' ? Boolean(m.date && m.date.startsWith(historyToday.slice(0,7)))
      : true;
    const searchText = normalizeFoodText(m.name + ' ' + m.portion);
    return dateMatches && (historyType === 'Todas' || m.type === historyType) && (!normalizedHistorySearch || searchText.includes(normalizedHistorySearch));
  }).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.time || '').localeCompare(a.time || '')), [meals, historyDate, historyType, normalizedHistorySearch, historyPeriod, historyWeekStart, historyToday]);
  const filteredMealGroups = useMemo(() => {
    const groups = new Map<string, Meal[]>();
    filteredHistory.forEach(meal => {
      const key = meal.mealGroupId || `legacy-${meal.date || ''}-${meal.type}-${meal.time || ''}`;
      groups.set(key, [...(groups.get(key) || []), meal]);
    });
    const grouped = Array.from(groups.entries()).map(([id, items]) => ({ id, items, date: items[0].date, time: items[0].time, type: items[0].type, calories: items.reduce((sum, item) => sum + item.calories, 0), protein: items.reduce((sum, item) => sum + item.protein, 0), carbs: items.reduce((sum, item) => sum + item.carbs, 0), fat: items.reduce((sum, item) => sum + item.fat, 0) }));
    return grouped.sort((a, b) => {
      if (historySort === 'name') return (a.items[0]?.name || '').localeCompare(b.items[0]?.name || '', 'es-MX', { sensitivity: 'base' });
      const dateOrder = (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || '');
      return historySort === 'oldest' ? dateOrder : -dateOrder;
    });
  }, [filteredHistory, historySort]);
  const comparisonMealA = filteredMealGroups.find(group => group.id === compareMealA);
  const comparisonMealB = filteredMealGroups.find(group => group.id === compareMealB);

  const weeklyActivity = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - (6 - index));
    const key = [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
    return { key, label: day.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', ''), count: meals.filter(m => m.date === key).length, waterMl: waterEntries.filter(entry => entry.date === key).reduce((sum, entry) => sum + entry.amount, 0) };
  }), [meals, waterEntries]);
  const weeklyCount = weeklyActivity.reduce((sum, day) => sum + day.count, 0);
  const weeklyWaterTotal = weeklyActivity.reduce((sum, day) => sum + day.waterMl, 0);
  const dashboardActivity = useMemo(() => Array.from({length:dashboardRange},(_,index)=>{
    const date=new Date(); date.setHours(0,0,0,0); date.setDate(date.getDate()-(dashboardRange-1-index));
    const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
    const count=meals.filter(meal=>meal.date===key).length;
    return {key,count,label:dashboardRange===7?date.toLocaleDateString('es-MX',{weekday:'short'}).replace('.',''):String(date.getDate())};
  }),[meals,dashboardRange]);
  const dashboardMax=Math.max(1,...dashboardActivity.map(day=>day.count));
  const dashboardRangeTotal=dashboardActivity.reduce((sum,day)=>sum+day.count,0);
  const todayMealMoments=['Desayuno','Comida','Cena','Colación'].map(type=>({type,count:meals.filter(meal=>meal.date===today()&&meal.type===type).length}));

  const [progressYear, progressMonthNumber] = progressMonth.split('-').map(Number);
  const previousMonthDate = new Date(progressYear, progressMonthNumber - 2, 1);
  const previousMonthPrefix = [previousMonthDate.getFullYear(),String(previousMonthDate.getMonth()+1).padStart(2,'0')].join('-');
  const progressMonthLabel = new Date(progressYear,progressMonthNumber-1,1).toLocaleDateString('es-MX',{month:'long',year:'numeric'});
  const previousMonthLabel = previousMonthDate.toLocaleDateString('es-MX',{month:'long',year:'numeric'});
  const monthlyMeals = meals.filter(meal => (meal.date || '').startsWith(progressMonth));
  const previousMonthlyMeals = meals.filter(meal => (meal.date || '').startsWith(previousMonthPrefix));
  const monthlyProteinTotal = monthlyMeals.reduce((sum, meal) => sum + (meal.protein || 0), 0);
  const monthlyCarbsTotal = monthlyMeals.reduce((sum, meal) => sum + (meal.carbs || 0), 0);
  const monthlyFatTotal = monthlyMeals.reduce((sum, meal) => sum + (meal.fat || 0), 0);
  const previousProteinTotal = previousMonthlyMeals.reduce((sum, meal) => sum + (meal.protein || 0), 0);
  const previousCarbsTotal = previousMonthlyMeals.reduce((sum, meal) => sum + (meal.carbs || 0), 0);
  const previousFatTotal = previousMonthlyMeals.reduce((sum, meal) => sum + (meal.fat || 0), 0);

  const activeMonthDays = new Set(monthlyMeals.map(meal => meal.date)).size;
  const previousActiveMonthDays = new Set(previousMonthlyMeals.map(meal => meal.date)).size;
  const monthlyWaterTotal = waterEntries.filter(entry => entry.date.startsWith(progressMonth)).reduce((sum,entry)=>sum+entry.amount,0);
  const previousMonthlyWaterTotal = waterEntries.filter(entry => entry.date.startsWith(previousMonthPrefix)).reduce((sum,entry)=>sum+entry.amount,0);
  const mealTypeSummary = ['Desayuno', 'Colación', 'Comida', 'Cena'].map(type => ({ type, count: monthlyMeals.filter(meal => meal.type === type).length }));
  const maxMealTypeCount = Math.max(1, ...mealTypeSummary.map(item => item.count));

  const todaysWater = waterEntries.filter(entry => entry.date === today());
  const waterTotal = todaysWater.reduce((sum, entry) => sum + entry.amount, 0);
  const calendarCells = useMemo(() => {
    const year = calendarDate.getFullYear(), month = calendarDate.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const count = Math.ceil((offset + daysInMonth) / 7) * 7;
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(year, month, index - offset + 1);
      const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
      const mealCount = meals.filter(meal => meal.date === key).length;
      const waterMl = waterEntries.filter(entry => entry.date === key).reduce((sum, entry) => sum + entry.amount, 0);
      const planCount = mealPlanEntries.filter(entry => entry.date === key).length;
      return { key, day: date.getDate(), inMonth: date.getMonth() === month, mealCount, waterMl, planCount };
    });
  }, [calendarDate, meals, waterEntries, mealPlanEntries]);
  const selectedDayMeals = meals.filter(meal => meal.date === selectedCalendarDay).sort((a,b) => (a.time || '').localeCompare(b.time || ''));
  const selectedDayWater = waterEntries.filter(entry => entry.date === selectedCalendarDay).sort((a,b) => (a.time || '').localeCompare(b.time || ''));
  const selectedDayPlanned = mealPlanEntries.filter(entry => entry.date === selectedCalendarDay).sort((a,b) => ['Desayuno','Comida','Cena','Colación'].indexOf(a.slot)-['Desayuno','Comida','Cena','Colación'].indexOf(b.slot));

  const calendarMonthMeals = meals.filter(meal => (meal.date || '').startsWith([calendarDate.getFullYear(), String(calendarDate.getMonth()+1).padStart(2,'0')].join('-')));
  const calendarMonthWater = waterEntries.filter(entry => (entry.date || '').startsWith([calendarDate.getFullYear(), String(calendarDate.getMonth()+1).padStart(2,'0')].join('-')));
  const calendarMonthDays = new Set([...calendarMonthMeals.map(entry=>entry.date), ...calendarMonthWater.map(entry=>entry.date)]).size;
  const calendarMonthPlanned = mealPlanEntries.filter(entry => (entry.date || '').startsWith([calendarDate.getFullYear(), String(calendarDate.getMonth()+1).padStart(2,'0')].join('-')));

  const total = todaysMeals.reduce((sum, m) => sum + m.calories, 0);
  const protein = todaysMeals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const carbs = todaysMeals.reduce((sum, m) => sum + (m.carbs || 0), 0);
  const fat = todaysMeals.reduce((sum, m) => sum + (m.fat || 0), 0);
  const openAddModal = () => { setCurrentMealGroupId(typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `meal-${Date.now()}-${Math.random().toString(36).slice(2)}`); setShowAdd(true); };
  const addFood = (food: Food, keepModalOpen = false) => {
    const quantity = Math.max(0.25, Math.min(20, Number(portionCount) || 1));
    const entry: Meal = { ...food, portion: quantity + ' × ' + food.portion, calories: Math.round(food.calories * quantity), protein: Number((food.protein * quantity).toFixed(1)), carbs: Number((food.carbs * quantity).toFixed(1)), fat: Number((food.fat * quantity).toFixed(1)), id: Date.now() + Math.floor(Math.random() * 1000), mealGroupId: currentMealGroupId || `meal-${Date.now()}`, type: mealType, time: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }), date: today() };
    setMeals(current => [...current, entry]); setQuery(''); setPortionCount('1'); if (!keepModalOpen) { setShowAdd(false); clearPhoto(); }
  };
  const addWater = (amount: number) => {
    if (!Number.isFinite(amount) || amount < 1 || amount > 5000) { alert('Escribe una cantidad entre 1 y 5000 ml.'); return; }
    const now = new Date();
    const entry: WaterEntry = { id: Date.now(), date: today(), time: now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }), amount: Math.round(amount) };
    setWaterEntries(current => [...current, entry]);
    setWaterAmount('250');
  };
  const removeWater = (id: number) => setWaterEntries(current => current.filter(entry => entry.id !== id));
  const lookupBarcode = async (rawCode: string) => {
    const code = rawCode.replace(/\D/g, '');
    setBarcodeError('');
    setBarcodeMessage('');
    setBarcodeFood(null);
    if (!/^\d{8,14}$/.test(code)) { setBarcodeError('Escribe un código de barras válido de 8 a 14 dígitos.'); return; }
    setBarcodeValue(code);
    setBarcodeLoading(true);
    try {
      const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,quantity,nutriments,code`);
      if (!response.ok) throw new Error('No se pudo consultar el catálogo de productos. Inténtalo de nuevo.');
      const payload = await response.json();
      const product = payload?.status === 1 ? payload.product : null;
      const name = String(product?.product_name || '').trim();
      const nutriments = product?.nutriments || {};
      if (!product || !name) throw new Error('No encontramos ese producto. Puedes revisar el código o registrar sus datos manualmente.');
      const kcal = Number(nutriments['energy-kcal_100g'] ?? (Number(nutriments.energy_100g) > 0 ? Number(nutriments.energy_100g) / 4.184 : NaN));
      const protein = Number(nutriments.proteins_100g ?? 0);
      const carbs = Number(nutriments.carbohydrates_100g ?? 0);
      const fat = Number(nutriments.fat_100g ?? 0);
      if (![kcal, protein, carbs, fat].every(Number.isFinite) || kcal < 0 || protein < 0 || carbs < 0 || fat < 0) {
        throw new Error('El producto aparece sin datos nutricionales completos.');
      }
      const brand = String(product.brands || '').split(',')[0].trim();
      const quantity = String(product.quantity || '').trim();
      setBarcodeFood({
        name: brand ? name + ' · ' + brand : name,
        portion: '100 g (referencia de etiqueta)',
        calories: Math.round(kcal),
        protein: Number(protein.toFixed(1)),
        carbs: Number(carbs.toFixed(1)),
        fat: Number(fat.toFixed(1))
      });
      setBarcodeMessage([quantity, 'Datos por 100 g'].filter(Boolean).join(' · '));
    } catch (error) {
      setBarcodeError(error instanceof Error ? error.message : 'Ocurrió un error al consultar el producto.');
    } finally {
      setBarcodeLoading(false);
    }
  };
  const readBarcodePhoto = async (file?: File) => {
    if (!file) return;
    setBarcodeError('');
    if (!file.type.startsWith('image/')) { setBarcodeError('Selecciona una fotografía válida.'); return; }
    try {
      const detectorConstructor = (window as Window & { BarcodeDetector?: new (options?: { formats?: string[] }) => { detect: (source: ImageBitmap) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      if (!detectorConstructor) {
        setBarcodeError('Este navegador no permite leer códigos desde imágenes. Escribe los números del código en el campo de abajo.');
        return;
      }
      const bitmap = await createImageBitmap(file);
      try {
        const detector = new detectorConstructor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        const detected = await detector.detect(bitmap);
        if (!detected.length) throw new Error('No se detectó ningún código. Intenta con más luz y enfoca el código completo, o escribe sus números.');
        await lookupBarcode(detected[0].rawValue);
      } finally {
        bitmap.close();
      }
    } catch (error) {
      setBarcodeError(error instanceof Error ? error.message : 'No se pudo leer la fotografía del código.');
    }
  };
  const handlePhotoChange = (file?: File) => {
    setPhotoError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) { setPhotoError('Selecciona un archivo de imagen válido.'); return; }
    if (file.size > 10 * 1024 * 1024) { setPhotoError('La imagen debe pesar 10 MB o menos.'); return; }
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoFile(file);
    setPhotoResults([]);
    setPhotoName(file.name);
  };
  const clearPhoto = () => { setPhotoPreview(''); setPhotoName(''); setPhotoFile(null); setPhotoResults([]); setPhotoError(''); };
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  const analyzePhoto = async () => {
    if (!photoFile || photoAnalyzing) return;
    setPhotoAnalyzing(true); setPhotoError(''); setPhotoResults([]);
    try {
      const bitmap = await createImageBitmap(photoFile);
      let imageDataUrl = '';
      try {
        const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No se pudo preparar la imagen en este dispositivo.');
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        imageDataUrl = canvas.toDataURL('image/jpeg', 0.78);
      } finally {
        bitmap.close();
      }
      const response = await fetch('/api/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'No fue posible analizar la fotografía.');
      if (!Array.isArray(payload.items)) throw new Error('La respuesta del análisis no tiene un formato válido.');
      const validItems = payload.items.filter((item: unknown): item is Record<string, unknown> => isRecord(item)).slice(0, 8);
      if (validItems.length === 0) throw new Error('No se identificaron alimentos con suficiente claridad. Puedes buscarlos en el catálogo.');
      const candidates: PhotoFood[] = validItems.map((item: Record<string, unknown>) => ({
        name: photoText(item.name, 'Alimento identificado', 120),
        portion: photoText(item.portion, 'Porción estimada', 120),
        calories: boundedPhotoNumber(item.calories, 0, 0, 5000),
        protein: boundedPhotoNumber(item.protein, 0, 0, 500),
        carbs: boundedPhotoNumber(item.carbs, 0, 0, 500),
        fat: boundedPhotoNumber(item.fat, 0, 0, 500),
        confidence: boundedPhotoNumber(item.confidence, 0, 0, 1),
        note: photoText(item.note, 'Estimación aproximada', 300),
        amount: boundedPhotoNumber(item.amount, 100, 0.1, 10000),
        unit: (typeof item.unit === 'string' && ['g', 'ml', 'pieza', 'porción'].includes(item.unit) ? item.unit : 'porción') as PhotoFood['unit'],
        referenceAmount: boundedPhotoNumber(item.amount, 100, 0.1, 10000),
        referenceCalories: boundedPhotoNumber(item.calories, 0, 0, 5000),
        referenceProtein: boundedPhotoNumber(item.protein, 0, 0, 500),
        referenceCarbs: boundedPhotoNumber(item.carbs, 0, 0, 500),
        referenceFat: boundedPhotoNumber(item.fat, 0, 0, 500)
      }));
      setPhotoResults(candidates);
      setPhotoHistory(current => [{ id: Date.now(), date: new Date().toISOString(), filename: photoFile.name, items: candidates }, ...current].slice(0, 50));
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Ocurrió un error al analizar la imagen.');
    } finally {
      setPhotoAnalyzing(false);
    }
  };
  const updatePhotoResult = (index: number, field: 'name' | 'portion' | 'note' | 'calories' | 'protein' | 'carbs' | 'fat', value: string) => {
    setPhotoResults(current => current.map((item, i) => {
      if (i !== index) return item;
      if (field === 'name' || field === 'portion' || field === 'note') return { ...item, [field]: value };
      const numericValue = Math.max(0, Math.min(field === 'calories' ? 5000 : 500, Number(value) || 0));
      const referenceValue = numericValue * Math.max(0.1, item.referenceAmount) / Math.max(0.1, item.amount);
      const referenceField = field === 'calories' ? 'referenceCalories' : field === 'protein' ? 'referenceProtein' : field === 'carbs' ? 'referenceCarbs' : 'referenceFat';
      return { ...item, [field]: numericValue, [referenceField]: referenceValue };
    }));
  };
  const removePhotoResult = (index:number) => setPhotoResults(current => current.filter((_,i)=>i!==index));
  const addAllPhotoResults = () => {
    if (!photoResults.length) return;
    const uncertainCount = photoResults.filter(item => item.confidence < 0.45).length;
    const message = uncertainCount
      ? `Hay ${uncertainCount} alimento(s) con identificación poco clara. Confirma que revisaste y corregiste todas las propuestas antes de agregarlas.`
      : `Se agregarán ${photoResults.length} alimentos con sus cantidades y valores estimados. ¿Deseas continuar?`;
    if (!confirm(message)) return;
    photoResults.forEach(item => addFood(item, true));
    setPhotoResults([]);
  };

  const photoConfidenceLabel = (confidence:number) => confidence >= 0.75 ? 'Coincidencia visual orientativa alta' : confidence >= 0.45 ? 'Coincidencia visual orientativa media' : 'Coincidencia visual poco clara; revisa el alimento';
  const updatePhotoAmount = (index: number, value: string) => {
    const amount = Math.max(0.1, Math.min(10000, Number(value) || 0.1));
    setPhotoResults(current => current.map((item, i) => {
      if (i !== index) return item;
      const factor = amount / Math.max(0.1, item.referenceAmount);
      return {
        ...item,
        amount,
        portion: amount + ' ' + item.unit,
        calories: Math.round(item.referenceCalories * factor),
        protein: Number((item.referenceProtein * factor).toFixed(1)),
        carbs: Number((item.referenceCarbs * factor).toFixed(1)),
        fat: Number((item.referenceFat * factor).toFixed(1))
      };
    }));
  };
  const install = async () => {
    if (installed) {
      setInstallMessage('CaloriApp ya está instalada en este dispositivo.');
      return;
    }
    if (installPrompt) {
      try {
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        setInstallMessage(choice.outcome === 'accepted'
          ? 'La instalación fue aceptada. Sigue las indicaciones del navegador para terminar.'
          : 'La instalación se pospuso. Puedes intentarlo de nuevo cuando quieras.');
      } catch {
        setInstallMessage('No fue posible abrir la instalación automática. Consulta las instrucciones de instalación.');
      } finally {
        setInstallPrompt(null);
      }
      return;
    }
    setInstallMessage('La instalación automática no está disponible en este momento. Puedes agregar CaloriApp desde el menú de tu navegador.');
  };
  const removeMeal = (id: number) => setMeals(current => current.filter(m => m.id !== id));
  const removeMealGroup = (group: {items: Meal[]; type: string}) => {
    if (!group.items.length) return;
    const count = group.items.length;
    const label = count === 1 ? 'este alimento' : 'estos ' + count + ' alimentos';
    if (!confirm('¿Eliminar ' + label + ' de este registro? Esta acción no se puede deshacer.')) return;
    const ids = new Set(group.items.map(item => item.id));
    setMeals(current => current.filter(item => !ids.has(item.id)));
  };
  const repeatMealGroup = (group: {items: Meal[]; type: string}) => {
    if (!group.items.length) return;
    const now = new Date();
    const groupId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'meal-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    const time = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const date = today();
    const copies = group.items.map((item, index) => ({
      ...item,
      id: Date.now() + index + Math.floor(Math.random() * 10000),
      type: group.type,
      time,
      date,
      mealGroupId: groupId
    }));
    setMeals(current => [...current, ...copies]);
    setHistoryDate('');
    setHistoryType('Todas');
    setActiveTab('Progreso');
  };
  const startEditingMealGroup = (group: {items: Meal[]; type: string; date: string; time: string}) => {
    setEditingMealGroup(group.items);
    setGroupEditType(group.type);
    setGroupEditDate(group.date || today());
    setGroupEditTime(group.time || '12:00');
  };
  const saveMealGroupEdit = () => {
    if (!editingMealGroup?.length || !/^\\d{4}-\\d{2}-\\d{2}$/.test(groupEditDate) || !/^\\d{2}:\\d{2}$/.test(groupEditTime)) {
      alert('Revisa la fecha y la hora de la comida.');
      return;
    }
    const ids = new Set(editingMealGroup.map(item => item.id));
    setMeals(current => current.map(meal => ids.has(meal.id) ? {...meal, type: groupEditType, date: groupEditDate, time: groupEditTime} : meal));
    setEditingMealGroup(null);
  };
  const duplicateMeal = (meal: Meal) => {
    const now = new Date();
    const groupId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'meal-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    const copy: Meal = {...meal, id: Date.now() + Math.floor(Math.random()*100000), date: today(), time: now.toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'}), mealGroupId: groupId};
    setMeals(current => [...current, copy]);
  };
  const startEditingMeal = (meal: Meal) => {
    setEditingMeal(meal); setEditName(meal.name); setEditType(meal.type);
    setEditPortion(meal.portion); setEditCalories(String(meal.calories));
    setEditProtein(String(meal.protein || 0)); setEditCarbs(String(meal.carbs || 0)); setEditFat(String(meal.fat || 0));
  };
  const saveMealEdit = () => {
    if (!editingMeal || !editName.trim() || !editPortion.trim()) return;
    const values = [editCalories, editProtein, editCarbs, editFat].map(Number);
    if (values.some(value => !Number.isFinite(value) || value < 0)) { alert('Revisa los valores: deben ser números iguales o mayores que cero.'); return; }
    setMeals(current => current.map(meal => meal.id === editingMeal.id ? { ...meal, name: editName.trim(), type: editType, portion: editPortion.trim(), calories: values[0], protein: values[1], carbs: values[2], fat: values[3] } : meal));
    setEditingMeal(null);
  };
  const toggleFavorite = (name: string) => setFavorites(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name]);
  const openCustomFoodEditor = (food: Food) => {
    setEditingCustomFood(food);
    setCustomName(food.name); setCustomPortion(food.portion);
    setCustomCalories(String(food.calories)); setCustomProtein(String(food.protein));
    setCustomCarbs(String(food.carbs)); setCustomFat(String(food.fat));
    setShowCustom(true);
  };
  const closeCustomFoodEditor = () => {
    setShowCustom(false); setEditingCustomFood(null);
    setCustomName(''); setCustomPortion(''); setCustomCalories('');
    setCustomProtein(''); setCustomCarbs(''); setCustomFat('');
  };
  const removeCustomFood = (name: string) => {
    if (!confirm('¿Eliminar "' + name + '" del catálogo personalizado? Los registros anteriores de este alimento se conservarán.')) return;
    setCustomFoods(current => current.filter(food => food.name !== name));
    setFavorites(current => current.filter(item => item !== name));
  };
  const saveCustomFood = () => {
    const name = customName.trim();
    const rawValues = [customCalories, customProtein, customCarbs, customFat];
    if (!name || customCalories.trim() === '') {
      alert('Escribe el nombre del alimento y sus calorías aproximadas.');
      return;
    }
    const values = rawValues.map(value => value.trim() === '' ? 0 : Number(value));
    if (values.some(value => !Number.isFinite(value) || value < 0)) {
      alert('Revisa los datos nutricionales: deben ser números iguales o mayores que cero.');
      return;
    }
    const [calories, protein, carbs, fat] = values;
    const portion = customPortion.trim();
    if (!portion) { alert('Describe la cantidad de referencia, por ejemplo: 1 taza o 100 g.'); return; }
    const item: Food = { name, portion, calories, protein, carbs, fat };
    const normalizedName = foodSearchText(name);
    const duplicateInCustom = customFoods.some(food => foodSearchText(food.name) === normalizedName && foodSearchText(food.name) !== foodSearchText(editingCustomFood?.name || ''));
    const duplicateInBase = foods.some(food => foodSearchText(food.name) === normalizedName);
    if (duplicateInCustom || duplicateInBase) {
      alert('Ya existe un alimento con ese nombre en el catálogo. Cambia el nombre o edita el alimento que ya tienes.');
      return;
    }
    if (editingCustomFood) {
      setCustomFoods(current => current.map(food => foodSearchText(food.name) === foodSearchText(editingCustomFood.name) ? item : food));
      if (editingCustomFood.name !== name) setFavorites(current => current.map(favorite => favorite === editingCustomFood.name ? name : favorite));
    } else {
      setCustomFoods(current => [...current, item]);
    }
    closeCustomFoodEditor(); setQuery('');
  };
  const runDiagnostics = async () => {
    setDiagnosticsBusy(true);
    const results:{label:string;status:'ok'|'warning'|'error';detail:string}[]=[];
    try {
      const testKey='caloriapp-diagnostic-test';
      try {
        localStorage.setItem(testKey,'ok');
        const stored=localStorage.getItem(testKey)==='ok';
        localStorage.removeItem(testKey);
        results.push({label:'Almacenamiento local',status:stored?'ok':'error',detail:stored?'El navegador permite guardar y leer datos de prueba.':'No se pudo verificar la lectura del almacenamiento.'});
      } catch {
        try { localStorage.removeItem(testKey); } catch {}
        results.push({label:'Almacenamiento local',status:'error',detail:'El navegador bloqueó la escritura o lectura de prueba. No se modificaron tus registros.'});
      }
      const online=typeof navigator!=='undefined'&&navigator.onLine;
      results.push({label:'Conexión a internet',status:online?'ok':'warning',detail:online?'El navegador informa que hay conexión.':'El navegador informa que no hay conexión; las funciones locales siguen disponibles.'});
      const manifest=document.querySelector('link[rel="manifest"]');
      results.push({label:'Manifiesto PWA',status:manifest?'ok':'warning',detail:manifest?'La página incluye la referencia al manifiesto de instalación.':'No se encontró el enlace al manifiesto PWA.'});
      if('serviceWorker' in navigator) {
        try {
          const registration=await navigator.serviceWorker.getRegistration();
          results.push({label:'Service worker PWA',status:registration?.active?'ok':'warning',detail:registration?.active?'El service worker está activo.': 'No se encontró un service worker activo en esta página.'});
        } catch {
          results.push({label:'Service worker PWA',status:'warning',detail:'El navegador no permitió consultar el registro del service worker.'});
        }
      } else results.push({label:'Service worker PWA',status:'warning',detail:'Este navegador no admite service workers.'});
      try {
        const blob=new Blob(['CaloriApp diagnostic'],{type:'text/plain'});
        const objectUrl=URL.createObjectURL(blob);
        URL.revokeObjectURL(objectUrl);
        results.push({label:'Generación de archivos',status:'ok',detail:'El navegador permite crear archivos descargables para los respaldos.'});
      } catch {
        results.push({label:'Generación de archivos',status:'error',detail:'No se pudo preparar un archivo descargable en este navegador.'});
      }
      if(!isSupabaseConfigured || !supabase) {
        results.push({label:'Supabase',status:'warning',detail:'No está configurado. Los registros locales y los respaldos JSON siguen disponibles.'});
      } else if(!online) {
        results.push({label:'Supabase',status:'warning',detail:'No se comprobó porque el dispositivo aparece sin conexión.'});
      } else {
        try {
          const {error}=await supabase.from('user_app_data').select('updated_at').limit(1);
          results.push({label:'Supabase',status:error?'error':'ok',detail:error?'No se pudo consultar la tabla de respaldo. Revisa la conexión, la migración y las políticas RLS.': 'Supabase respondió a la consulta de comprobación.'});
        } catch {
          results.push({label:'Supabase',status:'error',detail:'No fue posible comunicarse con Supabase. Revisa la configuración del proyecto.'});
        }
      }
    } finally {
      setDiagnostics(results);
      setDiagnosticsAt(new Date().toLocaleString('es-MX'));
      setDiagnosticsBusy(false);
    }
  };
  const exportBackup = () => {
    const payload = { app: 'CaloriApp', version: 11, exportedAt: new Date().toISOString(), meals, favorites, customFoods, customRecipes, photoHistory, waterEntries, favoriteRecipes, shoppingItems, shoppingArchives, mealPlanEntries, mealPlanTemplates, foodPreferences, reminders };
    const backupBlob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(backupBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'caloriapp-respaldo.json';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    addActivityNotice('success','Respaldo descargado','Se creó caloriapp-respaldo.json en este dispositivo.');
  };
  const importBackup = async (file?: File) => {
    if (!file) return false;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('El respaldo supera el límite de 10 MB.');
      const data: unknown = JSON.parse(await file.text());
      const validFood = isValidFood;
      if (!isRecord(data) || data.app !== 'CaloriApp' || (data.customRecipes !== undefined && (!Array.isArray(data.customRecipes) || data.customRecipes.length > 500)) || !Array.isArray(data.meals) || data.meals.length > 10000 || !Array.isArray(data.favorites) || data.favorites.length > 1000 || !Array.isArray(data.customFoods) || data.customFoods.length > 1000 || (data.waterEntries !== undefined && (!Array.isArray(data.waterEntries) || data.waterEntries.length > 20000)) || (data.favoriteRecipes !== undefined && (!Array.isArray(data.favoriteRecipes) || data.favoriteRecipes.length > recipes.length)) || (data.reminders !== undefined && (!Array.isArray(data.reminders) || data.reminders.length > 20)) || (data.photoHistory !== undefined && (!Array.isArray(data.photoHistory) || data.photoHistory.length > 50))) {
        throw new Error('Formato no válido');
      }
      const validTypes = ['Desayuno', 'Colación', 'Comida', 'Cena'];
      const validBackupDate = (value: unknown) => {
        if (typeof value !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
        const [year, month, day] = value.split('-').map(Number);
        const parsed = new Date(Date.UTC(year, month - 1, day));
        return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
      };
      const validBackupTime = (value: unknown) => typeof value === 'string' && /^([01]\\d|2[0-3]):[0-5]\\d$/.test(value);
      const normalizedMeals: Meal[] = data.meals.map((item: unknown) => {
        if (!isRecord(item) || !isValidFood(item) || typeof item.id !== 'number' || !Number.isFinite(item.id) ||
          typeof item.type !== 'string' || !validTypes.includes(item.type) ||
          (item.date !== undefined && item.date !== '' && !validBackupDate(item.date)) ||
          (item.time !== undefined && item.time !== '' && !validBackupTime(item.time))) throw new Error('Registro no válido');
        return {
          name: item.name as string,
          portion: item.portion as string,
          calories: item.calories as number,
          protein: item.protein as number,
          carbs: item.carbs as number,
          fat: item.fat as number,
          id: item.id,
          type: item.type,
          mealGroupId: typeof item.mealGroupId === 'string' && item.mealGroupId.length <= 100 ? item.mealGroupId : undefined,
          time: typeof item.time === 'string' ? item.time : '',
          date: typeof item.date === 'string' ? item.date : ''
        };
      });
      if (!data.customFoods.every(validFood) || !data.favorites.every((item: unknown) => typeof item === 'string')) {
        throw new Error('Datos de alimentos o favoritos no válidos');
      }
      const normalizedCustomFoods = data.customFoods as Food[];
      const normalizedFavoriteRecipes = Array.isArray(data.favoriteRecipes) && data.favoriteRecipes.every((item: unknown) => typeof item === 'string' && recipes.some(recipe => recipe.id === item)) ? data.favoriteRecipes as string[] : [];
      if (data.favoriteRecipes !== undefined && (!Array.isArray(data.favoriteRecipes) || !data.favoriteRecipes.every((item: unknown) => typeof item === 'string' && recipes.some(recipe => recipe.id === item)))) throw new Error('Favoritos de recetas no válidos');
      const validShoppingItem = (item: unknown): item is ShoppingItem => isRecord(item) && typeof item.id === 'number' && Number.isFinite(item.id) && typeof item.name === 'string' && item.name.trim().length > 0 && typeof item.checked === 'boolean' && (item.source === undefined || typeof item.source === 'string');
      const normalizedShoppingItems = Array.isArray(data.shoppingItems) && data.shoppingItems.every(validShoppingItem) ? data.shoppingItems as ShoppingItem[] : [];
      const validArchive = (item: unknown): item is ShoppingListArchive => isRecord(item) && typeof item.id === 'number' && Number.isFinite(item.id) && typeof item.name === 'string' && typeof item.date === 'string' && Array.isArray(item.items) && item.items.every(validShoppingItem);
      const normalizedShoppingArchives = Array.isArray(data.shoppingArchives) && data.shoppingArchives.every(validArchive) ? data.shoppingArchives as ShoppingListArchive[] : [];
      if (data.shoppingItems !== undefined && (!Array.isArray(data.shoppingItems) || !data.shoppingItems.every(validShoppingItem))) throw new Error('Lista de compras no válida');
      if (data.shoppingArchives !== undefined && (!Array.isArray(data.shoppingArchives) || !data.shoppingArchives.every(validArchive))) throw new Error('Historial de compras no válido');
      const validPlanEntry = (item: unknown): item is MealPlanEntry => isRecord(item) && typeof item.id === 'number' && Number.isFinite(item.id) && typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && typeof item.slot === 'string' && ['Desayuno','Comida','Cena','Colación'].includes(item.slot) && typeof item.recipeId === 'string' && recipes.some(recipe => recipe.id === item.recipeId) && (item.completed === undefined || typeof item.completed === 'boolean') && (item.note === undefined || (typeof item.note === 'string' && item.note.length <= 200));
      const normalizedMealPlan = Array.isArray(data.mealPlanEntries) && data.mealPlanEntries.every(validPlanEntry) ? data.mealPlanEntries as MealPlanEntry[] : [];
      if (data.mealPlanEntries !== undefined && (!Array.isArray(data.mealPlanEntries) || !data.mealPlanEntries.every(validPlanEntry))) throw new Error('Planificador semanal no válido');
      const validTemplate = (item:unknown): item is MealPlanTemplate => isRecord(item) && typeof item.id==='string' && item.id.length<=100 && typeof item.name==='string' && item.name.trim().length>0 && item.name.length<=50 && typeof item.createdAt==='string' && Array.isArray(item.entries) && item.entries.length<=28 && item.entries.every(entry=>isRecord(entry) && typeof entry.day==='number' && Number.isInteger(entry.day) && entry.day>=0 && entry.day<=6 && typeof entry.slot==='string' && ['Desayuno','Comida','Cena','Colación'].includes(entry.slot) && typeof entry.recipeId==='string' && (entry.note===undefined || (typeof entry.note==='string' && entry.note.length<=200)) && (recipes.some(recipe=>recipe.id===entry.recipeId) || (Array.isArray(data.customRecipes) && data.customRecipes.some((recipe:unknown)=>isRecord(recipe)&&recipe.id===entry.recipeId))));
      const normalizedMealPlanTemplates = Array.isArray(data.mealPlanTemplates) && data.mealPlanTemplates.length<=100 && data.mealPlanTemplates.every(validTemplate) ? data.mealPlanTemplates as MealPlanTemplate[] : [];
      if(data.mealPlanTemplates!==undefined && (!Array.isArray(data.mealPlanTemplates) || data.mealPlanTemplates.length>100 || !data.mealPlanTemplates.every(validTemplate))) throw new Error('Plantillas de menú no válidas');
      const validPreferenceList = (value: unknown): value is string[] => Array.isArray(value) && value.length <= 100 && value.every(item => typeof item === 'string' && item.trim().length > 0 && item.length <= 80);
      const rawPreferences = data.foodPreferences === undefined ? {likedFoods:[],avoidFoods:[],allergens:[]} : data.foodPreferences;
      if (!isRecord(rawPreferences) || !validPreferenceList(rawPreferences.likedFoods) || !validPreferenceList(rawPreferences.avoidFoods) || !validPreferenceList(rawPreferences.allergens)) throw new Error('Preferencias alimentarias no válidas');
      const normalizedPreferences: FoodPreferences = {likedFoods:rawPreferences.likedFoods.map(item=>item.trim()).slice(0,100),avoidFoods:rawPreferences.avoidFoods.map(item=>item.trim()).slice(0,100),allergens:rawPreferences.allergens.map(item=>item.trim()).slice(0,100)};
      const validPhotoHistory = (item: unknown): item is Record<string, unknown> =>
        isRecord(item) &&
        typeof item.id === 'number' && Number.isFinite(item.id) &&
        typeof item.date === 'string' && Number.isFinite(Date.parse(item.date)) &&
        typeof item.filename === 'string' && item.filename.length <= 255 &&
        Array.isArray(item.items) && item.items.length <= 8 &&
        item.items.every((food: unknown) => isRecord(food) && isValidFood(food));
      const normalizedPhotoHistory: PhotoHistoryEntry[] = Array.isArray(data.photoHistory) && data.photoHistory.every(validPhotoHistory)
        ? (data.photoHistory as Record<string, unknown>[]).slice(-50).map(entry => ({
            id: entry.id as number,
            date: entry.date as string,
            filename: photoText(entry.filename, 'fotografia', 255),
            items: (entry.items as Record<string, unknown>[]).map(item => {
              const amount = boundedPhotoNumber(item.amount, 100, 0.1, 10000);
              const calories = boundedPhotoNumber(item.calories, 0, 0, 5000);
              const protein = boundedPhotoNumber(item.protein, 0, 0, 500);
              const carbs = boundedPhotoNumber(item.carbs, 0, 0, 500);
              const fat = boundedPhotoNumber(item.fat, 0, 0, 500);
              return {
                name: photoText(item.name, 'Alimento identificado', 120),
                portion: photoText(item.portion, 'Porción estimada', 120),
                calories, protein, carbs, fat,
                confidence: boundedPhotoNumber(item.confidence, 0, 0, 1),
                note: photoText(item.note, 'Estimación guardada anteriormente.', 300),
                amount,
                unit: (typeof item.unit === 'string' && ['g', 'ml', 'pieza', 'porción'].includes(item.unit) ? item.unit : 'porción') as PhotoFood['unit'],
                referenceAmount: boundedPhotoNumber(item.referenceAmount, amount, 0.1, 10000),
                referenceCalories: boundedPhotoNumber(item.referenceCalories, calories, 0, 5000),
                referenceProtein: boundedPhotoNumber(item.referenceProtein, protein, 0, 500),
                referenceCarbs: boundedPhotoNumber(item.referenceCarbs, carbs, 0, 500),
                referenceFat: boundedPhotoNumber(item.referenceFat, fat, 0, 500)
              };
            })
          }))
        : [];
      if (data.photoHistory !== undefined && (!Array.isArray(data.photoHistory) || !data.photoHistory.every(validPhotoHistory))) throw new Error('Historial de fotografías no válido');
      const normalizedReminders: Reminder[] = (Array.isArray(data.reminders)?data.reminders:[]).map((item:unknown)=>{
        if(!isRecord(item)||typeof item.id!=='number'||!Number.isFinite(item.id)||typeof item.label!=='string'||!item.label.trim()||item.label.length>60||typeof item.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)||typeof item.enabled!=='boolean') throw new Error('Recordatorio no válido');
        return {id:item.id,label:item.label.trim(),time:item.time,enabled:item.enabled};
      }).slice(0,20);


      const normalizedCustomRecipes: SavedRecipe[] = (Array.isArray(data.customRecipes) ? data.customRecipes : []).map((item: unknown) => {
        if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string' || !item.name.trim() || typeof item.category !== 'string' || typeof item.servings !== 'number' || !Number.isInteger(item.servings) || item.servings < 1 || item.servings > 50 || typeof item.time !== 'string' || !Array.isArray(item.ingredients) || item.ingredients.length < 1 || item.ingredients.length > 300 || !Array.isArray(item.steps) || item.steps.length > 100 || typeof item.createdAt !== 'string') throw new Error('Receta personalizada no válida');
        const ingredients: SavedRecipeIngredient[] = item.ingredients.map((ingredient: unknown) => {
          if (!isRecord(ingredient) || typeof ingredient.id !== 'string' || typeof ingredient.name !== 'string' || typeof ingredient.portion !== 'string' || typeof ingredient.quantity !== 'number' || !Number.isFinite(ingredient.quantity) || ingredient.quantity <= 0 || ['calories','protein','carbs','fat'].some(key => typeof ingredient[key] !== 'number' || !Number.isFinite(ingredient[key] as number) || (ingredient[key] as number) < 0)) throw new Error('Ingrediente de receta no válido');
          return {id:ingredient.id,name:ingredient.name,portion:ingredient.portion,quantity:ingredient.quantity,calories:ingredient.calories as number,protein:ingredient.protein as number,carbs:ingredient.carbs as number,fat:ingredient.fat as number};
        });
        if (!item.steps.every(step => typeof step === 'string')) throw new Error('Pasos de receta no válidos');
        return {id:item.id,name:item.name.trim(),category:item.category,servings:item.servings,time:item.time,ingredients,steps:item.steps as string[],createdAt:item.createdAt};
      });
      const normalizedFavorites = data.favorites as string[];
      const normalizedWater: WaterEntry[] = (Array.isArray(data.waterEntries) ? data.waterEntries : []).map((item: unknown) => {
        if (!isRecord(item) || typeof item.id !== 'number' || !Number.isFinite(item.id) || typeof item.date !== 'string' || typeof item.time !== 'string' || typeof item.amount !== 'number' || !Number.isFinite(item.amount) || item.amount < 1 || item.amount > 5000) throw new Error('Registro de agua no válido');
        return { id: item.id, date: item.date, time: item.time, amount: Math.round(item.amount) };
      });
      const backupDate = typeof data.exportedAt === 'string' && Number.isFinite(Date.parse(data.exportedAt))
        ? new Date(data.exportedAt).toLocaleString('es-MX')
        : 'fecha no disponible';
      const backupSummary = [
        'Revisión del respaldo:',
        'Fecha de creación: ' + backupDate,
        'Registros de alimentos: ' + normalizedMeals.length,
        'Alimentos personalizados: ' + normalizedCustomFoods.length,
        'Fotos guardadas: ' + normalizedPhotoHistory.length,
        'Registros de agua: ' + normalizedWater.length,
        'Recetas personalizadas: ' + normalizedCustomRecipes.length,
        'Listas de compras: ' + normalizedShoppingItems.length,
        '',
        'Al continuar, estos datos reemplazarán los actuales en este dispositivo. Se recomienda descargar un respaldo de los datos actuales antes de restaurar.',
        '¿Deseas continuar?'
      ].join(String.fromCharCode(10));
      if (!confirm(backupSummary)) return false;
      setMeals(normalizedMeals);
      setFavorites(normalizedFavorites);
      setPhotoHistory(normalizedPhotoHistory);
      setCustomFoods(normalizedCustomFoods);
      setWaterEntries(normalizedWater);
      setFavoriteRecipes(normalizedFavoriteRecipes);
      setCustomRecipes(normalizedCustomRecipes);
      setShoppingItems(normalizedShoppingItems);
      setShoppingArchives(normalizedShoppingArchives);
      setMealPlanEntries(normalizedMealPlan);
      setMealPlanTemplates(normalizedMealPlanTemplates);
      setFoodPreferences(normalizedPreferences);
      setReminders(normalizedReminders);
      alert('Respaldo restaurado correctamente en este dispositivo.');
      addActivityNotice('success','Respaldo importado','Los datos del archivo JSON se restauraron en este dispositivo.');
      return true;
    } catch {
      alert('El respaldo contiene datos incompletos o no válidos. No se modificó tu información actual. Selecciona un JSON exportado desde CaloriApp.');
      return false;
    }
  };
  const exportCsv = () => {
    const rows: unknown[][] = [
      ['Fecha','Hora','Comida','Alimento','Porción','Calorías kcal','Proteína g','Carbohidratos g','Grasas g'],
      ...meals.map(m => [m.date || today(),m.time,m.type,m.name,m.portion,String(m.calories),String(m.protein || 0),String(m.carbs || 0),String(m.fat || 0)])
    ];
    downloadCsv(rows, 'caloriapp-registros.csv');
  };
  const exportFilteredCsv = () => {
    if (filteredHistory.length === 0) {
      alert('No hay registros que coincidan con los filtros seleccionados.');
      return;
    }
    const rows: unknown[][] = [
      ['Fecha','Hora','Comida','Alimento','Porción','Calorías kcal','Proteína g','Carbohidratos g','Grasas g'],
      ...filteredHistory.map(m => [m.date || today(),m.time,m.type,m.name,m.portion,String(m.calories),String(m.protein || 0),String(m.carbs || 0),String(m.fat || 0)])
    ];
    downloadCsv(rows, 'caloriapp-registros-filtrados.csv');
  };
  const exportMealComparisonCsv = () => {
    if (!comparisonMealA || !comparisonMealB || comparisonMealA.id === comparisonMealB.id) {
      alert('Selecciona dos comidas diferentes antes de exportar la comparación.');
      return;
    }
    const metrics: [string, number, number, string][] = [
      ['Alimentos', comparisonMealA.items.length, comparisonMealB.items.length, ''],
      ['Energía aproximada', comparisonMealA.calories, comparisonMealB.calories, 'kcal'],
      ['Proteína', comparisonMealA.protein, comparisonMealB.protein, 'g'],
      ['Carbohidratos', comparisonMealA.carbs, comparisonMealB.carbs, 'g'],
      ['Grasas', comparisonMealA.fat, comparisonMealB.fat, 'g']
    ];
    const rows: unknown[][] = [
      ['Indicador', 'Comida A', 'Comida B', 'Diferencia (B - A)', 'Unidad'],
      ...metrics.map(([label, a, b, unit]) => [label, String(a), String(b), String(Number((b - a).toFixed(1))), unit]),
      ['Fecha y hora', comparisonMealA.date + ' ' + comparisonMealA.time, comparisonMealB.date + ' ' + comparisonMealB.time, '', '']
    ];
    downloadCsv(rows, 'caloriapp-comparacion-comidas.csv');
  };
  const exportProgressReport = () => {
    const rows: unknown[][] = [
      ['Indicador',progressMonthLabel,previousMonthLabel],
      ['Registros de alimentos',monthlyMeals.length,previousMonthlyMeals.length],
      ['Días con registros',activeMonthDays,previousActiveMonthDays],
      ['Agua registrada (ml)',monthlyWaterTotal,previousMonthlyWaterTotal],
      ['Proteína registrada (g)',Number(monthlyProteinTotal.toFixed(1)),Number(previousProteinTotal.toFixed(1))],
      ['Carbohidratos registrados (g)',Number(monthlyCarbsTotal.toFixed(1)),Number(previousCarbsTotal.toFixed(1))],
      ['Grasas registradas (g)',Number(monthlyFatTotal.toFixed(1)),Number(previousFatTotal.toFixed(1))],
      ...mealTypeSummary.map(item=>['Registros · '+item.type,item.count,previousMonthlyMeals.filter(meal=>meal.type===item.type).length]),
      [],
      ['Detalle de registros del mes seleccionado'],
      ['Fecha','Hora','Comida','Alimento','Porción','Energía aprox. kcal','Proteína g','Carbohidratos g','Grasas g'],
      ...monthlyMeals.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.time||'').localeCompare(b.time||'')).map(meal=>[meal.date,meal.time,meal.type,meal.name,meal.portion,String(meal.calories),String(meal.protein||0),String(meal.carbs||0),String(meal.fat||0)])
    ];
    downloadCsv(rows,'caloriapp-reporte-mensual.csv');
  };
  const recipeCategories = ['Todas', ...Array.from(new Set(recipes.map(recipe => recipe.category)))];
  const allergyAliases:Record<string,string[]> = {lacteos:['leche','lacteos','queso','crema','yogur','mantequilla'],gluten:['gluten','trigo','harina','cebada','centeno'],cacahuate:['cacahuate','mani'],nueces:['nuez','nueces','almendra','avellana','nuez de la india'],soya:['soya','soja'],huevo:['huevo'],pescado:['pescado','atun','salmon'],mariscos:['marisco','camaron','jaiba','ostion','almeja'],sesamo:['sesamo','ajonjoli']};
  const recipeMatchesAllergy = (recipe:Recipe, allergy:string) => {
    const term=normalizeFoodText(allergy);
    const group=Object.entries(allergyAliases).find(([key,aliases])=>key===term||aliases.includes(term));
    const candidates=group?[group[0],...group[1]]:[term];
    const text=normalizeFoodText(recipe.allergens.join(' ')+' '+recipe.ingredients.join(' ')+' '+recipe.name);
    return candidates.some(candidate=>candidate.length>1&&text.includes(candidate));
  };
  const filteredRecipes = recipes.filter(recipe => {
    const searchMatch=(recipeCategory==='Todas'||recipe.category===recipeCategory) && (recipe.name.toLowerCase().includes(recipeQuery.toLowerCase())||recipe.ingredients.some(item=>item.toLowerCase().includes(recipeQuery.toLowerCase())));
    const avoided=foodPreferences.avoidFoods.some(term=>(recipe.name+' '+recipe.ingredients.join(' ')).toLowerCase().includes(term.toLowerCase()));
    const allergyMatch=foodPreferences.allergens.some(allergy=>recipeMatchesAllergy(recipe,allergy));
    return searchMatch&&!avoided&&!allergyMatch;
  }).sort((a,b)=>{
    const score=(recipe:Recipe)=>foodPreferences.likedFoods.filter(term=>(recipe.name+' '+recipe.ingredients.join(' ')).toLowerCase().includes(term.toLowerCase())).length;
    return score(b)-score(a);
  });
  const selectedRecipe = recipes.find(recipe => recipe.id === selectedRecipeId) || null;
  const toggleRecipeFavorite = (id: string) => setFavoriteRecipes(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const addRecipeIngredientDraft = () => {
    const food = catalog.find(item => item.name === recipeFoodDraft);
    const quantity = Number(recipeQuantityDraft);
    if (!food || !Number.isFinite(quantity) || quantity <= 0) { alert('Selecciona un alimento y escribe una cantidad mayor que cero.'); return; }
    setRecipeIngredientsDraft(current => [...current, { id: `${Date.now()}-${current.length}`, name: food.name, portion: food.portion, quantity, calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat }]);
    setRecipeFoodDraft(''); setRecipeQuantityDraft('1');
  };
  const openCustomRecipeEditor = (recipe: SavedRecipe) => {
    setEditingCustomRecipeId(recipe.id);
    setRecipeNameDraft(recipe.name); setRecipeCategoryDraft(recipe.category);
    setRecipeServingsDraft(String(recipe.servings)); setRecipeTimeDraft(recipe.time);
    setRecipeStepsDraft(recipe.steps.join('\n')); setRecipeIngredientsDraft(recipe.ingredients.map(item => ({...item})));
    setRecipeFoodDraft(''); setRecipeQuantityDraft('1'); setShowRecipeBuilder(true);
  };
  const resetCustomRecipeEditor = () => {
    setEditingCustomRecipeId(null); setRecipeNameDraft(''); setRecipeCategoryDraft('Casera');
    setRecipeServingsDraft('2'); setRecipeTimeDraft(''); setRecipeStepsDraft('');
    setRecipeFoodDraft(''); setRecipeQuantityDraft('1'); setRecipeIngredientsDraft([]); setShowRecipeBuilder(false);
  };
  const saveCustomRecipe = () => {
    const name = recipeNameDraft.trim();
    const servings = Number(recipeServingsDraft);
    if (!name || recipeIngredientsDraft.length === 0) { alert('Escribe el nombre de la receta y agrega al menos un ingrediente.'); return; }
    if (!Number.isInteger(servings) || servings < 1 || servings > 50) { alert('Indica un número de porciones entre 1 y 50.'); return; }
    if (recipeIngredientsDraft.some(item => !Number.isFinite(item.quantity) || item.quantity <= 0)) { alert('Todas las cantidades deben ser mayores que cero.'); return; }
    if (customRecipes.some(recipe => recipe.id !== editingCustomRecipeId && normalizeFoodText(recipe.name) === normalizeFoodText(name))) { alert('Ya existe una receta personalizada con ese nombre.'); return; }
    const previous = customRecipes.find(recipe => recipe.id === editingCustomRecipeId);
    const item: SavedRecipe = { id: editingCustomRecipeId || `custom-${Date.now()}`, name, category: recipeCategoryDraft.trim() || 'Casera', servings, time: recipeTimeDraft.trim() || 'Sin especificar', ingredients: recipeIngredientsDraft.map(ingredient => ({...ingredient})), steps: recipeStepsDraft.split(/\r?\n/).map(step => step.trim()).filter(Boolean), createdAt: previous?.createdAt || new Date().toISOString() };
    if (editingCustomRecipeId) setCustomRecipes(current => current.map(recipe => recipe.id === editingCustomRecipeId ? item : recipe));
    else setCustomRecipes(current => [item, ...current]);
    resetCustomRecipeEditor();
  };
  const removeCustomRecipe = (id: string) => { if (confirm('¿Eliminar esta receta personalizada?')) setCustomRecipes(current => current.filter(recipe => recipe.id !== id)); };
  const addSavedRecipeToShopping = (recipe: SavedRecipe) => {
    setShoppingItems(current => {
      const known = new Set(current.map(item => item.name.trim().toLocaleLowerCase('es-MX')));
      const additions = recipe.ingredients.map((ingredient,index) => ({id:Date.now()+index,name:`${ingredient.quantity} × ${ingredient.portion} de ${ingredient.name}`,checked:false,source:recipe.name})).filter(item => !known.has(item.name.trim().toLocaleLowerCase('es-MX')));
      return [...current,...additions];
    });
    setActiveTab('Compras');
  };
  const addShoppingItem = (rawName: string, source?: string) => {
    const name = rawName.trim();
    if (!name) return;
    setShoppingItems(current => current.some(item => item.name.trim().toLocaleLowerCase('es-MX') === name.toLocaleLowerCase('es-MX')) ? current : [...current, { id: Date.now() + Math.floor(Math.random()*1000), name, checked: false, source }]);
  };
  const addShoppingItemsBulk = () => {
    const names=shoppingBulkInput.split(/\r?\n/).map(name=>name.trim()).filter(Boolean);
    if(names.length===0)return;
    setShoppingItems(current=>{
      const known=new Set(current.map(item=>normalizeFoodText(item.name)));
      const additions=names.filter(name=>{
        const key=normalizeFoodText(name);
        if(known.has(key))return false;
        known.add(key);
        return true;
      }).map((name,index)=>({id:Date.now()+index+Math.floor(Math.random()*1000),name,checked:false}));
      return [...current,...additions];
    });
    setShoppingBulkInput('');
  };
  const addRecipeIngredients = (recipe: Recipe) => {
    setShoppingItems(current => {
      const known = new Set(current.map(item => item.name.trim().toLocaleLowerCase('es-MX')));
      const additions = recipe.ingredients.filter(name => !known.has(name.trim().toLocaleLowerCase('es-MX'))).map((name,index)=>({id:Date.now()+index,name,checked:false,source:recipe.name}));
      return [...current,...additions];
    });
    setActiveTab('Compras');
  };
  const toggleShoppingItem = (id:number) => setShoppingItems(current=>current.map(item=>item.id===id?{...item,checked:!item.checked}:item));
  const saveShoppingItemName = (id:number) => {
    const name=shoppingEditDraft.trim();
    if(!name){alert('Escribe un nombre para el producto.');return;}
    const duplicate=shoppingItems.some(item=>item.id!==id&&normalizeFoodText(item.name)===normalizeFoodText(name));
    if(duplicate){alert('Ya existe un producto con ese nombre en la lista.');return;}
    setShoppingItems(current=>current.map(item=>item.id===id?{...item,name}:item));
    setEditingShoppingItemId(null);
    setShoppingEditDraft('');
  };
  const cancelShoppingItemEdit = () => {setEditingShoppingItemId(null);setShoppingEditDraft('');};
  const updatePlanEntry = (date:string, slot:string, recipeId:string) => {
    setMealPlanEntries(current => {
      const withoutSlot = current.filter(entry => !(entry.date === date && entry.slot === slot));
      return recipeId ? [...withoutSlot,{id:Date.now()+Math.floor(Math.random()*1000),date,slot,recipeId,completed:false}] : withoutSlot;
    });
  };
  const togglePlanEntryCompleted = (id:number) => setMealPlanEntries(current=>current.map(entry=>entry.id===id?{...entry,completed:!entry.completed}:entry));
  const planWeekDays = useMemo(() => {
    const [year,month,day] = planWeekStart.split('-').map(Number);
    return Array.from({length:7},(_,index)=>{
      const date=new Date(year,month-1,day+index);
      const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
      return {key,date,label:date.toLocaleDateString('es-MX',{weekday:'short',day:'numeric',month:'short'})};
    });
  },[planWeekStart]);
  const shiftPlanWeek = (offset:number) => {
    const [year,month,day]=planWeekStart.split('-').map(Number);
    const date=new Date(year,month-1,day+offset*7);
    setPlanWeekStart([date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-'));
  };
  const clearPlanWeek = () => {
    const targetDates=new Set(planWeekDays.map(day=>day.key));
    const count=mealPlanEntries.filter(entry=>targetDates.has(entry.date)).length;
    if(!count)return;
    if(!confirm(`¿Quitar las ${count} comidas planeadas de la semana visible? Las demás semanas, las plantillas y los registros de alimentos se conservarán.`))return;
    setMealPlanEntries(current=>current.filter(entry=>!targetDates.has(entry.date)));
  };
  const copyPreviousWeekMenu = () => {
    const [year,month,day]=planWeekStart.split('-').map(Number);
    const targetStart=new Date(year,month-1,day);
    const previousDates=Array.from({length:7},(_,index)=>{
      const date=new Date(targetStart.getFullYear(),targetStart.getMonth(),targetStart.getDate()-7+index);
      return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
    });
    const targetDates=new Set(planWeekDays.map(item=>item.key));
    const sourceEntries=mealPlanEntries.filter(entry=>previousDates.includes(entry.date));
    if(sourceEntries.length===0){alert('La semana anterior no tiene comidas planificadas para copiar.');return;}
    if(mealPlanEntries.some(entry=>targetDates.has(entry.date))&&!confirm('Copiar el menú reemplazará los espacios de la semana actual y conservará las demás semanas. ¿Continuar?'))return;
    const dateMap=new Map(previousDates.map((date,index)=>[date,planWeekDays[index].key]));
    setMealPlanEntries(current=>[
      ...current.filter(entry=>!targetDates.has(entry.date)),
      ...sourceEntries.map((entry,index)=>({...entry,id:Date.now()+index,date:dateMap.get(entry.date)||entry.date,completed:false}))
    ]);
  };
  const saveMealPlanTemplate = () => {
    const entries=mealPlanEntries.filter(entry=>planWeekDays.some(day=>day.key===entry.date));
    if(entries.length===0){alert('Agrega recetas al menú de esta semana antes de guardarlo como plantilla.');return;}
    const name=mealPlanTemplateName.trim();
    if(!name){alert('Escribe un nombre para la plantilla.');return;}
    if(name.length>50){alert('El nombre puede tener hasta 50 caracteres.');return;}
    if(mealPlanTemplates.some(template=>normalizeFoodText(template.name)===normalizeFoodText(name))){alert('Ya existe una plantilla con ese nombre.');return;}
    const dateIndexes=new Map(planWeekDays.map((day,index)=>[day.key,index]));
    const template:MealPlanTemplate={id:`template-${Date.now()}`,name,entries:entries.map(entry=>({day:dateIndexes.get(entry.date)??0,slot:entry.slot,recipeId:entry.recipeId,note:entry.note})),createdAt:new Date().toISOString()};
    setMealPlanTemplates(current=>[template,...current].slice(0,100));setMealPlanTemplateName('');
    alert('Plantilla guardada en este dispositivo.');
  };
  const applyMealPlanTemplate = (template:MealPlanTemplate) => {
    const targetDates=new Set(planWeekDays.map(day=>day.key));
    if(mealPlanEntries.some(entry=>targetDates.has(entry.date))&&!confirm('Aplicar esta plantilla reemplazará las comidas planeadas de la semana visible. Las demás semanas se conservarán. ¿Continuar?'))return;
    setMealPlanEntries(current=>[...current.filter(entry=>!targetDates.has(entry.date)),...template.entries.map((entry,index)=>({id:Date.now()+index,date:planWeekDays[Math.max(0,Math.min(6,entry.day))].key,slot:entry.slot,recipeId:entry.recipeId,completed:false,note:entry.note}))]);
  };
  const deleteMealPlanTemplate = (id:string) => {if(!confirm('¿Eliminar esta plantilla guardada? No se modificarán los menús ya planeados.'))return;setMealPlanTemplates(current=>current.filter(template=>template.id!==id));};
  const sendAssistantMessage = async (rawText:string) => {
    const message=rawText.trim();
    if(!message || assistantLoading) return;
    if(message.length>1200){setAssistantError('Escribe un mensaje de hasta 1,200 caracteres.');return;}
    const userMessage:AssistantMessage={id:Date.now(),role:'user',content:message};
    const recent=[...assistantMessages,userMessage].slice(-12);
    const conversation=[...assistantMessages.filter((item,index)=>!(index===0&&item.role==='assistant'))];
    while(conversation[conversation.length-1]?.role==='user') conversation.pop();
    conversation.push(userMessage);
    const boundedConversation=conversation.slice(-12);
    setAssistantMessages(recent);
    setAssistantInput('');
    setAssistantError('');
    setAssistantLoading(true);
    try{
      const response=await fetch('/api/nutrition-assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:boundedConversation.map(item=>({role:item.role,content:item.content}))})});
      const data=await response.json();
      if(!response.ok) throw new Error(typeof data.error==='string'?data.error:'No se pudo obtener una respuesta.');
      if(typeof data.reply!=='string'||!data.reply.trim()) throw new Error('El asistente devolvió una respuesta vacía.');
      setAssistantMessages(current=>[...current,{id:Date.now()+1,role:'assistant' as const,content:data.reply}].slice(-24));
    }catch(error){
      setAssistantError(error instanceof Error?error.message:'Ocurrió un error al consultar al asistente.');
    }finally{setAssistantLoading(false);}
  };
  const exportMealPlanWeek = () => {
    const slots=['Desayuno','Comida','Cena','Colación'];
    const entries=mealPlanEntries.filter(entry=>planWeekDays.some(day=>day.key===entry.date)).sort((a,b)=>a.date.localeCompare(b.date)||slots.indexOf(a.slot)-slots.indexOf(b.slot));
    const rows=entries.map(entry=>[entry.date,entry.slot,recipes.find(recipe=>recipe.id===entry.recipeId)?.name||customRecipes.find(recipe=>recipe.id===entry.recipeId)?.name||'Receta no disponible',entry.completed?'Preparada':'Planeada',entry.note||'']);
    downloadCsv([['Fecha','Momento','Receta','Estado','Nota'],...rows],`menu-semanal-${planWeekStart}.csv`);
  };
  const addWeekIngredientsToShopping = () => {
    const weekEntries=mealPlanEntries.filter(entry=>planWeekDays.some(day=>day.key===entry.date));
    const ids=new Set(weekEntries.map(entry=>entry.recipeId));
    const builtInIngredients=recipes.filter(recipe=>ids.has(recipe.id)).flatMap(recipe=>recipe.ingredients);
    const customIngredients=customRecipes.filter(recipe=>ids.has(recipe.id)).flatMap(recipe=>recipe.ingredients);
    const combinedCustom=new Map<string,{name:string;portion:string;quantity:number}>();
    customIngredients.forEach(ingredient=>{
      const key=`${normalizeFoodText(ingredient.name)}|${normalizeFoodText(ingredient.portion)}`;
      const current=combinedCustom.get(key);
      if(current) current.quantity+=ingredient.quantity;
      else combinedCustom.set(key,{name:ingredient.name,portion:ingredient.portion,quantity:ingredient.quantity});
    });
    const names=[...builtInIngredients,...Array.from(combinedCustom.values(),item=>`${Number(item.quantity.toFixed(2))} × ${item.portion} de ${item.name}`)];
    const uniqueNames=Array.from(new Map(names.map(name=>[normalizeFoodText(name),name])).values());
    if(uniqueNames.length===0){alert('El menú de esta semana no contiene ingredientes.');return;}
    setShoppingItems(current=>{
      const known=new Set(current.map(item=>normalizeFoodText(item.name)));
      const additions=uniqueNames.filter(name=>!known.has(normalizeFoodText(name))).map((name,index)=>({id:Date.now()+index,name,checked:false,source:'Menú semanal'}));
      return [...current,...additions];
    });
    setActiveTab('Compras');
  };

  const exportShoppingList = () => {
    downloadCsv([['Producto','Estado','Origen'],...shoppingItems.map(item=>[item.name,item.checked?'Marcado':'Pendiente',item.source||''])],`lista-compras-${today()}.csv`);
  };
  const saveShoppingArchiveName = (id:number) => {
    const name=shoppingArchiveNameDraft.trim();
    if(!name){alert('Escribe un nombre para la lista guardada.');return;}
    if(shoppingArchives.some(archive=>archive.id!==id&&normalizeFoodText(archive.name)===normalizeFoodText(name))){alert('Ya existe una lista guardada con ese nombre.');return;}
    setShoppingArchives(current=>current.map(archive=>archive.id===id?{...archive,name}:archive));
    setEditingShoppingArchiveId(null);
    setShoppingArchiveNameDraft('');
  };
  const cancelShoppingArchiveRename = () => {setEditingShoppingArchiveId(null);setShoppingArchiveNameDraft('');};

  const deleteShoppingArchive = (archive:ShoppingListArchive) => {
    if(!confirm(`¿Eliminar la lista guardada "${archive.name}"? Sus productos guardados no se podrán recuperar.`)) return;
    setShoppingArchives(current=>current.filter(item=>item.id!==archive.id));
  };
  const saveShoppingArchive = () => {
    if (!shoppingItems.length) { alert('Agrega algunos productos antes de guardar la lista.'); return; }
    const name=shoppingListName.trim() || 'Lista de compras';
    setShoppingArchives(current=>[{id:Date.now(),name,date:new Date().toISOString(),items:shoppingItems.map(item=>({...item}))},...current].slice(0,20));
    alert('Lista guardada en el historial de este dispositivo.');
  };
  const loadShoppingArchive = (archive:ShoppingListArchive) => {
    if (!confirm('Cargar esta lista reemplazará los productos de tu lista actual. ¿Continuar?')) return;
    setShoppingItems(archive.items.map(item=>({...item,id:Date.now()+Math.floor(Math.random()*100000)})));
    setShoppingListName(archive.name);
  };
  const mergeShoppingArchive = (archive:ShoppingListArchive) => {
    setShoppingItems(current=>{
      const known=new Set(current.map(item=>normalizeFoodText(item.name)));
      const additions=archive.items.filter(item=>{
        const key=normalizeFoodText(item.name);
        if(known.has(key)) return false;
        known.add(key);
        return true;
      }).map((item,index)=>({...item,id:Date.now()+index+Math.floor(Math.random()*100000),checked:false}));
      return [...current,...additions];
    });
    alert('La lista guardada se combinó con la actual. Los productos duplicados se omitieron.');
  };

  const requestCloudAccess = async () => {
    if(!supabase){setCloudStatus('Primero configura las variables de Supabase en el despliegue.');return;}
    const email=cloudEmail.trim().toLowerCase();
    if(!/^\S+@\S+\.\S+$/.test(email)){setCloudStatus('Escribe un correo electrónico válido.');return;}
    setCloudBusy(true);setCloudStatus('');
    try {
      const {error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:window.location.origin}});
      if(error) throw error;
      setCloudStatus('Te enviamos un enlace de acceso. Abre el correo en este mismo dispositivo o navegador para iniciar sesión.');
    } catch(error) {
      setCloudStatus(error instanceof Error ? error.message : 'No se pudo enviar el enlace. Inténtalo de nuevo.');
    } finally {setCloudBusy(false);}
  };
  const signOutCloud = async () => {
    if(!supabase)return;
    setCloudBusy(true);
    const {error}=await supabase.auth.signOut();
    setCloudBusy(false);
    setCloudStatus(error?'No se pudo cerrar la sesión. Inténtalo otra vez.':'Sesión cerrada. Tus datos locales permanecen en este dispositivo.');
  };
  const refreshCloudMetadata = async () => {
    if(!supabase||!cloudUser)return;
    setCloudBusy(true);setCloudStatus('');
    try {
      const {data,error}=await supabase.from('user_app_data').select('updated_at').eq('user_id',cloudUser.id).maybeSingle();
      if(error)throw error;
      const timestamp=data?.updated_at||'';
      setCloudRemoteUpdatedAt(timestamp);
      setCloudUpdatedAt(timestamp);
      setCloudStatus(timestamp?'Se encontró una copia en la nube. Revisa su fecha antes de restaurarla o reemplazarla.':'Todavía no existe una copia en la nube para esta cuenta.');
    } catch(error) {
      setCloudStatus(error instanceof Error ? error.message : 'No se pudo consultar la fecha de la copia.');
    } finally {setCloudBusy(false);}
  };
  const uploadCloudBackup = async () => {
    if(!supabase||!cloudUser)return;
    setCloudBusy(true);setCloudStatus('');
    try {
      const {data:remote,error:lookupError}=await supabase.from('user_app_data').select('updated_at').eq('user_id',cloudUser.id).maybeSingle();
      if(lookupError)throw lookupError;
      const remoteTimestamp=remote?.updated_at||'';
      setCloudRemoteUpdatedAt(remoteTimestamp);
      if(remoteTimestamp&&cloudUpdatedAt&&remoteTimestamp!==cloudUpdatedAt) {
        const remoteDate=new Date(remoteTimestamp).toLocaleString('es-MX');
        if(!confirm('La copia en la nube cambió desde la última consulta ('+remoteDate+'). Si continúas, la reemplazarás con los datos de este dispositivo. ¿Deseas sobrescribirla?'))return;
      } else if(remoteTimestamp&&!cloudUpdatedAt) {
        const remoteDate=new Date(remoteTimestamp).toLocaleString('es-MX');
        if(!confirm('Ya existe una copia en la nube, guardada el '+remoteDate+'. Aún no has comparado esta copia con la de este dispositivo. Si continúas, la reemplazarás. ¿Deseas hacerlo?'))return;
      }
      if(!confirm('Guardar reemplazará la copia anterior de esta cuenta. Los datos locales no se modificarán. ¿Continuar?'))return;
      const payload={app:'CaloriApp',version:8,exportedAt:new Date().toISOString(),meals,favorites,customFoods,photoHistory,waterEntries,favoriteRecipes,shoppingItems,shoppingArchives,mealPlanEntries,foodPreferences,reminders};
      const payloadSize=new Blob([JSON.stringify(payload)]).size;
      if(payloadSize>10*1024*1024) throw new Error('El respaldo supera el límite de 10 MB. Descarga un respaldo JSON y conserva una copia antes de continuar.');
      const savedAt=new Date().toISOString();
      const {error}=await supabase.from('user_app_data').upsert({user_id:cloudUser.id,payload,updated_at:savedAt},{onConflict:'user_id'});
      if(error)throw error;
      setCloudUpdatedAt(savedAt);
      setCloudRemoteUpdatedAt(savedAt);
      setCloudStatus('Respaldo guardado. La fecha de la copia en la nube quedó actualizada.');
      addActivityNotice('success','Respaldo en la nube guardado','La copia de esta cuenta se actualizó correctamente.');
    } catch(error) {
      const message=error instanceof Error ? error.message : 'No se pudo guardar el respaldo. Revisa la tabla y las políticas de Supabase.';
      setCloudStatus(message);
      addActivityNotice('error','Error al guardar en la nube',message);
    } finally {setCloudBusy(false);}
  };
  const restoreCloudBackup = async () => {
    if(!supabase||!cloudUser)return;
    setCloudBusy(true);setCloudStatus('');
    try {
      const {data,error}=await supabase.from('user_app_data').select('payload,updated_at').eq('user_id',cloudUser.id).maybeSingle();
      if(error)throw error;
      if(!data?.payload){setCloudStatus('Esta cuenta todavía no tiene un respaldo en la nube.');return;}
      const remoteJson=JSON.stringify(data.payload);
      if(new Blob([remoteJson]).size>10*1024*1024) throw new Error('La copia de la nube supera el límite de restauración de 10 MB. No se modificó la información local.');
      if(!confirm('Antes de restaurar, CaloriApp descargará una copia de seguridad de los datos actuales de este dispositivo. Después podrás confirmar si deseas reemplazarlos por la copia de la nube. ¿Continuar?'))return;
      exportBackup();
      const restored=await importBackup(new File([remoteJson],'caloriapp-respaldo-nube.json',{type:'application/json'}));
      if(restored){setCloudUpdatedAt(data.updated_at);setCloudRemoteUpdatedAt(data.updated_at);setCloudStatus('Respaldo de la nube restaurado en este dispositivo.');addActivityNotice('success','Respaldo de la nube restaurado','La copia se importó en este dispositivo.');}
      else setCloudStatus('No se restauró la copia. Revisa la confirmación o el formato de los datos.');
    } catch(error) {
      const message=error instanceof Error ? error.message : 'No se pudo recuperar el respaldo.';
      setCloudStatus(message);
      addActivityNotice('error','Error al restaurar desde la nube',message);
    } finally {setCloudBusy(false);}
  };
  const addActivityNotice = (type: ActivityNotice['type'], title: string, message: string) => {
    setActivityNotices(current=>[{id:Date.now()+Math.floor(Math.random()*1000),type,title,message:message.slice(0,240),date:new Date().toISOString(),read:false},...current].slice(0,100));
  };
  const markAllNoticesRead = () => setActivityNotices(current=>current.map(item=>({...item,read:true})));
  const addReminder = () => {
    const label=reminderLabel.trim();
    if(!label||label.length>60||!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)){alert('Escribe un nombre de hasta 60 caracteres y una hora válida.');return;}
    if(reminders.length>=20){alert('Puedes guardar hasta 20 recordatorios.');return;}
    if(reminders.some(item=>item.time===reminderTime&&item.label.toLowerCase()===label.toLowerCase())){alert('Ese recordatorio ya existe.');return;}
    setReminders(current=>[...current,{id:Date.now(),label,time:reminderTime,enabled:true}]);
  };
  const requestNotificationPermission = async () => {
    if(!('Notification' in window)){setNotificationPermission('unsupported');return;}
    try { const permission=await Notification.requestPermission();setNotificationPermission(permission);addActivityNotice(permission==='granted'?'success':'warning','Permiso de notificaciones',permission==='granted'?'El navegador permitirá mostrar avisos.':'El navegador no concedió permiso para mostrar avisos.'); }
    catch { setNotificationPermission('denied');addActivityNotice('error','No se pudo activar las notificaciones','Revisa los permisos del navegador.'); }
  };
  const favoriteFoods = [...catalog, ...customFoods].filter((food, index, all) =>
    favorites.includes(food.name) && all.findIndex(item => item.name.toLowerCase() === food.name.toLowerCase()) === index
  );
  const nav = [['Inicio',Home],['Alimentos',Utensils],['Recetas',BookOpen],['Compras',ShoppingBasket],['Menú semanal',CalendarDays],['Configuración',Settings],['Preferencias',Heart],['Asistente',MessageCircle],['Escáner',Barcode],['Agua',Droplets],['Calendario',CalendarDays],['Progreso',ChartNoAxesColumn],['Fotos',Camera],['Favoritos',Heart],['Notificaciones',BellRing],['Recordatorios',Bell],['Nube',Cloud],['Diagnóstico',Activity]] as const;
  const settingsPage = <section className="panel page-panel app-settings-page"><div className="recipes-heading"><div className="recipes-heading-icon settings-heading-icon"><Settings size={23}/></div><div><h3>Configuración general</h3><p>Personaliza la apariencia y administra las herramientas de CaloriApp en este dispositivo.</p></div></div><section className="settings-section install-settings"><div className="settings-section-title"><h4>Instalar CaloriApp</h4><p>Agrega la aplicación a tu dispositivo para abrirla desde tu pantalla de inicio o escritorio.</p></div><div className="install-card"><div className="install-card-copy"><b>{installed?'Aplicación instalada':installPrompt?'Instalación disponible':'Instalación desde el navegador'}</b><small>{installed?'Ya puedes abrir CaloriApp desde el acceso instalado.':installPrompt?'Tu navegador permite iniciar la instalación automática.':'Si no aparece la instalación automática, utiliza el menú del navegador.'}</small></div><button type="button" className="primary-btn" onClick={install} disabled={installed}>{installed?'Instalada':installPrompt?'Instalar ahora':'Ver instrucciones'}</button></div>{installMessage&&<p className="install-feedback" role="status" aria-live="polite">{installMessage}</p>}<div className="install-help"><p><b>Android · Chrome o Edge:</b> abre el menú ⋮ y selecciona “Instalar aplicación” o “Agregar a pantalla de inicio”.</p><p><b>iPhone o iPad · Safari:</b> toca Compartir y elige “Agregar a pantalla de inicio”.</p><p><b>Windows · Edge o Chrome:</b> abre el menú del navegador y busca “Instalar CaloriApp” o “Instalar esta aplicación”.</p><small>La opción puede variar según el navegador. Para instalar desde internet, el sitio debe estar publicado con HTTPS. En iPhone, utiliza Safari para agregarla a la pantalla de inicio.</small></div></section><section className="settings-section"><div className="settings-section-title"><h4>Apariencia</h4><p>Estos ajustes solo cambian cómo se muestra la aplicación.</p></div><div className="settings-setting"><div><b>Color de la aplicación</b><small>Elige el tono principal de los botones y elementos destacados.</small></div><div className="accent-options" role="group" aria-label="Color de la aplicación">{([{id:'sage',label:'Verde',color:'#628e45'},{id:'ocean',label:'Azul',color:'#3f7f91'},{id:'violet',label:'Violeta',color:'#7864a8'},{id:'amber',label:'Ámbar',color:'#b88642'}] as const).map(option=><button type="button" key={option.id} className={'accent-choice'+(appSettings.accent===option.id?' selected':'')} onClick={()=>setAppSettings(s=>({...s,accent:option.id}))} aria-pressed={appSettings.accent===option.id} aria-label={'Usar color '+option.label} title={option.label}><span style={{background:option.color}}/><small>{option.label}</small></button>)}</div></div><label className="settings-toggle"><span><b>Vista compacta</b><small>Reduce espacios para mostrar más información en pantalla.</small></span><input type="checkbox" checked={appSettings.compact} onChange={e=>setAppSettings(s=>({...s,compact:e.target.checked}))}/></label><label className="settings-toggle"><span><b>Mayor contraste</b><small>Refuerza los bordes y el contraste del texto.</small></span><input type="checkbox" checked={appSettings.highContrast} onChange={e=>setAppSettings(s=>({...s,highContrast:e.target.checked}))}/></label><label className="settings-toggle"><span><b>Reducir animaciones</b><small>Disminuye movimientos y transiciones de la interfaz.</small></span><input type="checkbox" checked={appSettings.reduceMotion} onChange={e=>setAppSettings(s=>({...s,reduceMotion:e.target.checked}))}/></label><button className="text-action settings-reset" onClick={()=>setAppSettings({accent:'sage',compact:false,highContrast:false,reduceMotion:false})}>Restablecer apariencia</button></section><section className="settings-section"><div className="settings-section-title"><h4>Accesos rápidos</h4><p>Abre directamente las funciones de administración.</p></div><div className="settings-shortcuts"><button onClick={()=>setActiveTab('Preferencias')}><Heart size={18}/><span><b>Preferencias alimentarias</b><small>Gustos, ingredientes a evitar y alergias indicadas</small></span><ChevronRight size={17}/></button><button onClick={()=>setActiveTab('Recordatorios')}><Bell size={18}/><span><b>Recordatorios</b><small>Configura avisos dentro de la aplicación</small></span><ChevronRight size={17}/></button><button onClick={()=>setActiveTab('Notificaciones')}><BellRing size={18}/><span><b>Centro de actividad</b><small>Consulta y administra avisos recientes</small></span><ChevronRight size={17}/></button><button onClick={()=>setActiveTab('Nube')}><Cloud size={18}/><span><b>Respaldo en la nube</b><small>Consulta la configuración opcional de Supabase</small></span><ChevronRight size={17}/></button></div></section><section className="settings-section"><div className="settings-section-title"><h4>Datos y privacidad</h4><p>Administra tus archivos y la información guardada en este navegador.</p></div><div className="settings-data-actions"><button className="outline-btn" onClick={exportCsv}><FileDown size={16}/> Exportar registros CSV</button><button className="outline-btn" onClick={exportBackup}><Download size={16}/> Descargar respaldo JSON</button><label className="outline-btn backup-import">Restaurar respaldo JSON<input type="file" accept="application/json,.json" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void importBackup(file)}}/></label><button className="outline-btn danger-btn" onClick={()=>setActiveTab('Datos')}>Administrar datos y alimentos</button></div><div className="settings-privacy-note"><b>Privacidad local</b><p>La apariencia se guarda en este navegador y no se incluye en respaldos ni se sincroniza con Supabase. Los datos de comidas y preferencias siguen sujetos a los controles de respaldo existentes. Los archivos JSON pueden contener información personal: consérvalos en un lugar privado.</p></div></section></section>;
  const cloudPage = <section className="panel page-panel cloud-page"><div className="recipes-heading"><div className="recipes-heading-icon cloud-heading-icon"><Cloud size={23}/></div><div><h3>Respaldo y sincronización</h3><p>Conserva una copia privada y llévala a otro dispositivo cuando lo necesites.</p></div></div>{!isSupabaseConfigured?<><div className="cloud-notice"><b>Falta conectar Supabase</b><p>La función está preparada, pero todavía necesita la URL y la clave pública de tu proyecto. No afecta el guardado local ni los respaldos JSON.</p></div><ol className="cloud-setup-steps"><li>Crea o selecciona un proyecto de Supabase.</li><li>Ejecuta el archivo <code>supabase/migrations/202612020001_cloud_sync.sql</code> en SQL Editor.</li><li>En Vercel, configura <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, y vuelve a desplegar.</li><li>En Authentication → URL Configuration, agrega la dirección publicada de CaloriApp como Site URL y Redirect URL.</li></ol><p className="cloud-small-note">La clave Publishable/anon es pública y está protegida por RLS. Nunca coloques una clave service_role en el navegador ni en variables VITE_.</p></>:!cloudUser?<><div className="cloud-notice"><b>Acceso por enlace de correo</b><p>Es opcional. Escribe tu correo para recibir un enlace de acceso; CaloriApp no guarda ni solicita una contraseña.</p></div><div className="cloud-login"><label>Correo electrónico<input type="email" autoComplete="email" value={cloudEmail} onChange={e=>setCloudEmail(e.target.value)} placeholder="tu-correo@ejemplo.com"/></label><button className="primary-btn" onClick={requestCloudAccess} disabled={cloudBusy||!cloudEmail.trim()} aria-busy={cloudBusy}>{cloudBusy?'Enviando…':'Enviar enlace de acceso'}</button></div></>:<><div className="cloud-account"><div><b>Cuenta conectada</b><small>{cloudUser.email||'Correo verificado'}</small></div><button className="outline-btn" onClick={signOutCloud} disabled={cloudBusy}><LogOut size={15}/> Cerrar sesión</button></div><div className="cloud-actions"><article><CloudUpload size={21}/><b>Guardar en la nube</b><p>Sube una copia de los datos actuales (máximo 10 MB). Antes de reemplazarla, CaloriApp comprueba si la copia remota cambió.</p><button className="primary-btn" onClick={uploadCloudBackup} disabled={cloudBusy} aria-busy={cloudBusy}>{cloudBusy?'Procesando…':'Guardar respaldo'}</button></article><article><CloudDownload size={21}/><b>Restaurar desde la nube</b><p>Descarga la última copia de esta cuenta. Antes de reemplazar datos locales, CaloriApp descargará automáticamente un respaldo de este dispositivo y pedirá confirmación.</p><button className="outline-btn" onClick={restoreCloudBackup} disabled={cloudBusy} aria-busy={cloudBusy}>{cloudBusy?'Procesando…':'Buscar y restaurar copia'}</button></article></div><div className="cloud-metadata"><div><b>Fecha de la copia remota</b><small>{cloudRemoteUpdatedAt?new Date(cloudRemoteUpdatedAt).toLocaleString('es-MX'):'Aún no consultada'}</small></div><button className="outline-btn" onClick={refreshCloudMetadata} disabled={cloudBusy} aria-busy={cloudBusy}>{cloudBusy?'Consultando…':'Consultar copia'}</button></div>{cloudUpdatedAt&&<p className="cloud-small-note">Última fecha confirmada en este dispositivo: {new Date(cloudUpdatedAt).toLocaleString('es-MX')}</p>}</>}{cloudStatus&&<div className="cloud-status" role="status">{cloudStatus}</div>}<div className="cloud-privacy"><b>Privacidad y seguridad</b><p>La sincronización es manual: nada se sube sin pulsar Guardar respaldo. Se guarda un archivo de datos por cuenta, incluyendo registros, favoritos, historial de fotos (solo resultados, no imágenes), agua, listas, preferencias y recordatorios. Las políticas RLS de Supabase limitan cada fila a su propietario. La información se almacena en un servicio externo; úsalo solo si estás de acuerdo y con ayuda de una persona adulta de confianza. Conserva también una copia JSON propia.</p></div></section>;
  const diagnosticsPage = <section className="panel page-panel diagnostics-page"><div className="recipes-heading"><div className="recipes-heading-icon diagnostics-heading-icon"><Activity size={23}/></div><div><h3>Diagnóstico de CaloriApp</h3><p>Revisa el estado del navegador, el almacenamiento, la instalación y la conexión con Supabase.</p></div></div><div className="diagnostics-toolbar"><button className="primary-btn" onClick={runDiagnostics} disabled={diagnosticsBusy} aria-busy={diagnosticsBusy}>{diagnosticsBusy?'Comprobando…':'Ejecutar diagnóstico'}</button><button className="outline-btn" onClick={exportBackup}><Download size={15}/> Descargar respaldo actual</button></div>{diagnosticsAt&&<p className="diagnostics-time">Última comprobación: {diagnosticsAt}</p>}{diagnostics.length===0?<div className="empty"><Activity size={25}/><p>Ejecuta una comprobación para conocer el estado de CaloriApp. La prueba de almacenamiento utiliza una clave temporal y no modifica tus registros.</p></div>:<div className="diagnostics-list">{diagnostics.map(item=><article className={'diagnostic-item diagnostic-'+item.status} key={item.label}><span className="diagnostic-indicator">{item.status==='ok'?'✓':item.status==='warning'?'!':'×'}</span><div><b>{item.label}</b><p>{item.detail}</p></div><small>{item.status==='ok'?'Correcto':item.status==='warning'?'Aviso':'Revisar'}</small></article>)}</div>}<div className="diagnostics-note"><b>Importante</b><p>Este panel realiza comprobaciones básicas, no una auditoría completa. Una consulta correcta a Supabase no confirma que la restauración o sincronización entre dispositivos funcione; esas operaciones deben probarse por separado. No se envían tus registros de comida durante el diagnóstico.</p></div></section>;
  const unreadNoticeCount = activityNotices.filter(item=>!item.read).length;
  const activityPage = activeTab==='Notificaciones' ? <section className="panel page-panel activity-page"><div className="recipes-heading"><div className="recipes-heading-icon activity-heading-icon"><BellRing size={23}/></div><div><h3>Centro de notificaciones</h3><p>Consulta los avisos y movimientos recientes de CaloriApp en este dispositivo.</p></div></div><div className="activity-toolbar"><div><b>{unreadNoticeCount} sin leer</b><small>{activityNotices.length} de 100 avisos guardados</small></div><div><button className="outline-btn" onClick={markAllNoticesRead} disabled={unreadNoticeCount===0}>Marcar todo como leído</button><button className="text-action" onClick={()=>{if(confirm('¿Borrar todo el historial de notificaciones de este dispositivo?'))setActivityNotices([])}} disabled={activityNotices.length===0}>Borrar historial</button></div></div>{activityNotices.length===0?<div className="empty"><BellRing size={25}/><p>Aún no hay notificaciones. Aquí aparecerán los recordatorios enviados y los eventos de respaldo y sincronización.</p></div>:<div className="activity-list">{activityNotices.map(item=><article className={'activity-item activity-'+item.type+(item.read?' activity-read':'')} key={item.id}><div className="activity-indicator">{item.type==='success'?<CloudUpload size={18}/>:item.type==='warning'?<Bell size={18}/>:item.type==='error'?<CircleHelp size={18}/>:<BellRing size={18}/>}</div><div className="activity-content"><div className="activity-title-row"><b>{item.title}</b><time>{new Date(item.date).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})}</time></div><p>{item.message}</p><small>{item.read?'Leída':'Nueva'}</small></div><div className="activity-actions">{!item.read&&<button className="archive-delete" aria-label="Marcar notificación como leída" title="Marcar como leída" onClick={()=>setActivityNotices(current=>current.map(notice=>notice.id===item.id?{...notice,read:true}:notice))}>✓</button>}<button className="archive-delete" aria-label="Eliminar notificación" title="Eliminar notificación" onClick={()=>setActivityNotices(current=>current.filter(notice=>notice.id!==item.id))}><Trash2 size={15}/></button></div></article>)}</div>}<div className="activity-note"><b>Privacidad</b><p>El historial se guarda localmente en este navegador, conserva hasta 100 avisos y no se sincroniza con la nube ni se incluye en los respaldos JSON. No sustituye las notificaciones push: los avisos programados dependen de que el navegador ejecute CaloriApp.</p></div></section> : null;
  const remindersPage = activeTab==='Recordatorios' ? <section className="panel page-panel reminders-page"><div className="recipes-heading"><div className="recipes-heading-icon reminders-heading-icon"><BellRing size={23}/></div><div><h3>Recordatorios</h3><p>Configura avisos sencillos para tus actividades en CaloriApp.</p></div></div><div className="reminder-permission"><div><b>Notificaciones del navegador</b><small>{notificationPermission==='granted'?'Permiso concedido':notificationPermission==='denied'?'Permiso bloqueado en el navegador':notificationPermission==='unsupported'?'Este navegador no admite notificaciones':'Aún no has concedido permiso'}</small></div><button className="outline-btn" onClick={requestNotificationPermission} disabled={notificationPermission==='granted'||notificationPermission==='unsupported'}>{notificationPermission==='granted'?'Activadas':'Permitir notificaciones'}</button></div><div className="reminder-form"><label>¿Qué quieres recordar?<input maxLength={60} value={reminderLabel} onChange={e=>setReminderLabel(e.target.value)} placeholder="Ej. Revisar mi menú"/></label><label>Hora<input type="time" value={reminderTime} onChange={e=>setReminderTime(e.target.value)}/></label><button className="primary-btn" onClick={addReminder} disabled={reminders.length>=20}><Plus size={16}/> Agregar aviso</button></div><div className="reminder-presets"><span>Ideas:</span>{['Registrar una comida','Pausa para tomar agua','Revisar menú semanal'].map(label=><button key={label} onClick={()=>setReminderLabel(label)}>{label}</button>)}</div><div className="reminder-list-heading"><h4>Tus recordatorios</h4><span>{reminders.length}/20</span></div>{reminders.length===0?<div className="empty">Todavía no tienes recordatorios. Agrega uno y elige la hora que te resulte conveniente.</div>:<div className="reminder-list">{reminders.slice().sort((a,b)=>a.time.localeCompare(b.time)).map(item=><article className={'reminder-item'+(!item.enabled?' reminder-disabled':'')} key={item.id}><div className="reminder-clock"><Clock3 size={19}/><b>{item.time}</b></div><div className="reminder-item-info"><b>{item.label}</b><small>{item.enabled?'Aviso activado':'Aviso pausado'}</small></div><label className="reminder-toggle"><input type="checkbox" checked={item.enabled} onChange={e=>setReminders(current=>current.map(r=>r.id===item.id?{...r,enabled:e.target.checked}:r))}/><span>{item.enabled?'Activo':'Pausado'}</span></label><button className="archive-delete" title="Eliminar recordatorio" onClick={()=>setReminders(current=>current.filter(r=>r.id!==item.id))}><Trash2 size={15}/></button></article>)}</div>}<div className="reminder-disclaimer"><b>Cómo funcionan</b><p>Los avisos se muestran mediante notificaciones del navegador mientras CaloriApp está abierto o ejecutándose en segundo plano en esa pestaña. Si cierras completamente la app o el navegador, los avisos no se ejecutarán. Para recibir avisos incluso con la app cerrada se necesitaría configurar notificaciones push en un servidor. Los horarios usan la hora local de tu dispositivo.</p></div></section> : null;
  return <div className={'app-shell accent-'+appSettings.accent+(appSettings.compact?' compact-mode':'')+(appSettings.highContrast?' high-contrast':'')+(appSettings.reduceMotion?' reduce-motion':'')} data-accent={appSettings.accent}><a className="skip-link" href="#main-content">Saltar al contenido principal</a>
    <aside className="sidebar"><div className="brand"><span className="brand-icon"><Apple size={22}/></span><span>calori<span>app</span></span></div>
      <div className="side-label">MENÚ</div>{nav.map(([label,Icon]) => <button key={label} className={activeTab===label?'nav-item active':'nav-item'} onClick={()=>setActiveTab(label)}><Icon size={18}/>{label}</button>)}
      <div className="side-bottom"><div className="side-label">TU APLICACIÓN</div><button className="nav-item" onClick={install}><Download size={18}/>Descargar app</button><button className="nav-item" onClick={()=>setActiveTab('Configuración')}><Settings size={18}/>Configuración</button><div className="tip"><Sparkles size={18}/><b>Pequeños pasos, grandes cambios.</b><p>Conoce tus alimentos y construye hábitos a tu ritmo.</p></div></div>
    </aside>
    <main className="main" id="main-content" tabIndex={-1}><header className="topbar"><div><div className="eyebrow">TU ESPACIO DE BIENESTAR</div><h1>{activeTab==='Inicio'?'¡Hola! Qué bueno verte.':activeTab}</h1><p>Conoce lo que comes, cuida tu bienestar.</p><div className={isOnline?'connection-status online':'connection-status offline'} role="status" aria-live="polite" aria-atomic="true"><span/> {isOnline?'Con conexión a internet':'Sin conexión · funciones locales disponibles'}</div></div><><button className="download-btn desktop-install-btn" aria-label={installed?'Aplicación instalada':'Instalar aplicación'} onClick={install} disabled={installed}><Download size={17}/><span>{installed?'Aplicación instalada':'Instalar aplicación'}</span></button><button type="button" className="mobile-menu-toggle" aria-label={showMobileMore?'Cerrar menú':'Abrir menú'} aria-expanded={showMobileMore} aria-controls="mobile-menu-panel" onClick={()=>setShowMobileMore(value=>!value)}><Menu size={22}/></button></></header>
      {activeTab==='Inicio'&&<div className="mobile-quick-actions" aria-label="Accesos rápidos"><button type="button" className="mobile-quick-primary" onClick={openAddModal}><Plus size={18}/><span>Registrar alimento</span></button><button type="button" className="mobile-quick-camera" onClick={()=>setActiveTab('Fotos')} aria-label="Abrir fotografías"><Camera size={19}/><span>Foto</span></button></div>}
      {showMobileMore&&<><button type="button" className="mobile-menu-backdrop" aria-label="Cerrar menú" onClick={()=>setShowMobileMore(false)}></button><section className="mobile-menu-panel" id="mobile-menu-panel" aria-label="Menú principal"><div className="mobile-menu-heading"><b>MENÚ</b><button type="button" aria-label="Cerrar menú" onClick={()=>setShowMobileMore(false)}><X size={19}/></button></div>{nav.map(([label,Icon])=><button key={label} type="button" className={activeTab===label?'mobile-menu-item active':'mobile-menu-item'} onClick={()=>{setActiveTab(label);setShowMobileMore(false)}}><Icon size={18}/><span>{label}</span></button>)}<div className="mobile-menu-divider"></div><button type="button" className="mobile-menu-item" onClick={()=>{install();setShowMobileMore(false)}} disabled={installed}><Download size={18}/><span>{installed?'Aplicación instalada':'Descargar app'}</span></button><button type="button" className="mobile-menu-item" onClick={()=>{setActiveTab('Configuración');setShowMobileMore(false)}}><Settings size={18}/><span>Configuración</span></button></section></>}
      {activeTab==='Configuración' ? settingsPage : activeTab==='Diagnóstico' ? diagnosticsPage : activeTab==='Nube' ? cloudPage : activeTab==='Notificaciones' ? activityPage : activeTab==='Recordatorios' ? remindersPage : activeTab==='Preferencias' ? <section className="panel page-panel preferences-page"><div className="recipes-heading"><div className="recipes-heading-icon preferences-heading-icon"><Settings size={23}/></div><div><h3>Preferencias alimentarias</h3><p>Personaliza las sugerencias del recetario en este dispositivo.</p></div></div><div className="preferences-privacy"><b><Heart size={15}/> Tu información permanece local</b><p>Estos datos se guardan únicamente en este navegador y no se envían al asistente de IA. Si compartes o exportas un respaldo, también incluirá estas preferencias.</p></div><div className="preference-field"><label htmlFor="liked-foods">Alimentos e ingredientes que te gustan</label><textarea id="liked-foods" rows={2} value={likedInput} onChange={e=>setLikedInput(e.target.value)} placeholder="Ejemplo: mango, frijoles, champiñones"/><button className="outline-btn" onClick={()=>{const values=likedInput.split(',').map(v=>v.trim()).filter(Boolean);setFoodPreferences(p=>({...p,likedFoods:Array.from(new Set([...p.likedFoods,...values])).slice(0,100)}));setLikedInput('')}} disabled={!likedInput.trim()}>Guardar gustos</button><div className="preference-chips">{foodPreferences.likedFoods.map(item=><button key={item} onClick={()=>setFoodPreferences(p=>({...p,likedFoods:p.likedFoods.filter(v=>v!==item)}))}>{item}<X size={12}/></button>)}</div></div><div className="preference-field"><label htmlFor="avoid-foods">Ingredientes que prefieres evitar</label><textarea id="avoid-foods" rows={2} value={avoidInput} onChange={e=>setAvoidInput(e.target.value)} placeholder="Ejemplo: cebolla, chile, champiñones"/><button className="outline-btn" onClick={()=>{const values=avoidInput.split(',').map(v=>v.trim()).filter(Boolean);setFoodPreferences(p=>({...p,avoidFoods:Array.from(new Set([...p.avoidFoods,...values])).slice(0,100)}));setAvoidInput('')}} disabled={!avoidInput.trim()}>Guardar ingredientes</button><div className="preference-chips">{foodPreferences.avoidFoods.map(item=><button key={item} onClick={()=>setFoodPreferences(p=>({...p,avoidFoods:p.avoidFoods.filter(v=>v!==item)}))}>{item}<X size={12}/></button>)}</div></div><div className="preference-field"><label htmlFor="allergen-foods">Alergias alimentarias que deseas tener presentes</label><textarea id="allergen-foods" rows={2} value={allergenInput} onChange={e=>setAllergenInput(e.target.value)} placeholder="Ejemplo: leche, cacahuate, huevo, trigo"/><button className="outline-btn" onClick={()=>{const values=allergenInput.split(',').map(v=>v.trim()).filter(Boolean);setFoodPreferences(p=>({...p,allergens:Array.from(new Set([...p.allergens,...values])).slice(0,100)}));setAllergenInput('')}} disabled={!allergenInput.trim()}>Guardar alergias</button><div className="preference-chips">{foodPreferences.allergens.map(item=><button key={item} onClick={()=>setFoodPreferences(p=>({...p,allergens:p.allergens.filter(v=>v!==item)}))}>{item}<X size={12}/></button>)}</div><p className="preferences-warning">Aviso: esta función es solo un filtro orientativo. No puede garantizar que una receta sea segura, detectar contaminación cruzada ni sustituir la revisión de etiquetas y la orientación de un profesional. No dependas de la app para controlar una alergia.</p></div><button className="text-action preferences-clear" onClick={()=>{if(confirm('¿Borrar todas tus preferencias alimentarias guardadas en este dispositivo?'))setFoodPreferences({likedFoods:[],avoidFoods:[],allergens:[]})}}>Borrar todas las preferencias</button></section> : activeTab==='Inicio' ? <>
        <section className="welcome-card"><div><span className="pill"><Leaf size={14}/> TU RESUMEN DE HOY</span><h2>Un día a la vez,<br/><em>un hábito a la vez.</em></h2><p>Registra tus alimentos y consulta sus datos nutricionales aproximados.</p><button className="primary-btn" onClick={openAddModal}><Plus size={18}/> Registrar alimento</button></div><div className="welcome-art"><div className="sun"></div><div className="fruit">🍏</div><span className="leaf-one">✦</span><span className="leaf-two">✧</span></div></section>
        <div className="section-heading"><div><h3>Tu resumen nutricional</h3><p>Información registrada durante el día</p></div><span className="date-label"><Clock3 size={15}/>{new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})}</span></div>
        <section className="stats-grid"><div className="stat-card calories"><div className="stat-top"><span>Calorías registradas</span><span className="stat-icon"><Flame size={18}/></span></div><div className="stat-number">{total.toLocaleString('es-MX')} <small>kcal</small></div><div className="stat-note">Suma aproximada de tus alimentos</div><div className="progress"><span style={{width:todaysMeals.length ? '100%' : '0%'}}/></div></div><div className="stat-card"><div className="stat-top"><span>Alimentos</span><span className="stat-icon green"><Apple size={18}/></span></div><div className="stat-number">{todaysMeals.length} <small>registros</small></div><div className="stat-note">Alimentos agregados hoy</div></div><div className="stat-card"><div className="stat-top"><span>Comidas</span><span className="stat-icon peach"><Utensils size={18}/></span></div><div className="stat-number">{new Set(todaysMeals.map(m=>m.type)).size} <small>momentos</small></div><div className="stat-note">Momentos registrados</div></div></section>
        <section className="macro-strip"><div><span>Proteína</span><b>{protein.toFixed(1)} g</b></div><div><span>Carbohidratos</span><b>{carbs.toFixed(1)} g</b></div><div><span>Grasas</span><b>{fat.toFixed(1)} g</b></div></section>
        <section className="dashboard-insights">
          <article className="dashboard-chart-card">
            <div className="dashboard-chart-heading"><div><span className="dashboard-kicker">TU ACTIVIDAD</span><h3>Registros recientes</h3><p>Observa cómo ha cambiado tu actividad.</p></div><div className="dashboard-range" role="group" aria-label="Periodo de actividad"><button type="button" className={dashboardRange===7?'active':''} aria-pressed={dashboardRange===7} onClick={()=>setDashboardRange(7)}>7 días</button><button type="button" className={dashboardRange===30?'active':''} aria-pressed={dashboardRange===30} onClick={()=>setDashboardRange(30)}>30 días</button></div></div>
            <div className={'dashboard-bars '+(dashboardRange===30?'dashboard-bars-month':'')} role="img" aria-label={dashboardRangeTotal+' registros durante los últimos '+dashboardRange+' días'}>
              {dashboardActivity.map((day,index)=><div className="dashboard-bar-column" key={day.key}><div className="dashboard-bar-track"><span style={{height:(day.count?Math.max(7,day.count/dashboardMax*100):3)+'%'}} title={day.count+' registros'}/></div><b>{day.count||''}</b><small>{dashboardRange===7?day.label:(index===0||index===dashboardActivity.length-1||index%5===0?day.label:'')}</small></div>)}
            </div>
            <div className="dashboard-chart-foot"><span>{dashboardRangeTotal} registros en el periodo</span><button type="button" onClick={()=>setActiveTab('Progreso')}>Ver progreso <ChevronRight size={15}/></button></div>
          </article>
          <article className="dashboard-moments-card"><div><span className="dashboard-kicker">HOY</span><h3>Momentos registrados</h3><p>Distribución de tus registros por momento del día.</p></div><div className="moment-list">{todayMealMoments.map((item,index)=><div className="moment-row" key={item.type}><span className={'moment-dot moment-dot-'+index}/><span>{item.type}</span><b>{item.count}</b></div>)}</div><button type="button" className="dashboard-link" onClick={openAddModal}>Agregar registro <Plus size={15}/></button></article>
        </section>
        <div className="content-grid"><section className="panel"><div className="panel-heading"><div><h3>Registro de alimentos</h3><p>Lo que has agregado hoy</p></div><button className="text-btn" onClick={()=>setActiveTab('Progreso')}>Ver historial <ChevronRight size={16}/></button></div>{todaysMeals.length===0?<div className="empty">Aún no agregas alimentos. ¡Comienza con el primero!</div>:todaysMeals.map(m=><div className="meal-row" key={m.id}><div className="meal-emoji">{m.type==='Desayuno'?'🥣':m.type==='Comida'?'🥗':m.type==='Cena'?'🍲':'🍎'}</div><div className="meal-info"><b>{m.name}</b><span>{m.type} · {m.time}</span></div><strong>{m.calories} <small>kcal</small></strong><button className="mini-action edit-meal-btn" type="button" aria-label={`Editar ${m.name}`} title="Editar registro" onClick={()=>startEditingMeal(m)}><Pencil size={14}/></button><button className="remove-btn" type="button" aria-label={`Eliminar ${m.name}`} title="Eliminar" onClick={()=>removeMeal(m.id)}><X size={15}/></button></div>)}</section>
        <section className="panel side-panel"><div className="panel-heading"><div><h3>Explora alimentos</h3><p>Encuentra información aproximada</p></div><span className="round-leaf"><Leaf size={18}/></span></div><div className="search-box"><Search size={17}/><input aria-label="Buscar un alimento" placeholder="Buscar un alimento..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="food-list">{(query?results:catalog.slice(0,4)).slice(0,5).map(f=><div className="food-result" key={f.name}><span>🥑</span><div><b>{f.name}</b><small>{f.portion}</small></div><strong>{f.calories} kcal</strong><button className="mini-action" type="button" aria-label={`${favorites.includes(f.name)?'Quitar de':'Agregar a'} favoritos: ${f.name}`} title="Agregar a favoritos" onClick={()=>toggleFavorite(f.name)}><Heart size={15} fill={favorites.includes(f.name)?'currentColor':'none'}/></button><button className="mini-action" title="Registrar" onClick={()=>addFood(f)}><Plus size={16}/></button></div>)}{query&&results.length===0&&<p className="empty">No encontramos ese alimento. Puedes crear uno personalizado.</p>}</div><button className="outline-btn" onClick={()=>setShowCustom(true)}>Crear alimento personalizado <Plus size={15}/></button></section></div>
      </> : activeTab==='Alimentos' ? <section className="panel page-panel"><h3>Busca y registra alimentos</h3><p>Los valores son referencias aproximadas por porción.</p><div className="search-box"><Search size={17}/><input aria-label="Buscar en el catálogo de alimentos" placeholder="Busca por alimento o porción..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="catalog-filter-row"><label htmlFor="catalog-category">Categoría</label><select id="catalog-category" value={catalogCategory} onChange={e=>setCatalogCategory(e.target.value)}>{catalogCategories.map(category=><option key={category}>{category}</option>)}</select><span>{results.length} {results.length===1?'resultado':'resultados'}</span></div>{results.length===0?<div className="empty">No encontramos alimentos con esa búsqueda y categoría. Prueba otra palabra o selecciona “Todas”.</div>:results.map(f=><div className="food-result" key={f.name}><span>🥑</span><div><b>{f.name}</b><small>{f.portion} · Proteína {f.protein} g · Carbohidratos {f.carbs} g · Grasas {f.fat} g</small></div><strong>{f.calories} kcal</strong><button className="mini-action" onClick={()=>toggleFavorite(f.name)}><Heart size={16} fill={favorites.includes(f.name)?'currentColor':'none'}/></button><button className="mini-action" onClick={()=>addFood(f)}><Plus size={16}/></button></div>)}<button className="outline-btn" onClick={()=>setShowCustom(true)}>Agregar alimento personalizado <Plus size={15}/></button></section> : activeTab==='Escáner' ? <section className="panel page-panel barcode-page"><div className="barcode-heading"><span className="barcode-icon"><Barcode size={23}/></span><div><h3>Escáner de productos</h3><p>Consulta la información nutricional de alimentos envasados mediante su código de barras.</p></div></div><label className="barcode-camera"><Camera size={21}/><span><b>Escanear con la cámara</b><small>Abre la cámara para tomar una foto del código de barras.</small></span><input type="file" accept="image/*" capture="environment" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void readBarcodePhoto(file)}}/></label><div className="barcode-divider"><span>O escribe el código</span></div><label className="field-label" htmlFor="barcode-input">Código de barras (EAN / UPC)</label><div className="barcode-input-row"><input id="barcode-input" className="form-input" inputMode="numeric" autoComplete="off" placeholder="Ej. 750..." value={barcodeValue} onChange={e=>setBarcodeValue(e.target.value.replace(/[^0-9]/g,''))}/><button className="primary-btn" disabled={barcodeLoading} onClick={()=>void lookupBarcode(barcodeValue)}>{barcodeLoading?'Buscando...':'Buscar'}</button></div>{barcodeLoading&&<p className="barcode-status">Consultando el catálogo de Open Food Facts...</p>}{barcodeError&&<p className="photo-error" role="alert" aria-live="assertive">{barcodeError}</p>}{barcodeFood&&<article className="barcode-product"><div className="barcode-product-top"><div><span className="eyebrow">PRODUCTO ENCONTRADO</span><h4>{barcodeFood.name}</h4><small>{barcodeMessage}</small></div><span className="barcode-kcal">{barcodeFood.calories} <small>kcal</small></span></div><div className="barcode-macros"><span>Proteína <b>{barcodeFood.protein} g</b></span><span>Carbohidratos <b>{barcodeFood.carbs} g</b></span><span>Grasas <b>{barcodeFood.fat} g</b></span></div><p className="barcode-disclaimer">Valores publicados para 100 g. Revisa la etiqueta del envase: la información puede estar incompleta o variar según el país y la presentación.</p><button className="primary-btn" onClick={()=>{addFood(barcodeFood);setBarcodeFood(null);setBarcodeValue('');setBarcodeMessage('');setActiveTab('Inicio')}}><Plus size={16}/> Agregar a mis registros</button></article>}<p className="barcode-source">Fuente: Open Food Facts, base de datos colaborativa. Si no aparece un producto, puedes buscarlo en Alimentos o crear un registro personalizado.</p></section> : activeTab==='Calendario' ? <section className="panel page-panel calendar-page"><div className="calendar-heading"><div className="calendar-heading-icon"><CalendarDays size={23}/></div><div><h3>Calendario de actividad</h3><p>Explora tus registros de alimentos y bebidas por fecha.</p></div></div><div className="calendar-month-bar"><button type="button" className="calendar-arrow" aria-label="Mes anterior" title="Mes anterior" onClick={()=>setCalendarDate(current=>new Date(current.getFullYear(),current.getMonth()-1,1))}><ChevronLeft size={19}/></button><h4>{calendarDate.toLocaleDateString('es-MX',{month:'long',year:'numeric'})}</h4><button type="button" className="calendar-arrow" aria-label="Mes siguiente" title="Mes siguiente" onClick={()=>setCalendarDate(current=>new Date(current.getFullYear(),current.getMonth()+1,1))}><ChevronRight size={19}/></button><button className="calendar-today-btn" onClick={()=>{setCalendarDate(new Date(new Date().getFullYear(),new Date().getMonth(),1));setSelectedCalendarDay(today())}}>Hoy</button></div><div className="calendar-grid"><div className="calendar-weekday">Lun</div><div className="calendar-weekday">Mar</div><div className="calendar-weekday">Mié</div><div className="calendar-weekday">Jue</div><div className="calendar-weekday">Vie</div><div className="calendar-weekday">Sáb</div><div className="calendar-weekday">Dom</div>{calendarCells.map(cell=><button key={cell.key} className={['calendar-day',!cell.inMonth?'outside':'',cell.key===selectedCalendarDay?'selected':'',cell.key===today()?'is-today':''].filter(Boolean).join(' ')} onClick={()=>setSelectedCalendarDay(cell.key)}><span>{cell.day}</span>{(cell.mealCount>0||cell.waterMl>0||cell.planCount>0)&&<small>{cell.mealCount>0&&<i>{cell.mealCount} alim.</i>}{cell.waterMl>0&&<i>{cell.waterMl} ml</i>}{cell.planCount>0&&<i>{cell.planCount} plan.</i>}</small>}</button>)}</div><div className="calendar-legend"><span><i className="legend-meal"/> Alimentos registrados</span><span><i className="legend-water"/> Bebidas registradas</span><span><i className="legend-plan"/> Comidas planeadas</span></div><div className="calendar-month-summary"><div><b>{calendarMonthDays}</b><small>días con actividad</small></div><div><b>{calendarMonthMeals.length}</b><small>alimentos registrados</small></div><div><b>{calendarMonthWater.reduce((sum,entry)=>sum+entry.amount,0).toLocaleString('es-MX')} ml</b><small>bebidas registradas</small></div><div><b>{calendarMonthPlanned.length}</b><small>comidas planeadas</small></div></div><div className="calendar-selected-heading"><div><h4>{new Date(selectedCalendarDay+'T12:00:00').toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h4><p>{selectedDayMeals.length} alimentos registrados · {selectedDayWater.length} bebidas · {selectedDayPlanned.length} comidas planeadas</p></div>{selectedCalendarDay!==today()&&<button className="calendar-today-btn" onClick={()=>{setCalendarDate(new Date(new Date().getFullYear(),new Date().getMonth(),1));setSelectedCalendarDay(today())}}>Volver a hoy</button>}</div><div className="calendar-detail-grid"><div className="calendar-detail-card"><h5><Utensils size={16}/> Alimentos</h5>{selectedDayMeals.length===0?<p className="calendar-empty">No hay alimentos registrados en esta fecha.</p>:selectedDayMeals.map(meal=><div className="calendar-detail-row" key={meal.id}><span><b>{meal.name}</b><small>{meal.time} · {meal.type} · {meal.portion}</small></span><strong>{meal.calories} kcal</strong></div>)}</div><div className="calendar-detail-card"><h5><CalendarDays size={16}/> Menú planeado</h5>{selectedDayPlanned.length===0?<p className="calendar-empty">No hay recetas planeadas para esta fecha.</p>:selectedDayPlanned.map(entry=>{const recipeName=recipes.find(recipe=>recipe.id===entry.recipeId)?.name||customRecipes.find(recipe=>recipe.id===entry.recipeId)?.name||'Receta no disponible';return <div className="calendar-detail-row" key={entry.id}><span><b>{entry.slot}</b><small>{recipeName}</small>{entry.note&&<small className="calendar-plan-note">{entry.note}</small>}</span><button type="button" className={entry.completed?'calendar-plan-status is-complete':'calendar-plan-status'} aria-pressed={!!entry.completed} onClick={()=>togglePlanEntryCompleted(entry.id)}>{entry.completed?'Preparada':'Marcar preparada'}</button></div>})}</div><div className="calendar-detail-card"><h5><Droplets size={16}/> Bebidas</h5>{selectedDayWater.length===0?<p className="calendar-empty">No hay bebidas registradas en esta fecha.</p>:<>{selectedDayWater.map(entry=><div className="calendar-detail-row" key={entry.id}><span><b>{entry.amount} ml</b><small>{entry.time}</small></span></div>)}<div className="calendar-water-total">Total: {selectedDayWater.reduce((sum,entry)=>sum+entry.amount,0).toLocaleString('es-MX')} ml</div></>}</div></div></section> : activeTab==='Agua' ? <section className="panel page-panel water-page"><div className="water-heading"><span className="water-icon"><Droplets size={24}/></span><div><h3>Registro de agua</h3><p>Anota lo que bebes y consulta tu historial del día, a tu ritmo.</p></div></div><div className="water-summary"><div><span>Agua registrada hoy</span><strong>{(waterTotal/1000).toLocaleString('es-MX',{maximumFractionDigits:2})} <small>litros</small></strong><small>{waterTotal.toLocaleString('es-MX')} ml en {todaysWater.length} registros</small></div><div className="water-glass">💧</div></div><div className="water-add-panel"><h4>Agregar bebida</h4><p>Elige una cantidad rápida o escribe otra. Puedes registrar agua simple o cualquier bebida si quieres llevar un registro general de hidratación.</p><div className="water-quick-actions"><button className="outline-btn" onClick={()=>addWater(150)}>+ 150 ml</button><button className="outline-btn" onClick={()=>addWater(250)}>+ 250 ml</button><button className="outline-btn" onClick={()=>addWater(500)}>+ 500 ml</button></div><div className="water-custom-row"><label className="field-label" htmlFor="water-amount">Cantidad personalizada (ml)</label><div><input id="water-amount" className="form-input" type="number" min="1" max="5000" step="1" value={waterAmount} onChange={e=>setWaterAmount(e.target.value)}/><button className="primary-btn" onClick={()=>addWater(Number(waterAmount))}><Plus size={16}/> Registrar</button></div></div></div><div className="water-history-heading"><h4>Movimientos de hoy</h4>{todaysWater.length>0&&<button className="filter-clear" onClick={()=>{if(confirm('¿Borrar todos los registros de agua de hoy?'))setWaterEntries(current=>current.filter(entry=>entry.date!==today()))}}>Borrar los de hoy</button>}</div>{todaysWater.length===0?<div className="empty">Aún no hay bebidas registradas hoy. Puedes añadir una cantidad cuando quieras.</div>:<div className="water-list">{[...todaysWater].reverse().map(entry=><div className="water-entry" key={entry.id}><span className="water-entry-icon"><Droplets size={17}/></span><div><b>{entry.amount} ml</b><small>{entry.time}</small></div><button className="remove-btn" title="Eliminar registro" onClick={()=>removeWater(entry.id)}><Trash2 size={15}/></button></div>)}</div>}<p className="water-note">Este registro es orientativo: las necesidades de hidratación cambian según la persona, el clima, la actividad y los alimentos. No hay una meta obligatoria; sigue tu sed y las indicaciones de un profesional si las tienes.</p></section> : activeTab==='Recetas' ? <section className="panel page-panel recipes-page"><div className="recipes-heading"><div className="recipes-heading-icon"><BookOpen size={23}/></div><div><h3>Recetas para todos los días</h3><p>Ideas sencillas con ingredientes cotidianos y preparaciones flexibles.</p></div></div><div className="recipe-builder-toolbar"><div><b>Mis recetas</b><small>{customRecipes.length} recetas creadas por ti</small></div><button type="button" className="primary-btn" onClick={()=>showRecipeBuilder?resetCustomRecipeEditor():setShowRecipeBuilder(true)}><Plus size={16}/>{showRecipeBuilder?'Cerrar formulario':'Crear receta'}</button></div>{showRecipeBuilder&&<div className="recipe-builder"><h4>{editingCustomRecipeId?'Editar receta':'Nueva receta'}</h4><div className="recipe-builder-fields"><label>Nombre<input className="form-input" value={recipeNameDraft} onChange={e=>setRecipeNameDraft(e.target.value)} placeholder="Ej. Ensalada de garbanzos"/></label><label>Categoría<input className="form-input" value={recipeCategoryDraft} onChange={e=>setRecipeCategoryDraft(e.target.value)} placeholder="Casera"/></label><label>Porciones<input className="form-input" type="number" min="1" max="50" step="1" value={recipeServingsDraft} onChange={e=>setRecipeServingsDraft(e.target.value)}/></label><label>Tiempo<input className="form-input" value={recipeTimeDraft} onChange={e=>setRecipeTimeDraft(e.target.value)} placeholder="Ej. 20 min"/></label></div><h5>Agregar ingredientes</h5><p>La cantidad se mide en unidades de la porción de referencia indicada en el catálogo.</p><div className="recipe-ingredient-entry"><select className="form-input" aria-label="Alimento para la receta" value={recipeFoodDraft} onChange={e=>setRecipeFoodDraft(e.target.value)}><option value="">Selecciona un alimento</option>{catalog.map(food=><option key={food.name} value={food.name}>{food.name} · {food.portion}</option>)}</select><input className="form-input" type="number" min="0.01" step="0.01" aria-label="Cantidad de porciones de referencia" value={recipeQuantityDraft} onChange={e=>setRecipeQuantityDraft(e.target.value)}/><button type="button" className="outline-btn" onClick={addRecipeIngredientDraft}><Plus size={15}/> Agregar</button></div>{recipeIngredientsDraft.length>0&&<ul className="recipe-draft-list">{recipeIngredientsDraft.map(ingredient=><li key={ingredient.id}><span>{ingredient.portion} de {ingredient.name}</span><label className="recipe-quantity-edit">Cantidad<input className="form-input" type="number" min="0.01" step="0.01" aria-label={'Cantidad de '+ingredient.name} value={ingredient.quantity} onChange={e=>setRecipeIngredientsDraft(current=>current.map(item=>item.id===ingredient.id?{...item,quantity:Number(e.target.value)}:item))}/></label><b>{Math.round(ingredient.calories*ingredient.quantity)} kcal</b><button type="button" className="remove-btn" aria-label={'Quitar '+ingredient.name} onClick={()=>setRecipeIngredientsDraft(current=>current.filter(item=>item.id!==ingredient.id))}><X size={14}/></button></li>)}</ul>}<label className="recipe-steps-field">Preparación (un paso por línea)<textarea className="form-input" rows={3} value={recipeStepsDraft} onChange={e=>setRecipeStepsDraft(e.target.value)} placeholder="Lava y corta los ingredientes..."/></label><div className="recipe-builder-actions"><button type="button" className="outline-btn" onClick={resetCustomRecipeEditor}>Cancelar</button><button type="button" className="primary-btn" disabled={!recipeNameDraft.trim()||recipeIngredientsDraft.length===0||recipeIngredientsDraft.some(item=>!Number.isFinite(item.quantity)||item.quantity<=0)} onClick={saveCustomRecipe}><Save size={16}/> {editingCustomRecipeId?'Guardar cambios':'Guardar receta'}</button></div></div>}<div className="recipes-tools"><div className="recipes-search"><Search size={17}/><input value={recipeQuery} onChange={e=>setRecipeQuery(e.target.value)} placeholder="Buscar receta o ingrediente..."/></div><select value={recipeCategory} onChange={e=>setRecipeCategory(e.target.value)} aria-label="Filtrar recetas por categoría">{recipeCategories.map(category=><option key={category}>{category}</option>)}</select></div><div className="recipes-count">{filteredRecipes.length} recetas disponibles · {favoriteRecipes.length} guardadas</div>{filteredRecipes.length===0?<div className="empty">No encontramos recetas con esa búsqueda. Prueba con otro ingrediente.</div>:<div className="recipes-grid">{filteredRecipes.map(recipe=><article className="recipe-card" key={recipe.id}><div className="recipe-card-top"><span className="recipe-category">{recipe.category}</span><button className={favoriteRecipes.includes(recipe.id)?'recipe-favorite active':'recipe-favorite'} title={favoriteRecipes.includes(recipe.id)?'Quitar de guardadas':'Guardar receta'} onClick={()=>toggleRecipeFavorite(recipe.id)}><Heart size={17} fill={favoriteRecipes.includes(recipe.id)?'currentColor':'none'}/></button></div><h4>{recipe.name}</h4><div className="recipe-meta"><span><Clock3 size={14}/>{recipe.time}</span><span><Utensils size={14}/>{recipe.yield}</span></div><p>{recipe.note}</p><button className="recipe-open-btn" onClick={()=>setSelectedRecipeId(recipe.id)}>Ver ingredientes y preparación <ChevronRight size={15}/></button></article>)}</div>}{customRecipes.length>0&&<div className="custom-recipes-grid">{customRecipes.map(recipe=>{const totals=recipe.ingredients.reduce((sum,item)=>({calories:sum.calories+item.calories*item.quantity,protein:sum.protein+item.protein*item.quantity,carbs:sum.carbs+item.carbs*item.quantity,fat:sum.fat+item.fat*item.quantity}),{calories:0,protein:0,carbs:0,fat:0});return <article className="recipe-card custom-recipe-card" key={recipe.id}><div className="recipe-card-top"><span className="recipe-category">{recipe.category}</span><div className="custom-recipe-actions"><button type="button" className="mini-action" aria-label={'Editar receta '+recipe.name} title={'Editar receta '+recipe.name} onClick={()=>openCustomRecipeEditor(recipe)}><Pencil size={15}/></button><button type="button" className="remove-btn" aria-label={'Eliminar receta '+recipe.name} onClick={()=>removeCustomRecipe(recipe.id)}><Trash2 size={15}/></button></div></div><h4>{recipe.name}</h4><div className="recipe-meta"><span><Utensils size={14}/>{recipe.servings} porciones</span><span><Clock3 size={14}/>{recipe.time}</span></div><div className="custom-recipe-nutrition"><b>{Math.round(totals.calories/recipe.servings)} kcal</b> aprox. por porción <small>Proteína {(totals.protein/recipe.servings).toFixed(1)} g · Carbohidratos {(totals.carbs/recipe.servings).toFixed(1)} g · Grasas {(totals.fat/recipe.servings).toFixed(1)} g</small></div><details><summary>Ver ingredientes y preparación</summary><ul>{recipe.ingredients.map(item=><li key={item.id}>{item.quantity} × {item.portion} de {item.name}</li>)}</ul>{recipe.steps.length>0?<ol>{recipe.steps.map((step,index)=><li key={index}>{step}</li>)}</ol>:<p>Sin pasos de preparación añadidos.</p>}</details><button type="button" className="recipe-open-btn" onClick={()=>addSavedRecipeToShopping(recipe)}>Agregar ingredientes a compras <ChevronRight size={15}/></button></article>})}</div>}{selectedRecipe&&<div className="recipe-modal-backdrop" onClick={()=>setSelectedRecipeId(null)}><section className="recipe-detail-modal" role="dialog" aria-modal="true" aria-label={selectedRecipe.name} onClick={e=>e.stopPropagation()}><div className="recipe-detail-head"><div><span className="recipe-category">{selectedRecipe.category}</span><h3>{selectedRecipe.name}</h3><p>{selectedRecipe.time} · Rinde {selectedRecipe.yield}</p></div><button className="recipe-close" onClick={()=>setSelectedRecipeId(null)} aria-label="Cerrar"><X size={20}/></button></div><div className="recipe-detail-columns"><div><h4>Ingredientes</h4><ul>{selectedRecipe.ingredients.map((ingredient,index)=><li key={index}>{ingredient}</li>)}</ul></div><div><h4>Preparación</h4><ol>{selectedRecipe.steps.map((step,index)=><li key={index}>{step}</li>)}</ol></div></div><div className="recipe-allergens"><b>Alérgenos a revisar:</b> {selectedRecipe.allergens.join(' · ')}. Revisa siempre las etiquetas y evita el contacto cruzado si alguien tiene alergias.</div><p className="recipe-note">{selectedRecipe.note}</p><button className="primary-btn recipe-done-btn" onClick={()=>addRecipeIngredients(selectedRecipe)}>Agregar ingredientes a compras</button></section></div>}</section> : activeTab==='Asistente' ? <section className="panel page-panel assistant-page"><div className="recipes-heading"><div className="recipes-heading-icon assistant-heading-icon"><Bot size={23}/></div><div><h3>Asistente de alimentación</h3><p>Información general, ideas de recetas y ayuda para aprovechar tus ingredientes.</p></div></div><div className="assistant-disclaimer">Este asistente ofrece información educativa, no diagnósticos ni dietas personalizadas. Si tienes alergias, una condición de salud o dudas sobre tu alimentación, consulta a un profesional de salud.</div><div className="assistant-suggestions"><span>Prueba preguntar:</span>{['¿Qué puedo preparar con frijoles y nopales?','Explícame qué aportan las lentejas.','Dame ideas para combinar verduras.'].map(prompt=><button key={prompt} type="button" onClick={()=>sendAssistantMessage(prompt)} disabled={assistantLoading}>{prompt}</button>)}</div><div className="assistant-chat" aria-live="polite">{assistantMessages.map(message=><article key={message.id} className={message.role==='user'?'assistant-message user-message':'assistant-message bot-message'}><div className="assistant-avatar">{message.role==='user'?'T':<Bot size={16}/>}</div><p>{message.content}</p></article>)}{assistantLoading&&<article className="assistant-message bot-message"><div className="assistant-avatar"><Bot size={16}/></div><p>Preparando una respuesta…</p></article>}</div>{assistantError&&<p className="assistant-error" role="alert" aria-live="assertive">{assistantError}</p>}<form className="assistant-compose" onSubmit={e=>{e.preventDefault();void sendAssistantMessage(assistantInput);}}><textarea value={assistantInput} onChange={e=>setAssistantInput(e.target.value)} maxLength={1200} rows={2} placeholder="Escribe tu pregunta…" aria-label="Escribe tu pregunta al asistente"/><button className="primary-btn" type="submit" disabled={assistantLoading||!assistantInput.trim()} aria-busy={assistantLoading}><Send size={16}/> Enviar</button></form><p className="assistant-footnote">La conversación se mantiene temporalmente en esta pantalla y no se incluye en tus respaldos locales.</p></section> : activeTab==='Menú semanal' ? <section className="panel page-panel planner-page"><div className="recipes-heading"><div className="recipes-heading-icon planner-heading-icon"><CalendarDays size={23}/></div><div><h3>Planificador semanal</h3><p>Organiza ideas de comidas con flexibilidad y marca cuáles ya preparaste.</p></div></div><div className="planner-week-toolbar"><button className="outline-btn" onClick={()=>shiftPlanWeek(-1)}><ChevronLeft size={16}/> Semana anterior</button><div><b>{planWeekDays[0].date.toLocaleDateString('es-MX',{day:'numeric',month:'short'})} – {planWeekDays[6].date.toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'})}</b><button className="text-action" onClick={()=>{const date=new Date();const day=(date.getDay()+6)%7;date.setDate(date.getDate()-day);setPlanWeekStart([date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-'));}}>Ir a esta semana</button></div><button className="outline-btn" onClick={()=>shiftPlanWeek(1)}>Semana siguiente <ChevronRight size={16}/></button></div><div className="planner-copy-toolbar"><button type="button" className="outline-btn" onClick={copyPreviousWeekMenu}><Copy size={15}/> Copiar menú de la semana anterior</button><small>La copia conserva las demás semanas y solo reemplaza los espacios de esta semana.</small><button type="button" className="text-action" onClick={clearPlanWeek} disabled={!mealPlanEntries.some(entry=>planWeekDays.some(day=>day.key===entry.date))}>Vaciar semana</button></div><section className="planner-template-panel"><div className="planner-template-heading"><div><b>Plantillas de menú</b><small>Guarda una semana para reutilizar su distribución de recetas.</small></div><span>{mealPlanTemplates.length}/100</span></div><div className="planner-template-save"><input className="form-input" aria-label="Nombre de la plantilla" maxLength={50} placeholder="Ej. Menú familiar" value={mealPlanTemplateName} onChange={e=>setMealPlanTemplateName(e.target.value)}/><button type="button" className="outline-btn" onClick={saveMealPlanTemplate} disabled={!mealPlanTemplateName.trim()}><Save size={15}/> Guardar semana</button></div>{mealPlanTemplates.length>0?<div className="planner-template-list">{mealPlanTemplates.map(template=><div className="planner-template-item" key={template.id}><span><b>{template.name}</b><small>{template.entries.length} comidas · guardada {new Date(template.createdAt).toLocaleDateString('es-MX')}</small></span><div><button type="button" className="text-action" onClick={()=>applyMealPlanTemplate(template)}>Usar esta plantilla</button><button type="button" className="planner-remove" aria-label={`Eliminar plantilla ${template.name}`} title="Eliminar plantilla" onClick={()=>deleteMealPlanTemplate(template.id)}><Trash2 size={14}/></button></div></div>)}</div>:<p className="planner-template-empty">Todavía no tienes plantillas. Guarda el menú de una semana para tenerlo disponible aquí.</p>}</section><div className="planner-days">{planWeekDays.map(day=><article className="planner-day-card" key={day.key}><div className="planner-day-heading"><b>{day.label}</b>{day.key===today()&&<span>Hoy</span>}</div>{['Desayuno','Comida','Cena','Colación'].map(slot=>{const planned=mealPlanEntries.find(entry=>entry.date===day.key&&entry.slot===slot);return <div className="planner-slot" key={slot}><label className="planner-slot-recipe"><span>{slot}</span><select aria-label={day.label+" "+slot} value={planned?.recipeId||''} onChange={e=>updatePlanEntry(day.key,slot,e.target.value)}><option value="">Elegir receta…</option>{recipes.length>0&&<optgroup label="Recetas del recetario">{recipes.map(recipe=><option value={recipe.id} key={recipe.id}>{recipe.name}</option>)}</optgroup>}{customRecipes.length>0&&<optgroup label="Mis recetas">{customRecipes.map(recipe=><option value={recipe.id} key={recipe.id}>{recipe.name}</option>)}</optgroup>}</select></label>{planned&&<><input className="planner-note-input" aria-label={"Nota para "+day.label+" "+slot} maxLength={200} placeholder="Nota opcional (máx. 200 caracteres)" value={planned.note||''} onChange={e=>setMealPlanEntries(current=>current.map(entry=>entry.id===planned.id?{...entry,note:e.target.value}:entry))}/><button type="button" className={planned.completed?'planner-complete is-complete':'planner-complete'} aria-pressed={!!planned.completed} title={planned.completed?'Marcar como pendiente':'Marcar como preparada'} onClick={()=>togglePlanEntryCompleted(planned.id)}>{planned.completed?'Preparada':'Marcar preparada'}</button><button type="button" className="planner-remove" title="Quitar del menú" onClick={()=>updatePlanEntry(day.key,slot,'')}><X size={14}/></button></>}</div>})}</article>)}</div><div className="planner-footer"><div><b>{mealPlanEntries.filter(entry=>planWeekDays.some(day=>day.key===entry.date)).length} espacios organizados</b><p>Son sugerencias que puedes modificar; no es necesario completar todos los espacios.</p></div><div className="planner-footer-actions"><button type="button" className="outline-btn" onClick={exportMealPlanWeek} disabled={!mealPlanEntries.some(entry=>planWeekDays.some(day=>day.key===entry.date))}><FileDown size={15}/> Exportar menú CSV</button><button className="primary-btn" onClick={addWeekIngredientsToShopping} disabled={!mealPlanEntries.some(entry=>planWeekDays.some(day=>day.key===entry.date))}><ShoppingBasket size={16}/> Enviar ingredientes a compras</button></div></div><p className="planner-note">El menú se guarda en este dispositivo. Marca una receta como preparada cuando la hayas hecho; esto no registra automáticamente alimentos ni modifica tu historial. Puedes dejar días libres y cambiar las ideas cuando quieras.</p></section> : activeTab==='Compras' ? <section className="panel page-panel shopping-page"><div className="recipes-heading"><div className="recipes-heading-icon shopping-heading-icon"><ShoppingBasket size={23}/></div><div><h3>Lista de compras</h3><p>Reúne ingredientes de tus recetas y organiza lo que necesitas.</p></div></div><div className="shopping-create-row"><input value={shoppingInput} onChange={e=>setShoppingInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){addShoppingItem(shoppingInput);setShoppingInput('')}}} placeholder="Agregar producto, por ejemplo: leche"/><button className="primary-btn" onClick={()=>{addShoppingItem(shoppingInput);setShoppingInput('')}}><Plus size={16}/> Agregar</button></div><details className="shopping-bulk-panel"><summary>Agregar varios productos a la vez</summary><p>Escribe un producto por línea. Las líneas vacías y los productos que ya existen se omitirán.</p><textarea aria-label="Productos de compra, uno por línea" rows={4} maxLength={5000} value={shoppingBulkInput} onChange={e=>setShoppingBulkInput(e.target.value)} placeholder={"Leche\nJitomate\nTortillas"}/><button type="button" className="outline-btn" disabled={!shoppingBulkInput.trim()} onClick={addShoppingItemsBulk}><Plus size={15}/> Agregar productos</button></details><div className="shopping-list-toolbar"><div><b>{shoppingItems.length}</b> productos · <b>{shoppingItems.filter(item=>item.checked).length}</b> marcados</div><div className="shopping-list-actions"><button type="button" className="text-action" onClick={exportShoppingList} disabled={!shoppingItems.length}>Exportar CSV</button><button className="text-action" onClick={()=>setShoppingItems(current=>current.filter(item=>!item.checked))} disabled={!shoppingItems.some(item=>item.checked)}>Quitar marcados</button></div></div>{shoppingItems.length>0&&<><div className="shopping-progress" role="status" aria-label={`${shoppingItems.filter(item=>item.checked).length} de ${shoppingItems.length} productos marcados`}><div><span>Progreso de la lista</span><b>{Math.round(shoppingItems.filter(item=>item.checked).length/shoppingItems.length*100)}%</b></div><div className="shopping-progress-track"><span style={{width:(shoppingItems.filter(item=>item.checked).length/shoppingItems.length*100)+'%'}}/></div></div><div className="shopping-filter-tabs" role="group" aria-label="Filtrar productos de la lista"><button type="button" className={shoppingFilter==='all'?'is-active':''} aria-pressed={shoppingFilter==='all'} onClick={()=>setShoppingFilter('all')}>Todos ({shoppingItems.length})</button><button type="button" className={shoppingFilter==='pending'?'is-active':''} aria-pressed={shoppingFilter==='pending'} onClick={()=>setShoppingFilter('pending')}>Pendientes ({shoppingItems.filter(item=>!item.checked).length})</button><button type="button" className={shoppingFilter==='checked'?'is-active':''} aria-pressed={shoppingFilter==='checked'} onClick={()=>setShoppingFilter('checked')}>Marcados ({shoppingItems.filter(item=>item.checked).length})</button></div><div className="shopping-sort-row"><label htmlFor="shopping-sort">Ordenar productos</label><select id="shopping-sort" aria-label="Ordenar productos de compra" value={shoppingSort} onChange={e=>setShoppingSort(e.target.value as "added"|"name")}><option value="added">Orden de agregado</option><option value="name">Nombre A-Z</option></select></div><div className="shopping-search-box"><Search size={16}/><input type="search" aria-label="Buscar productos de compra" placeholder="Buscar en la lista..." value={shoppingSearch} onChange={e=>setShoppingSearch(e.target.value)}/>{shoppingSearch&&<button type="button" aria-label="Limpiar búsqueda de productos" onClick={()=>setShoppingSearch("")}><X size={15}/></button>}</div></>}{shoppingItems.length===0?<div className="shopping-empty"><ShoppingBasket size={30}/><h4>Tu lista está vacía</h4><p>Abre una receta y usa “Agregar ingredientes a compras”, o escribe un producto arriba.</p><button className="outline-btn" onClick={()=>setActiveTab('Recetas')}>Explorar recetas</button></div>:filteredShoppingItems.length===0?<div className="shopping-search-empty" role="status" aria-live="polite"><span>No hay productos que coincidan con la búsqueda y el filtro.</span><button type="button" className="text-action" onClick={()=>{setShoppingSearch("");setShoppingFilter("all")}}>Limpiar búsqueda y filtros</button></div>:<div className="shopping-items">{filteredShoppingItems.map(item=><div className={item.checked?'shopping-item checked':'shopping-item'} key={item.id}><div className="shopping-item-main"><input type="checkbox" checked={item.checked} aria-label={(item.checked?"Desmarcar ":"Marcar ")+item.name} onChange={()=>toggleShoppingItem(item.id)}/><div className="shopping-item-name">{editingShoppingItemId===item.id?<input className="shopping-edit-input" aria-label={"Editar nombre de "+item.name} autoFocus maxLength={120} value={shoppingEditDraft} onChange={e=>setShoppingEditDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")saveShoppingItemName(item.id);if(e.key==="Escape")cancelShoppingItemEdit()}}/>:<span>{item.name}</span>}</div></div><div className="shopping-item-side">{item.source&&<small>{item.source}</small>}{editingShoppingItemId===item.id?<><button type="button" aria-label={"Guardar nombre de "+item.name} title="Guardar nombre" onClick={()=>saveShoppingItemName(item.id)}><Save size={15}/></button><button type="button" aria-label="Cancelar edición" title="Cancelar" onClick={cancelShoppingItemEdit}><X size={15}/></button></>:<button type="button" aria-label={"Editar nombre de "+item.name} title="Editar nombre" onClick={()=>{setShoppingEditDraft(item.name);setEditingShoppingItemId(item.id)}}><Pencil size={15}/></button>}<button type="button" aria-label={"Eliminar "+item.name} title="Eliminar producto" onClick={()=>setShoppingItems(current=>current.filter(entry=>entry.id!==item.id))}><Trash2 size={16}/></button></div></div>)}</div>}<div className="shopping-save-panel"><div><h4>Guardar esta lista</h4><p>Conserva una copia para consultarla o reutilizarla después.</p></div><div className="shopping-save-controls"><input value={shoppingListName} onChange={e=>setShoppingListName(e.target.value)} aria-label="Nombre de la lista"/><button className="primary-btn" onClick={saveShoppingArchive} disabled={!shoppingItems.length}><FileDown size={16}/> Guardar lista</button></div></div><div className="shopping-archive"><div className="shopping-archive-heading"><h4>Listas anteriores</h4><span>{shoppingArchives.length}/20</span></div>{shoppingArchives.length===0?<p className="shopping-muted">Las listas que guardes aparecerán aquí.</p>:shoppingArchives.map(archive=><article className="shopping-archive-card" key={archive.id}><div>{editingShoppingArchiveId===archive.id?<input className="shopping-archive-name-edit" aria-label="Nuevo nombre de lista guardada" autoFocus maxLength={50} value={shoppingArchiveNameDraft} onChange={e=>setShoppingArchiveNameDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")saveShoppingArchiveName(archive.id);if(e.key==="Escape")cancelShoppingArchiveRename()}}/>:<b>{archive.name}</b>}<small>{new Date(archive.date).toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'})} · {archive.items.length} productos</small></div><div>{editingShoppingArchiveId===archive.id?<><button type="button" className="text-action" aria-label="Guardar nombre de lista guardada" onClick={()=>saveShoppingArchiveName(archive.id)}><Save size={14}/> Guardar</button><button type="button" className="text-action" aria-label="Cancelar cambio de nombre" onClick={cancelShoppingArchiveRename}>Cancelar</button></>:<><button type="button" className="text-action" aria-label={"Renombrar lista "+archive.name} onClick={()=>{setShoppingArchiveNameDraft(archive.name);setEditingShoppingArchiveId(archive.id)}}>Renombrar</button><button className="text-action" onClick={()=>loadShoppingArchive(archive)}>Cargar</button><button className="text-action" onClick={()=>mergeShoppingArchive(archive)}>Combinar</button></>}<button className="archive-delete" title="Eliminar lista guardada" onClick={()=>deleteShoppingArchive(archive)}><Trash2 size={15}/></button></div></article>)}</div><p className="shopping-footnote">Las listas se guardan en este dispositivo. Las cantidades e ingredientes dependen de cada receta; revisa lo que ya tienes en casa y las etiquetas de los productos.</p></section> : activeTab==='Progreso' ? <section className="panel page-panel"><h3>Tu historial de registros</h3><p>Consulta los alimentos guardados en este dispositivo.</p><div className="weekly-card"><div className="weekly-card-head"><div><h4>Actividad de los últimos 7 días</h4><p>{weeklyCount} registros en esta semana</p></div><span className="weekly-icon"><ChartNoAxesColumn size={18}/></span></div><div className="weekly-bars">{weeklyActivity.map(day=><div className="weekly-day" key={day.key}><div className="weekly-bar-track"><span style={{height: (day.count ? Math.max(12, Math.min(100, day.count * 24)) : 4) + '%'}} title={day.count + ' registros'} /></div><b>{day.count}</b><small>{day.label}</small></div>)}</div><p className="weekly-note">La gráfica muestra la cantidad de registros, no una meta de alimentación.</p><div className="weekly-water-summary">Agua registrada en estos 7 días: <b>{(weeklyWaterTotal/1000).toLocaleString('es-MX',{maximumFractionDigits:1})} L</b></div></div><div className="monthly-card"><div className="progress-month-toolbar"><div><h4>Resumen mensual</h4><p>{progressMonthLabel}</p></div><label>Elegir mes<input type="month" value={progressMonth} onChange={e=>setProgressMonth(e.target.value)}/></label></div><div className="month-summary-stats"><div><b>{monthlyMeals.length}</b><span>Registros</span></div><div><b>{activeMonthDays}</b><span>Días con actividad</span></div><div><b>{(monthlyWaterTotal/1000).toLocaleString('es-MX',{maximumFractionDigits:1})} L</b><span>Agua registrada</span></div></div><div className="month-macro-summary" aria-label="Resumen mensual de macronutrientes"><div><b>{monthlyProteinTotal.toFixed(1)} g</b><span>Proteína registrada</span></div><div><b>{monthlyCarbsTotal.toFixed(1)} g</b><span>Carbohidratos registrados</span></div><div><b>{monthlyFatTotal.toFixed(1)} g</b><span>Grasas registradas</span></div></div><div className="type-summary">{mealTypeSummary.map(item=><div className="type-summary-row" key={item.type}><div><span>{item.type}</span><b>{item.count}</b></div><div className="type-track"><span style={{width:(item.count/maxMealTypeCount*100)+'%'}}/></div></div>)}</div><div className="progress-comparison"><h4>Comparación con {previousMonthLabel}</h4><div className="progress-compare-row"><span>Registros de alimentos</span><b>{monthlyMeals.length} <small>vs {previousMonthlyMeals.length}</small></b></div><div className="progress-compare-row"><span>Días con actividad</span><b>{activeMonthDays} <small>vs {previousActiveMonthDays}</small></b></div><div className="progress-compare-row"><span>Agua registrada</span><b>{(monthlyWaterTotal/1000).toLocaleString('es-MX',{maximumFractionDigits:1})} L <small>vs {(previousMonthlyWaterTotal/1000).toLocaleString('es-MX',{maximumFractionDigits:1})} L</small></b></div></div><div className="progress-report-action"><button className="outline-btn" onClick={exportProgressReport}><FileDown size={16}/> Descargar comparación CSV</button></div><p className="weekly-note">Comparación descriptiva de tus registros guardados. Las diferencias no representan metas ni calificaciones.</p></div><div className="big-total">{filteredHistory.length} <small>{filteredHistory.length===1?'alimento encontrado':'alimentos encontrados'}</small></div><div className="history-period-quick" aria-label="Filtrar historial por periodo">
<button type="button" className="outline-btn" aria-pressed={historyPeriod==='today' && !historyDate} onClick={()=>{setHistoryDate('');setHistoryPeriod('today')}}>Hoy</button>
<button type="button" className="outline-btn" aria-pressed={historyPeriod==='week' && !historyDate} onClick={()=>{setHistoryDate('');setHistoryPeriod('week')}}>Últimos 7 días</button>
<button type="button" className="outline-btn" aria-pressed={historyPeriod==='month' && !historyDate} onClick={()=>{setHistoryDate('');setHistoryPeriod('month')}}>Este mes</button>
<button type="button" className="outline-btn" aria-pressed={historyPeriod==='all' && !historyDate} onClick={()=>{setHistoryDate('');setHistoryPeriod('all')}}>Todo</button>
</div><div className="history-filters history-filters-advanced"><label className="history-search-field">Buscar alimento<input type="search" value={historySearch} onChange={e=>setHistorySearch(e.target.value)} placeholder="Ej. manzana, arroz, porción…"/></label><label>Fecha<input type="date" value={historyDate} onChange={e=>{setHistoryDate(e.target.value);setHistoryPeriod('all')}}/></label><label>Tipo de comida<select value={historyType} onChange={e=>setHistoryType(e.target.value)}><option>Todas</option><option>Desayuno</option><option>Colación</option><option>Comida</option><option>Cena</option></select></label><label>Ordenar por<select value={historySort} onChange={e=>setHistorySort(e.target.value as 'recent' | 'oldest' | 'name')}><option value="recent">Más recientes</option><option value="oldest">Más antiguos</option><option value="name">Nombre A-Z</option></select></label><button className="filter-clear" onClick={()=>{setHistorySearch('');setHistoryDate('');setHistoryType('Todas');setHistorySort('recent');setHistoryPeriod('all')}}>Limpiar filtros</button></div><section className="history-compare-panel" aria-label="Comparar comidas registradas"><div><h4>Comparar dos comidas</h4><p>Revisa sus componentes nutricionales de forma descriptiva, sin metas ni calificaciones.</p></div><div className="history-compare-selects"><label>Primera comida<select value={compareMealA} onChange={e=>setCompareMealA(e.target.value)}><option value="">Selecciona una comida</option>{filteredMealGroups.map(group=><option key={group.id} value={group.id}>{group.type} · {group.date} · {group.time}</option>)}</select></label><label>Segunda comida<select value={compareMealB} onChange={e=>setCompareMealB(e.target.value)}><option value="">Selecciona una comida</option>{filteredMealGroups.map(group=><option key={group.id} value={group.id}>{group.type} · {group.date} · {group.time}</option>)}</select></label></div><button type="button" className="outline-btn history-compare-reset" onClick={()=>{setCompareMealA('');setCompareMealB('')}} disabled={!compareMealA&&!compareMealB}>Limpiar comparación</button><button type="button" className="outline-btn history-compare-reset" onClick={exportMealComparisonCsv} disabled={!comparisonMealA||!comparisonMealB||comparisonMealA.id===comparisonMealB.id}><FileDown size={15}/> Exportar comparación CSV</button>{comparisonMealA&&comparisonMealB&&comparisonMealA.id===comparisonMealB.id?<p className="history-compare-hint" role="status">Elige dos comidas diferentes para compararlas.</p>:null}{comparisonMealA&&comparisonMealB&&comparisonMealA.id!==comparisonMealB.id?<div className="history-compare-table"><div className="history-compare-row history-compare-heading"><b>Componente</b><b>{comparisonMealA.type}<small>{comparisonMealA.date} · {comparisonMealA.time}</small></b><b>{comparisonMealB.type}<small>{comparisonMealB.date} · {comparisonMealB.time}</small></b><b>Diferencia (B − A)</b></div><div className="history-compare-row"><span>Alimentos</span><strong>{comparisonMealA.items.length}</strong><strong>{comparisonMealB.items.length}</strong><strong>{comparisonMealB.items.length-comparisonMealA.items.length>0?'+':''}{comparisonMealB.items.length-comparisonMealA.items.length}</strong></div><div className="history-compare-row"><span>Energía aprox.</span><strong>{comparisonMealA.calories.toLocaleString('es-MX')} kcal</strong><strong>{comparisonMealB.calories.toLocaleString('es-MX')} kcal</strong><strong>{comparisonMealB.calories-comparisonMealA.calories>0?'+':''}{(comparisonMealB.calories-comparisonMealA.calories).toLocaleString('es-MX')} kcal</strong></div><div className="history-compare-row"><span>Proteína</span><strong>{comparisonMealA.protein.toFixed(1)} g</strong><strong>{comparisonMealB.protein.toFixed(1)} g</strong><strong>{comparisonMealB.protein-comparisonMealA.protein>0?'+':''}{(comparisonMealB.protein-comparisonMealA.protein).toFixed(1)} g</strong></div><div className="history-compare-row"><span>Carbohidratos</span><strong>{comparisonMealA.carbs.toFixed(1)} g</strong><strong>{comparisonMealB.carbs.toFixed(1)} g</strong><strong>{comparisonMealB.carbs-comparisonMealA.carbs>0?'+':''}{(comparisonMealB.carbs-comparisonMealA.carbs).toFixed(1)} g</strong></div><div className="history-compare-row"><span>Grasas</span><strong>{comparisonMealA.fat.toFixed(1)} g</strong><strong>{comparisonMealB.fat.toFixed(1)} g</strong><strong>{comparisonMealB.fat-comparisonMealA.fat>0?'+':''}{(comparisonMealB.fat-comparisonMealA.fat).toFixed(1)} g</strong></div></div>:null}</section><div className="history-list">{filteredMealGroups.length===0?<div className="empty">No hay registros que coincidan con estos filtros.</div>:filteredMealGroups.map(group=><article className="history-meal-group" key={group.id}><header className="history-meal-group-head"><div><b>{group.type}</b><span>{group.date || 'Fecha anterior'} · {group.time || 'Hora no disponible'}</span></div><strong>{group.items.length} {group.items.length===1?'alimento':'alimentos'}</strong></header><div className="history-meal-group-items">{group.items.map(m=><div className="meal-row" key={m.id}><div className="meal-emoji">🥗</div><div className="meal-info"><b>{m.name}</b><span>{m.portion}</span><small className="history-food-macros">Proteína {m.protein.toFixed(1)} g · Carbohidratos {m.carbs.toFixed(1)} g · Grasas {m.fat.toFixed(1)} g</small></div><strong>{m.calories.toLocaleString('es-MX')} <small>kcal aprox.</small></strong><button className="mini-action edit-meal-btn" title="Editar registro" aria-label={`Editar ${m.name}`} onClick={()=>startEditingMeal(m)}><Pencil size={14}/></button><button className="mini-action" title="Duplicar alimento" aria-label={`Duplicar ${m.name}`} onClick={()=>duplicateMeal(m)}><Copy size={14}/></button><button className="remove-btn" aria-label={`Eliminar ${m.name}`} onClick={()=>removeMeal(m.id)} title="Eliminar"><Trash2 size={15}/></button></div>)}</div><footer className="history-meal-group-total"><div className="history-meal-nutrition"><span>Total aproximado de la comida</span><b>{group.calories.toLocaleString('es-MX')} kcal</b><small>Proteína: {group.protein.toFixed(1)} g · Carbohidratos: {group.carbs.toFixed(1)} g · Grasas: {group.fat.toFixed(1)} g</small></div><button className="outline-btn" onClick={()=>startEditingMealGroup(group)} aria-label={'Editar datos de comida: ' + group.type}><Pencil size={14}/> Editar comida</button><button className="outline-btn" onClick={()=>repeatMealGroup(group)} aria-label={'Repetir comida: ' + group.type}>Repetir esta comida</button><button className="filter-clear history-delete-group" onClick={()=>removeMealGroup(group)} aria-label={'Eliminar registro completo: ' + group.type}>Eliminar comida completa</button></footer></article>)}</div><div className="history-export-actions"><button className="outline-btn" onClick={exportFilteredCsv}><FileDown size={16}/> Exportar resultados filtrados</button><button className="outline-btn" onClick={exportCsv}><FileDown size={16}/> Exportar todos los registros</button></div></section> : activeTab==='Fotos' ? <section className="panel page-panel"><h3>Historial de análisis fotográficos</h3><p>Se guardan los resultados y las porciones propuestas, no las fotografías originales.</p>{photoHistory.length===0?<div className="empty">Todavía no has analizado fotografías. Cuando analices un plato, sus resultados aparecerán aquí.</div>:<><div className="photo-history-actions"><span>{photoHistory.length} análisis guardados (máximo 50)</span><button className="filter-clear" onClick={()=>{if(confirm('¿Borrar el historial de análisis fotográficos? Tus registros de alimentos no se modificarán.'))setPhotoHistory([])}}>Borrar historial</button></div>{photoHistory.map(entry=><article className="photo-history-card" key={entry.id}><div className="photo-history-head"><div><b>{new Date(entry.date).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'})}</b><small>{entry.filename}</small></div><span>{entry.items.length} alimentos</span><button type="button" className="outline-btn" onClick={()=>{setPhotoResults(entry.items.map(item=>({...item})));setPhotoFile(null);setPhotoName(entry.filename);setPhotoPreview('');setPhotoError('');setShowAdd(true)}}>Volver a revisar</button><button type="button" className="filter-clear" aria-label={'Eliminar análisis del '+new Date(entry.date).toLocaleDateString('es-MX')} onClick={()=>setPhotoHistory(current=>current.filter(item=>item.id!==entry.id))}>Eliminar</button></div>{entry.items.map((item,index)=><div className="photo-history-item" key={index}><div><b>{item.name}</b><small>{item.portion}</small></div><span>{Math.round(item.calories)} kcal</span></div>)}</article>)}</>}</section> : activeTab==='Favoritos' ? <section className="panel page-panel"><h3>Tus alimentos favoritos</h3><p>Guarda alimentos que consultas con frecuencia.</p>{favoriteFoods.length===0?<div className="empty">Todavía no tienes favoritos. Usa el corazón junto a un alimento para guardarlo aquí.</div>:favoriteFoods.map(f=><div className="food-result" key={f.name}><span>💚</span><div><b>{f.name}</b><small>{f.portion}</small></div><strong>{f.calories} kcal</strong><button className="mini-action" onClick={()=>addFood(f)} title="Registrar"><Plus size={16}/></button><button className="mini-action" onClick={()=>toggleFavorite(f.name)} title="Quitar favorito"><X size={16}/></button></div>)}</section> : <section className="panel page-panel"><h3>Configuración</h3><p>Tus registros, favoritos y alimentos personalizados se guardan localmente en este dispositivo.</p><div className="custom-food-manager"><div className="panel-heading"><div><h3>Mis alimentos personalizados</h3><p>{customFoods.length} alimentos en tu catálogo</p></div><button className="outline-btn" onClick={()=>{setEditingCustomFood(null);setCustomName('');setCustomPortion('');setCustomCalories('');setCustomProtein('');setCustomCarbs('');setCustomFat('');setShowCustom(true)}}><Plus size={15}/> Crear alimento</button></div>{customFoods.length===0?<div className="empty">Aún no has creado alimentos personalizados.</div>:customFoods.map(food=><div className="food-result" key={food.name}><span>🥑</span><div><b>{food.name}</b><small>{food.portion}</small></div><strong>{food.calories} kcal</strong><button className="mini-action" title={'Editar '+food.name} aria-label={'Editar '+food.name} onClick={()=>openCustomFoodEditor(food)}><Pencil size={15}/></button><button className="remove-btn" title={'Eliminar '+food.name} onClick={()=>removeCustomFood(food.name)}><Trash2 size={15}/></button></div>)}</div><button className="outline-btn" onClick={exportCsv}><FileDown size={16}/> Exportar registros a CSV</button><button className="outline-btn" onClick={exportBackup}><FileDown size={16}/> Descargar respaldo completo</button><label className="outline-btn backup-import">Restaurar respaldo JSON<input type="file" accept="application/json,.json" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";void importBackup(file)}}/></label><button className="outline-btn danger-btn" onClick={()=>{if(confirm('¿Deseas borrar todos los datos de CaloriApp en este dispositivo? Se eliminarán registros, favoritos, alimentos personalizados, historial de agua, recetas guardadas, listas de compras, recordatorios y notificaciones locales. Esta acción no se puede deshacer.')){setMeals([]);setFavorites([]);setCustomFoods([]);setPhotoHistory([]);setWaterEntries([]);setFavoriteRecipes([]);setCustomRecipes([]);setShoppingItems([]);setShoppingArchives([]);setMealPlanEntries([]);setFoodPreferences({likedFoods:[],avoidFoods:[],allergens:[]});setReminders([]);setActivityNotices([]);setQuery('');alert('Se eliminaron los datos locales de CaloriApp.')}}}>Borrar todos los datos locales</button></section>}
      <footer>CaloriApp · Información nutricional aproximada · Cuida tu bienestar <span><CircleHelp size={14}/> Los valores pueden variar según la preparación y porción.</span></footer>
    </main>
    <nav className="mobile-nav" aria-label="Navegación principal móvil">{nav.slice(0,4).map(([label,Icon])=><button key={label} type="button" className={activeTab===label?'mobile-nav-item active':'mobile-nav-item'} aria-current={activeTab===label?'page':undefined} onClick={()=>{setActiveTab(label);setShowMobileMore(false)}}><Icon size={19}/><span>{label}</span></button>)}<button type="button" className={showMobileMore||nav.slice(4).some(([label])=>label===activeTab)?'mobile-nav-item active':'mobile-nav-item'} aria-expanded={showMobileMore} aria-controls="mobile-more-menu" onClick={()=>setShowMobileMore(value=>!value)}><Settings size={19}/><span>Más</span></button>{showMobileMore&&<div className="mobile-more-menu" id="mobile-more-menu" aria-label="Más secciones">{nav.slice(4).map(([label,Icon])=><button key={label} type="button" className={activeTab===label?'mobile-more-item active':'mobile-more-item'} aria-current={activeTab===label?'page':undefined} onClick={()=>{setActiveTab(label);setShowMobileMore(false)}}><Icon size={17}/><span>{label}</span></button>)}</div>}</nav>
    {editingMealGroup&&<div className="modal-backdrop" onClick={()=>setEditingMealGroup(null)}><div className="modal edit-meal-modal" role="dialog" aria-modal="true" aria-labelledby="edit-meal-group-title" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">TU HISTORIAL</span><h2 id="edit-meal-group-title">Editar comida completa</h2></div><button type="button" className="close-btn" aria-label="Cerrar edición de comida" onClick={()=>setEditingMealGroup(null)}><X/></button></div><p>Estos cambios se aplicarán a todos los alimentos de este registro. Para cambiar un alimento en particular, usa el lápiz junto a su nombre.</p><label className="field-label">Tipo de comida</label><select className="form-input" value={groupEditType} onChange={e=>setGroupEditType(e.target.value)}><option>Desayuno</option><option>Colación</option><option>Comida</option><option>Cena</option></select><label className="field-label">Fecha</label><input className="form-input" type="date" value={groupEditDate} onChange={e=>setGroupEditDate(e.target.value)}/><label className="field-label">Hora</label><input className="form-input" type="time" value={groupEditTime} onChange={e=>setGroupEditTime(e.target.value)}/><button className="primary-btn save-food-btn" onClick={saveMealGroupEdit}>Guardar cambios de la comida</button></div></div>}
    {editingMeal&&<div className="modal-backdrop" onClick={()=>setEditingMeal(null)}><div className="modal edit-meal-modal" role="dialog" aria-modal="true" aria-labelledby="edit-meal-title" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">TU HISTORIAL</span><h2 id="edit-meal-title">Editar registro</h2></div><button type="button" className="close-btn" aria-label="Cerrar edición" onClick={()=>setEditingMeal(null)}><X/></button></div><label className="field-label">Nombre del alimento</label><input className="form-input" value={editName} onChange={e=>setEditName(e.target.value)}/><label className="field-label">Tipo de comida</label><select value={editType} onChange={e=>setEditType(e.target.value)}><option>Desayuno</option><option>Colación</option><option>Comida</option><option>Cena</option></select><label className="field-label">Porción / cantidad</label><input className="form-input" value={editPortion} onChange={e=>setEditPortion(e.target.value)}/><div className="macro-inputs edit-macros"><div><label className="field-label">Calorías (kcal)</label><input className="form-input" type="number" min="0" step="any" value={editCalories} onChange={e=>setEditCalories(e.target.value)}/></div><div><label className="field-label">Proteína (g)</label><input className="form-input" type="number" min="0" step="any" value={editProtein} onChange={e=>setEditProtein(e.target.value)}/></div><div><label className="field-label">Carbohidratos (g)</label><input className="form-input" type="number" min="0" step="any" value={editCarbs} onChange={e=>setEditCarbs(e.target.value)}/></div><div><label className="field-label">Grasas (g)</label><input className="form-input" type="number" min="0" step="any" value={editFat} onChange={e=>setEditFat(e.target.value)}/></div></div><button className="primary-btn save-food-btn" disabled={!editName.trim()||!editPortion.trim()} onClick={saveMealEdit}>Guardar cambios</button><p className="disclaimer">Los cambios se guardan en este dispositivo. Los datos nutricionales siguen siendo aproximados.</p></div></div>}
    {showAdd&&<div className="modal-backdrop" onClick={()=>setShowAdd(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-food-title" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">AGREGA A TU DÍA</span><h2 id="add-food-title">Registrar alimento</h2></div><button type="button" className="close-btn" aria-label="Cerrar registro de alimento" onClick={()=>setShowAdd(false)}><X/></button></div><label className="field-label">Tipo de comida</label><select value={mealType} onChange={e=>setMealType(e.target.value)}><option>Desayuno</option><option>Colación</option><option>Comida</option><option>Cena</option></select><label className="field-label">Cantidad de porciones</label><input className="form-input portion-input" type="number" min="0.25" max="20" step="0.25" value={portionCount} onChange={e=>setPortionCount(e.target.value)} /><p className="portion-hint">Los valores nutricionales se multiplican según la cantidad indicada.</p><label className="field-label">Buscar alimento</label><div className="search-box"><Search size={17}/><input autoFocus placeholder="Ej. manzana, huevo, arroz..." value={query} onChange={e=>setQuery(e.target.value)}/></div><p className="multi-food-hint">Puedes agregar varios alimentos al mismo registro. Selecciona uno y sigue buscando los demás.</p><div className="modal-results">{results.map(f=><button className="food-result" key={f.name} onClick={()=>addFood(f,true)}><span>🍽️</span><div><b>{f.name}</b><small>{f.portion}</small></div><strong>{f.calories} kcal</strong><Plus size={16}/></button>)}</div><div className="photo-area"><Camera size={19}/><div><b>Analizar fotografía de tu comida</b><small>Selecciona una foto clara del plato. Se enviará a OpenAI solo cuando pulses el botón. La estimación puede equivocarse: revisa y corrige antes de registrar.</small><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>handlePhotoChange(e.target.files?.[0])}/>{photoError&&<small className="photo-error" role="alert" aria-live="assertive">{photoError}</small>}{photoName&&<small>Imagen seleccionada: {photoName}</small>}{photoPreview&&<div className="photo-preview"><img src={photoPreview} alt="Vista previa del alimento seleccionado"/><button type="button" className="outline-btn" onClick={clearPhoto}>Quitar fotografía</button><button type="button" className="primary-btn" disabled={photoAnalyzing||!photoFile} aria-busy={photoAnalyzing} onClick={analyzePhoto}>{photoAnalyzing?'Analizando fotografía…':'Identificar alimentos'}</button></div>}{photoResults.length>0&&<div className="photo-results"><div className="photo-results-heading"><div><b>Revisa cada alimento detectado</b><small>{photoResults.length} propuestas · Puedes corregirlas o descartar las que no correspondan.</small></div><span className="photo-review-tag">Revisión necesaria</span></div><button type="button" className="primary-btn photo-add-all-btn" onClick={addAllPhotoResults}>Agregar todos los alimentos revisados ({photoResults.length})</button>{photoResults.map((item,index)=><div className="photo-result" key={index}><div className="photo-result-top"><span className={'photo-confidence '+(item.confidence<0.45?'photo-confidence-low':item.confidence<0.75?'photo-confidence-mid':'')}>{photoConfidenceLabel(item.confidence)}</span><button type="button" className="filter-clear" onClick={()=>removePhotoResult(index)} aria-label={'Descartar '+item.name}>Descartar</button></div><label className="field-label">Alimento identificado</label><input className="form-input" value={item.name} maxLength={90} onChange={e=>updatePhotoResult(index,'name',e.target.value)}/><label className="field-label">Descripción de la porción</label><input className="form-input" value={item.portion} maxLength={100} onChange={e=>updatePhotoResult(index,'portion',e.target.value)} placeholder="Ej. un plato mediano, una taza..."/><label className="field-label">Cantidad estimada (unidad: {item.unit})</label><div className="amount-control"><input className="form-input" type="number" min="0.1" max="10000" step="0.1" value={item.amount} onChange={e=>updatePhotoAmount(index,e.target.value)}/><span>{item.unit}</span></div><small>Al cambiar la cantidad, los valores se ajustan proporcionalmente a la estimación inicial. Si no conoces la cantidad exacta, puedes dejar la propuesta y revisar la descripción.</small><div className="macro-inputs"><div><label className="field-label">Energía estimada (kcal)</label><input className="form-input" type="number" min="0" value={item.calories} onChange={e=>updatePhotoResult(index,'calories',e.target.value)}/></div><div><label className="field-label">Proteína (g)</label><input className="form-input" type="number" min="0" value={item.protein} onChange={e=>updatePhotoResult(index,'protein',e.target.value)}/></div><div><label className="field-label">Carbohidratos (g)</label><input className="form-input" type="number" min="0" value={item.carbs} onChange={e=>updatePhotoResult(index,'carbs',e.target.value)}/></div><div><label className="field-label">Grasas (g)</label><input className="form-input" type="number" min="0" value={item.fat} onChange={e=>updatePhotoResult(index,'fat',e.target.value)}/></div></div><label className="field-label">Observaciones de la estimación</label><textarea className="form-input photo-note-input" rows={2} maxLength={220} value={item.note} onChange={e=>updatePhotoResult(index,'note',e.target.value)}/><small>Indicador orientativo: {Math.round(item.confidence*100)}%. Los ingredientes ocultos, la receta y la perspectiva pueden cambiar los valores reales.</small>{item.confidence<0.45&&<small className="photo-low-confidence-warning" role="status">La identificación no es clara. Comprueba el nombre y los datos antes de agregarlo.</small>}<button type="button" className="primary-btn" disabled={!item.name.trim()||!item.portion.trim()} onClick={()=>{if(item.confidence<0.45&&!confirm('La identificación visual es poco clara. ¿Ya revisaste y corregiste el alimento?'))return;addFood(item,true);removePhotoResult(index);}}>{item.confidence<0.45?'Confirmar y agregar':'Agregar al registro'}</button></div>)}</div>}</div></div><button type="button" className="primary-btn save-food-btn" onClick={()=>{setShowAdd(false);setCurrentMealGroupId('');clearPhoto();setQuery('');}}>Terminar registro</button><p className="disclaimer">Los valores son aproximados y no representan una meta nutricional personal.</p></div></div>}
    {showCustom&&<div className="modal-backdrop" onClick={closeCustomFoodEditor}><div className="modal custom-modal" role="dialog" aria-modal="true" aria-labelledby="custom-food-title" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">TU CATÁLOGO</span><h2 id="custom-food-title">{editingCustomFood?'Editar alimento':'Crear alimento'}</h2></div><button type="button" className="close-btn" aria-label="Cerrar editor de alimento" onClick={closeCustomFoodEditor}><X/></button></div><label className="field-label">Nombre del alimento</label><input className="form-input" value={customName} onChange={e=>setCustomName(e.target.value)} placeholder="Ej. Sopa de verduras"/><label className="field-label">Cantidad de referencia</label><input className="form-input" value={customPortion} onChange={e=>setCustomPortion(e.target.value)} placeholder="Ej. 1 taza, 100 g o 1 pieza"/><label className="field-label">Calorías aproximadas para esa cantidad</label><input className="form-input" type="number" min="0" value={customCalories} onChange={e=>setCustomCalories(e.target.value)} placeholder="Ej. 120"/><div className="macro-inputs"><div><label className="field-label">Proteína (g)</label><input className="form-input" type="number" min="0" value={customProtein} onChange={e=>setCustomProtein(e.target.value)} placeholder="0"/></div><div><label className="field-label">Carbohidratos (g)</label><input className="form-input" type="number" min="0" value={customCarbs} onChange={e=>setCustomCarbs(e.target.value)} placeholder="0"/></div><div><label className="field-label">Grasas (g)</label><input className="form-input" type="number" min="0" value={customFat} onChange={e=>setCustomFat(e.target.value)} placeholder="0"/></div></div><button className="primary-btn save-food-btn" disabled={!customName.trim()||!customPortion.trim()||customCalories===''||Number(customCalories)<0} onClick={saveCustomFood}>{editingCustomFood?<Pencil size={17}/>:<Plus size={17}/>} {editingCustomFood?'Guardar cambios':'Guardar alimento'}</button><p className="disclaimer">Introduce datos aproximados de una porción. Los cambios en el catálogo no modifican los registros anteriores de tu historial.</p></div></div>}
  </div>;
}