import { Request, Response } from "express";
import AsyncHandler from "express-async-handler";
import axios from "axios";
import dotenv from "dotenv";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
  AuthenticatedRequest,
  GenerationState,
  GenerationType,
  YoutubeToAudioResponse,
} from "../types";
import youtubeServices from "../services/youtubeServices";
import { generationServices } from "../services/generationServices";
import { audioConverterService } from "../services/AudioConverterService";
import { s3Services } from "../services/s3Services";
import { transcribeAudio } from "../services/transcriptionService";
import summaryService from "../services/summarySerivices";
import { error } from "console";
dotenv.config();
const BASE_URL = process.env.BASE_URL;
const ADMIN_TOKEN = process.env.STRAPI_ADMIN_TOKEN;
const noteController = {
  createNote: AsyncHandler(async (req: Request, res: Response) => {
    const authReq = req as unknown as AuthenticatedRequest;
    const { title, transcript } = req.body;
    if (!title || !transcript) {
      res.status(400).json({ message: "Title and transcript are required" });
      return;
    }

    const userId = authReq.user.id;

    if (!userId) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    try {
      const response = await axios.post(
        `${BASE_URL}/api/notes`,
        {
          data: {
            title,
            transcript,
            users_permissions_user: userId,
          },
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${ADMIN_TOKEN}`,
          },
        }
      );
      res
        .status(200)
        .json({ message: "Note created successfully", data: response.data });
    } catch (error) {
      res.status(400).json({ message: "Note creation failed" });
      return;
    }
  }),
  getYoutubeTranscript: AsyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      let generationId: string | undefined;
      let tempVideoPath: string | undefined;
      let tempAudioPath: string | undefined;
      const authReq = req as unknown as AuthenticatedRequest;
      const { youtubeUrl, filename } = req.body;
      const userId = authReq.user.id;
      if (!youtubeUrl || !filename) {
        res
          .status(400)
          .json({ message: "YouTube URL and filename are required" });
        return;
      }
      try {
        console.log("youtubeUrl", youtubeUrl);
        console.log("filename", filename);
        //1. validate the youtube url
        if (!(await youtubeServices.validateYoutubeUrl(youtubeUrl))) {
          const response = {
            success: false,
            message: "Invalid YouTube URL",
            error: "Invalid YouTube URL",
          };
          res.status(400).json(response);
          return;
        }

        //2. get the video info
        console.log("getting video info...");
        const videoInfo = await youtubeServices.getYtVideoInfo(youtubeUrl);
        console.log("video info fetched successfully", videoInfo);

        //3.generate filename

        const videoTitle = videoInfo.title.replace(/[^\w\s-]/g, "");
        const sanitizedTitle = videoTitle.substring(0, 50).replace(/\s+/g, "_");
        const finalFilename = filename || `${sanitizedTitle}_${Date.now()}.mp3`;

        res.status(200).json({
          success: true,
          message: "Voice recording uploaded successfully",
          data: { fileName: finalFilename },
        });

        //4. create a generation record

        const record = {
          users_permissions_user: authReq.user.id,
          title: videoInfo.title,
          icon: "😊" as string,
          description: `YouTube video: ${youtubeUrl}`,
          state: "PROCESSING" as GenerationState,
          transcript: "",
          summary: "",
          flash_cards: null,
          input_link: youtubeUrl,
          type: "YOUTUBE" as GenerationType,
        };

        const generationId = await generationServices.createGeneration(record);

        console.log("Generation created successfully", generationId);

        //4.create a temporary file path for the audio file

        const tempDir = path.join(process.cwd(), "temp");
        const audioTempDir = path.join(tempDir, "audio");
        tempVideoPath = path.join(tempDir, `${Date.now()}_temp.webm`);
        tempAudioPath = path.join(audioTempDir, finalFilename);

        //5. download the audio file

        console.log("Downloading audio file...");
        await youtubeServices.downloadYoutubeAudio(youtubeUrl, tempVideoPath);
        console.log("Audio file downloaded successfully", tempVideoPath);

        //6. convert the audio file to mp3
        console.log("Converting audio file to mp3...");
        await audioConverterService.convertToMp3(tempVideoPath, tempAudioPath);
        console.log("Audio file converted to mp3 successfully", tempAudioPath);

        //7. get the file size
        console.log("Getting file size...");
        const fileSize = audioConverterService.getFileSize(tempAudioPath);
        console.log("File size:", fileSize, "KB");

        //8. upload the audio file to s3
        console.log("Uploading audio file to s3...");
        const uploadResult = await s3Services.uploadAudioToS3(
          tempAudioPath,
          finalFilename,
          {
            userId: "authReq.user.id",
            originalUrl: youtubeUrl,
            videoTitle: videoInfo.title,
          }
        );
        console.log("Upload completed");

        //9. transcribe the audio file
        console.log("Transcribing audio file...");
        const transcriptionResult = await transcribeAudio(
          uploadResult.audioUrl as string
        );
        console.log("Audio file transcribed successfully", transcriptionResult);

        //10. generate summary from transcription
        console.log("Generating summary...");
        const summaryResult = await summaryService.summarizeText(
          transcriptionResult.text
        );
        console.log("Summary generated successfully", summaryResult);

        //11.update the generation
        console.log("Updating generation record...");
        const doneRecord = {
          users_permissions_user: authReq.user.id,
          title: videoInfo.title,
          icon: summaryResult.emoji as string,
          description: `YouTube video: ${youtubeUrl}`,
          input_link: youtubeUrl,
          state: "SUCCESS" as GenerationState,
          transcript: transcriptionResult.text,
          summary: summaryResult.summary,
          flash_cards: null,
          type: "YOUTUBE" as GenerationType,
        };
        const failedRecord = {
          users_permissions_user: authReq.user.id,
          title: videoInfo.title,
          icon: "😊" as string,
          description: `YouTube video: ${youtubeUrl}`,
          input_link: youtubeUrl,
          state: "FAILED" as GenerationState,
          transcript: "",
          summary: "",
          flash_cards: null,
          type: "YOUTUBE" as GenerationType,
        };

        if (transcriptionResult.text && summaryResult.summary) {
          await generationServices.updateGeneration(doneRecord, generationId);
        } else {
          await generationServices.updateGeneration(failedRecord, generationId);
        }

        // Step 12: Clean up temporary files
        console.log("Cleaning up temporary files...");
        try {
          // Clean up video file
          if (fs.existsSync(tempVideoPath)) {
            fs.unlinkSync(tempVideoPath);
            console.log("Deleted video file:", tempVideoPath);
          }

          // Clean up audio file
          if (fs.existsSync(tempAudioPath)) {
            fs.unlinkSync(tempAudioPath);
            console.log("Deleted audio file:", tempAudioPath);
          }

          console.log("Cleanup completed successfully");
        } catch (cleanupError) {
          console.warn("Error during cleanup:", cleanupError);
        }

        //13. send success response
        const response: Partial<YoutubeToAudioResponse> = {
          success: true,
          message:
            "YouTube video successfully converted, uploaded, transcribed, and summarized with AI",
          data: {
            audioUrl: uploadResult.audioUrl,
            s3Key: uploadResult.s3Key,
            fileName: finalFilename,
            fileSize,
            duration: videoInfo.duration,
            transcription: transcriptionResult.text,
            icon: summaryResult.emoji as string,
            summary: summaryResult.summary,
            keyPoints: summaryResult.keyPoints,
            generationId: generationId as string,
          },
        };
        res.status(201).json(response);
      } catch (error) {
        console.log("Error in getYoutubeTranscript", error);
        if (generationId) {
          await generationServices.updateGeneration(
            {
              users_permissions_user: authReq.user.id,
              title: "",
              description: `YouTube video: ${youtubeUrl}`,
              input_link: youtubeUrl,
              state: "FAILED" as GenerationState,
              transcript: "",
              summary: "",
              flash_cards: null,
              type: "YOUTUBE" as GenerationType,
              icon: "",
            },
            generationId
          );
        }

        // Log error for generation
        console.error("Generation failed for:", generationId || "unknown");

        // Clean up temporary files on error
        console.log("Cleaning up temporary files after error...");
        try {
          // Clean up video file if it exists
          if (tempVideoPath && fs.existsSync(tempVideoPath)) {
            fs.unlinkSync(tempVideoPath);
            console.log("Deleted video file after error:", tempVideoPath);
          }

          // Clean up audio file if it exists
          if (tempAudioPath && fs.existsSync(tempAudioPath)) {
            fs.unlinkSync(tempAudioPath);
            console.log("Deleted audio file after error:", tempAudioPath);
          }

          console.log("Cleanup after error completed");
        } catch (cleanupError) {
          console.warn("Error during cleanup after error:", cleanupError);
        }

        // Send error response
        const response = {
          success: false,
          message: "Failed to process YouTube video",
          error:
            error instanceof Error ? error.message : "Unknown error occurred",
        };
        res.status(500).json(response);
      }
    }
  ),

  getAudioTranscript: AsyncHandler(async (req: Request, res: Response) => {
    console.log("start of the function of getAudioTranscript");
    const authReq = req as unknown as AuthenticatedRequest;
    const { audioFile, filename, description } = req.body;
    let generationId: string | undefined;
    let tempdir: string | undefined;
    let audioTempDir: string | undefined;
    let tempAudioPath: string | undefined;
    //check multer error
    try {
      if ((req as any).multerError) {
        const response = {
          message: "Audio file is required",
          success: false,
          error: (req as any).multerError,
        };
        res.status(400).json(response);
        return;
      }

      //check uploaded file
      if (!req.file) {
        const response = {
          message: "Audio file is required",
          success: false,
          error: "Audio file is required",
        };
        res.status(400).json(response);
        return;
      }

      const uploadedFile = (req as any).file;
      console.log("req.file", uploadedFile);
      console.log("original name", uploadedFile?.originalname);
      console.log("path", uploadedFile?.path);

      //check file properties
      if (!uploadedFile.originalname || !uploadedFile.path) {
        const response = {
          message: "Invalid audio fileeee",
          success: false,
          error: "Invalid audio file ",
        };
        res.status(400).json(response);
        return;
      }

      //tell that we have this file with these details
      console.log(`
      filename: ${filename}
      description: ${description}
      original name: ${uploadedFile.originalname}
      path: ${uploadedFile.path}
      mimetype: ${uploadedFile.mimetype}
      size: ${uploadedFile.size}
      encoding: ${uploadedFile.encoding}
      fieldname: ${uploadedFile.fieldname}
      originalname: ${uploadedFile.originalname}
      
      `);

      //set name for the file

      const originalName = uploadedFile.originalname.replace(/\.[^/.]+$/, ""); // Remove extension
      const sanitizedTitle = (filename || originalName)
        .replace(/[^\w\s-]/g, "")
        .substring(0, 50)
        .replace(/\s+/g, "_");
      const finalFilename = filename || `${sanitizedTitle}_${Date.now()}.mp3`;

      //create  generation record

      const record = {
        users_permissions_user: authReq.user.id,
        title: filename || originalName,
        icon: "😊" as string,
        description: description || "",
        state: "PROCESSING" as GenerationState,
        transcript: "",
        summary: "",
        flash_cards: null,
        input_link: "",
        type: "FILE" as GenerationType,
      };
      console.log("creating generation record...");
      generationId = await generationServices.createGeneration(record);
      console.log("generation record created successfully", generationId);

      //create a temporary directory for the audio file
      tempdir = path.join(process.cwd(), "temp");
      audioTempDir = path.join(tempdir, "audio");
      tempAudioPath = path.join(audioTempDir, finalFilename);

      //covert audio file to compressed mp3(if not already in mp3 format)

      console.log("converting audio file to compressed mp3...");
      await audioConverterService.convertToMp3(
        uploadedFile.path,
        tempAudioPath
      );
      console.log(
        "audio file converted to compressed mp3 successfully",
        tempAudioPath
      );

      //get file size
      console.log("getting file size...");
      const fileSize = audioConverterService.getFileSize(tempAudioPath);
      console.log("file size:", fileSize, "KB");

      //upload file to s3

      console.log("uploading file to s3...");
      const uploadResult = await s3Services.uploadAudioToS3(
        tempAudioPath,
        finalFilename,
        {
          userId: String(authReq.user.id),
          originalUrl: String(uploadedFile.path),
          filename: String(finalFilename),
          description: String(description || ""),
        }
      );
      console.log(
        "file uploaded to s3 successfully",
        uploadResult.audioUrl,
        uploadResult.s3Key
      );

      //transcribe the audio file
      console.log("transcribing audio file...");
      const transcriptionResult = await transcribeAudio(uploadResult.audioUrl);
      console.log("audio file transcribed successfully", transcriptionResult);

      //generate summary from transcription
      console.log("generating summary from transcription...");
      const summaryResult = await summaryService.summarizeText(
        transcriptionResult.text
      );
      console.log("summary generated successfully", summaryResult);

      //changing the generation to success state
      console.log("sending success state to the generation record...");

      const successRecord = {
        users_permissions_user: authReq.user.id,
        title: summaryResult.title,
        icon: summaryResult.emoji as string,
        description: description || "",
        state: "SUCCESS" as GenerationState,
        transcript: transcriptionResult.text,
        summary: summaryResult.summary,
        flash_cards: null,
        input_link: uploadedFile.path,
        type: "FILE" as GenerationType,
      };

      const failedRecord = {
        users_permissions_user: authReq.user.id,
        title: filename || originalName,
        icon: "😊" as string,
        description: description || "",
        state: "FAILED" as GenerationState,
        transcript: "",
        summary: "",
        flash_cards: null,
        input_link: uploadedFile.path,
        type: "FILE" as GenerationType,
      };

      if (transcriptionResult.text && summaryResult.summary) {
        await generationServices.updateGeneration(successRecord, generationId);
      } else {
        await generationServices.updateGeneration(failedRecord, generationId);
      }
      console.log("generation record updated successfully", generationId);

      //clear temporary files
      try {
        // Clean up uploaded file
        if (
          uploadedFile &&
          uploadedFile.path &&
          fs.existsSync(uploadedFile.path)
        ) {
          fs.unlinkSync(uploadedFile.path);
          console.log("Deleted uploaded file:", uploadedFile.path);
        }

        // Clean up converted audio file
        if (fs.existsSync(tempAudioPath)) {
          fs.unlinkSync(tempAudioPath);
          console.log("Deleted converted file:", tempAudioPath);
        }

        console.log("Cleanup completed successfully");
      } catch (cleanupError) {
        console.warn("Error during cleanup:", cleanupError);
      }

      //send success response
      const response = {
        success: true,
        message:
          "Audio file successfully converted, uploaded, transcribed, and summarized with AI",
        data: {
          audioUrl: uploadResult.audioUrl,
          s3Key: uploadResult.s3Key,
          icon: summaryResult.emoji as string,
          fileName: finalFilename,
          fileSize,
          duration: 0,
          transcription: transcriptionResult.text,
          summary: summaryResult.summary,
          keyPoints: summaryResult.keyPoints,
          generationId: generationId as string,
        },
      };
      res.status(201).json(response);
    } catch (error) {
      console.log("Error in getAudioTranscript", error);
      if (generationId) {
        const failedRecord = {
          users_permissions_user: authReq.user.id,
          title: filename || "Unknown",
          icon: "😊" as string,
          description: description || "",
          state: "FAILED" as GenerationState,
          transcript: "",
          summary: "",
          flash_cards: null,
          input_link: "",
          type: "FILE" as GenerationType,
        };
        await generationServices.updateGeneration(failedRecord, generationId);
        console.log("generation record updated to failed state", generationId);
      }

      //clean up temp files
      try {
        // Clean up uploaded file if it exists
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
          console.log("Deleted uploaded file after error:", req.file.path);
        }

        console.log("Cleanup after error completed");
      } catch (cleanupError) {
        console.warn("Error during cleanup after error:", cleanupError);
      }

      //send error response
      const response = {
        success: false,
        message: "Failed to process audio file",
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      };
      res.status(500).json(response);
    }

    //
    //end of the function
  }),

  //start of the function

  getVoiceTranscript: AsyncHandler(async (req: Request, res: Response) => {
    const authReq = req as unknown as AuthenticatedRequest;
    let generationId: string | undefined;
    let tempdir: string | undefined;
    let audioTempDir: string | undefined;
    let tempAudioPath: string | undefined;
    const { filename, description } = req.body;
    try {
      if ((req as any).multerError) {
        const response = {
          message: "Audio file is required",
          success: false,
          error: (req as any).multerError,
        };
        res.status(400).json(response);
        return;
      }
      if (!req.file) {
        const response = {
          message: "Audio file is required",
          success: false,
          error: "Audio file is required",
        };
        res.status(400).json(response);
        return;
      }
      const uploadedFile = (req as any).file;
      if (!uploadedFile.originalname || !uploadedFile.path) {
        const response = {
          message: "Invalid audio file",
          success: false,
          error: "Invalid audio file",
        };
        res.status(400).json(response);
        return;
      }

      //tell that we have this file with these details
      console.log(`
  filename: ${filename}
  description: ${description}
  original name: ${uploadedFile.originalname}
  path: ${uploadedFile.path}
  mimetype: ${uploadedFile.mimetype}
  size: ${uploadedFile.size}
  encoding: ${uploadedFile.encoding}
  fieldname: ${uploadedFile.fieldname}
  originalname: ${uploadedFile.originalname}
  `);

      //set name for the file
      const originalName = uploadedFile.originalname.replace(/\.[^/.]+$/, ""); // Remove extension
      const sanitizedTitle = (filename || originalName)
        .replace(/[^\w\s-]/g, "")
        .substring(0, 50)
        .replace(/\s+/g, "_");
      const finalFilename = filename || `${sanitizedTitle}_${Date.now()}.mp3`;

      //create a generation record

      console.log("creating generation record...");
      const record = {
        users_permissions_user: authReq.user.id,
        title: filename || originalName,
        icon: "😊" as string,
        description: description || "",
        state: "PROCESSING" as GenerationState,
        transcript: "",
        summary: "",
        flash_cards: null,
        input_link: "",
        type: "AUDIO" as GenerationType,
      };
      generationId = await generationServices.createGeneration(record);
      console.log("generation record created successfully", generationId);

      //create a temporary directory for the audio file
      tempdir = path.join(process.cwd(), "temp");
      audioTempDir = path.join(tempdir, "audio");
      tempAudioPath = path.join(audioTempDir, finalFilename);

      //covert audio file to compressed mp3(if not already in mp3 format)

      console.log("converting audio file to compressed mp3...");
      await audioConverterService.convertToMp3(
        uploadedFile.path,
        tempAudioPath
      );
      console.log(
        "audio file converted to compressed mp3 successfully",
        tempAudioPath
      );

      //get file size
      console.log("getting file size...");
      const fileSize = audioConverterService.getFileSize(tempAudioPath);
      console.log("file size:", fileSize, "KB");

      //upload file to s3
      console.log("uploading file to s3...");
      const uploadResult = await s3Services.uploadAudioToS3(
        tempAudioPath,
        finalFilename,
        {
          userId: String(authReq.user.id),
          originalUrl: String(uploadedFile.path),
          filename: String(finalFilename),
          description: String(description || ""),
        }
      );
      console.log(
        "file uploaded to s3 successfully",
        uploadResult.audioUrl,
        uploadResult.s3Key
      );

      //transcribe the audio file
      console.log("transcribing audio file...");
      const transcriptionResult = await transcribeAudio(uploadResult.audioUrl);
      console.log("audio file transcribed successfully", transcriptionResult);

      //generate summary from transcription
      console.log("generating summary from transcription...");
      const summaryResult = await summaryService.summarizeText(
        transcriptionResult.text
      );
      console.log("summary generated successfully", summaryResult);

      //changing the generation to success state
      console.log("sending success state to the generation record...");
      const successRecord = {
        users_permissions_user: authReq.user.id,
        title: filename || originalName,
        icon: summaryResult.emoji as string,
        description: description || "",
        state: "SUCCESS" as GenerationState,
        transcript: transcriptionResult.text,
        summary: summaryResult.summary,
        flash_cards: null,
        input_link: uploadedFile.path,
        type: "AUDIO" as GenerationType,
      };
      const failedRecord = {
        users_permissions_user: authReq.user.id,
        title: filename || originalName,
        icon: "😊" as string,
        description: description || "",
        state: "FAILED" as GenerationState,
        transcript: "",
        summary: "",
        flash_cards: null,
        input_link: uploadedFile.path,
        type: "AUDIO" as GenerationType,
      };
      if (transcriptionResult.text && summaryResult.summary) {
        await generationServices.updateGeneration(successRecord, generationId);
      } else {
        await generationServices.updateGeneration(failedRecord, generationId);
      }
      console.log("generation record updated successfully", generationId);

      //clear temporary files

      try {
        // Clean up uploaded file if it exists
        if (
          uploadedFile &&
          uploadedFile.path &&
          fs.existsSync(uploadedFile.path)
        ) {
          fs.unlinkSync(uploadedFile.path);
          console.log("Deleted uploaded file:", uploadedFile.path);
        }
        // Clean up converted audio file
        if (fs.existsSync(tempAudioPath)) {
          fs.unlinkSync(tempAudioPath);
          console.log("Deleted converted file:", tempAudioPath);
        }
        console.log("Cleanup completed successfully");
      } catch (error) {
        console.warn("Error during cleanup:", error);
      }

      //send success response
      const response = {
        success: true,
        message:
          "Audio file successfully converted, uploaded, transcribed, and summarized with AI",
        data: {
          audioUrl: uploadResult.audioUrl,
          s3Key: uploadResult.s3Key,
          fileName: finalFilename,
          icon: summaryResult.emoji as string,
          fileSize,
          duration: 0,
          transcription: transcriptionResult.text,
          summary: summaryResult.summary,
          keyPoints: summaryResult.keyPoints,
          generationId: generationId as string,
        },
      };
      res.status(201).json(response);
    } catch (error) {
      console.log("Error in getVoiceTranscript", error);
      if (generationId) {
        const failedRecord = {
          users_permissions_user: authReq.user.id,
          title: filename || "Unknown",
          icon: "😊" as string,
          description: description || "",
          state: "FAILED" as GenerationState,
          transcript: "",
          summary: "",
          flash_cards: null,
          input_link: "",
          type: "AUDIO" as GenerationType,
        };
        await generationServices.updateGeneration(failedRecord, generationId);
        console.log("generation record updated to failed state", generationId);
      }
      //clean up temp files
      try {
        // Clean up uploaded file if it exists
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
          console.log("Deleted uploaded file after error:", req.file.path);
          console.log("Cleanup after error completed");
        }
      } catch (error) {
        console.warn("Error during cleanup after error:", error);
      }
      //send error response
      const response = {
        success: false,
        message: "Failed to process audio file",
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      };
      res.status(500).json(response);
    }
    //end of the function
  }),

  getGenerations: AsyncHandler(async (req: Request, res: Response) => {
    const authReq = req as unknown as AuthenticatedRequest;

    const userId = authReq.user.id;

    if (!userId) {
      const response = {
        success: false,
        message: "Unauthorized",
      };
      res.status(401).json(response);
      return;
    }

    try {
      const data = await generationServices.getGenerations(userId);
      const response = {
        success: true,
        message: "Generations fetched successfully",
        data: data,
      };
      res.status(200).json(response);
      return;
    } catch (error) {
      const response = {
        success: false,
        message: "Failed to get generations",
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      };
      res.status(500).json(response);
      return;
    }
  }),
};
export default noteController;
