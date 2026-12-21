# Mi Pacto

Aplicación en español para hábitos semanales, ciclos, metas personales y logros. El símbolo se ha redibujado en SVG a partir de la referencia del Teide, la escalera y la estrella. Usa fuentes locales Lora y DM Sans, dos temas y una ilustración panorámica original.

## Arranque local

Requiere Node.js 22 o 24 y npm. Ejecuta estos comandos desde la carpeta del proyecto.

```sh
npm ci
npm run dev
```

Abre http://localhost:3000. Sin variables de Supabase la app usa solo el almacenamiento de este navegador. El ZIP arranca sin hábitos. La vista previa del espacio de trabajo usa datos ficticios externos al código, inyectados solo en su archivo local ignorado. En Perfil puedes borrar la muestra. Este modo es para uso individual en un dispositivo de confianza. No sincroniza datos locales con cuentas ni entre navegadores.

## Publicación en Vercel con Supabase

1. Crea un proyecto Supabase. En SQL Editor ejecuta una vez [supabase/schema.sql](supabase/schema.sql) en una base nueva. Instala todas las tablas, las claves externas, los índices, las reglas RLS y las funciones de cierre en una transacción.
2. Para cerrar aunque no haya visitas, activa Cron en Supabase y ejecuta [supabase/schedule.sql](supabase/schedule.sql) una sola vez. El trabajo revisa los cierres pendientes cada 15 minutos. El cálculo usa la medianoche local del lunes. La apertura de la app y los cambios de hábitos o registros también recuperan los cierres pendientes. Con Cron desactivado se usa esta recuperación.
3. En Authentication activa el proveedor de email y el registro de cuentas. Usa la plantilla de enlace mágico con `{{ .ConfirmationURL }}`. En URL Configuration fija Site URL al dominio HTTPS de producción y permite su raíz en Redirect URLs. Para desarrollo añade http://localhost:3000. Para correo público configura SMTP y sus límites.
4. Importa esta carpeta en Vercel como proyecto Next.js. Define en cada entorno `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con los valores públicos de Connect en Supabase. Para uso local copia [.env.example](.env.example) a `.env.local` y rellena ambas variables. Nunca uses una clave secreta o service_role. No subas archivos .env locales. Sin las dos variables se activa el modo local.
5. Despliega con el comando de compilación de package.json. Repite el despliegue si cambian las variables públicas. Comprueba en una sesión privada que aparece «Enviar enlace de acceso». Abre el enlace y crea un hábito. Tras salir, accede con otra cuenta y verifica que su lista empieza vacía.

## Modelo y decisiones

- **Calendario civil.** El perfil guarda una zona IANA, detectada al crear la cuenta y editable en Perfil. Intl convierte cada instante a fecha y hora locales. Los desplazamientos de días se realizan sobre fechas ISO civiles, sin sumar horas al instante local. El mes se dibuja en semanas de lunes a domingo. Cambiar la zona conserva las fechas históricas.
- **Registros.** Un registro por hábito y día de la semana actual, sin fechas futuras. Frecuencia de 1 a 7 días. El mínimo reconoce avance parcial. Al alcanzar la frecuencia se cumple el objetivo y se obtiene el peso semanal completo. El tope opcional lanza una advertencia sin borrar marcas ni duplicar puntos. El porcentaje del anillo refleja registros útiles sobre los previstos, limitado a la frecuencia de cada hábito.
- **Historial.** Archivar retira el hábito de la semana en curso. Restaurarlo recupera sus marcas de esa semana. Eliminar borra el hábito y sus marcas activas. Cada cierre guarda una copia de las reglas y registros que ya no cambia. Las rachas cuentan días consecutivos con al menos una marca y permiten completar el día actual hasta medianoche. Los logros guardan el primer desbloqueo aunque se desmarque el hábito.
- **Ciclos.** Se liquidan los domingos incluidos en el intervalo. Una semana parcial sin domingo no aporta. Se usan las reglas congeladas de semanas cerradas y los hábitos activos para proyectar semanas futuras. Con puntos desactivados cada objetivo vale una unidad y la interfaz oculta los pesos. Los ciclos se gestionan en Metas.
- **Metas puntuales.** Cada prórroga debe ser posterior al vencimiento vigente. El calendario usa la última fecha. Al alcanzar 100 % se conserva la fecha de cumplimiento y se desbloquea el logro si estaba activado.
- **Privacidad.** El cliente de Supabase usa la sesión de Auth y RLS. El procedimiento open_pact obtiene el usuario de auth.uid() y excluye filas ajenas. Las claves compuestas impiden vincular marcas de otras cuentas. Las tablas de cierre son de solo lectura para el cliente. No hay cuentas de administración en la interfaz.

## PWA y avisos

Prueba la versión de producción en localhost o mediante HTTPS. En Chrome usa Instalar aplicación. En Safari de iOS usa Compartir y Añadir a pantalla de inicio. El service worker almacena recursos estáticos y documentos de rutas visitadas. Excluye autorizaciones, consultas y respuestas de Supabase. Actualiza VERSION en public/sw.js cuando cambie la estrategia de caché.

En modo local se puede reabrir sin red una pantalla con sus recursos ya en caché. El acceso a cuentas y las escrituras de Supabase requieren conexión. No hay cola de cambios remotos sin conexión.

En Perfil elige las horas de aviso para esenciales pendientes y cierre del domingo. El temporizador de juego se inicia manualmente en ese dispositivo. Las notificaciones del sistema necesitan permiso del navegador. Los avisos se evalúan mientras la app puede ejecutar JavaScript y se vuelven a comprobar al recuperar el foco. El sistema operativo puede suspender la app en segundo plano. No se envían mensajes push desde un servidor.

## Verificación

```sh
npm run check
npm test
npm run build
npm start
```

Para repetir la suite local completa, sin claves de Supabase y con el puerto 3100 libre, ejecuta `bash tests/verify.sh` en Linux. Requiere Chromium. Define CHROMIUM si la ruta no es /usr/bin/chromium. La suite usa perfiles de navegador desechables, parámetros locales y capturas en el directorio superior. Comprueba tipos, lógica, aislamiento entre dos usuarios en PostgreSQL embebido PGlite, compilación, cinco rutas, controles táctiles y comportamiento offline. PGlite simula auth.uid() y los roles de Supabase. No contacta una instancia alojada.

La comprobación independiente del formulario de correo requiere un servidor de prueba en una terminal.

```sh
NEXT_PUBLIC_SUPABASE_URL=http://localhost:55432 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_fake npm run dev -- --port 3101
```

En otra terminal ejecuta `node tests/auth.mjs`. La prueba intercepta la solicitud del SDK y no envía correo.

## Organización

- `app/` contiene las rutas, los estilos, las fuentes y el manifiesto.
- `components/` contiene las pantallas, formularios, navegación y recordatorios.
- `lib/domain.ts` define los contratos y cálculos compartidos. `lib/awards.ts` resuelve rachas e hitos y `lib/repository.ts` encapsula la persistencia.
- `supabase/` contiene el esquema y el trabajo programado. `public/` contiene el símbolo, las ilustraciones y el service worker.
