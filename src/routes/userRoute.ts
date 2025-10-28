import express, { Request, Response } from "express";
import { Router } from "express";
import { createUser, getUsers, loginUser } from "../controllers/userController";
import { body } from "express-validator";
import { validateMiddleware } from "../middleware/validateMiddleware";
const router: Router = express.Router();

router.route("/getusers").get(getUsers);
router.route("/").get((req: Request, res: Response) => {
  console.log("hiiiiii");
  res.send("hi");
});

router.post(
  "/register",
  [
    body("username")
      .notEmpty()
      .withMessage("Username is required")
      .isLength({ min: 3 })
      .withMessage("Username must be at least 3 characters long")
      .trim(),
    body("email")
      .isEmail()
      .withMessage("Invalid email address")
      .notEmpty()
      .withMessage("Email is required")
      .trim(),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must be at least 8 characters long")
      .notEmpty()
      .withMessage("Password is required")
      .trim(),
  ],
  validateMiddleware,
  
  createUser
  
);

router.post(
  "/login",
  [
    body("email")
      .isEmail()
      .withMessage("Invalid email address")
      .notEmpty()
      .withMessage("Email is required"),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must be at least 8 characters long")
      .notEmpty()
      .withMessage("Password is required"),
  ],
  validateMiddleware,
  loginUser
);
export default router;
