import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard.js";
import { rolGuard } from "../../middlewares/rolGuard.js";
import { esquemaIdCursada } from "./cursada.schemas.js";
import {
  verDetalleCursada,
  ErrorDeCursada,
} from "./cursada.service.js";

const router = Router();

router.use(authGuard, rolGuard("profesor"));

router.get("/:id", async (req, res, next) => {
  const resultado = esquemaIdCursada.safeParse(req.params.id);

  if (!resultado.success) {
    return res.status(400).json({
      ok: false,
      error: "El identificador del aula no es válido",
    });
  }

  try {
    const cursada = await verDetalleCursada(
      req.usuario.id,
      resultado.data
    );

    return res.json({
      ok: true,
      cursada,
    });
  } catch (error) {
    if (error instanceof ErrorDeCursada) {
      return res.status(error.status).json({
        ok: false,
        error: error.message,
      });
    }

    return next(error);
  }
});

export default router;
