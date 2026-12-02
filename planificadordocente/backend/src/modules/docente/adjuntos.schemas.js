
import { z } from "zod";

// Tamaño máximo: 10 MB por archivo.
export const TAMANO_MAXIMO_ADJUNTO = 10 * 1024 * 1024;

// Extensiones admitidas para las actividades de MiAgenda.
export const EXTENSIONES_ADJUNTO_PERMITIDAS = [
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
];

// Los identificadores de la base son enteros positivos.
export const esquemaIdAdjunto = z.coerce
  .number()
  .int()
  .positive({ error: "El identificador no es válido" });

// Evita nombres vacíos, demasiado largos o con rutas de carpetas.
export const esquemaNombreAdjunto = z
  .string()
  .trim()
  .min(1, { error: "El nombre del archivo es obligatorio" })
  .max(255, { error: "El nombre no puede superar los 255 caracteres" })
  .refine(
    (nombre) =>
      !/[\\/\0]/.test(nombre) &&
      !/[\u0000-\u001F\u007F]/.test(nombre) &&
      nombre !== "." &&
      nombre !== "..",
    { error: "El nombre del archivo no es válido" }
  )
  .refine(
    (nombre) =>
      EXTENSIONES_ADJUNTO_PERMITIDAS.includes(
        nombre.slice(nombre.lastIndexOf(".")).toLowerCase()
      ),
    { error: "Formato no permitido. Usá PDF, Word, PowerPoint o una imagen" }
  );
