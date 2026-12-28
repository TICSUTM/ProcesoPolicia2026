# Proceso Policía 2026

Simuladores de práctica por temática. El profesor sube bancos de preguntas en Moodle XML, arma los simuladores y crea las cuentas; cada alumno ve solo lo que se le asigna.

Hecho con Next.js y Postgres, para publicarse en Vercel.

## Publicar en Vercel

1. En [vercel.com/new](https://vercel.com/new), importa este repositorio.
2. Antes de publicar, agrega dos variables de entorno: `ADMIN_USUARIO` (tu usuario) y `ADMIN_CLAVE` (una contraseña larga). Publica.
3. En el proyecto, abre **Storage**, crea una base **Neon** (plan gratuito) y conéctala. Vercel agrega `DATABASE_URL`.
4. En **Deployments**, vuelve a publicar la última versión (**Redeploy**).
5. Entra a la página e ingresa. Las tablas y el curso Inglés se crean solos.

`ADMIN_USUARIO` y `ADMIN_CLAVE` solo se usan cuando no existe ningún administrador. Después del primer ingreso puedes borrarlas de Vercel; la contraseña se cambia desde **Alumnos**.

## Uso

1. **Preguntas > Subir XML.** Cada categoría del archivo se guarda como un banco, que sirve para cualquier curso. Se pueden renombrar antes de guardar. Las secciones agrupan los bancos por materia. Para probar, usa `ejemplos/ingles-ejemplo.xml`.
2. **Cursos > Crear simulador**, o **Crear varios** para hacer uno por banco con los mismos ajustes. Cantidad por banco o preguntas elegidas, tiempo, intentos, nota, penalización, revisión y fechas.
3. **Alumnos.** Crea cada cuenta con su usuario, contraseña y accesos, y copia el mensaje con las credenciales.

## Preguntas compatibles

Opción múltiple (una o varias respuestas), verdadero/falso, respuesta corta, numérica y emparejamiento, con imágenes, audio y fórmulas LaTeX (`\( \)`, `\[ \]`, `$$ $$`, `$ $`, `[tex]`, `\begin{…}` y química con `\ce{}`). Las de otros tipos (Cloze, ensayo, arrastrar…) se listan al subir el archivo y no se guardan. Cada imagen o audio puede pesar hasta 4 MB.

No subas los bancos reales a este repositorio: contienen las respuestas. La carpeta `bancos/` está ignorada por Git.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # completa los valores
npm run dev
```
