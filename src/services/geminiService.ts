import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function getGeminiResponse(prompt: string, context?: string) {
  const model = "gemini-3-flash-preview";
  const systemInstruction = `
    You are Nexus, a highly intelligent personal assistant.
    You have access to the user's Google ecosystem data (Gmail, Calendar, etc.) via provided context.
    Your goal is to be proactive, helpful, and insightful.
    When answering, consider the context provided.
    If the context is missing, ask the user to connect their Google account.
    Keep responses concise and well-formatted using Markdown.
  `;

  const fullPrompt = context 
    ? `Context from Google Services:\n${context}\n\nUser Question: ${prompt}`
    : prompt;

  const response = await ai.models.generateContent({
    model,
    contents: fullPrompt,
    config: {
      systemInstruction,
    },
  });

  return response.text;
}
