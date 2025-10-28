import express, { Request, Response } from "express";
import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware";
import { body } from "express-validator";
import { validateMiddleware } from "../middleware/validateMiddleware";
import { flashcardController } from "../controllers/flashcardController";

const router: Router = express.Router();

router.route("/").get((req: Request, res: Response) => {
  res.send("Hello bitch welcome to the flashcards route");
});

router.post(
  "/create",
  authMiddleware,
  [
    body("title")
      .notEmpty()
      .withMessage("Title is required")
      .isLength({ min: 3 })
      .withMessage("Title must be at least 3 characters long")
      .trim(),

    body("description")
      .notEmpty()
      .withMessage("Description is required")
      .isLength({ min: 10 })
      .withMessage("Description must be at least 10 characters long")
      .trim(),

    body("noteid").notEmpty().withMessage("Note id is required").trim(),
  ],
  validateMiddleware,

  flashcardController.createFlashCard
);





export default router;
