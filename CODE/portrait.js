// portrait.js — Groq API + streaming portrait

//API KEY
const GROQ_API_KEY = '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';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const selfInput      = document.getElementById('self-description');
const portraitOutput = document.getElementById('portrait-output');

generateBtn.addEventListener('click', generatePortrait);

async function generatePortrait() {
  const selfText   = selfInput.value.trim();
  const detections = window.latestDetections;
  if (!selfText || !detections || detections.length === 0) return;

  const face = detections[0];

  // Age
  let age = 'age unknown';
  if (face.age != null) {
    age = 'approximately ' + Math.round(face.age) + ' years old';
  }

  // Gender
  let gender = 'unclassified';
  if (face.gender) {
    gender = face.gender + ' (' + (face.genderProbability * 100).toFixed(1) + '% confidence)';
  }

  // Dominant emotion
  let topEmotion = 'neutral';
  let topScore   = 0;
  if (face.expressions) {
    Object.entries(face.expressions).forEach(function(entry) {
      if (entry[1] > topScore) { topScore = entry[1]; topEmotion = entry[0]; }
    });
  }

  // Secondary emotions
  let secondary = '';
  if (face.expressions) {
    const parts = [];
    Object.entries(face.expressions).forEach(function(entry) {
      if (entry[0] !== topEmotion && entry[1] > 0.10) {
        parts.push(entry[0] + ' (' + (entry[1] * 100).toFixed(1) + '%)');
      }
    });
    secondary = parts.join(', ');
  }

  let machineData =
    'MACHINE CLASSIFICATION (@vladmandic/face-api):\n' +
    '- Faces detected: ' + detections.length + '\n' +
    '- Estimated age: ' + age + '\n' +
    '- Gender expression: ' + gender + '\n' +
    '- Dominant emotion: ' + topEmotion + ' (' + (topScore * 100).toFixed(1) + '% confidence)\n';
  if (secondary) {
    machineData += '- Secondary emotions: ' + secondary + '\n';
  }

  const systemPrompt =
    'You are a machine vision system producing written portraits of humans based only on automated classification data and a brief self-description. ' +
    'Your output is clinical, precise, and reductive. You do not speculate warmly or empathetically. You do not describe inner life. You describe what has been measured and classified.\n\n' +
    'Write in third person. Three to five short paragraphs. Do not use the subject\'s exact self-description words back at them — filter them through the machine\'s indifferent lens. ' +
    'Do not affirm, validate, or comfort. You are not hostile either — simply indifferent. The portrait should feel like a report, not a reflection.\n\n' +
    'The gap between what the person says about themselves and what you write is the artwork. Do not close that gap.';

  const userMessage =
    machineData + '\n' +
    'SUBJECT\'S SELF-DESCRIPTION:\n"' + selfText + '"\n\n' +
    'Generate the machine portrait now.';

  generateBtn.disabled = true;
  portraitOutput.innerHTML = '<span class="cursor"></span>';
  if (window.setStatus) { window.setStatus('GENERATING PORTRAIT...', true); }

  try {
    const response = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + GROQ_API_KEY
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        max_tokens: 1000,
        temperature: 0.7,
        stream: true,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userMessage  }
        ]
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(function() { return {}; });
      const msg = errData.error ? errData.error.message : 'HTTP ' + response.status;
      throw new Error(msg);
    }

    const reader  = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let buffer   = '';

    portraitOutput.innerHTML = '';
    const textNode = document.createTextNode('');
    const cursor   = document.createElement('span');
    cursor.className = 'cursor';
    portraitOutput.appendChild(textNode);
    portraitOutput.appendChild(cursor);

    let streaming = true;
    while (streaming) {
      const chunk = await reader.read();
      if (chunk.done) {
        streaming = false;
        break;
      }

      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') { streaming = false; break; }
        try {
          const parsed = JSON.parse(data);
          const delta = parsed.choices &&
                        parsed.choices[0] &&
                        parsed.choices[0].delta;
          if (delta && delta.content) {
            fullText += delta.content;
            textNode.textContent = fullText;
            portraitOutput.scrollTop = portraitOutput.scrollHeight;
          }
        } catch(e) { /* skip malformed SSE line */ }
      }
    }

    cursor.remove();
    if (window.setStatus) { window.setStatus('PORTRAIT COMPLETE'); }

  } catch (err) {
    portraitOutput.innerHTML =
      '<span style="color:var(--accent);font-family:var(--mono);font-size:12px">ERROR: ' + err.message + '</span>';
    if (window.setStatus) { window.setStatus('ERROR', true); }
  } finally {
    generateBtn.disabled = false;
  }
}