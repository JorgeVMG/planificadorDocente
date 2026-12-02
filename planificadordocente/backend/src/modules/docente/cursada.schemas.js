import { z } from "zod";

export const esquemaIdCursada = z.coerce
  .number()
  .int()
  .positive();
