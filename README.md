# CaloriApp

Aplicación web progresiva para consultar información nutricional aproximada y registrar alimentos.

**Eslogan:** Conoce lo que comes, cuida tu bienestar.

## Funciones actuales
- Panel de resumen del día.
- Catálogo inicial de alimentos con calorías y macronutrientes estimados.
- Registro de desayuno, colación, comida y cena.
- Historial local de alimentos.
- Alimentos favoritos.
- Creación de alimentos personalizados.
- Exportación del historial a CSV.
- Diseño adaptable a teléfonos y computadoras.
- Manifiesto PWA y service worker para instalación y uso básico sin conexión.

## Tecnologías
- React + TypeScript + Vite
- Lucide React
- Web App Manifest y Service Worker
- Almacenamiento local del navegador (localStorage)
- Supabase Auth y PostgreSQL con Row Level Security (sincronización opcional)

## Requisitos
- Node.js 20 o superior
- npm

## Ejecutar en desarrollo
```bash
npm install
npm run dev
```

## Compilar para producción
```bash
npm run build
npm run preview
```

## Instalación en Android
Publica el sitio mediante HTTPS. Después abre la dirección en Chrome y utiliza el menú del navegador para seleccionar **Instalar aplicación** o **Agregar a pantalla de inicio**. La opción de instalación automática aparece cuando el navegador cumple sus criterios.

## Alcance de esta versión
CaloriApp incluye registro local, análisis visual opcional, asistente educativo y herramientas de planificación. El análisis fotográfico y el asistente requieren configurar el servicio de servidor y su clave privada. Los valores del catálogo y del análisis visual son aproximados; no sustituyen una base nutricional verificada ni orientación profesional. Las cuentas y la sincronización opcional requieren conectar un proyecto propio de Supabase siguiendo la Etapa 18.

Los datos guardados en localStorage permanecen en el navegador/dispositivo donde se registraron y pueden perderse si se borran los datos del navegador. Se recomienda descargar periódicamente un respaldo JSON y conservarlo en un lugar seguro. La restauración reemplaza los registros, favoritos y alimentos personalizados actuales después de pedir confirmación.

Los valores nutricionales son aproximados y pueden variar según la preparación y el tamaño de la porción. La aplicación es una herramienta informativa de registro; no establece objetivos nutricionales ni sustituye orientación profesional. Los datos de cada dispositivo no se sincronizan automáticamente con otros equipos.


## Etapa 1: estabilidad y protección de registros

- El guardado local utiliza una función segura que captura errores de almacenamiento del navegador, sin borrar ni migrar las claves existentes.
- La exportación CSV normal y la exportación filtrada comparten el mismo generador, incluyen encabezados consistentes, porciones, codificación UTF-8 con BOM y saltos de línea compatibles.
- Los valores de texto que podrían interpretarse como fórmulas en una hoja de cálculo se neutralizan al exportar.
- Se agregó una validación automática de compilación con GitHub Actions para los cambios de esta rama y las solicitudes de integración.
- Se mantiene la estructura de respaldo JSON versión 1 y las claves actuales de localStorage para conservar compatibilidad con datos existentes.



## Etapa 2: catálogo nutricional y porciones

- Se amplió el catálogo integrado de 15 a 47 alimentos y preparaciones, incluyendo ingredientes y comidas habituales en México.
- Se añadieron referencias de porción legibles para cada alimento.
- El formulario de alimentos personalizados ahora solicita una cantidad de referencia explícita, por ejemplo 1 taza, 100 g, 1 pieza o 240 ml.
- Los alimentos personalizados existentes mantienen sus porciones guardadas; no se realiza ninguna migración destructiva.
- Los valores del catálogo son aproximaciones orientativas y pueden variar según marca, receta, preparación y tamaño real de la porción.



## Etapa 3: fotografía y vista previa

- El formulario permite tomar una fotografía desde un dispositivo compatible o elegirla desde la galería.
- Se muestra una vista previa antes de continuar y se puede quitar la imagen.
- Se validan el tipo de archivo y un tamaño máximo de 10 MB.
- La vista previa se mantiene local en la sesión; no se sube a un servidor ni se guarda en los registros.
- La vista previa se mantiene local hasta que la persona solicita el análisis. La etapa 4 agrega el envío explícito a un servicio de IA y la revisión de sus propuestas.


## Etapa 4: análisis inteligente de fotografías

- Se agregó una función de servidor en `api/analyze-food.js` para analizar una imagen con un modelo de visión.
- El navegador reduce la imagen antes de enviarla y solo la transmite cuando la persona pulsa **Identificar alimentos**.
- El servidor usa la variable privada `OPENAI_API_KEY`; la clave nunca se coloca en el código del navegador.
- La respuesta propone alimentos, porciones y estimaciones de energía y macronutrientes. La interfaz permite editar los resultados y agregarlos individualmente al registro.
- CaloriApp no guarda las imágenes en su propio historial ni en una base de datos. Al solicitar el análisis, la imagen se transmite al proveedor de IA para procesarla y queda sujeta a sus políticas de tratamiento y retención.
- Las cantidades y nutrientes son estimaciones visuales. La persona debe revisarlas; no se deben tratar como mediciones exactas ni como metas alimentarias.

### Configuración del servicio

Esta ruta de servidor está preparada para despliegue en Vercel. En el proyecto de Vercel, agrega la variable de entorno `OPENAI_API_KEY` en **Settings → Environment Variables** y vuelve a desplegar. No uses variables con prefijo `VITE_` para secretos ni pegues la clave en archivos del repositorio.

Para desarrollo local con las funciones de Vercel, utiliza `npx vercel dev` después de vincular el proyecto y configurar la variable en el entorno local de Vercel. El comando `npm run dev` de Vite por sí solo no ejecuta la función `/api`.

El uso del análisis puede generar cargos en la cuenta del proveedor de IA. La configuración de la clave y la facturación debe gestionarla la persona adulta responsable del proyecto. Antes de publicar la función, configura límites de uso y protección contra solicitudes automatizadas en Vercel. No subas fotografías que incluyan rostros, documentos u otra información privada. La función devuelve errores si falta la clave o si el servicio no está disponible.


## Etapa 5: historial de análisis fotográficos

- Se agregó la sección **Fotos** al menú principal y móvil.
- Cada análisis correcto guarda localmente la fecha, el nombre del archivo y los alimentos/porciones/nutrientes propuestos.
- El historial conserva hasta 50 análisis recientes y permite borrarlo sin afectar los registros de comidas.
- Por privacidad y espacio, las fotografías originales no se guardan: solo se conservan los resultados textuales del análisis.
- Los registros se almacenan en el dispositivo mediante la clave `caloriapp-photo-history`; no se sincronizan entre dispositivos.
- La cantidad estimada puede expresarse en gramos, mililitros o medidas caseras y se puede corregir antes de agregar el alimento.


## Etapa 6: cantidades editables y recálculo nutricional

- El análisis visual ahora devuelve una cantidad numérica y una unidad: gramos (g), mililitros (ml), piezas o porción.
- La pantalla permite modificar la cantidad estimada antes de agregar el alimento.
- Al cambiar la cantidad, energía y macronutrientes se recalculan proporcionalmente respecto de la cantidad inicial estimada por la IA.
- Se conserva la edición manual de los valores nutricionales por si la preparación real difiere de la estimación.
- El servicio de análisis solicita valores correspondientes a la cantidad estimada visible y no presupone que todo alimento equivale a 100 g.
- El cálculo proporcional es una aproximación matemática; no corrige diferencias de receta, densidad, ingredientes ocultos ni métodos de cocción.


## Etapa 7: contexto de platillos mexicanos

- Se amplió la guía del análisis visual para reconocer, cuando sean identificables, platillos como tacos, quesadillas, sopes, tlacoyos, tostadas, tamales, enchiladas, chilaquiles, pozole, mole, menudo, tortas, pambazos, elotes y esquites.
- Para platillos compuestos, la respuesta prioriza el nombre del platillo y describe solo los componentes que realmente se distinguen.
- Se advierte al modelo que las recetas varían por región y hogar y que no debe inventar ingredientes ni cantidades de aceite, crema, queso, salsas o rellenos que no sean visibles.
- La identificación y los datos nutricionales siguen siendo aproximaciones que requieren revisión.


## Etapa 8: escáner de códigos de barras

- Se añadió una sección **Escáner** al menú principal y al menú móvil.
- En navegadores compatibles, permite fotografiar el código de barras y leerlo mediante la API BarcodeDetector del dispositivo.
- Incluye entrada manual del código como alternativa cuando el navegador no ofrece lectura de códigos en imágenes.
- Consulta Open Food Facts para obtener nombre, marca y valores nutricionales publicados por cada 100 g.
- Permite agregar el producto encontrado al registro diario usando la función de registro existente.
- Si el producto no existe o carece de datos, informa al usuario para que pueda buscarlo o crear un alimento personalizado.
- La consulta transmite el código del producto a Open Food Facts; no se envía una fotografía a ese servicio.
- La base es colaborativa y puede contener datos incompletos o incorrectos. Compara siempre la información con la etiqueta del envase.


## Etapa 9: registro de agua

- Nueva sección **Agua** en el menú principal y móvil.
- Permite registrar cantidades rápidas de 150, 250 y 500 ml, o escribir una cantidad personalizada entre 1 y 5000 ml.
- Muestra el total registrado durante el día y la hora de cada movimiento.
- Cada registro se puede eliminar individualmente; también se pueden borrar todos los movimientos del día.
- Los datos se guardan localmente en la clave `caloriapp-water-entries`.
- Se actualizó el respaldo JSON a la versión 2 para incluir el historial de agua. La importación sigue aceptando respaldos anteriores sin ese campo.
- No impone objetivos diarios ni recomendaciones rígidas de consumo; es una herramienta de registro personal.


## Etapa 10: calendario de actividad

- Nueva pestaña **Calendario** en la navegación de escritorio y móvil.
- Vista mensual con controles para cambiar de mes y regresar al día actual.
- Cada fecha indica cuántos alimentos y cuántos mililitros de bebidas se registraron.
- Al seleccionar un día, muestra los alimentos con hora, tipo y porción, además de los registros de bebidas y su suma.
- Resumen del mes con días que tuvieron actividad, alimentos registrados y volumen de bebidas anotado.
- Los datos se consultan directamente de los registros locales existentes; no se duplican ni se modifican al navegar por el calendario.
- El calendario no calcula metas ni califica los días: solo organiza la actividad guardada.


## Etapa 11: recetario

- Nueva pestaña **Recetas** con ocho preparaciones sencillas, incluyendo opciones mexicanas, desayunos, sopas y comidas rápidas.
- Búsqueda por nombre o ingrediente y filtros por categoría.
- Ficha de cada receta con ingredientes, rendimiento, tiempo aproximado y pasos de preparación.
- Notas de sustituciones y alérgenos que conviene revisar; se recuerda comprobar etiquetas y evitar contacto cruzado cuando hay alergias.
- Posibilidad de guardar recetas favoritas. Se almacenan localmente en `caloriapp-favorite-recipes`.
- Los respaldos JSON pasan a versión 3 e incluyen las recetas favoritas. Se siguen aceptando respaldos anteriores; si no contienen este campo, la lista de recetas guardadas inicia vacía.
- El recetario ofrece ideas flexibles, no planes restrictivos ni prescripciones nutricionales.


## Etapa 12: lista de compras

- Nueva pestaña **Compras** para agregar productos manualmente o desde las recetas.
- Desde la ficha de una receta se pueden enviar sus ingredientes a la lista de compras.
- Evita duplicados por nombre al combinar ingredientes de distintas recetas.
- Permite marcar productos como adquiridos, quitar elementos marcados o eliminar un producto individual.
- Cada producto añadido desde una receta conserva el nombre de su receta de origen como referencia.
- Se pueden nombrar y guardar listas para reutilizarlas posteriormente; se conservan las últimas 20 listas en el dispositivo.
- Las listas activas y el historial se incluyen en el respaldo JSON versión 4. Los respaldos de versiones anteriores siguen siendo aceptados y comienzan con listas vacías.
- La información permanece en el almacenamiento local del navegador; no se sincroniza entre dispositivos.


## Etapa 13: planificador semanal

- Nueva pestaña **Menú semanal** con navegación por semanas y acceso rápido a la semana actual.
- Organización de recetas por día y espacio de comida: desayuno, comida, cena y colación.
- Cada espacio permite elegir, cambiar o quitar una receta del menú.
- Los días pueden quedar vacíos y las recetas pueden repetirse libremente.
- Acción para enviar a la lista de compras los ingredientes de todas las recetas planificadas para esa semana; se evitan duplicados existentes.
- El plan se guarda localmente en `caloriapp-meal-plan` y se incluye en el respaldo JSON versión 5.
- Los respaldos previos siguen siendo compatibles; si no contienen planificación, el calendario semanal inicia vacío.
- No calcula objetivos calóricos ni prescribe cantidades o restricciones alimentarias.


## Etapa 14: asistente educativo de alimentación

- Nueva pestaña **Asistente** con chat, sugerencias de preguntas y estados de carga y error.
- Puede explicar información general de alimentos, sugerir combinaciones de ingredientes y orientar sobre recetas del catálogo.
- La conversación se mantiene temporalmente en la pantalla y no se guarda en el historial ni en los respaldos locales.
- Nuevo endpoint de servidor `api/nutrition-assistant.js`; utiliza `OPENAI_API_KEY` como secreto del servidor y el modelo `gpt-4o-mini`.
- Valida método HTTP, estructura, número y longitud de mensajes; limita el contexto enviado a 12 mensajes y las respuestas a 500 tokens.
- Instrucciones de seguridad: no ofrece dietas restrictivas, metas de peso, objetivos calóricos personales ni diagnósticos. Para dudas clínicas o alergias remite a profesionales de salud.
- Para activarlo, desplegar en Vercel y configurar la variable privada `OPENAI_API_KEY`. El uso de la API puede generar cargos; la configuración y facturación deben quedar bajo supervisión de una persona adulta.
- El chat no estará disponible en una vista previa estática o en `npm run dev` sin un entorno que ejecute las funciones de Vercel.


## Etapa 15: preferencias alimentarias

- Nueva pestaña **Preferencias** para registrar alimentos que gustan, ingredientes que se prefieren evitar y alergias que se desean tener presentes.
- El recetario prioriza coincidencias con gustos y oculta recetas que coinciden con ingredientes evitados o grupos de alérgenos reconocidos.
- La información se guarda únicamente en el almacenamiento local del navegador; no se envía al endpoint del asistente.
- El respaldo JSON se actualiza a versión 6 e incluye las preferencias. Los respaldos anteriores siguen siendo compatibles y se importan con preferencias vacías.
- Se pueden quitar preferencias individualmente o borrar todo el perfil desde el panel.
- **Límite importante:** el filtro es orientativo, no garantiza que una receta sea segura, no detecta contaminación cruzada y no reemplaza etiquetas, fabricantes ni asesoría profesional. No debe usarse como único control ante una alergia.


## Etapa 16: estadísticas comparativas y reportes

- La pestaña **Progreso** permite elegir el mes que se desea consultar.
- Compara el mes elegido con el mes calendario anterior: registros de alimentos, días con actividad y agua registrada.
- Conserva la gráfica de actividad de los últimos siete días y añade el resumen de agua registrado en ese periodo.
- Desglosa los registros por desayuno, colación, comida y cena.
- Permite descargar un CSV con la comparación mensual.
- Las estadísticas son descriptivas: no establecen objetivos, límites ni calificaciones de alimentación.


## Etapa 17: recordatorios locales configurables

- Nueva pestaña **Recordatorios** para crear hasta 20 avisos diarios con nombre y hora local del dispositivo.
- Incluye ideas rápidas para registrar una comida, hacer una pausa para tomar agua o revisar el menú semanal.
- Cada aviso se puede activar, pausar o eliminar individualmente.
- La app solicita permiso de notificaciones solo después de que la persona pulsa el botón correspondiente; no solicita permiso automáticamente al abrir.
- Los recordatorios se guardan localmente en `caloriapp-reminders` y se incluyen en el respaldo JSON versión 7. Los respaldos anteriores se siguen aceptando y comienzan con una lista de recordatorios vacía.
- La comprobación se realiza mientras la aplicación permanece abierta o ejecutándose en segundo plano en la pestaña. Al cerrar completamente la app o el navegador, los avisos no se ejecutan; para notificaciones fiables con la app cerrada se necesita un servicio push de servidor.
- La aplicación evita repetir el mismo aviso más de una vez al día por recordatorio en el mismo navegador.


## Etapa 18: cuentas opcionales y respaldo privado en la nube

- Se agregó una pestaña **Nube** con acceso mediante enlace mágico enviado por correo; CaloriApp no solicita ni almacena contraseñas.
- Se incorporó el cliente oficial de Supabase y la autenticación conserva la sesión en el navegador.
- La sincronización es manual: **Guardar respaldo** sube una copia completa de los datos del dispositivo y **Restaurar desde la nube** descarga la copia después de pedir confirmación. No se sincroniza ni sobrescribe información automáticamente.
- Cada cuenta tiene una sola fila en `public.user_app_data`. La migración `supabase/migrations/202612020001_cloud_sync.sql` habilita Row Level Security (RLS) y permite a cada usuario consultar, insertar y actualizar únicamente su propia fila.
- El respaldo JSON ahora es versión 8 e incluye el historial de análisis fotográficos (resultados y estimaciones, no imágenes originales). La importación sigue aceptando respaldos anteriores.
- Los datos locales siguen funcionando sin Supabase. La cuenta y la nube son opcionales; conserva también un respaldo JSON independiente.
- La nube contiene registros de alimentos, favoritos, alimentos personalizados, resultados de fotos, agua, recetas favoritas, listas, plan semanal, preferencias y recordatorios. No se guardan imágenes originales ni conversaciones del asistente.

### Configurar Supabase

1. Crea un proyecto en Supabase y abre **SQL Editor**.
2. Copia y ejecuta el contenido de `supabase/migrations/202612020001_cloud_sync.sql`.
3. En **Project Settings → API**, copia la Project URL y la Publishable key (o la clave anon heredada).
4. En el despliegue de Vercel agrega estas variables públicas de cliente:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. En **Authentication → URL Configuration**, registra la URL de CaloriApp como Site URL y Redirect URL.
6. Vuelve a desplegar. En desarrollo local, crea `.env.local` usando `.env.example` como guía y reinicia Vite.
7. Abre CaloriApp → **Nube**, solicita el enlace por correo y ábrelo en el mismo navegador. Después puedes guardar o restaurar una copia.

**Seguridad:** nunca uses la clave `service_role` en el navegador, en GitHub ni en una variable `VITE_`. La Publishable/anon key está diseñada para el cliente y la protección real de las filas depende de RLS. No desactives RLS. Configura límites de autenticación y correo en Supabase. La sincronización envía información personal de los registros a un servicio externo y solo ocurre al pulsar el botón; úsala únicamente si estás de acuerdo con ese almacenamiento y con ayuda de una persona adulta de confianza. La política RLS evita que una cuenta lea la fila de otra, pero no sustituye la seguridad de la cuenta de correo ni una copia de respaldo adicional.


## Etapa 19: control de versiones y conflictos del respaldo en la nube

- La pestaña **Nube** permite consultar la fecha de la última copia remota antes de restaurar o guardar.
- Antes de subir datos, CaloriApp consulta la marca de tiempo actual de Supabase.
- Si la copia remota cambió desde la última fecha conocida por este dispositivo, muestra una confirmación adicional con la fecha detectada.
- Si todavía no se había consultado la copia remota, también advierte que ya existe un respaldo antes de permitir reemplazarlo.
- Después de guardar o restaurar, actualiza la fecha conocida en la pantalla.
- La sincronización continúa siendo manual: no combina registros automáticamente ni reemplaza datos sin confirmación.
- La comprobación depende de que Supabase esté configurado y accesible; conserva respaldos JSON independientes como medida adicional.


## Etapa 20: accesibilidad y navegación

- Se agregó un enlace visible al recibir foco para saltar directamente al contenido principal.
- Se identificaron las regiones principales de navegación y el área de contenido.
- Se añadieron nombres accesibles a controles que antes dependían solo de iconos o textos emergentes.
- Las ventanas de edición, registro y creación se identifican como diálogos y quedan asociadas a sus títulos.
- Los controles muestran un indicador claro al navegar con teclado.
- Se respeta la preferencia del sistema para reducir animaciones y transiciones.
- Se añadió soporte de foco en modos de alto contraste y límites de altura/desplazamiento para diálogos en pantallas pequeñas.

Estas mejoras facilitan el uso con teclado y tecnologías de asistencia, pero no sustituyen una auditoría completa con lectores de pantalla y pruebas manuales en distintos dispositivos.


## Etapa 21: funcionamiento sin conexión más seguro

- Se actualizó el service worker a una caché versionada nueva y se limpian las versiones antiguas al activar la actualización.
- La instalación no falla si un recurso del shell no está disponible temporalmente; cada recurso principal se intenta guardar de forma independiente.
- Las navegaciones usan estrategia red primero y muestran el HTML guardado cuando no hay conexión.
- La caché se limita al HTML de la aplicación y a archivos estáticos propios bajo `/assets/`, además del manifiesto y el icono. Se excluyen explícitamente las rutas `/api/`, las solicitudes externas, Supabase, OpenAI y Open Food Facts.
- Se rechazan respuestas que indiquen `private` o `no-store`; no se guardan respuestas dinámicas ni datos personales en la caché del service worker.
- La interfaz muestra si el dispositivo tiene conexión. Los registros y herramientas locales siguen dependiendo del almacenamiento del navegador; las funciones de IA, consultas de códigos de barras y sincronización en la nube necesitan internet.
- Esta etapa no borra ni migra `localStorage`, no modifica los respaldos JSON y no cambia la sincronización manual.
- El funcionamiento offline depende de que la aplicación se haya abierto previamente con conexión y de que el navegador conserve su caché. No sustituye la descarga periódica de un respaldo JSON.


## Etapa 22: experiencia móvil y navegación adaptable

- La barra inferior móvil muestra accesos directos a Inicio, Alimentos, Recetas y Compras.
- El botón **Más** abre un panel desplegable con el resto de las secciones; la sección seleccionada queda resaltada y el panel se cierra al navegar.
- La navegación móvil usa áreas táctiles más amplias, respeta el espacio seguro inferior de dispositivos con gestos y permite desplazarse por el menú cuando hay muchas secciones.
- Se ajustaron el encabezado, las tarjetas, los filtros y los diálogos para pantallas estrechas; los diálogos aparecen desde la parte inferior y mantienen desplazamiento interno.
- Los campos de formulario en móvil usan tamaño de texto legible para evitar zoom automático del navegador.
- Los cambios son de presentación y navegación: no alteran registros, claves de almacenamiento, respaldos ni servicios externos.


## Etapa 23: seguridad y privacidad

- La importación de respaldos JSON limita el archivo a 10 MB y comprueba el tamaño de las colecciones principales antes de procesarlas.
- Los alimentos importados deben tener nombres y porciones acotados y valores numéricos finitos dentro de rangos razonables. Si la validación falla, no se reemplazan los datos actuales.
- El endpoint de análisis fotográfico comprueba que el contenido sea una imagen JPEG, PNG o WebP codificada en Base64, con tamaño máximo y formato Base64 válido.
- El endpoint del asistente valida el orden alternado de los mensajes, exige que la conversación empiece y termine con un mensaje del usuario y limita el tamaño total del contexto.
- Las respuestas de ambos endpoints usan encabezados para impedir almacenamiento en caché y evitar interpretación de contenido como HTML.
- Se agregó vercel.json con encabezados HTTP: protección contra MIME sniffing, bloqueo de iframes externos, política de referencia, permisos limitados para cámara/micrófono/geolocalización y HSTS para HTTPS.
- La migración de Supabase mantiene Row Level Security: cada cuenta autenticada solo puede consultar, insertar y actualizar su propia fila.
- No se agregaron secretos al repositorio. Las claves de OpenAI deben permanecer como variables privadas del servidor; las claves service_role de Supabase nunca deben exponerse en el navegador.
- Los respaldos JSON contienen información personal de uso de la aplicación. Guárdalos en un lugar privado y no los compartas en chats o repositorios públicos.
- localStorage no está cifrado por CaloriApp: cualquier persona con acceso al perfil del navegador o dispositivo podría acceder a los datos. Usa bloqueo del dispositivo y evita registrar información que no quieras guardar en ese equipo.
- Estas medidas reducen errores y exposición accidental, pero no sustituyen límites de uso/rate limiting en el proveedor, revisión de despliegue ni una auditoría de seguridad independiente.


## Etapa 24: centro de notificaciones y actividad

- Se agregó una sección **Notificaciones** para consultar actividad reciente dentro de CaloriApp.
- Registra recordatorios enviados, cambios de permisos de notificación, exportaciones e importaciones de respaldos, y resultados de guardado/restauración en Supabase.
- Cada aviso muestra tipo, fecha y hora; puede marcarse individualmente como leído, marcar todos como leídos o eliminarse.
- El historial se guarda localmente en la clave `caloriapp-activity-notices` y conserva hasta 100 avisos recientes.
- El historial de actividad no se incluye en los respaldos JSON ni en la copia de Supabase; permanece en el navegador donde se generó.
- Los avisos del centro no equivalen a notificaciones push. Los recordatorios siguen dependiendo de que el navegador ejecute la aplicación; el centro permite consultar los avisos que sí llegaron a generarse.
- El centro no cambia ni elimina los registros de comidas, agua, preferencias, listas o respaldos.


## Etapa 25: configuración general y apariencia

- Se agregó una sección **Configuración** con acceso desde el menú lateral y el menú móvil.
- Permite elegir entre cuatro acentos visuales (verde, azul, violeta y ámbar), activar una vista compacta, reforzar el contraste y reducir animaciones.
- Las preferencias visuales se guardan localmente en `caloriapp-settings`, se validan al cargar y no modifican comidas, agua, preferencias alimentarias ni otros registros.
- Los accesos rápidos llevan a preferencias alimentarias, recordatorios, centro de actividad y respaldo en la nube.
- La sección reúne exportación CSV, descarga de respaldo JSON y restauración de respaldos. La administración de alimentos personalizados y el borrado local permanecen disponibles en la sección de datos.
- Los ajustes de apariencia son específicos del navegador/dispositivo; no se incluyen en respaldos JSON ni en la sincronización de Supabase.
- El restablecimiento de apariencia no borra información personal. El borrado de datos locales sigue siendo una acción separada y requiere confirmación.


## Etapa 26: pruebas automáticas y control de calidad

- Se extrajeron utilidades puras de validación de alimentos, lectura/escritura JSON local y generación CSV a `src/lib/quality.js`, manteniendo las mismas reglas de validación y almacenamiento que usa la aplicación.
- Se agregó una suite con el ejecutor nativo `node:test`, sin añadir dependencias externas.
- Las pruebas cubren objetos inválidos, límites y valores numéricos de alimentos, JSON corrupto o almacenamiento bloqueado, escritura fallida, neutralización de fórmulas CSV, escape de comillas, BOM UTF-8 y saltos de línea CRLF.
- Se agregó el comando `npm test` y el flujo de GitHub Actions ahora ejecuta las pruebas antes de compilar con TypeScript y Vite.
- Para ejecutar localmente: `npm test`; para validar la aplicación completa: `npm run build`.
- Esta etapa automatiza pruebas unitarias de utilidades críticas. No reemplaza pruebas manuales de cámara, permisos, Supabase, navegación real ni pruebas en dispositivos físicos.


## Etapa 27: pruebas de integración y paquete PWA

- Se añadieron pruebas de contrato para verificar que las 17 secciones principales estén declaradas y que la navegación móvil conserve controles accesibles para abrir/cerrar el menú “Más”.
- Se comprueba la presencia de etiquetas y semántica accesible en formularios y diálogos.
- Se agregó un smoke test que levanta el paquete compilado con Vite Preview y consulta el HTML, JavaScript, CSS, manifiesto, service worker e icono.
- También valida propiedades clave del manifiesto instalable y que el service worker mantenga fuera del caché estático las rutas API.
- Comandos: `npm test`, `npm run build` y `npm run test:smoke`.
- Estas comprobaciones automatizadas verifican estructura, accesibilidad declarada y recursos servidos; no simulan clics reales ni sustituyen pruebas manuales en Android, Windows o navegadores físicos.


## Etapa 28: refinamiento de experiencia y accesibilidad

- Los errores de análisis fotográfico, consulta de códigos de barras y asistente educativo se anuncian como alertas para lectores de pantalla.
- Las acciones asíncronas de análisis, asistente y respaldo en la nube exponen su estado ocupado mediante `aria-busy` y mantienen los controles deshabilitados mientras trabajan para evitar envíos repetidos.
- Se reforzó el indicador visible de foco para navegación con teclado y se uniformó el aspecto de controles deshabilitados.
- Se respeta también la preferencia de reducción de movimiento del sistema operativo.
- Los cambios son de interacción y presentación: no alteran registros, almacenamiento, respaldos, autenticación ni servicios externos.
- La validación automática comprueba los contratos de accesibilidad y estados de carga; no sustituye pruebas manuales con teclado, lector de pantalla y dispositivos físicos.


## Etapa 29: instalación y actualización de la PWA

- Se unificó el color del navegador con el color principal del manifiesto.
- El manifiesto declara explícitamente el ámbito de la app, modo independiente, orientación adaptable y preferencia por instalación web.
- Se versionó el shell offline a `caloriapp-shell-v4`; al activar la nueva versión se limpian cachés antiguas de CaloriApp.
- La aplicación solicita al navegador comprobar si hay una versión nueva del service worker. Cuando una versión nueva toma el control de una página que ya estaba controlada, la página se recarga una sola vez para usar los archivos actualizados. La primera instalación no fuerza una recarga.
- Si el navegador no permite registrar el service worker, la aplicación sigue cargando en modo web normal.
- Se agregaron pruebas automáticas del manifiesto, registro, comprobación y activación del service worker.
- La instalación requiere publicar el sitio en HTTPS (localhost sirve para pruebas). No se ha comprobado la instalación real en un teléfono o PC ni la publicación en una tienda de aplicaciones.

## Etapa 30: experiencia de instalación

- Se reemplazó el aviso emergente genérico por mensajes dentro de la interfaz para explicar el resultado o la disponibilidad de instalación.
- El botón de instalación utiliza el evento nativo beforeinstallprompt cuando el navegador lo ofrece y comunica si el usuario aceptó o pospuso la instalación.
- Se detecta cuando la aplicación ya se ejecuta en modo independiente y se escucha el evento appinstalled para reflejar el estado instalado.
- La configuración incluye instrucciones para Android (Chrome/Edge), iPhone/iPad (Safari) y Windows (Edge/Chrome), además de la condición HTTPS.
- Las instrucciones son alternativas manuales: el navegador puede cambiar sus menús y no todos ofrecen el evento de instalación automática.
- Se añadieron pruebas de contrato para los estados, eventos e instrucciones visibles.
- No se modifican los datos guardados ni las funciones de nutrición. La instalación real debe comprobarse en cada navegador/dispositivo después de publicar la app por HTTPS.

## Etapa 31: protección al sincronizar y restaurar

- Antes de restaurar una copia de Supabase, CaloriApp solicita confirmación y descarga automáticamente un respaldo JSON de los datos locales actuales.
- Después de descargar la copia local, vuelve a solicitar confirmación antes de reemplazar los registros del dispositivo.
- Se valida el tamaño del respaldo antes de subirlo o restaurarlo desde la nube (límite de 10 MB, coherente con la importación JSON).
- Si la copia remota excede el límite, la restauración se detiene sin reemplazar los datos locales.
- La sincronización sigue siendo manual: no se envían datos en segundo plano ni se combinan registros automáticamente.
- Se añadieron pruebas de contrato para verificar la descarga preventiva y los límites de tamaño.
- Se conserva la copia descargada en el dispositivo del usuario; conviene guardarla en un lugar privado.

## Etapa 32: panel de diagnóstico

- Se agregó una sección Diagnóstico al menú de la aplicación.
- La comprobación revisa almacenamiento local con una clave temporal que se elimina al terminar, estado de conexión del navegador, referencia al manifiesto PWA, registro activo del service worker y capacidad de preparar archivos descargables.
- Si Supabase está configurado y el navegador indica conexión, realiza una consulta mínima a `user_app_data` para comprobar que el servicio y la tabla responden. No descarga filas ni datos personales.
- Si Supabase no está configurado o no hay conexión, muestra un aviso en lugar de marcarlo como error.
- Se agregó un acceso para descargar el respaldo JSON actual desde el mismo panel.
- Se explica que el diagnóstico es básico y no sustituye pruebas reales de sincronización/restauración entre dispositivos.
- Se añadieron pruebas de contrato para la comprobación y sus límites.

## Etapa 33: panel principal y gráficas interactivas

- Se renovó el aspecto del panel de bienvenida y las tarjetas de resumen con profundidad visual sutil, gradientes suaves y estados hover.
- Se agregó una gráfica de actividad con selector interactivo de 7 o 30 días, basada en la cantidad de registros guardados.
- Se añadió un resumen por momentos del día (desayuno, comida, cena y colación) para los registros de hoy.
- Los paneles incluyen accesos directos al progreso y al registro de alimentos.
- La gráfica representa actividad de registro, no objetivos de alimentación, calorías recomendadas ni metas corporales.
- Se añadieron pruebas de contrato para los rangos y la presentación accesible.
- La información se calcula a partir de los datos locales existentes; no se modifica ni elimina ningún registro.

## Etapa 34: revisión mejorada del reconocimiento fotográfico

- Cada alimento detectado ahora muestra un indicador textual orientativo de coincidencia visual (alta, media o poco clara), sin presentarlo como una medición de exactitud.
- La descripción de la porción y las observaciones de la estimación se pueden editar antes de guardar.
- Se puede descartar individualmente una detección que no corresponda a lo que aparece en la fotografía.
- La cantidad estimada conserva su unidad original; al cambiarla, los valores se recalculan proporcionalmente a la propuesta inicial. No se convierten unidades incompatibles automáticamente.
- Se aclara que los ingredientes ocultos, la receta y la perspectiva pueden afectar los valores.
- Se libera el recurso temporal de vista previa al cambiar o quitar la fotografía y se cierra el bitmap incluso si falla la preparación de la imagen.
- Los resultados siguen requiriendo revisión humana y las estimaciones no son mediciones exactas ni metas personales.


## Etapa 36: historial de comidas agrupado

- Los alimentos agregados durante una misma sesión de registro comparten un identificador de comida.
- El historial presenta cada sesión como una tarjeta con fecha, hora, tipo de comida, cantidad de alimentos y suma aproximada de sus valores registrados.
- Cada alimento conserva sus acciones individuales para editarlo o eliminarlo sin afectar los demás elementos de la comida.
- Los registros antiguos que no tengan identificador siguen apareciendo agrupados por fecha, tipo y hora como compatibilidad de lectura.
- Los respaldos JSON pasan a versión 9 e incluyen el identificador opcional; la importación conserva la compatibilidad con respaldos anteriores.
- No se eliminan ni se recalculan los datos existentes. Los totales son descriptivos y aproximados.


## Etapa 37: repetir una comida desde el historial

- Cada tarjeta del historial incorpora la acción **Repetir esta comida**.
- La acción crea un nuevo registro con todos los alimentos y porciones de esa comida, usando la fecha y hora actuales.
- Los elementos copiados comparten un identificador de grupo nuevo; editar o eliminar la copia no modifica la comida original.
- Se conservan los datos nutricionales aproximados ya registrados, sin volver a analizarlos ni modificarlos.
- Al terminar, se limpian los filtros del historial para que el nuevo registro pueda localizarse.
- Se añadió una prueba de contrato para verificar la creación de un grupo independiente.


## Etapa 38: eliminación de una comida completa desde el historial

- Cada tarjeta agrupada incorpora la acción **Eliminar comida completa**.
- Antes de borrar, CaloriApp muestra una confirmación e indica que la acción no se puede deshacer.
- La eliminación retira únicamente los elementos que pertenecen a esa tarjeta, tanto en grupos nuevos como en registros antiguos agrupados.
- Los demás registros, alimentos personalizados, favoritos y respaldos no se modifican.
- Se añadió una prueba de contrato para verificar que la operación se limita a los identificadores del grupo seleccionado.


## Etapa 39: búsqueda y ordenamiento del historial

- Se añadió un campo de búsqueda que filtra alimentos por nombre o descripción de porción.
- Se mantienen los filtros existentes por fecha y tipo de comida.
- Se puede ordenar el historial por registros más recientes, más antiguos o nombre de alimento de A a Z.
- El botón para limpiar filtros restablece la búsqueda, fecha, tipo y orden predeterminado.
- Los filtros solo afectan la vista y la exportación filtrada; no modifican ni eliminan registros guardados.
- Se adaptó la distribución de controles a pantallas medianas y móviles.
- Se añadieron pruebas de contrato para búsqueda, ordenamiento y controles.


## Etapa 40: edición de comidas y mejoras del catálogo

- Se puede editar de una sola vez el tipo, fecha y hora de una comida agrupada; los cambios se aplican únicamente a los alimentos que pertenecen a ese registro.
- La edición individual de nombre, porción y valores aproximados se mantiene disponible desde cada alimento.
- Se puede duplicar un alimento del historial como un registro nuevo e independiente, con fecha, hora e identificador de grupo propios; el original no se modifica.
- El catálogo ahora permite filtrar por categorías orientativas (frutas, verduras, lácteos, proteínas, cereales y tubérculos, platillos y bebidas).
- La búsqueda incluye nombre y descripción de porción, ignora diferencias entre mayúsculas y acentos y presenta resultados en orden alfabético.
- Los filtros solo afectan la vista; no cambian los datos guardados ni el formato de los respaldos.


## Etapa 41: administración de alimentos personalizados

- Se pueden editar el nombre, la porción de referencia y los valores nutricionales aproximados de los alimentos creados por el usuario.
- La edición conserva los registros históricos: actualizar el catálogo no reescribe las comidas que ya se guardaron.
- Si se cambia el nombre, se actualiza también el nombre del favorito correspondiente.
- Se evita crear alimentos duplicados frente al catálogo base o al catálogo personalizado; la comparación ignora mayúsculas y acentos.
- Se añadió un acceso directo para crear alimentos desde Configuración y se mejoró la presentación en pantallas pequeñas.


## Etapa 42: creador de recetas y cálculo por porción

- Se agregó un creador para guardar recetas propias con nombre, categoría, tiempo, número de porciones e instrucciones.
- Los ingredientes se eligen del catálogo de alimentos y se registra cuántas porciones de referencia aporta cada uno.
- CaloriApp suma las calorías, proteínas, carbohidratos y grasas estimadas de los ingredientes y muestra el cálculo total dividido entre las porciones indicadas.
- Las recetas personalizadas se guardan localmente y pueden consultarse, eliminarse o enviarse a la lista de compras.
- Las cifras son aproximadas: dependen de los datos del catálogo, las cantidades reales y la preparación.


## Etapa 43: edición de recetas personalizadas

- Las recetas guardadas ahora pueden abrirse en un editor para cambiar nombre, categoría, porciones, tiempo, ingredientes e instrucciones.
- Las cantidades de cada ingrediente se pueden ajustar directamente; los valores nutricionales por porción se recalculan con las cantidades actualizadas.
- Se puede agregar otro ingrediente desde el catálogo o quitar uno que ya no se utilice.
- Al guardar una edición se conserva el identificador y la fecha de creación de la receta, y no se crean copias duplicadas.
- La aplicación valida que las cantidades sean mayores que cero y que el número de porciones esté dentro del rango permitido.


## Etapa 44: menú semanal conectado con recetas propias

- El planificador semanal permite elegir tanto recetas del recetario como recetas personalizadas guardadas.
- La generación de compras reúne ingredientes de todas las recetas programadas durante la semana seleccionada.
- Los ingredientes repetidos del mismo alimento y porción en recetas personalizadas se agrupan sumando sus cantidades.
- También se eliminan nombres duplicados y se respetan los productos que ya estaban en la lista de compras.
- Los cambios de un día o espacio del menú no modifican los demás espacios planificados.


## Etapa 45: calendario de menú y reutilización de semanas

- El calendario mensual ahora identifica también los días que tienen recetas planeadas, sin confundirlas con alimentos ya registrados.
- El detalle de cada fecha muestra por separado alimentos registrados, bebidas y recetas programadas, incluyendo recetas personalizadas.
- El resumen mensual incorpora el total de comidas planeadas y una leyenda visual propia.
- El planificador permite copiar las siete jornadas de la semana anterior a la semana visible.
- Antes de reemplazar espacios ya ocupados en la semana destino, solicita confirmación; las demás semanas permanecen intactas.
- La copia conserva los identificadores de receta y genera identificadores nuevos para las entradas copiadas.
- Se mantienen separados los datos planeados y el historial real de alimentos: copiar un menú no registra automáticamente alimentos consumidos.


## Etapa 46: seguimiento de comidas preparadas

- Cada receta del menú semanal puede marcarse como preparada o volver a quedar pendiente.
- El calendario permite cambiar ese estado directamente desde el detalle del día.
- Las comidas preparadas se distinguen visualmente de las que siguen planeadas.
- El estado se conserva al guardar los datos locales y se incluye en el respaldo existente.
- La importación mantiene compatibilidad con respaldos anteriores: si una entrada no contiene el campo de estado, se considera pendiente.
- Al copiar un menú a otra semana, las recetas copiadas comienzan como pendientes; el historial de preparación de la semana original no se altera.
- Marcar una receta como preparada no crea registros de consumo ni modifica las estadísticas nutricionales.


## Etapa 47: plantillas de menú semanal

- Puedes guardar el menú de la semana visible con un nombre propio y reutilizarlo en otras semanas.
- Las plantillas guardan el día, el tipo de comida, la receta y, cuando existe, una nota breve; no duplican registros de alimentos ni información nutricional.
- Al aplicar una plantilla se pide confirmación si la semana de destino ya tiene comidas planeadas. Las demás semanas no se modifican.
- Las nuevas comidas aplicadas comienzan como pendientes, aunque la semana original tenga recetas marcadas como preparadas.
- Puedes eliminar plantillas sin afectar los menús que ya estaban planeados.
- Las plantillas se incluyen en los respaldos JSON y se validan al restaurar; los respaldos anteriores que no las contienen siguen siendo compatibles.


## Etapa 48: organización de la lista de compras

- La lista muestra una barra de progreso que se actualiza al marcar o desmarcar productos.
- Puedes filtrar para ver todos los productos, solo los pendientes o los que ya marcaste.
- Los filtros no cambian ni eliminan productos; puedes volver a la vista completa en cualquier momento.
- La acción para quitar productos marcados se mantiene disponible.


## Etapa 49: combinar listas de compras guardadas

- Las listas anteriores ahora ofrecen una opción para combinar sus productos con la lista actual.
- Los productos actuales se conservan y los nuevos se agregan como pendientes.
- Se omiten duplicados al comparar nombres sin distinguir mayúsculas ni acentos, incluyendo duplicados dentro de la lista guardada.
- La acción de cargar una lista completa sigue disponible y continúa pidiendo confirmación antes de reemplazar el contenido actual.
- No se modifica la información nutricional ni los registros de alimentos.


## Etapa 50: edición de productos de compra

- Puedes corregir el nombre de un producto directamente desde la lista.
- La edición conserva el estado marcado y el origen del producto.
- Se impiden nombres vacíos y duplicados, ignorando mayúsculas y acentos.
- Enter guarda el cambio y Escape lo cancela; también hay botones accesibles para guardar, cancelar y editar.
- La información de nutrición y los registros de alimentos no se modifican.


## Etapa 51: orden alfabético de productos

- La lista de compras ahora se puede ordenar por nombre de producto, ignorando mayúsculas y acentos.
- El selector funciona junto con los filtros de todos, pendientes y marcados.
- El orden de agregado sigue siendo la opción inicial y el ordenamiento solo afecta la vista; no cambia los datos guardados.


## Etapa 52: exportación de listas de compras

- Puedes descargar la lista actual como un archivo CSV.
- El archivo incluye nombre del producto, estado (marcado o pendiente) y origen cuando está disponible.
- La exportación usa el mismo escape seguro de campos CSV que los demás informes de la aplicación.
- Exportar no cambia ni elimina la lista guardada.


## Etapa 53: renombrar listas guardadas

- Puedes cambiar el nombre de una lista anterior sin cargarla ni modificar sus productos.
- No se permiten nombres vacíos ni nombres duplicados al ignorar mayúsculas y acentos.
- Enter guarda el nombre y Escape cancela la edición; los botones también permiten guardar o cancelar.
- El cambio se conserva en los datos locales y en los respaldos existentes.


## Etapa 54: confirmación al eliminar listas guardadas

- Antes de eliminar una lista anterior, CaloriApp pide confirmación e identifica su nombre.
- Si cancelas, la lista y sus productos guardados permanecen intactos.
- Confirmar elimina solo esa lista del historial; los productos de la lista actual no cambian.


## Etapa 55: búsqueda en la lista de compras

- Puedes buscar productos por nombre sin distinguir mayúsculas ni acentos.
- La búsqueda se combina con los filtros de estado y el orden elegido.
- Si no hay coincidencias, puedes limpiar la búsqueda y los filtros con una sola acción.
- Buscar solo cambia la vista; no altera los productos guardados.


## Etapa 56: exportación del menú semanal

- Puedes descargar la planificación de la semana visible como CSV.
- El archivo incluye fecha, momento de comida, nombre de la receta (incluidas las recetas propias) y si está preparada o planeada.
- Las filas se ordenan por fecha y momento de comida.
- La exportación no crea registros de consumo ni modifica la planificación.


## Etapa 57: notas para comidas planeadas

- Cada comida del plan semanal puede incluir una nota breve de hasta 200 caracteres, por ejemplo un recordatorio de preparación.
- Las notas aparecen también en el detalle del día del calendario y en la exportación CSV semanal.
- El respaldo acepta estas notas opcionales y mantiene compatibilidad con planes anteriores que no las contienen.
- Las notas no crean registros de alimentos ni cambian el estado de preparación.


## Etapa 58: notas en plantillas semanales

- Guardar un menú como plantilla conserva también las notas opcionales de cada comida.
- Al aplicar una plantilla, las notas se copian junto con la receta y cada comida comienza como pendiente.
- Las plantillas antiguas sin notas siguen siendo válidas; las notas se validan con el mismo límite de 200 caracteres.
- La copia de una semana anterior ya conserva sus notas y reinicia únicamente el estado de preparación.


## Etapa 59: vaciar una semana del planificador

- La acción Vaciar semana retira las comidas planeadas de los siete días visibles después de pedir confirmación.
- Solo afecta la semana actual; las demás semanas, las plantillas y los registros de alimentos se conservan.
- El botón se desactiva si la semana no contiene comidas planeadas.


## Etapa 60: prevención de nombres duplicados en plantillas

- La última etapa refuerza el guardado de plantillas semanales: no acepta nombres que solo cambien por mayúsculas o acentos.
- La comparación mantiene la escritura original del nombre y solo normaliza para detectar duplicados.
- Se añadieron pruebas de contrato para esta regla.


## Etapa 61: agregar varios productos de compra

- Puedes pegar o escribir varios productos, uno por línea, y agregarlos en una sola acción.
- Las líneas vacías y los nombres duplicados se omiten; la comparación ignora mayúsculas y acentos.
- Los productos existentes conservan su nombre, origen y estado; los productos nuevos empiezan pendientes.


## Etapa 62: menú móvil superior y accesible

- En pantallas pequeñas, el menú principal se abre desde un botón ubicado en la esquina superior derecha.
- El panel reúne las secciones y accesos de la aplicación; al elegir una sección, se cierra automáticamente.
- Se puede cerrar con el botón de cierre, tocando el fondo exterior o pulsando Escape con un teclado conectado.
- El control comunica su estado con atributos accesibles y mantiene la navegación de escritorio.
- Se añadieron pruebas de contrato para verificar la apertura, el cierre y el comportamiento con Escape.


## Etapa 63: adaptación integral para celulares

- Los formularios, selectores y áreas de texto se acomodan en una sola columna en pantallas pequeñas y evitan que el teclado amplíe la página.
- Los botones principales tienen un área de toque más cómoda y permiten distribuir el texto en varias líneas.
- Los controles del planificador y de la lista de compras se reorganizan verticalmente para evitar desbordamientos.
- Los detalles de recetas se muestran como un panel adaptable a la altura disponible de la pantalla.
- Se ajustan tarjetas, calendario, actividad, configuración, imágenes y bloques de código para mantener el contenido dentro del ancho del dispositivo.
- Se agregaron reglas específicas para celulares compactos y pruebas de contrato para los principales ajustes responsivos.
- No se modifican los registros ni los datos guardados.


## Etapa 64: accesos rápidos para uso con una mano

- En la pantalla de inicio móvil aparece una barra inferior con acceso directo para registrar alimentos.
- Un segundo acceso abre la sección de fotografías para continuar con el flujo de identificación de alimentos.
- La barra respeta el área segura inferior de los teléfonos y deja espacio al contenido para que no quede oculto.
- Los accesos solo aparecen en la pantalla de inicio y en tamaños móviles; el diseño de escritorio permanece igual.
- Se agregaron pruebas de contrato para verificar los accesos y su comportamiento táctil.
