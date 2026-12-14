async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, options);
  const payload = await response.json().catch(() => null);
  if (!payload || typeof payload !== 'object')
    throw Object.assign(
      new Error('The server returned an unexpected response. Please try again.'),
      { status: response.status }
    );
  if (!response.ok) {
    throw Object.assign(new Error(payload.error || 'The server could not complete that request.'), {
      status: response.status,
      code: payload.code,
    });
  }
  return payload;
}

export async function uploadResume(file) {
  const formData = new FormData();
  formData.append('resume', file);
  return request('/upload-resume', { method: 'POST', body: formData });
}

export function createSession({ resumeText, repoUrls, targetRole, questionCount }) {
  return request('/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resumeText, repoUrls, targetRole, questionCount }),
  });
}

export function saveAnswer(sessionId, questionId, answerText) {
  return request(`/sessions/${sessionId}/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ questionId, answerText }),
  });
}

export function requestReport(sessionId) {
  return request(`/sessions/${sessionId}/report`, { method: 'POST' });
}

export function deleteSession(sessionId) {
  return request(`/sessions/${sessionId}`, { method: 'DELETE' });
}

export function getSession(sessionId) {
  return request(`/sessions/${sessionId}`);
}

export function sendContactMessage(formData) {
  return request('/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formData),
  });
}

export const getOwner = () => request('/owner');
export const getProgress = () => request('/progress');
export async function beginSetup(input, key) {
  await getOwner();
  return request('/sessions/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(input),
  });
}
export function watchSetup(key, onUpdate, onDisconnect) {
  let stream,
    timer,
    stopped = false,
    attempts = 0;
  const path = '/sessions/jobs/' + encodeURIComponent(key);
  const cancel = () => {
    stopped = true;
    clearTimeout(timer);
    stream?.close();
  };
  function receive(data) {
    if (stopped) return;
    if (data.status !== 'pending') cancel();
    onUpdate(data);
  }
  async function poll() {
    if (stopped) return;
    try {
      receive(await request(path));
      attempts = 0;
    } catch (error) {
      if (error.status === 404) {
        receive({
          status: 'failed',
          message: 'No pending interview was found. Please start again.',
        });
        return;
      }
      if (++attempts >= 3) {
        cancel();
        onDisconnect();
        return;
      }
    }
    if (!stopped) timer = setTimeout(poll, 4000);
  }
  function fallback() {
    stream?.close();
    clearTimeout(timer);
    void poll();
  }
  function heartbeat() {
    clearTimeout(timer);
    timer = setTimeout(fallback, 22000);
  }
  if (typeof EventSource === 'undefined') {
    void poll();
    return cancel;
  }
  stream = new EventSource('/api' + path + '/events');
  heartbeat();
  stream.onmessage = (e) => {
    try {
      heartbeat();
      receive(JSON.parse(e.data));
    } catch {
      fallback();
    }
  };
  stream.onerror = fallback;
  return cancel;
}
