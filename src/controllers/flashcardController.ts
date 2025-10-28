import { Request, Response } from "express";
import AsyncHandler from "express-async-handler";
import axios from "axios";
import dotenv from "dotenv";
import { json } from "stream/consumers";
dotenv.config();
const BASE_URL = process.env.BASE_URL;
const ADMIN_TOKEN = process.env.STRAPI_ADMIN_TOKEN;

export const flashcardController = {
  createFlashCard: AsyncHandler(async (req: Request, res: Response) => {
    const { title, description, noteid } = req.body;
    if (!title || !description || !noteid) {
      res.status(400).json({ message: "All fields are required" });
      return;
    }
    try {
      const response = await axios.post(
        `${BASE_URL}/api/flash-cards`,
        {
          data: {
            title,
            description,
            note: noteid,
          },
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${ADMIN_TOKEN}`,
          },
        }
      );
      if (response.status === 201) {
        res.status(201).json({
          message: "Flashcard created successfully",
          data: response.data,
        });
        
      } else {
        res.status(400).json({ message: "Flashcard creation failed" });
      }
    } catch (error) {
      res.status(400).json({ message: "Flashcard creation failedddd" });
      return;
    }
  }),
};
