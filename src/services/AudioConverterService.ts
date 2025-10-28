import path from "path";
import fs from "fs";
import { spawn } from "child_process";
import ffmpegStatic from "ffmpeg-static";

export const audioConverterService = {
  convertToMp3: async (
    inputPath: string,
    outputPath: string
  ): Promise<void> => {
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const ffmpegArgs = [
      "-i",
      inputPath,
      "-vn", // No video
      "-f",
      "mp3", // Force MP3 format
      "-acodec",
      "libmp3lame",
      "-b:a",
      "32k", // Ultra low bitrate for minimum size
      "-ar",
      "16000", // Further reduced sample rate
      "-ac",
      "1", // Mono
      "-compression_level",
      "9", // Maximum compression
      "-q:a",
      "9", // Lowest quality for smallest size
      "-y", // Overwrite output file
      outputPath,
    ];

    console.log("Converting audio with FFmpeg args:", ffmpegArgs);

    return new Promise<void>((resolve, reject) => {
      const ffmpeg = spawn(ffmpegStatic!, ffmpegArgs);

      let ffmpegError = "";

      // Capture stderr for better error messages
      ffmpeg.stderr.on("data", (data) => {
        ffmpegError += data.toString();
      });

      ffmpeg.stdout.on("data", (data) => {
        console.log("FFmpeg stdout:", data.toString());
      });

      ffmpeg.on("close", (code) => {
        if (code === 0) {
          console.log("Audio conversion completed successfully");
          resolve();
        } else {
          console.error("FFmpeg error output:", ffmpegError);
          reject(
            new Error(
              `FFmpeg process exited with code ${code}. Error: ${ffmpegError}`
            )
          );
        }
      });

      ffmpeg.on("error", (error) => {
        console.error("FFmpeg spawn error:", error);
        reject(error);
      });
    });
  },

  getFileSize: (filePath: string): number => {
    const stats = fs.statSync(filePath);
    return Math.round(stats.size / 1024);
  },
};
