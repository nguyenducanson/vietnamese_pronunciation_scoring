
import { GoogleGenAI, Modality } from "@google/genai";
import { PronunciationAnalysis } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const model = "gemini-2.5-flash";

const cleanJsonString = (str: string): string => {
  return str.replace(/^```json\s*|```\s*$/g, '');
};

export const analyzePronunciation = async (
  audioBase64: string,
  challengeText: string
): Promise<PronunciationAnalysis> => {
  const prompt = `You are an expert Vietnamese pronunciation coach for young children aged 5-10. Your task is to analyze the provided audio of a child reading a Vietnamese word, sentence, or paragraph and provide a score and feedback.

The text to be read is: "${challengeText}"

Your response MUST be a valid JSON object only, with no other text or explanations. The JSON object should follow this exact structure:
{
  "score": number,
  "positiveFeedback": string[],
  "areasForImprovement": string[]
}

Details for the JSON fields:
- "score": A score from 0 to 100 based on accuracy, clarity, and tone.
- "positiveFeedback": A list of 2-3 encouraging comments on what the child did well. Use simple, cheerful language.
- "areasForImprovement": A list of 1-3 constructive tips for improvement. Explain simply what to fix (e.g., "Hãy đọc chữ 'xanh' rõ hơn nhé!"). If pronunciation is perfect, this can be an empty array.

Keep all feedback positive, encouraging, and easy for a child to understand.`;

  try {
    const audioPart = {
      inlineData: {
        mimeType: 'audio/webm',
        data: audioBase64,
      },
    };

    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
        model: model,
        contents: { parts: [audioPart, textPart] }
    });

    const jsonString = cleanJsonString(response.text);
    const result = JSON.parse(jsonString);

    if (
      typeof result.score !== 'number' ||
      !Array.isArray(result.positiveFeedback) ||
      !Array.isArray(result.areasForImprovement)
    ) {
      throw new Error('Invalid JSON structure from API.');
    }

    return result as PronunciationAnalysis;
  } catch (error) {
    console.error("Error analyzing pronunciation:", error);
    throw new Error("Failed to get analysis from AI.");
  }
};

export const generateFeedbackAudio = async (text: string): Promise<string> => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!audioData) {
            throw new Error("No audio data returned from API.");
        }
        return audioData;
    } catch (error) {
        console.error("Error generating feedback audio:", error);
        throw new Error("Failed to generate audio from AI.");
    }
};
