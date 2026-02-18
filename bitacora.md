BITÁCORA DE IMPLEMENTACIÓN CON IA - SESIÓN 1

Fecha: 2026-02-17
Historia implementada: Gestión de Asignación de Revisores por Pares

PROMPTS UTILIZADOS:

1. Prompt inicial:
   "Estoy desarrollando la funcionalidad central de una aplicación web para la gestión de revisión por pares. La funcionalidad consiste en asignar revisores a artículos académicos y dar seguimiento a su estado (Pendiente, Aceptado o Enviado). Usare los lenguajes HTML, CSS, JavaScript. Requiero especificamente implementar un formulario que permita seleccionar un artículo existente y asignar un revisor ingresando su nombre. Al enviarlo, debe crearse una asignación con estado inicial “Pendiente” y mostrarse en una lista dinámica asociada al artículo seleccionado. Las asignaciones deben almacenarse en LocalStorage y cargarse automáticamente al iniciar la aplicación. No quiero usar frameworks ni librerías externas, no usar backend, no usar bases de datos externas, no recargar la página al enviar el formulario y no duplicar asignaciones idénticas. El código completo lo quiero separado en html, en js, y css con un estilo básico y JavaScript funcional y simple listo para ejecutarse directamente en el navegador."
   Resultado: Funcionó bien, generó una estructura sólida y estética premium, aunque inicialmente en inglés.

2. Prompt de refinamiento (Errores y Persistencia):
   "El codigo que me proporcionastes tiene 2 errores, el primero es que permites ingresar caractres especiales a los nombres de los revisores y el segundo es que esta la persistencia local, pero no se esta usando."
   Resultado: Funcionó bien, se agregó validación Regex y se corrigió la lógica de renderizado inicial de LocalStorage.

3. Prompt de refinamiento (Mejora de Validación):
   "Realicemos una mejora en la valiacion de las asignaciones, referente a los caracteres especiales, podemos incluir numeros, otra validacion para no exceder la cantidad de caracteres (60 caracteres maximo)"
   Resultado: Funcionó bien, se actualizaron los patrones tanto en HTML como en JS.

ANÁLISIS CRÍTICO:

- ¿Qué funcionó bien del código generado?
  La arquitectura modular y la estética visual. El manejo de LocalStorage centralizado en funciones dedicadas fue muy limpio.
- ¿Qué problemas identificaste?
  Hubo un problemas con la validacion de caracteres especiales y la persistencia inicial no era visible si el select tenía un valor por defecto.
- ¿Qué aprendiste sobre la ingenieria de prompt?
  Que es vital ser específico sobre lo que se solicita desde el inicio y que las validaciones de seguridad deben pedirse explícitamente si se desea un control estricto de entrada.

MODIFICACIONES MANUALES:

- Líneas que cambié manualmente y por qué:
  Se ajustó la función `inicializar()` para renderizar datos inmediatamente si el select ya tiene un valor cargado por el navegador.

TIEMPO TOTAL: 60 minutos
SATISFACCIÓN CON EL PROCESO (1-5): 4
JUSTIFICACIÓN DEL VALOR DE LA SATISFACCIÓN CON EL PROCESO: El proceso fue altamente productivo, solo se requirio un ajuste simple y se realizo una mejora para es gusto personal y el resultado final es robusto para ser lo primero que se implemento.
