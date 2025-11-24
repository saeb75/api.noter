import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import axios from "axios";
import AsyncHandler from "express-async-handler";
import { AuthenticatedRequest } from "../types";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET!;
const BASE_URL = process.env.BASE_URL!;
const ADMIN_TOKEN = process.env.STRAPI_ADMIN_TOKEN!;

interface JWTPayload {
  id: string;
}
interface ApiUser {
  id: string;
  email: string;
  name: string;
}

const getUser = async (id: string): Promise<ApiUser | null> => {
  try {
    const response = await axios.get(`${BASE_URL}/api/users/${id}`, {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
    });
    return response.data as ApiUser;
  } catch {
    return null;
  }
};

export const authMiddleware = AsyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as unknown as AuthenticatedRequest;

    const header = (req.headers as Record<string, string | undefined>)[
      "authorization"
    ];
    const token = header?.split(" ")[1];

    if (!token) {
      res.status(401).json({ message: "Unauthorized - Missing token" });
      return;
    }

    let decoded: JWTPayload;

    try {
      decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    } catch {
      res.status(401).json({ message: "Unauthorized - Invalid token" });
      return;
    }

    const user = await getUser(decoded.id);
    if (!user) {
      res.status(401).json({ message: "Unauthorized - User not found" });
      return;
    }

    authReq.user = user;
    next();
  }
);
