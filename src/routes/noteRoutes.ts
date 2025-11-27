import express, { Request, Response } from "express";
import { Router } from "express";
import { body, validationResult } from "express-validator";
import { authMiddleware } from "../middleware/authMiddleware";
import { validateMiddleware } from "../middleware/validateMiddleware";
import noteController from "../controllers/noteControler";
import youtubeServices from "../services/youtubeServices";
import multer from "multer";

const upload = multer({
  dest: "temp/audio/", // Temporary directory for uploaded files
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept common audio formats
    const allowedMimes = [
      "audio/mpeg", // MP3
      "audio/mp3",
      "audio/wav",
      "audio/wave",
      "audio/x-wav",
      "audio/mp4",
      "audio/m4a",
      "audio/aac",
      "audio/ogg",
      "audio/webm",
      "audio/flac",
      "audio/x-flac",
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      const error = new Error("Only audio files are allowed") as any;
      cb(error, false);
    }
  },
});

const router: Router = express.Router();
router.route("/").get((req: Request, res: Response) => {
  console.log("Hello bitch welcome to the notes route");
  res.send("Hello bitch welcome to the notes route");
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
    body("transcript")
      .notEmpty()
      .withMessage("Content is required")
      .isLength({ min: 10 })
      .withMessage("Content must be at least 10 characters long")
      .trim(),
  ],
  validateMiddleware,
  noteController.createNote
);

router.post(
  "/youtube-transcript",
  authMiddleware,
  [
    body("youtubeUrl")
      .trim()
      .notEmpty()
      .withMessage("URL is required")
      .isURL()
      .withMessage("Invalid URL")
      .custom((value) => {
        const youtubeRegex =
          /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/).+/;
        if (!youtubeRegex.test(value)) {
          throw new Error("Invalid YouTube URL");
        }
        return true;
      }),
    body("filename")
      .trim()
      .notEmpty()
      .withMessage("Filename is required")
      .isLength({ min: 3 })
      .withMessage("Filename must be at least 3 characters long")
      .isString()
      .withMessage("Filename must be a string"),
  ],
  validateMiddleware,
  noteController.getYoutubeTranscript
);

router.get(
  "/audio-transcript",
  authMiddleware,
  (req: Request, res: Response) => {
    res.send("Hello bitch welcome to the audio transcript route");
  }
);
router.post(
  "/audio-transcript",
  authMiddleware,
  upload.single("audioFile") as any,
  [
    body("filename")
      .optional()
      .isString()
      .withMessage("Title must be a string")
      .isLength({ min: 3 })
      .withMessage("Title must be at least 3 characters long")
      .trim(),
    body("description")
      .optional()
      .isString()
      .withMessage("Description must be a string")
      .isLength({ min: 10 })
      .withMessage("Description must be at least 10 characters long")
      .trim(),
  ],
  validateMiddleware,
  noteController.getAudioTranscript
);

router.post(
  "/voice-transcript",
  authMiddleware,
  upload.single("audioFile") as any,
  [
    body("filename")
      .optional()
      .isString()
      .withMessage("Title must be a string")
      .isLength({ min: 3 })
      .withMessage("Title must be at least 3 characters long")
      .trim(),
    body("description")
      .optional()
      .isString()
      .withMessage("Description must be a string")
      .isLength({ min: 10 })
      .withMessage("Description must be at least 10 characters long")
      .trim(),
  ],
  validateMiddleware,
  noteController.getVoiceTranscript
);

router.get(
  "/generations",
  authMiddleware,
  validateMiddleware,
  noteController.getGenerations
);

export default router;
