import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

async function callAI(endpoint, method = 'POST', body = null, timeoutMs = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${env.aiServiceUrl}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new AppError(
        `AI Service error (${res.status}): ${text.slice(0, 300)}`,
        502,
        'AI_SERVICE_ERROR'
      );
    }

    return await res.json();
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === 'AbortError') {
      throw new AppError('AI Service timed out while generating response.', 504, 'AI_SERVICE_TIMEOUT');
    }
    throw new AppError(
      'Unable to reach AI Service. Ensure the FastAPI service is running.',
      503,
      'AI_SERVICE_UNAVAILABLE'
    );
  } finally {
    clearTimeout(timer);
  }
}

export const aiClient = {
  getStatus: () => callAI('/ai/status', 'GET', null, 5000),
  analyzeGoal: (payload) => callAI('/ai/analyze-goal', 'POST', payload, 45000),
  generateRoadmap: (payload) => callAI('/ai/generate-roadmap', 'POST', payload, 60000),
  searchResources: (payload) => callAI('/ai/resources/search', 'POST', payload, 15000),
  mentorChat: (payload) => callAI('/ai/mentor/chat', 'POST', payload, 45000),
  adaptiveRecommendations: (payload) => callAI('/ai/adaptive-recommendations', 'POST', payload, 45000),
  generateDiagnostic: (payload) => callAI('/ai/assessment/diagnostic', 'POST', payload, 35000),
  evaluateDiagnostic: (payload) => callAI('/ai/assessment/diagnostic/evaluate', 'POST', payload, 15000),
  generateTopicQuiz: (payload) => callAI('/ai/assessment/quiz', 'POST', payload, 35000),
  evaluateTopicQuiz: (payload) => callAI('/ai/assessment/quiz/evaluate', 'POST', payload, 15000),
  generateCodingChallenge: (payload) => callAI('/ai/assessment/challenge', 'POST', payload, 35000),
};
