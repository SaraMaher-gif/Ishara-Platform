// Interface mirrors ASP.NET Core ISignRecognitionService for drop-in Python/ONNX ESL model replacement
import { getGeminiClient } from '../lib/gemini.ts';

export interface SignRecognitionResult {
  configured: boolean;
  provider: string;
  disclaimer: string;
  observedGesture: string;
  suggestedMeaning: string;
  guidanceFeedback: string;
  confidenceLabel: 'Experimental Estimate' | 'Unavailable';
}

export interface ISignRecognitionService {
  analyzeFrame(input: {
    imageBase64: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    targetWord?: string;
  }): Promise<SignRecognitionResult>;
}

class GeminiExperimentalSignAdapter implements ISignRecognitionService {
  async analyzeFrame(input: {
    imageBase64: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    targetWord?: string;
  }): Promise<SignRecognitionResult> {
    const ai = getGeminiClient();
    if (!ai) {
      return {
        configured: false,
        provider: 'External ESL Model Placeholder',
        disclaimer:
          'No trained Egyptian Sign Language recognition model or server AI key is currently configured. Random or simulated scores are disabled.',
        observedGesture: 'Not analyzed',
        suggestedMeaning: 'Unavailable',
        guidanceFeedback:
          'Connect a dedicated Python/ONNX ESL recognition endpoint behind ISignRecognitionService or configure the server AI key to enable experimental visual feedback.',
        confidenceLabel: 'Unavailable',
      };
    }

    const prompt = input.targetWord
      ? `The user is practicing the Egyptian Sign Language sign for "${input.targetWord}". Describe strictly what hand posture, palm orientation, and finger positions are visible in the photo, and give brief constructive framing/lighting advice. Be completely honest that general vision models are NOT certified Egyptian Sign Language recognizers and do NOT invent a numeric accuracy score.`
      : `Describe strictly what hand posture, palm orientation, and finger positions are visible in this photo. Suggest cautiously what common everyday gesture it might resemble (if clear) or state clearly if the hand is unclear. Never pretend to be a certified Egyptian Sign Language translator.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: input.mimeType,
          data: input.imageBase64.replace(/^data:image\/\w+;base64,/, ''),
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      system_instruction:
        'You assist a deaf education platform. Always be honest that you are an experimental visual helper, not a certified Egyptian Sign Language classifier. Return concise JSON matching the schema.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            observedGesture: { type: 'string' },
            suggestedMeaning: { type: 'string' },
            guidanceFeedback: { type: 'string' },
          },
          required: ['observedGesture', 'suggestedMeaning', 'guidanceFeedback'],
        },
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      observedGesture?: string;
      suggestedMeaning?: string;
      guidanceFeedback?: string;
    };

    return {
      configured: true,
      provider: 'Experimental Multimodal Vision Helper (Gemini)',
      disclaimer:
        'Experimental visual feedback only — not a certified Egyptian Sign Language recognition model. Use a dedicated trained ESL dataset model for formal grading.',
      observedGesture: parsed.observedGesture || 'Hand posture unclear in captured frame.',
      suggestedMeaning: parsed.suggestedMeaning || 'Uncertain — please verify with dictionary guide.',
      guidanceFeedback: parsed.guidanceFeedback || 'Keep hand centered at shoulder height with steady front lighting.',
      confidenceLabel: 'Experimental Estimate',
    };
  }
}

export const signRecognitionService: ISignRecognitionService = new GeminiExperimentalSignAdapter();
