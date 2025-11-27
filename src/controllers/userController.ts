import { Request, Response } from "express";
import AsyncHandler from "express-async-handler";
import dotenv from "dotenv";
dotenv.config();
import axios from "axios";
import router from "../routes/noteRoutes";
const BASE_URL = process.env.BASE_URL;
const token = process.env.STRAPI_ADMIN_TOKEN;
export const getUsers = AsyncHandler(async (req: Request, res: Response) => {
  const response = await axios.get(`${BASE_URL}/api/users`, {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (response.status === 200) {
    res
      .status(200)
      .json({ message: "Users fetched successfully", data: response.data });
  } else {
    res.status(400).json({ message: "Users fetching failed" });
  }
});

export const createUser = AsyncHandler(async (req: Request, res: Response) => {
  console.log("you come to create user part of the code");
  const { username, email, password } = req.body;
  console.log("req.body", req.body);
  if (!username || !email || !password) {
    res.status(400).json({ message: "All fields are required" });
  }
  const response = await axios.post(
    `${BASE_URL}/api/auth/local/register`,
    { username, email, password },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (response.status === 200) {
    res
      .status(200)
      .json({ message: "User created successfully", data: response.data });
  } else {
    res.status(400).json({ message: "User creation failed" });
  }
});

export const loginUser = AsyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ message: "All fields are required" });
    return;
  }
  try {
    const response = await axios.post(
      `${BASE_URL}/api/auth/local`,
      { identifier: email, password },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (response.status >= 200 && response.status < 300) {
      res.status(200).json({
        message: "User logged in successfully",
        data: response.data,
      });
    } else {
      res.status(400).json({ message: "User login failed" });
      return;
    }
  } catch (error: any) {
    res.status(400).json({ message: error.response.data.message });
    return;
  }
});

export const googleAuth = AsyncHandler(async (req: Request, res: Response) => {
  console.log('start google auth proccess')
  const { token } = req.body;
  if (!token) {
    res.status(400).json({ message: "Token is required" });
    return;
  }

  try {
    const response = await axios.post(
      `${BASE_URL}/api/auth/google`,
      { token },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (response.status >= 200 && response.status < 300) {
      res.status(200).json({
        message: "Google authentication successful",
        data: response.data,
      });
    } else {
      res.status(400).json({ message: "Google authentication failed" });
      return;
    }
  } catch (error: any) {
    res.status(400).json({ message: error.response.data.message });
    return;
  }
});
