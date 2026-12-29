# 🔒 Text Encrypt (AES-256) para Joplin

Plugin para **Joplin Mobile (Android)** y **Joplin Desktop** que permite cifrar fragmentos concretos de texto dentro de una nota con contraseña, manteniendo el resto de la nota legible y sincronizable.

---

## ✨ Características

* **Cifrado fuerte nativo:** Utiliza **AES-GCM de 256 bits** con derivación de clave **PBKDF2** (100.000 iteraciones y *salt* aleatorio por bloque) mediante la API criptográfica nativa del sistema (`Web Crypto API`).
* **Visualización limpia:** El texto cifrado se guarda en formato compacto `[🔒••••🔒](#enc:...)`, evitando bloques largos molestos en la vista de lectura.
* **Descifrado seguro en ventana emergente:** Al descifrar, el contenido se muestra en un diálogo temporal sin modificar la nota original, con la opción de **descodificarlo permanentemente** si lo deseas.
* **Soporte para múltiples bloques:** Puedes cifrar varios datos con distintas contraseñas dentro de una misma nota; el plugin detecta el bloque seleccionado o muestra un selector contextual.
* **100 % compatible con sincronización:** Al almacenarse como texto plano Markdown estándar, sincroniza sin conflictos entre todos tus dispositivos.

---

## 🚀 Cómo usarlo

### 1. Cifrar un texto
1. Abre una nota en modo edición y **selecciona** el texto o contraseña que quieras ocultar.
2. Pulsa el icono del **candado (`🔒`)** en la barra superior del editor.
3. Escribe una contraseña (dos veces para confirmarla) y pulsa **Cifrar**.

### 2. Descifrar un texto
1. En una nota con contenido cifrado, pulsa el icono del **candado (`🔒`)** en la barra del editor (si hay varios bloques en la nota, elige cuál abrir en el desplegable).
2. Introduce su contraseña y pulsa **Descifrar**.
3. El texto aparecerá en una ventana emergente. Puedes pulsar **Cerrar (mantener cifrado)** o **Descodificar permanentemente** para restaurarlo en la nota.

---

## 📦 Instalación

1. Descarga el archivo **`joplin-plugin-text-encrypt.jpl`** desde la sección [Releases](https://github.com/jcu-xx)
2. En Joplin, ve a **Configuración > Plugins**.
3. Selecciona **Instalar desde archivo** y elige el `.jpl` descargado.
4. Reinicia Joplin para activar el botón en la barra del editor.

---

## ⚠️ Recomendaciones de seguridad

* **☠️ 🚨 🚩 No edites el código cifrado a mano:** Modificar o borrar un solo carácter dentro de `#enc:...` impedirá recuperar el texto original.
* **Historial de revisiones:** Si guardaste o sincronizaste la nota antes de cifrar el texto, recuerda que el historial de versiones de Joplin conserva copias anteriores durante los días configurados en tus ajustes.
