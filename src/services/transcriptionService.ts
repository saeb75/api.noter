import Replicate from "replicate";

export interface TranscriptionResult {
  text: string;
  language?: string;
  confidence?: number;
}

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

const model =
  "vaibhavs10/incredibly-fast-whisper:3ab86df6c8f54c11309d4d1f930ac292bad43ace52d10c80d87eb258b3c9f79c" as const;

const transcribeAudio = async (
  audioUrl: string
): Promise<TranscriptionResult> => {
  try {
    console.log("Starting transcription for:", audioUrl);

    const input = {
      audio: audioUrl,
      task: "transcribe",
      timestamp: "chunk",
      batch_size: 24,
    };

    console.log("Calling Replicate Whisper model...");
    const output = await replicate.run(model, { input });

    console.log("Transcription completed:", output);

    // Replicate Whisper genellikle object veya array döner
    let transcriptionText = "";

    if (typeof output === "string") {
      transcriptionText = output;
    } else if (Array.isArray(output)) {
      transcriptionText = output.join(" ");
    } else if (output && typeof output === "object") {
      transcriptionText = (output as any).text || JSON.stringify(output);
    } else {
      transcriptionText = String(output);
    }

    return {
      text: transcriptionText.trim(),
      language: "auto-detected",
      confidence: 1.0,
    };
  } catch (error) {
    console.error("Transcription error:", error);
    throw new Error(
      `Failed to transcribe audio: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
};

export { transcribeAudio };
