import { validationResult } from "express-validator";
import { Request, Response, NextFunction } from "express";
import { ValidationErrorResponse } from "../types";

export const validateMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const response: ValidationErrorResponse = {
      success: false,
      errors: errors.array().map((error) => ({
        field: error.type === "field" ? error.path : "unknown",
        message: error.msg,
        value: error.msg,
      })),
      message: "Validation Error",
    };
    res.status(400).json(response);
    return;
  }
  next();
};
