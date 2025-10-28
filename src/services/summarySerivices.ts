import OpenAI from "openai";
import dotenv from "dotenv";
import { SummaryResponse } from "../types";
dotenv.config();

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const summaryService = {
  summarizeText: async (text: string): Promise<SummaryResponse> => {
    try {
      const response = await client.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: `You are a professional summarizer. Analyze the given text and provide a comprehensive summary with the following structure:
            
            Return your response as a JSON object with these exact fields:
            {
            "title": "A short, 1-3 word creative title summarizing the topic (e.g. 'Wealth and Money', 'AI Revolution', 'Healthy Living')",
        "emoji": "A single emoji that best represents the topic (e.g. 💰, 🤖, 🌱)",
              "summary": "A concise 2-3 sentence overview of the main topic",
              "keyPoints": [
                "First important point",
                "Second important point", 
                "Third important point"
              ],
              "mainTopics": [
                "Topic 1",
                "Topic 2", 
                "Topic 3"
              ],
              "conclusions": [
                "Key conclusion 1",
                "Key conclusion 2"
              ],
              "actionItems": [
                "Action item 1 if any",
                "Action item 2 if any"
              ]
            }
            
            Make sure to:
            - Extract 3-5 key points that capture the most important information
            - Identify 2-4 main topics covered
            - Include any conclusions or takeaways
            - Note any action items or next steps mentioned
            - Keep each point concise but informative
            - Pick the emoji and title that best capture the essence of the text.
            - Keep the title catchy but not longer than 3 words.
            - Return ONLY valid JSON, no additional text`,
          },
          {
            role: "user",
            content: text,
          },
        ],
        temperature: 0.3,
        max_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response content received");
      }

      // Parse the JSON response
      try {
        const parsedSummary = JSON.parse(content);
        console.log("Summary generated successfully:", parsedSummary);
        return parsedSummary;
      } catch (parseError) {
        console.error("Failed to parse JSON response:", content);
        // Fallback to simple summary if JSON parsing fails
        return {
          title: "",
          emoji: "",
          summary: content,
          keyPoints: [],
          mainTopics: [],
          conclusions: [],
          actionItems: [],
        };
      }
    } catch (error) {
      console.error("Summary service error:", error);
      throw new Error("Failed to summarize text");
    }
  },
};

export default summaryService;
