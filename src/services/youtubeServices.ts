import { YoutubeTranscript } from "youtube-transcript";
import ytdl from "@distube/ytdl-core";
import path from "path";
import fs from "fs";
import { createWriteStream } from "fs";

const youtubeServices = {
  getYoutubeTranscript: async (url: string) => {
    try {
      const transcript = await YoutubeTranscript.fetchTranscript(url);
      console.log("transcript fetched successfully");
      console.log(transcript);

      const fullText = transcript.map((t) => t.text).join(" ");
      console.log("\nFull Text:\n", fullText);
      return fullText;
    } catch (error: any) {
      console.error("Error fetching transcript:", error.message);
      throw new Error("Failed to fetch transcript");
    }
  },

  validateYoutubeUrl: async (url: string): Promise<boolean> => {
    return await ytdl.validateURL(url);
  },

  getYtVideoInfo: async (url: string): Promise<any> => {
    let retryCount = 0;
    const maxRetries = 3;
    while (retryCount < maxRetries) {
      try {
        const info = await ytdl.getInfo(url, {
          requestOptions: {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
            },
          },
        });

        return {
          title: info.videoDetails.title,
          duration: parseInt(info.videoDetails.lengthSeconds),
        };
      } catch (error: any) {
        retryCount++;
        console.log(
          `Error fetching video info: ${error.message}. Retrying... (${retryCount}/${maxRetries})`
        );

        if (retryCount > maxRetries) {
          throw new error(
            new Error(`Failed to fetch video info after ${maxRetries} attempts`)
          );
        }
      }
      await new Promise((resolve) => setTimeout(resolve, retryCount * 1000));
    }
    throw new Error(`Failed to fetch video info after ${maxRetries} attempts`);
  },

  downloadYoutubeAudio: async (
    url: string,
    outputPath: string
  ): Promise<void> => {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const audioStream = ytdl(url, {
      quality: "highestaudio",
      filter: "audioonly",
      requestOptions: {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
        },
      },
    });

    const writeStream = createWriteStream(outputPath);
    audioStream.pipe(writeStream);

    return new Promise<void>((resolve, reject) => {
      writeStream.on("finish", () => resolve());
      writeStream.on("error", reject);
    });
  },
};
export default youtubeServices;
