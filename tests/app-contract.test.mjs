import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');

test('declara las secciones principales y herramientas de la aplicación', () => {
  for (const label of ['Inicio', 'Alimentos', 'Recetas', 'Compras', 'Menú semanal', 'Configuración', 'Preferencias', 'Asistente', 'Escáner', 'Agua', 'Calendario', 'Progreso', 'Fotos', 'Favoritos', 'Notificaciones', 'Recordatorios', 'Nube']) {
    assert.ok(app.includes("'" + label + "'"), 'falta la sección ' + label);
  }
});

test('el menú móvil superior se puede abrir, cerrar y descartar con Escape', () => {
  assert.match(app, /className="mobile-menu-toggle"/);
  assert.match(app, /aria-label={showMobileMore\?['"]Cerrar menú['"]:['"]Abrir menú['"]}/);
  assert.match(app, /id="mobile-menu-panel"/);
  assert.match(app, /className="mobile-menu-backdrop"/);
  assert.match(app, /event\.key === 'Escape'/);
  assert.match(app, /window\.removeEventListener\('keydown', handleMenuKeyDown\)/);
});

test('la navegación móvil expone control accesible para abrir Más secciones', () => {
  assert.match(app, /className="mobile-nav" aria-label="Navegación principal móvil"/);
  assert.match(app, /aria-expanded={showMobileMore}/);
  assert.match(app, /aria-controls="mobile-more-menu"/);
  assert.match(app, /id="mobile-more-menu"/);
  assert.match(app, /setShowMobileMore\(false\)/);
});

test('los formularios y cuadros de diálogo conservan etiquetas y semántica accesible', () => {
  assert.match(app, /role="dialog" aria-modal="true"/);
  assert.match(app, /aria-labelledby=/);
  assert.match(app, /aria-label=/);
  assert.match(app, /<label className="field-label">/);
});


test('los errores dinámicos se anuncian a tecnologías de asistencia', () => {
  assert.match(app, /barcodeError&&<p className="photo-error" role="alert" aria-live="assertive">/);
  assert.match(app, /className="photo-error" role="alert" aria-live="assertive"/);
  assert.match(app, /className="assistant-error" role="alert" aria-live="assertive"/);
});

test('las operaciones asíncronas exponen su estado de carga y evitan envíos duplicados', () => {
  assert.match(app, /aria-busy={photoAnalyzing}/);
  assert.match(app, /aria-busy={assistantLoading}/);
  assert.match(app, /aria-busy={cloudBusy}/);
  assert.match(app, /disabled=\{cloudBusy/);
});

test('la instalación PWA tiene instrucciones por plataforma y estado accesible', () => {
  assert.match(app, /beforeinstallprompt/);
  assert.match(app, /appinstalled/);
  assert.match(app, /display-mode: standalone/);
  assert.match(app, /userChoice/);
  assert.match(app, /Android · Chrome o Edge/);
  assert.match(app, /iPhone o iPad · Safari/);
  assert.match(app, /Windows · Edge o Chrome/);
  assert.match(app, /role="status" aria-live="polite"/);
  assert.match(app, /Instalar CaloriApp/);
});

test('la sincronización protege los datos locales antes de restaurar y limita el tamaño', () => {
  assert.match(app, /Antes de restaurar, CaloriApp descargará una copia de seguridad/);
  assert.match(app, /exportBackup\(\);\s*const restored=await importBackup/);
  assert.match(app, /payloadSize>10\*1024\*1024/);
  assert.match(app, /new Blob\(\[remoteJson\]\).size>10\*1024\*1024/);
  assert.match(app, /máximo 10 MB/);
});

test('el panel de diagnóstico comprueba servicios sin modificar registros', () => {
  assert.match(app, /const runDiagnostics = async/);
  assert.match(app, /localStorage\.setItem\(testKey,'ok'\)/);
  assert.match(app, /navigator\.onLine/);
  assert.match(app, /getRegistration\(\)/);
  assert.match(app, /select\('updated_at'\)\.limit\(1\)/);
  assert.match(app, /Descargar respaldo actual/);
  assert.match(app, /No se envían tus registros de comida durante el diagnóstico/);
  assert.match(app, /activeTab==='Diagnóstico' \? diagnosticsPage/);
});

test('el panel principal ofrece gráficas de actividad con rangos interactivos', () => {
  assert.match(app, /dashboardRange, setDashboardRange/);
  assert.match(app, /dashboardActivity = useMemo/);
  assert.match(app, /dashboardRange===7/);
  assert.match(app, /dashboardRange===30/);
  assert.match(app, /aria-pressed={dashboardRange===7}/);
  assert.match(app, /Registros recientes/);
  assert.match(app, /Momentos registrados/);
  assert.match(app, /no una meta de alimentación/);
});

test('la revisión fotográfica permite corregir porción, observaciones y descartar detecciones', () => {
  assert.match(app, /photoConfidenceLabel/);
  assert.match(app, /Coincidencia visual poco clara; revisa el alimento/);
  assert.match(app, /Descripción de la porción/);
  assert.match(app, /updatePhotoResult\(index,'portion'/);
  assert.match(app, /Observaciones de la estimación/);
  assert.match(app, /updatePhotoResult\(index,'note'/);
  assert.match(app, /removePhotoResult/);
  assert.match(app, /Descartar/);
  assert.match(app, /Agregar al registro/);
  assert.match(app, /bitmap\.close\(\)/);
  assert.match(app, /URL\.revokeObjectURL\(photoPreview\)/);
});

test('el registro de comida permite agregar varios alimentos antes de terminar', () => {
  assert.match(app, /const addFood = \(food: Food, keepModalOpen = false\)/);
  assert.match(app, /onClick=\{\(\)=>addFood\(f,true\)\}/);
  assert.match(app, /Puedes agregar varios alimentos al mismo registro/);
  assert.match(app, /Terminar registro/);
});


test('el historial agrupa los alimentos de una misma comida y conserva compatibilidad con registros anteriores', () => {
  assert.match(app, /mealGroupId\?: string/);
  assert.match(app, /const openAddModal = \(\)/);
  assert.match(app, /mealGroupId: currentMealGroupId/);
  assert.match(app, /const filteredMealGroups = useMemo/);
  assert.match(app, /history-meal-group-total/);
  assert.match(app, /mealGroupId: typeof item\.mealGroupId === 'string'/);
  assert.match(app, /version: 11/);
});


test('el historial permite repetir una comida completa como un nuevo registro independiente', () => {
  assert.match(app, /const repeatMealGroup = \(group: \{items: Meal\[\]; type: string\}\)/);
  assert.match(app, /mealGroupId: groupId/);
  assert.match(app, /setMeals\(current => \[\.\.\.current, \.\.\.copies\]\)/);
  assert.match(app, /Repetir esta comida/);
  assert.match(app, /setHistoryDate\(''\)/);
});


test('el historial permite eliminar una comida completa sin borrar otros registros', () => {
  assert.match(app, /const removeMealGroup = \(group: \{items: Meal\[\]; type: string\}\)/);
  assert.match(app, /const ids = new Set\(group\.items\.map\(item => item\.id\)\)/);
  assert.match(app, /current\.filter\(item => !ids\.has\(item\.id\)\)/);
  assert.match(app, /Esta acción no se puede deshacer/);
  assert.match(app, /Eliminar comida completa/);
});


test('el historial permite buscar alimentos y ordenar los resultados', () => {
  assert.match(app, /historySearch, setHistorySearch/);
  assert.match(app, /historySort, setHistorySort/);
  assert.match(app, /normalizeFoodText\(m\.name \+ ' ' \+ m\.portion\)/);
  assert.match(app, /value="recent"/);
  assert.match(app, /value="oldest"/);
  assert.match(app, /value="name"/);
  assert.match(app, /Buscar alimento/);
  assert.match(app, /Limpiar filtros/);
});


test('el catálogo permite buscar sin distinguir acentos, filtrar por categoría y ordenar resultados', () => {
  assert.match(app, /foodSearchText = \(value: string\)/);
  assert.match(app, /catalogCategory, setCatalogCategory/);
  assert.match(app, /catalogCategories = useMemo/);
  assert.match(app, /foodCategory\(food\.name\) === catalogCategory/);
  assert.match(app, /localeCompare\(b\.name,'es-MX'/);
  assert.match(app, /catalog-category/);
  assert.match(app, /No encontramos alimentos con esa búsqueda y categoría/);
});

test('el historial permite editar los datos comunes de una comida completa', () => {
  assert.match(app, /startEditingMealGroup/);
  assert.match(app, /saveMealGroupEdit/);
  assert.match(app, /ids\.has\(meal\.id\) \? \{\.\.\.meal, type: groupEditType, date: groupEditDate, time: groupEditTime\}/);
  assert.match(app, /Editar comida completa/);
  assert.match(app, /Guardar cambios de la comida/);
});

test('el historial permite duplicar un alimento como registro independiente', () => {
  assert.match(app, /const duplicateMeal = \(meal: Meal\)/);
  assert.match(app, /mealGroupId: groupId/);
  assert.match(app, /Duplicar alimento/);
  assert.match(app, /onClick=\{\(\)=>duplicateMeal\(m\)\}/);
});


test('los alimentos personalizados se pueden editar sin alterar los registros anteriores', () => {
  assert.match(app, /editingCustomFood, setEditingCustomFood/);
  assert.match(app, /openCustomFoodEditor/);
  assert.match(app, /setCustomFoods\(current => current\.map\(food => foodSearchText\(food\.name\) === foodSearchText\(editingCustomFood\.name\) \? item : food\)\)/);
  assert.match(app, /Los cambios en el catálogo no modifican los registros anteriores/);
  assert.match(app, /Editar alimento/);
});

test('el catálogo impide duplicados por nombre ignorando mayúsculas y acentos', () => {
  assert.match(app, /duplicateInCustom = customFoods\.some/);
  assert.match(app, /duplicateInBase = foods\.some/);
  assert.match(app, /Ya existe un alimento con ese nombre en el catálogo/);
  assert.match(app, /foodSearchText\(food\.name\) === normalizedName/);
});


test('el creador de recetas calcula valores aproximados por porción y conserva las recetas', () => {
  assert.match(app, /caloriapp-custom-recipes/);
  assert.match(app, /type SavedRecipeIngredient/);
  assert.match(app, /addRecipeIngredientDraft/);
  assert.match(app, /saveCustomRecipe/);
  assert.match(app, /totals\.calories\/recipe\.servings/);
  assert.match(app, /totals\.protein\/recipe\.servings/);
  assert.match(app, /addSavedRecipeToShopping/);
  assert.match(app, /customRecipes\.map/);
});


test('las recetas personalizadas forman parte del respaldo y se validan al restaurar', () => {
  assert.match(app, /customRecipes, photoHistory/);
  assert.match(app, /normalizedCustomRecipes: SavedRecipe\[\]/);
  assert.match(app, /setCustomRecipes\(normalizedCustomRecipes\)/);
  assert.match(app, /caloriapp-custom-recipes/);
});


test('las recetas personalizadas se pueden editar y recalcular sin cambiar su identidad', () => {
  assert.match(app, /editingCustomRecipeId, setEditingCustomRecipeId/);
  assert.match(app, /openCustomRecipeEditor/);
  assert.match(app, /setCustomRecipes\(current => current\.map\(recipe => recipe\.id === editingCustomRecipeId \? item : recipe\)\)/);
  assert.match(app, /recipe-quantity-edit/);
  assert.match(app, /recipe\.id !== editingCustomRecipeId/);
  assert.match(app, /Guardar cambios/);
});


test('el menú semanal permite elegir recetas propias y agrega sus ingredientes únicos a compras', () => {
  assert.match(app, /<optgroup label="Mis recetas">/);
  assert.match(app, /customRecipes\.map\(recipe=><option value=\{recipe\.id\}/);
  assert.match(app, /const customIngredients=customRecipes\.filter\(recipe=>ids\.has\(recipe\.id\)\)/);
  assert.match(app, /combinedCustom\.get\(key\)/);
  assert.match(app, /new Map\(names\.map\(name=>\[normalizeFoodText\(name\),name\]\)\)/);
  assert.match(app, /source:'Menú semanal'/);
});


test('el calendario muestra comidas planeadas y el detalle de recetas del día', () => {
  assert.match(app, /selectedDayPlanned/);
  assert.match(app, /Menú planeado/);
  assert.match(app, /Comidas planeadas/);
  assert.match(app, /legend-plan/);
});

test('el planificador permite copiar la semana anterior sin tocar otras semanas', () => {
  assert.match(app, /copyPreviousWeekMenu/);
  assert.match(app, /Copiar menú de la semana anterior/);
  assert.match(app, /targetDates/);
  assert.match(app, /sourceEntries\.map/);
});


test('las comidas planeadas admiten estado preparada compatible con respaldos anteriores', () => {
  assert.match(app, /completed\?: boolean/);
  assert.match(app, /item\.completed === undefined \|\| typeof item\.completed === 'boolean'/);
  assert.match(app, /togglePlanEntryCompleted/);
  assert.match(app, /Marcar preparada/);
  assert.match(app, /Preparada/);
});

test('copiar una semana reinicia el estado preparada de las nuevas planificaciones', () => {
  assert.match(app, /completed:false/);
});


test('el planificador guarda, aplica y elimina plantillas semanales', () => {
  assert.match(app, /type MealPlanTemplate/);
  assert.match(app, /saveMealPlanTemplate/);
  assert.match(app, /applyMealPlanTemplate/);
  assert.match(app, /deleteMealPlanTemplate/);
  assert.match(app, /Guardar semana/);
  assert.match(app, /Usar esta plantilla/);
  assert.match(app, /reemplazará las comidas planeadas de la semana visible/);
});

test('las plantillas se incluyen en respaldos y se validan al restaurar', () => {
  assert.match(app, /mealPlanTemplates, foodPreferences/);
  assert.match(app, /normalizedMealPlanTemplates/);
  assert.match(app, /setMealPlanTemplates\(normalizedMealPlanTemplates\)/);
  assert.match(app, /data\.mealPlanTemplates/);
});


test('la lista de compras muestra progreso y permite filtrar pendientes y marcados', () => {
  assert.match(app, /shoppingFilter, setShoppingFilter/);
  assert.match(app, /shoppingFilter==='pending'/);
  assert.match(app, /shoppingFilter==='checked'/);
  assert.match(app, /Progreso de la lista/);
  assert.match(app, /shopping-progress-track/);
  assert.match(app, /aria-pressed=\{shoppingFilter/);
  assert.match(app, /Quitar marcados/);
});

test('las listas guardadas se pueden combinar sin reemplazar productos actuales y omiten duplicados', () => {
  assert.match(app, /const mergeShoppingArchive = \(archive:ShoppingListArchive\)/);
  assert.match(app, /known\.add\(key\)/);
  assert.match(app, /id:Date\.now\(\)\+index\+Math\.floor\(Math\.random\(\)\*100000\),checked:false/);
  assert.match(app, /return \[\.\.\.current,\.\.\.additions\]/);
  assert.match(app, /onClick=\{\(\)=>mergeShoppingArchive\(archive\)\}>Combinar/);
});

test('los productos de compra se pueden renombrar sin cambiar su estado ni origen', () => {
  assert.match(app, /editingShoppingItemId, setEditingShoppingItemId/);
  assert.match(app, /const saveShoppingItemName = \(id:number\)/);
  assert.match(app, /item\.id===id\?\{\.\.\.item,name\}/);
  assert.match(app, /normalizeFoodText\(item\.name\)===normalizeFoodText\(name\)/);
  assert.match(app, /Editar nombre de /);
  assert.match(app, /key===\"Enter\"/);
  assert.match(app, /key===\"Escape\"/);
});

test('la lista de compras permite ordenar alfabéticamente sin alterar el orden guardado por defecto', () => {
  assert.match(app, /shoppingSort, setShoppingSort/);
  assert.match(app, /filteredShoppingItems = useMemo/);
  assert.match(app, /localeCompare\(b\.name,'es-MX',\{sensitivity:'base'\}\)/);
  assert.match(app, /value="added">Orden de agregado/);
  assert.match(app, /value="name">Nombre A-Z/);
  assert.match(app, /filteredShoppingItems\.map/);
});

test('la lista de compras se exporta a CSV con estado y origen de cada producto', () => {
  assert.match(app, /const exportShoppingList = \(\) =>/);
  assert.match(app, /\[\['Producto','Estado','Origen'\]/);
  assert.match(app, /item\.checked\?'Marcado':'Pendiente'/);
  assert.match(app, /item\.source\|\|''/);
  assert.match(app, /downloadCsv\(/);
  assert.match(app, /onClick=\{exportShoppingList\} disabled=\{!shoppingItems\.length\}>Exportar CSV/);
});

test('las listas guardadas se pueden renombrar sin alterar sus productos', () => {
  assert.match(app, /editingShoppingArchiveId, setEditingShoppingArchiveId/);
  assert.match(app, /const saveShoppingArchiveName = \(id:number\)/);
  assert.match(app, /archive\.id===id\?\{\.\.\.archive,name\}/);
  assert.match(app, /normalizeFoodText\(archive\.name\)===normalizeFoodText\(name\)/);
  assert.match(app, /Renombrar lista /);
  assert.match(app, /key===\"Enter\"/);
  assert.match(app, /key===\"Escape\"/);
});

test('eliminar una lista guardada pide confirmación con su nombre', () => {
  assert.match(app, /const deleteShoppingArchive = \(archive:ShoppingListArchive\)/);
  assert.match(app, /¿Eliminar la lista guardada /);
  assert.match(app, /Sus productos guardados no se podrán recuperar/);
  assert.match(app, /onClick=\{\(\)=>deleteShoppingArchive\(archive\)\}/);
});

test('la búsqueda de compras ignora mayúsculas y acentos y se combina con filtros y orden', () => {
  assert.match(app, /shoppingSearch, setShoppingSearch/);
  assert.match(app, /normalizeFoodText\(item\.name\)\.includes\(normalizedSearch\)/);
  assert.match(app, /shoppingFilter==='pending'/);
  assert.match(app, /shoppingSort==='name'/);
  assert.match(app, /aria-label="Buscar productos de compra"/);
  assert.match(app, /Limpiar búsqueda y filtros/);
});

test('el menú semanal visible se puede exportar con recetas, fecha y estado de preparación', () => {
  assert.match(app, /const exportMealPlanWeek = \(\) =>/);
  assert.match(app, /\[\['Fecha','Momento','Receta','Estado','Nota'\]/);
  assert.match(app, /planWeekDays\.some\(day=>day\.key===entry\.date\)/);
  assert.match(app, /entry\.completed\?'Preparada':'Planeada'/);
  assert.match(app, /menu-semanal-\$\{planWeekStart\}\.csv/);
  assert.match(app, /onClick=\{exportMealPlanWeek\}/);
});

test('las comidas planeadas admiten notas breves compatibles con respaldos previos', () => {
  assert.match(app, /completed\?: boolean; note\?: string/);
  assert.match(app, /item\.note === undefined \|\| \(typeof item\.note === 'string' && item\.note\.length <= 200\)/);
  assert.match(app, /aria-label=\{\"Nota para \"\+day\.label\+\" \"\+slot\}/);
  assert.match(app, /maxLength=\{200\}/);
  assert.match(app, /className="calendar-plan-note"/);
  assert.match(app, /\['Fecha','Momento','Receta','Estado','Nota'\]/);
  assert.match(app, /entry\.note\|\|''/);
});

test('las plantillas semanales conservan notas opcionales y aceptan plantillas antiguas', () => {
  assert.match(app, /type MealPlanTemplate = \{ id: string; name: string; entries: \{ day: number; slot: string; recipeId: string; note\?: string \}\[\]/);
  assert.match(app, /entry\.note===undefined \|\| \(typeof entry\.note==='string' && entry\.note\.length<=200\)/);
  assert.match(app, /recipeId:entry\.recipeId,note:entry\.note/);
  assert.match(app, /completed:false,note:entry\.note/);
  assert.match(app, /data\.mealPlanTemplates/);
});

test('vaciar el planificador solo elimina comidas de la semana visible tras confirmar', () => {
  assert.match(app, /const clearPlanWeek = \(\) =>/);
  assert.match(app, /const targetDates=new Set\(planWeekDays\.map\(day=>day\.key\)\)/);
  assert.match(app, /¿Quitar las \$\{count\} comidas planeadas de la semana visible/);
  assert.match(app, /setMealPlanEntries\(current=>current\.filter\(entry=>!targetDates\.has\(entry\.date\)\)\)/);
  assert.match(app, /onClick=\{clearPlanWeek\} disabled=/);
  assert.match(app, /Vaciar semana/);
});

test('las plantillas semanales impiden nombres duplicados ignorando acentos y mayúsculas', () => {
  assert.match(app, /normalizeFoodText\(template\.name\)===normalizeFoodText\(name\)/);
  assert.match(app, /Ya existe una plantilla con ese nombre/);
});

test('se pueden agregar varios productos por líneas, omitiendo vacíos y duplicados', () => {
  assert.match(app, /shoppingBulkInput, setShoppingBulkInput/);
  assert.match(app, /const addShoppingItemsBulk = \(\) =>/);
  assert.match(app, /split\(\/\\r\?\\n\/\)/);
  assert.match(app, /normalizeFoodText\(name\)/);
  assert.match(app, /known\.add\(key\)/);
  assert.match(app, /aria-label="Productos de compra, uno por línea"/);
  assert.match(app, /onClick=\{addShoppingItemsBulk\}/);
});


test('la interfaz móvil adapta formularios, planificador, compras y diálogos sin desbordamiento horizontal', () => {
  assert.match(css, /Etapa 63: adaptación integral de formularios, tarjetas y diálogos móviles/);
  assert.match(css, /html,body,#root\{max-width:100%;overflow-x:hidden\}/);
  assert.match(css, /\.form-grid,\.form-row,\.settings-shortcuts\{grid-template-columns:minmax\(0,1fr\)!important\}/);
  assert.match(css, /\.planner-slot-recipe\{grid-column:1\/-1/);
  assert.match(css, /\.shopping-create-row\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.recipe-detail-modal\{width:100%;max-height:calc\(100dvh - 16px\)/);
  assert.match(css, /@media\(max-width:420px\)/);
});


test('la pantalla de inicio ofrece accesos rápidos táctiles para registrar alimentos y abrir fotos', () => {
  assert.match(app, /className="mobile-quick-actions"/);
  assert.ok(app.includes('className="mobile-quick-primary"'));
  assert.ok(app.includes("onClick={()=>setActiveTab('Fotos')}"));
  assert.match(css, /Etapa 64: accesos rápidos de una mano en el inicio móvil/);
  assert.match(css, /position:fixed;z-index:10;left:12px;right:12px;bottom:max\(12px,env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /touch-action:manipulation/);
});


test('el historial ofrece filtros rápidos por hoy, últimos siete días, mes y todos los registros', () => {
  assert.match(app, /historyPeriod, setHistoryPeriod/);
  assert.match(app, /historyPeriod === 'today'/);
  assert.match(app, /historyPeriod === 'week'/);
  assert.match(app, /historyPeriod === 'month'/);
  assert.match(app, /history-period-quick/);
  assert.match(app, /Últimos 7 días/);
  assert.match(app, /Este mes/);
  assert.match(app, /aria-pressed=\{historyPeriod/);
});

test('la búsqueda del historial ignora mayúsculas y acentos y el normalizador se inicializa antes de App', () => {
  assert.ok(app.indexOf('const normalizeFoodText =') < app.indexOf('export default function App()'));
  assert.match(app, /normalizeFoodText\(m\.name \+ ' ' \+ m\.portion\)/);
  assert.match(app, /searchText\.includes\(normalizedHistorySearch\)/);
});


test('los ajustes nutricionales manuales se conservan al cambiar la cantidad de una foto', () => {
  assert.match(app, /const referenceValue = numericValue \* Math\.max\(0\.1, item\.referenceAmount\) \/ Math\.max\(0\.1, item\.amount\)/);
  assert.match(app, /const referenceField = field === 'calories' \? 'referenceCalories' : field === 'protein' \? 'referenceProtein' : field === 'carbs' \? 'referenceCarbs' : 'referenceFat'/);
  assert.match(app, /\[referenceField\]: referenceValue/);
  assert.match(app, /const amount = Math\.max\(0\.1, Math\.min\(10000, Number\(value\) \|\| 0\.1\)\)/);
});


test('el historial fotográfico permite eliminar un análisis individual sin borrar los demás', () => {
  assert.match(app, /setPhotoHistory\(current=>current\.filter\(item=>item\.id!==entry\.id\)\)/);
  assert.match(app, /aria-label=\{'Eliminar análisis del '\+new Date\(entry\.date\)/);
});


test('un análisis fotográfico guardado se puede volver a revisar sin volver a subir la imagen', () => {
  assert.match(app, /setPhotoResults\(entry\.items\.map\(item=>\(\{\.\.\.item\}\)\)\)/);
  assert.match(app, /setPhotoFile\(null\);setPhotoName\(entry\.filename\);setPhotoPreview\(''\)/);
  assert.match(app, /setShowAdd\(true\)\}\}>Volver a revisar/);
});


test('los controles de fotografía y el historial se adaptan a pantallas móviles', () => {
  assert.match(css, /\.photo-area\{align-items:stretch;flex-direction:column/);
  assert.match(css, /\.modal\{width:100%;max-height:calc\(100dvh - 16px\)/);
  assert.match(css, /\.photo-history-head\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/);
  assert.match(css, /\.photo-preview \.primary-btn\{align-self:stretch;width:100%;min-height:44px\}/);
});


test('los alimentos con baja confianza visual requieren confirmación antes de agregarse', () => {
  assert.match(app, /item\.confidence<0\.45&&<small className="photo-low-confidence-warning" role="status">/);
  assert.match(app, /if\(item\.confidence<0\.45&&!confirm\(/);
  assert.match(app, /item\.confidence<0\.45\?'Confirmar y agregar':'Agregar al registro'/);
});


test('permite agregar en conjunto los alimentos revisados de una fotografía', () => {
  assert.match(app, /const addAllPhotoResults = \(\) => \{/);
  assert.match(app, /photoResults\.forEach\(item => addFood\(item, true\)\)/);
  assert.match(app, /setPhotoResults\(\[\]\)/);
  assert.match(app, /Agregar todos los alimentos revisados \(/);
  assert.match(app, /const uncertainCount = photoResults\.filter\(item => item\.confidence < 0\.45\)\.length/);
});


test('el historial calcula y muestra el resumen de macronutrientes por comida', () => {
  assert.match(app, /protein: items\.reduce\(\(sum, item\) => sum \+ item\.protein, 0\)/);
  assert.match(app, /carbs: items\.reduce\(\(sum, item\) => sum \+ item\.carbs, 0\)/);
  assert.match(app, /fat: items\.reduce\(\(sum, item\) => sum \+ item\.fat, 0\)/);
  assert.match(app, /Proteína: \{group\.protein\.toFixed\(1\)\} g · Carbohidratos:/);
  assert.match(app, /Grasas: \{group\.fat\.toFixed\(1\)\} g/);
});


test('el detalle de cada comida muestra macros por alimento además del total grupal', () => {
  assert.match(app, /history-food-macros/);
  assert.match(app, /Proteína \{m\.protein\.toFixed\(1\)\} g · Carbohidratos \{m\.carbs\.toFixed\(1\)\} g · Grasas \{m\.fat\.toFixed\(1\)\} g/);
  assert.match(app, /group\.protein\.toFixed\(1\)/);
  assert.match(app, /group\.carbs\.toFixed\(1\)/);
  assert.match(app, /group\.fat\.toFixed\(1\)/);
});


test('permite comparar dos comidas registradas por sus componentes nutricionales', () => {
  assert.match(app, /const \[compareMealA, setCompareMealA\] = useState\(''\)/);
  assert.match(app, /const \[compareMealB, setCompareMealB\] = useState\(''\)/);
  assert.match(app, /const comparisonMealA = filteredMealGroups\.find/);
  assert.match(app, /const comparisonMealB = filteredMealGroups\.find/);
  assert.match(app, /Comparar dos comidas/);
  assert.match(app, /Elige dos comidas diferentes para compararlas/);
  assert.match(app, /Carbohidratos/);
  assert.match(app, /comparisonMealA\.protein\.toFixed\(1\)/);
  assert.match(app, /comparisonMealB\.fat\.toFixed\(1\)/);
});


test('la comparación permite limpiar selecciones y distinguir fecha y hora de cada comida', () => {
  assert.match(app, /Limpiar comparación/);
  assert.match(app, /setCompareMealA\(''\);setCompareMealB\(''\)/);
  assert.match(app, /comparisonMealA\.date\} · \{comparisonMealA\.time/);
  assert.match(app, /comparisonMealB\.date\} · \{comparisonMealB\.time/);
});


test('la comparación calcula y etiqueta las diferencias entre la segunda y la primera comida', () => {
  assert.match(app, /Diferencia \(B − A\)/);
  assert.match(app, /comparisonMealB\.calories-comparisonMealA\.calories/);
  assert.match(app, /comparisonMealB\.protein-comparisonMealA\.protein/);
  assert.match(app, /comparisonMealB\.carbs-comparisonMealA\.carbs/);
  assert.match(app, /comparisonMealB\.fat-comparisonMealA\.fat/);
});


test('permite exportar a CSV la comparación de dos comidas seleccionadas', () => {
  assert.match(app, /const exportMealComparisonCsv = \(\) => \{/);
  assert.match(app, /Selecciona dos comidas diferentes antes de exportar la comparación/);
  assert.match(app, /Diferencia \(B - A\)/);
  assert.match(app, /caloriapp-comparacion-comidas\.csv/);
  assert.match(app, /onClick=\{exportMealComparisonCsv\}/);
  assert.match(app, /disabled=\{!comparisonMealA\|\|!comparisonMealB\|\|comparisonMealA\.id===comparisonMealB\.id\}/);
});


test('el resumen mensual calcula y muestra macronutrientes y los incluye en el CSV comparativo', () => {
  assert.match(app, /const monthlyProteinTotal = monthlyMeals\.reduce/);
  assert.match(app, /const monthlyCarbsTotal = monthlyMeals\.reduce/);
  assert.match(app, /const monthlyFatTotal = monthlyMeals\.reduce/);
  assert.match(app, /Proteína registrada/);
  assert.match(app, /Carbohidratos registrados/);
  assert.match(app, /Grasas registradas/);
  assert.match(app, /Proteína registrada \(g\)/);
  assert.match(app, /Carbohidratos registrados \(g\)/);
  assert.match(app, /Grasas registradas \(g\)/);
});


test('el CSV mensual incluye el detalle cronológico de alimentos y sus macronutrientes', () => {
  assert.match(app, /Detalle de registros del mes seleccionado/);
  assert.match(app, /monthlyMeals\.slice\(\)\.sort/);
  assert.match(app, /'Fecha','Hora','Comida','Alimento','Porción','Energía aprox\. kcal','Proteína g','Carbohidratos g','Grasas g'/);
  assert.match(app, /caloriapp-reporte-mensual\.csv/);
});


test('la restauración muestra un resumen del respaldo antes de reemplazar datos', () => {
  assert.match(app, /const backupDate = typeof data\.exportedAt/);
  assert.match(app, /Registros de alimentos: ' \+ normalizedMeals\.length/);
  assert.match(app, /Alimentos personalizados: ' \+ normalizedCustomFoods\.length/);
  assert.match(app, /Fotos guardadas: ' \+ normalizedPhotoHistory\.length/);
  assert.match(app, /Registros de agua: ' \+ normalizedWater\.length/);
  assert.match(app, /Se recomienda descargar un respaldo de los datos actuales antes de restaurar/);
  assert.match(app, /if \(!confirm\(backupSummary\)\) return false/);
});


test('la descarga del respaldo conserva la URL temporal hasta completar la descarga', () => {
  assert.match(app, /const backupBlob = new Blob\(\[JSON\.stringify\(payload, null, 2\)\]/);
  assert.match(app, /document\.body\.appendChild\(link\)/);
  assert.match(app, /link\.remove\(\)/);
  assert.match(app, /window\.setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 1000\)/);
});


test('la aplicación tolera que el navegador bloquee el almacenamiento local', () => {
  assert.match(app, /readJsonStorageSafely\(\(\) => window\.localStorage/);
  assert.match(app, /writeJsonStorageSafely\(\(\) => window\.localStorage/);
  assert.match(app, /typeof window === 'undefined' \? fallback/);
});

test('la importación de respaldos valida fechas y horas antes de restaurar', () => {
  assert.match(app, /const validBackupDate = \(value: unknown\)/);
  assert.match(app, /parsed\.getUTCFullYear\(\) === year && parsed\.getUTCMonth\(\) === month - 1 && parsed\.getUTCDate\(\) === day/);
  assert.match(app, /const validBackupTime = \(value: unknown\)/);
  assert.match(app, /!validBackupDate\(item\.date\)/);
  assert.match(app, /!validBackupTime\(item\.time\)/);
});


test('el estado de conexión se anuncia de forma accesible al cambiar entre online y offline', () => {
  assert.match(app, /window\.addEventListener\('online', updateOnlineStatus\)/);
  assert.match(app, /window\.addEventListener\('offline', updateOnlineStatus\)/);
  assert.match(app, /role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(app, /Sin conexión · funciones locales disponibles/);
});


test('los controles interactivos muestran un indicador de foco visible para teclado', () => {
  assert.match(css, /:where\(button,a,input,select,textarea,\[tabindex\]\):focus-visible/);
  assert.match(css, /outline:3px solid #77a94f/);
});

test('la interfaz móvil respeta las áreas seguras del dispositivo', () => {
  assert.match(css, /padding-top:max\(16px,env\(safe-area-inset-top\)\)/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /max-height:calc\(100dvh/);
});

test('se respeta la preferencia del sistema para reducir movimiento', () => {
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /animation-duration:\.01ms!important/);
  assert.match(css, /transition-duration:\.01ms!important/);
});


test('la selección de fotografías valida formato y tamaño antes del análisis', () => {
  assert.match(app, /file\.type\.startsWith\('image\/'\)/);
  assert.match(app, /file\.size > 10 \* 1024 \* 1024/);
  assert.match(app, /URL\.createObjectURL\(file\)/);
  assert.match(app, /URL\.revokeObjectURL\(photoPreview\)/);
});

test('el análisis de fotografías reduce el tamaño y valida la respuesta recibida', () => {
  assert.match(app, /1280 \/ Math\.max\(bitmap\.width, bitmap\.height\)/);
  assert.match(app, /canvas\.toDataURL\('image\/jpeg', 0\.78\)/);
  assert.match(app, /payload\.items\.filter\(\(item: unknown\): item is Record<string, unknown> => isRecord\(item\)\)/);
  assert.match(app, /boundedPhotoNumber\(item\.calories, 0, 0, 5000\)/);
  assert.match(app, /boundedPhotoNumber\(item\.confidence, 0, 0, 1\)/);
  assert.match(app, /photoText\(item\.name, 'Alimento identificado', 120\)/);
});

test('el historial de fotografías conserva un máximo de 50 análisis', () => {
  assert.match(app, /setPhotoHistory\(current => \[\{ id: Date\.now\(\), date: new Date\(\)\.toISOString\(\), filename: photoFile\.name, items: candidates \}, \.\.\.current\]\.slice\(0, 50\)\)/);
  assert.match(app, /safeRead<PhotoHistoryEntry\[]>\('caloriapp-photo-history', \[\]\)/);
});


test('la restauración valida fechas, nombres y alimentos del historial fotográfico', () => {
  assert.match(app, /typeof item\.date === 'string' && Number\.isFinite\(Date\.parse\(item\.date\)\)/);
  assert.match(app, /typeof item\.filename === 'string' && item\.filename\.length <= 255/);
  assert.match(app, /item\.items\.every\(\(food: unknown\) => isRecord\(food\) && isValidFood\(food\)\)/);
  assert.match(app, /data\.photoHistory\.length/);
});

test('la restauración limita los valores nutricionales y normaliza unidades del historial fotográfico', () => {
  assert.match(app, /boundedPhotoNumber\(item\.confidence, 0, 0, 1\)/);
  assert.match(app, /boundedPhotoNumber\(item\.amount, 100, 0\.1, 10000\)/);
  assert.match(app, /boundedPhotoNumber\(item\.referenceCalories, calories, 0, 5000\)/);
  assert.match(app, /\['g', 'ml', 'pieza', 'porción'\]\.includes\(item\.unit\)/);
  assert.match(app, /photoText\(item\.note, 'Estimación guardada anteriormente\.', 300\)/);
});


test('el primer mensaje al asistente omite el saludo inicial del historial enviado a la API', () => {
  assert.match(app, /const conversation=\[\.\.\.assistantMessages\.filter\(\(item,index\)=>!\(index===0&&item\.role==='assistant'\)\)\]/);
  assert.match(app, /conversation\.push\(userMessage\)/);
  assert.match(app, /messages:boundedConversation\.map\(item=>\(\{role:item\.role,content:item\.content\}\)\)/);
});

test('el asistente descarta preguntas anteriores sin respuesta antes de enviar un nuevo intento', () => {
  assert.match(app, /const conversation=\[\.\.\.assistantMessages\.filter\(\(item,index\)=>!\(index===0&&item\.role==='assistant'\)\)\]/);
  assert.match(app, /while\(conversation\[conversation\.length-1\]\?\.role==='user'\) conversation\.pop\(\)/);
  assert.match(app, /conversation\.push\(userMessage\)/);
  assert.match(app, /messages:boundedConversation\.map\(item=>\(\{role:item\.role,content:item\.content\}\)\)/);
});
