# Inteligencia artificial: preparada, desactivada por defecto

## Estado actual
- El simulador incluye una pestaña **IA** con una vista previa del resumen mínimo que, eventualmente, podría enviarse al modelo.
- El motor determinista decide si hay datos suficientemente recientes y completos antes de generar una solicitud.
- El backend `api/insights.mjs` está implementado, pero devuelve `503` mientras no tenga habilitación expresa, credenciales y presupuesto configurado.
- No se realizan llamadas a servicios de IA al navegar, probar escenarios o guardar notas.
- **Los casos simulados jamás se envían a la IA**: la API solo admite `source: "real-consented"`. Actualmente no existe un adaptador de datos reales en la interfaz; por tanto, la generación remota está inoperativa para el usuario final.

## Arquitectura
```
Amazfit (futuro) → adaptador BLE nativo (futuro) → validador de calidad
                                                      ↘ análisis estadístico local
                                                      ↘ resumen mínimo → confirmación explícita
                                                                            → función servidor autenticada
                                                                            → Vercel AI Gateway
                                                                            → explicación (nunca diagnóstico)
```

Por defecto, la aplicación seguirá funcionando sin IA externa. No se debe delegar al modelo la detección de si se llevaba el reloj: hay que basarla en señales comprobables de sensores o etiquetas de ausencia.

## Modelo de datos enviado
Solo el tipo de observación, conteo de noches válidas, duración de sueño, WASO, porcentaje de cobertura si existe, valor de referencia y advertencia de incertidumbre. No contiene nombre, dirección, correo, fecha de nacimiento, ubicación, historial de notas ni identificadores. No se envían los datos nocturnos íntegros a la IA.

Por privacidad, cuando se implementen datos reales deberá existir un consentimiento explícito **por cada análisis**, un historial local de lo compartido, y una política clara de retención. La aplicación actualmente **no implementa** consentimiento para envío de datos reales porque todavía no existe sincronización real.

## Activación futura (no realizar todavía)
Antes de habilitar peticiones:
1. Implementar autenticación de usuario final (el token privado personal es un mecanismo transitorio, no apto para una aplicación pública multiusuario) y límite de peticiones por usuario en el servidor/WAF.
2. Obtener una clave de **Vercel AI Gateway** con un **presupuesto de gasto definido**; usarla solo como secreto de Vercel, jamás en GitHub ni frontend. Alternativamente, la función puede usar `VERCEL_OIDC_TOKEN`.
3. Definir `AI_GATEWAY_MODEL` usando un identificador de modelo de la lista actual de Gateway, por ejemplo una variante económica de OpenAI.
4. Generar un secreto aleatorio, largo y no reutilizado (al menos 24 caracteres) para `HEALTH_WATCH_AI_ACCESS_TOKEN`; almacenarlo solo en las variables privadas de Vercel.
5. Con el presupuesto y protección comprobados, configurar `HEALTH_WATCH_AI_BUDGET_CONFIRMED=1` y `HEALTH_WATCH_AI_ENABLED=1`. No activarlos mientras no exista el adaptador y el consentimiento.
6. Implementar el flujo de autorización desde la interfaz, auditoría de solicitudes y pruebas con datos sintéticos **solo en un entorno privado separado**.

Variables previstas en Vercel:
```text
HEALTH_WATCH_AI_ENABLED=0
HEALTH_WATCH_AI_BUDGET_CONFIRMED=0
HEALTH_WATCH_AI_ACCESS_TOKEN=(secreto privado, no pegar aquí)
AI_GATEWAY_MODEL=(modelo actual de la lista oficial)
AI_GATEWAY_API_KEY=(secreto privado; o autenticación OIDC)
```

La ruta GET `/api/insights` solo devuelve si está disponible; no expone secretos. La ruta POST exige token privado, mismo origen para navegadores, JSON validado y calidad suficiente antes de solicitar respuesta. No hay reintentos automáticos. Ante error, vuelve al análisis local.

**Límites:** Un presupuesto de Vercel AI Gateway es blando para la solicitud que lo sobrepasa; la propia documentación indica que una solicitud final puede completar el gasto previsto. Los costes de Vercel Functions también pueden existir. En una aplicación pública habrá que implementar limitación real de tasa y autenticación robusta antes del lanzamiento.

## Comprobar
```sh
node --test tests/*.test.mjs
```
Prueba desde el navegador la pestaña IA para ver cómo se bloquean los escenarios incorrectos. No implica consumir créditos.

Referencias:
- https://vercel.com/docs/ai-gateway/observability-and-spend/budgets
- https://vercel.com/docs/ai-gateway/sdks-and-apis
- https://vercel.com/docs/functions/runtimes/node-js
