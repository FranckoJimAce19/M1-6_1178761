# BITÁCORA DE IMPLEMENTACIÓN CON IA - SESIÓN 2

**Fecha:** 2026-03-01  
**Historia implementada:** Refactorización Modular y Sincronización M1.7

---

## PROMPTS UTILIZADOS:

---

### 1. Prompt de rediseño arquitectónico inicial (Offline-First)

**Prompt:**

> "Diseña una arquitectura offline-first para la aplicación actual basada en el PDF M1-7_IS_1178761.pdf. Debe incluir repositorio local con IndexedDB, sincronización eventual con el servidor y separación modular clara. No cambies la funcionalidad, solo la estructura y el flujo de datos."

**Resultado:**  
Se definió una arquitectura compuesta por Frontend desacoplado, Repositorio Local (IndexedDB), Servicio de Sincronización, API REST y Backend con persistencia en `db.json`. Se estableció el uso de una cola de operaciones pendientes para soportar consistencia eventual.

---

### 2 Prompt sobre estrategia de sincronización y conflictos

**Prompt:**

> "Propón una estrategia simple pero robusta para resolver conflictos en sincronización bidireccional entre cliente IndexedDB y servidor JSON."

**Resultado:**  
Se propuso utilizar un campo `updatedAt` para versionado y aplicar la estrategia Last-Write-Wins (LWW) basada en timestamp. Se descartó un sistema complejo de merge manual por estar fuera del alcance del incremento M1.7.

---

### 3. Prompt de refactorización (Arquitectura PDF)

**Prompt:**

> "Refactoriza el código actual siguiendo la arquitectura del PDF M1-7_IS_1178761.pdf. Realiza solo los cambios necesarios para que el proyecto sea modular y use IndexedDB, sin alterar la funcionalidad original."

**Resultado:**  
El código se separó correctamente en módulos JavaScript y se implementó IndexedDB para la persistencia local, manteniendo la esencia de la versión anterior sin alterar la lógica funcional existente.

---

### 4. Prompt para Sincronización Bidireccional

**Prompt:**

> "Implementa la sincronización en ambos sentidos de manera que la App no solo envíe datos al servidor, sino que también descargue las asignaciones existentes del servidor al iniciar para que todo esté actualizado."

**Resultado:**  
Se añadió la lógica de "hidratación" inicial, permitiendo que la aplicación descargue datos desde el servidor al iniciar y los almacene en IndexedDB, garantizando coherencia entre cliente y servidor.

---

### 5. Prompt de corrección (Infraestructura y Servidor)

**Prompt:**

> "Corrige los errores del servidor relacionados con el puerto 3000 ocupado y la lectura de db.json. Asegura que el sistema sea tolerante a archivos vacíos o corruptos para que no se detenga."

**Resultado:**  
Se implementó manejo de errores robusto en el backend, validación segura del archivo `db.json` y mejoras para evitar fallos críticos por conflictos de puerto o archivos dañados.

---

### 6. Prompt de corrección (Actualización y PWA)

**Prompt:**

> "Ajusta el Service Worker para que los cambios en el código se reflejen de inmediato en el navegador, cambiando la estrategia de caché a 'Network-First' para evitar contenido viejo."

**Resultado:**  
Se modificó la estrategia de caché del Service Worker a Network-First, solucionando el problema de versiones antiguas persistentes en el navegador y asegurando actualizaciones más inmediatas.

---

### 7. Prompt de verificación y limpieza final

**Prompt:**

> "Verifica el flujo completo de sincronización automática y realiza una limpieza final del código, eliminando funciones, estilos y comentarios que ya no se utilicen en el proyecto."

**Resultado:**  
Se optimizó el CSS y JS eliminando código muerto. La interfaz se simplificó y el flujo de sincronización automática fue validado correctamente tanto en modo offline como online.

---

## ANÁLISIS CRÍTICO:

### ¿Qué funcionó bien del código generado?

La definición inicial de la arquitectura antes de refactorizar permitió evitar retrabajo. La modularización facilitó la implementación de la sincronización bidireccional y mejoró la mantenibilidad del proyecto.

### ¿Qué problemas identificaste?

El mayor reto fue la gestión de la caché del Service Worker y los conflictos en Localhost (puerto ocupado y persistencia de procesos). También fue necesario controlar duplicados durante la hidratación inicial.

### ¿Qué aprendiste sobre la ingeniería de prompt?

Aprendí que definir primero la arquitectura reduce errores posteriores. Es clave especificar que no se altere la funcionalidad original durante refactorizaciones. Además, detallar explícitamente la sincronización bidireccional evita ambigüedades en la implementación.

---

## MODIFICACIONES MANUALES:

- Se ajustaron las rutas de importación en `app.js` para asegurar que las dependencias entre módulos funcionaran correctamente tras la limpieza.
- Se corrigieron imports circulares generados durante la refactorización.
- Se ajustaron validaciones de ID únicos para evitar duplicados durante la sincronización.
- Se realizaron pequeñas mejoras manuales en el Service Worker no detectadas automáticamente.

---

## TIEMPO TOTAL:

120 minutos

---

## SATISFACCIÓN CON EL PROCESO (1-5):

5

### Justificación del valor de la satisfacción con el proceso:

El incremento cumplió con todos los requisitos técnicos del PDF M1.7, consolidó una arquitectura offline-first funcional, mejoró la estabilidad del servidor y optimizó la experiencia de usuario mediante sincronización automática robusta y una estructura modular clara.
