import { Request, Response, NextFunction } from "express";
import { title } from "process";
import { constants } from "../constants";
const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const statusCode = res.statusCode ? res.statusCode : 500;

  switch (statusCode) {
    case constants.VALIDATION_ERROR:
      res.status(constants.VALIDATION_ERROR).json({
        title: "Validation Error",
        message: err.message,
        stack: err.stack,
      });
      break;
    case constants.NOT_FOUND:
      res.status(constants.NOT_FOUND).json({
        title: "Not Found",
        message: "Resource not found",
        stack: err.stack,
      });
      break;
    case constants.UNAUTHORIZED:
      res.status(constants.UNAUTHORIZED).json({
        title: "Unauthorized",
        message: "Unauthorized",
        stack: err.stack,
      });
      break;
    case constants.FORBIDDEN:
      res
        .status(constants.FORBIDDEN)
        .json({ title: "Forbidden", message: "Forbidden", stack: err.stack });
      break;
    case constants.CONFLICT:
      res
        .status(constants.CONFLICT)
        .json({ title: "Conflict", message: "Conflict", stack: err.stack });
      break;
    case constants.SERVER_ERROR:
      res.status(constants.SERVER_ERROR).json({
        title: "Server Error",
        message: "Server Error",
        stack: err.stack,
      });
      break;
    case constants.SUCCESS:
      res
        .status(constants.SUCCESS)
        .json({ title: "Success", message: "Success", stack: err.stack });
      break;
    case constants.CREATED:
      res
        .status(constants.CREATED)
        .json({ title: "Created", message: "Created", stack: err.stack });
      break;

    default:
      console.log("everything is ok bro");
      break;
  }
};

export default errorHandler;
