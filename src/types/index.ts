export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
  };
}
export interface GenerationQuestion {
  title: string;
  question: string;
  answer: string;
}
export type GenerationState = "PROCESSING" | "SUCCESS" | "FAILED";
export type GenerationType = "YOUTUBE" | "AUDIO" | "FILE";
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface ValidationError {
  field: string;
  message: string;
  value: any;
}

export interface ValidationErrorResponse extends ApiResponse {
  errors: ValidationError[];
}

export interface CreateGenerationRequest {
  users_permissions_user: string;
  title: string;
  description: string;
  icon: string;
  transcript: string;
  summary: string;
  flash_cards: string | null;
  state: GenerationState;
  input_link: string;
  type: GenerationType;
}
export interface Generation {
  id: number;
  documentId: string;
  title: string;
  description: string;
  transcript: string;
  icon: string;
  summary: string;
  flash_cards: string | null;
  input_link: string;
  state: GenerationState;
  type: GenerationType;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface SummaryResponse {
  title: string;
  emoji: string;
  summary: string;
  keyPoints: string[];
  mainTopics: string[];
  conclusions: string[];
  actionItems: string[];
}
export interface QuestionAnswer {
  question: string;
  answer: string;
}
export interface YoutubeToAudioResponse {
  success: boolean;
  message: string;
  data?: {
    audioUrl: string;
    s3Key: string;
    fileName: string;
    icon: string;
    fileSize?: number;
    duration?: number;
    transcription?: string;
    summary?: string;
    keyPoints?: string[];
    flash_cards?: string | null;
    wordCount?: {
      original: number;
      summary: number;
    };
    generationId?: string;
  };
  error?: string;
}
