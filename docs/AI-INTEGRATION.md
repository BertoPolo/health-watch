# Asistente local y coste

La versión 0.4 funciona con medianas y reglas transparentes. Seis preguntas cerradas utilizan los mismos filtros que el informe diario. El motor se abstiene sin evidencia comparable. No hay chat libre, entrenamiento, modelos descargados ni inferencia generativa local. No se ha medido el rendimiento de modelos en el iPhone real. No se entrena con datos sintéticos para obtener conclusiones personales.

El usuario puede revisar y copiar un resumen marcado como simulación y pegarlo manualmente en ChatGPT. El portapapeles puede ser compartido entre dispositivos. No se incluyen fechas, texto libre del diario ni identificadores. No se consulta la API al abrir la página. [ChatGPT y la API tienen facturación separada](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform).

La función heredada `api/insights.mjs` conserva la integración experimental tras un bloqueo fijo. GET informa de indisponibilidad y POST responde 503 incluso si existen variables de entorno. No habilitarla sin autorización económica, consentimiento por envío, autenticación, límites y verificación de retención. Una etiqueta de procedencia aportada por el cliente no acredita consentimiento. El límite de 13 000 bytes previsto para peticiones tampoco sirve para historiales completos.

Antes de adoptar aprendizaje automático, comparar su rendimiento con las reglas en datos fiables separados cronológicamente. Medir falsas alertas, abstenciones, consumo y latencia. Ningún modelo debe rellenar huecos como hechos observados.
