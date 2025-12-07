import express from "express";
import dotenv from "dotenv";
import noteRoutes from "./routes/noteRoutes";
import userRoutes from "./routes/userRoute";
import errorHandler from "./middleware/errorHandler";
import flashcardRoutes from "./routes/flashcardRoutes";

import cors from "cors";
import { createServer } from "http";

import { Server as SocketIOServer } from "socket.io";

dotenv.config();

const port = process.env.PORT;
const app = express();
const httpServer = createServer(app);

app.use(cors({ origin: "*" }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: "*", // آدرس فرانت‌اند
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {
  console.log(`socket ${socket.id} connected`);
  socket.on("disconnect", () => {
    console.log(`socket ${socket.id} disconnected`);
  });
});

app.use((req, res, next) => {
  (req as any).io = io;
  next();
});

app.get("/", (req, res) => {
  res.send("Hello my friend");
});

app.use("/api/notes", noteRoutes);
app.use("/api/users", userRoutes);
app.use("/api/flashcards", flashcardRoutes);

app.use(errorHandler);
httpServer.listen(port, () => {
  console.log(`everything is ok bro on port ${port}`);
  console.log(`socket io is running on port ${port}`);
});
