/**
 * ESQUEMAS DE VALIDACIÓN DE LA PLANIFICACIÓN ANUAL (requisito "planificador de clases")
 * -----------------------------------------------------------------------------
 * El encabezado de la planificación de una materia. Todos los campos son
 * opcionales: el docente puede completarla de a poco. Un texto vacío se guarda
 * como NULL (no como "").
 */

import { z } from "zod";

const textoOpcional = (maximo) =>
  z.preprocess(
    (valor) => (valor === undefined || (typeof valor === "string" && valor.trim() === "") ? null : valor),
    z
      .string({ error: "Tiene que ser un texto" })
      .trim()
      .max(maximo, { error: `Puede tener hasta ${maximo} caracteres` })
      .nullable()
  );

export const esquemaPlanificacion = z.object({
  fundamentacion: textoOpcional(10000),
  objetivos: textoOpcional(10000),
  criteriosAcreditacion: textoOpcional(10000),
  bibliografia: textoOpcional(5000),
});
