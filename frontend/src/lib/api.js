const TOKEN_KEY = 'mentora_auth_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || localStorage.getItem('btlt_auth_token');
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem('btlt_auth_token');
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('btlt_auth_token');
    }
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(message, status, code = 'API_ERROR', details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = { message: text };
  }

  if (!response.ok) {
    const errObj = data?.error || {};
    throw new ApiError(
      errObj.message || data?.message || `Request failed (${response.status})`,
      response.status,
      errObj.code || 'REQUEST_FAILED',
      errObj.details || null
    );
  }

  return data;
}

export const api = {
  // System
  getSystemStatus: () => request('/system/status'),

  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  demoLogin: () => request('/auth/demo', { method: 'POST' }),
  getMe: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  updatePassword: (body) => request('/auth/password', { method: 'PUT', body }),

  // Profile & Skills
  getProfile: () => request('/profile'),
  updateProfile: (body) => request('/profile', { method: 'PUT', body }),
  submitOnboarding: (body) => request('/profile/onboarding', { method: 'POST', body }),
  addSkill: (body) => request('/profile/skills', { method: 'POST', body }),
  updateSkill: (id, body) => request(`/profile/skills/${id}`, { method: 'PATCH', body }),
  deleteSkill: (id) => request(`/profile/skills/${id}`, { method: 'DELETE' }),

  // Goals
  getGoals: () => request('/goals'),
  analyzeGoal: (body) => request('/goals/analyze', { method: 'POST', body }),

  // Roadmaps & Adaptive Adjustments
  getRoadmaps: () => request('/roadmaps'),
  generateRoadmap: (body) => request('/roadmaps/generate', { method: 'POST', body }),
  getRoadmap: (id) => request(`/roadmaps/${id}`),
  deleteRoadmap: (id) => request(`/roadmaps/${id}`, { method: 'DELETE' }),
  adaptRoadmap: (id, body) => request(`/roadmaps/${id}/adapt`, { method: 'POST', body }),
  regenerateRoadmap: (id, body) => request(`/roadmaps/${id}/regenerate`, { method: 'POST', body }),

  // Projects, Concepts ("Already know this topic?"), Feedback & Study Time
  getProject: (id) => request(`/projects/${id}`),
  startProject: (id) => request(`/projects/${id}/start`, { method: 'POST' }),
  updateMilestone: (projectId, milestoneId, body) =>
    request(`/projects/${projectId}/milestones/${milestoneId}`, { method: 'PATCH', body }),
  toggleTask: (projectId, milestoneId, taskId, completed) =>
    request(`/projects/${projectId}/milestones/${milestoneId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: { completed },
    }),
  toggleResourceBookmark: (projectId, resourceId, bookmarked) =>
    request(`/projects/${projectId}/resources/${resourceId}`, {
      method: 'PATCH',
      body: { bookmarked },
    }),
  searchProjectResources: (projectId, query) =>
    request(`/projects/${projectId}/resources/search`, { method: 'POST', body: { query } }),
  toggleConcept: (projectId, body) =>
    request(`/projects/${projectId}/concepts/toggle`, { method: 'POST', body }),
  submitProjectFeedback: (projectId, body) =>
    request(`/projects/${projectId}/feedback`, { method: 'POST', body }),
  logStudyTime: (projectId, minutes) =>
    request(`/projects/${projectId}/study-time`, { method: 'POST', body: { minutes } }),

  // AI Learning Assistant
  getMentorConversation: (projectId) => request(`/mentor/conversations/${projectId}`),
  sendMentorMessage: (body) => request('/mentor/chat', { method: 'POST', body }),
  clearMentorConversation: (projectId) =>
    request(`/mentor/conversations/${projectId}`, { method: 'DELETE' }),

  // Code Sandbox Environment
  getSandboxWorkspace: (projectId) => request(`/sandbox/projects/${projectId}`),
  saveSandboxCode: (projectId, body) =>
    request(`/sandbox/projects/${projectId}/save`, { method: 'PUT', body }),
  resetSandboxCode: (projectId, language) =>
    request(`/sandbox/projects/${projectId}/reset`, { method: 'POST', body: { language } }),
  executeSandboxCode: (projectId, body) =>
    request(`/sandbox/projects/${projectId}/execute`, { method: 'POST', body }),
  sandboxAiAssist: (projectId, body) =>
    request(`/sandbox/projects/${projectId}/ai-assist`, { method: 'POST', body }),

  // Modules 2 & 9: Knowledge Assessment & Practical Challenge Engine
  generateDiagnostic: (body) => request('/assessments/diagnostic/generate', { method: 'POST', body }),
  submitDiagnostic: (body) => request('/assessments/diagnostic/submit', { method: 'POST', body }),
  generateTopicQuiz: (projectId, body = {}) =>
    request(`/assessments/projects/${projectId}/quiz/generate`, { method: 'POST', body }),
  submitTopicQuiz: (projectId, body) =>
    request(`/assessments/projects/${projectId}/quiz/submit`, { method: 'POST', body }),
  generateCodingChallenge: (projectId, body = {}) =>
    request(`/assessments/projects/${projectId}/challenge/generate`, { method: 'POST', body }),
  verifyCodingChallenge: (projectId, body) =>
    request(`/assessments/projects/${projectId}/challenge/verify`, { method: 'POST', body }),
  getAssessmentHistory: () => request('/assessments/history'),
  getProjectAssessments: (projectId) => request(`/assessments/projects/${projectId}`),

  // Module 11: Gamification, Leaderboard & Certificates
  getGamificationOverview: () => request('/gamification/overview'),

  // Module 12: Admin & Content Management Studio
  adminGetAnalytics: () => request('/admin/analytics'),
  adminGetUsers: () => request('/admin/users'),
  adminUpdateUserRole: (id, role) =>
    request(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } }),
  adminGetProjects: () => request('/admin/projects'),
  adminCreateProject: (body) => request('/admin/projects', { method: 'POST', body }),
  adminUpdateProject: (id, body) => request(`/admin/projects/${id}`, { method: 'PATCH', body }),
  adminDeleteProject: (id) => request(`/admin/projects/${id}`, { method: 'DELETE' }),
  adminGetResources: () => request('/admin/resources'),
  adminCreateResource: (body) => request('/admin/resources', { method: 'POST', body }),
  adminUpdateResource: (id, body) => request(`/admin/resources/${id}`, { method: 'PATCH', body }),
  adminDeleteResource: (id) => request(`/admin/resources/${id}`, { method: 'DELETE' }),
  adminGetAiReviews: () => request('/admin/ai-reviews'),
  adminReviewAiItem: (type, id, body) =>
    request(`/admin/ai-reviews/${type}/${id}`, { method: 'PATCH', body }),

  // Dashboard & Adaptive Recommendations
  getDashboard: () => request('/dashboard'),
  getAdaptiveRecommendations: () => request('/dashboard/adaptive-recommendations'),
};
