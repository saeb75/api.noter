import express from "express";
import dotenv from "dotenv";
import noteRoutes from "./routes/noteRoutes";
import userRoutes from "./routes/userRoute";
import errorHandler from "./middleware/errorHandler";
import flashcardRoutes from "./routes/flashcardRoutes";
import summaryService from "./services/summarySerivices";
dotenv.config();

const port = process.env.PORT;
const app = express();
import cors from "cors";
app.use(cors({ origin: "*" }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.send("Hello my friend");
});

app.use("/api/notes", noteRoutes);
app.use("/api/users", userRoutes);
app.use("/api/flashcards", flashcardRoutes);

app.use(errorHandler);
app.listen(port, () => {
  console.log(`everything is ok bro on port ${port}`);
});
