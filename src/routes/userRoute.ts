import express, { Request, Response } from "express";
import { Router } from "express";
import {
  createUser,
  getUsers,
  googleAuth,
  loginUser,
} from "../controllers/userController";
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

// google auth route
router.post(
  "/auth",
  [
    body("token")
      .notEmpty()
      .withMessage("Token is required")
      .isString()
      .withMessage("Token must be a string")
      .isLength({ min: 10 })
      .withMessage("Token must be at least 10 characters long")
      .trim(),
  ],
  validateMiddleware,
  googleAuth
);

export default router;
