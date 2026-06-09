
// uses @vladmandic/face-api directly 

window.latestDetections = null;

const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';

let videoEl;
let modelsLoaded = false;

const overlay      = document.getElementById('face-data-overlay');
const noCameraMsg  = document.getElementById('no-camera-msg');
const generateBtn  = document.getElementById('generate-btn');
const statusBar    = document.getElementById('status-bar');
const ctAge        = document.getElementById('ct-age');
const ctGender     = document.getElementById('ct-gender');
const ctGenderConf = document.getElementById('ct-gender-conf');
const ctEmotion    = document.getElementById('ct-emotion');
const ctEmotionConf= document.getElementById('ct-emotion-conf');
const ctFaces      = document.getElementById('ct-faces');

//p5 setup
function setup() {
  const wrap = document.getElementById('camera-wrap');
  const cnv  = createCanvas(wrap.clientWidth || 480, wrap.clientHeight || 360);
  cnv.parent('camera-wrap');
  background(5);
  noLoop(); 

  setStatus('Loading models…');
  loadModelsAndStart();
}

async function loadModelsAndStart() {
  try {
    await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL);
    await faceapi.nets.ageGenderNet.loadFromUri(MODEL_URL);
    await faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL);

    modelsLoaded = true;
    setStatus('Starting camera…');
    startCamera();
  } catch (e) {
    setStatus('Model load failed: ' + e.message, true);
    console.error(e);
  }
}

function startCamera() {
  videoEl = document.createElement('video');
  videoEl.setAttribute('autoplay', '');
  videoEl.setAttribute('playsinline', '');
  videoEl.style.display = 'none';
  document.body.appendChild(videoEl);

  navigator.mediaDevices.getUserMedia({ video: true, audio: false })
    .then(stream => {
      videoEl.srcObject = stream;
      videoEl.onloadedmetadata = () => {
        videoEl.play();
        noCameraMsg.style.display = 'none';
        setStatus('DETECTING');
        loop(); // start p5 draw loop
        detectLoop();
      };
    })
    .catch(err => {
      noCameraMsg.textContent = 'Camera access denied. Please allow camera and reload.';
      setStatus('No camera', true);
    });
}

//p5 draw
function draw() {
  if (!videoEl || videoEl.readyState < 2) { background(5); return; }

  background(5);
  const vw = videoEl.videoWidth  || 1;
  const vh = videoEl.videoHeight || 1;
  //scale to fit
  const scale = Math.min(width / vw, height / vh);
  const dw = vw * scale, dh = vh * scale;
  const dx = (width  - dw) / 2;
  const dy = (height - dh) / 2;
  
  window.videoDrawParams = { scale, dx, dy };

  drawingContext.drawImage(videoEl, dx, dy, dw, dh);

  //bounding boxes
  if (window.latestDetections && window.latestDetections.length > 0) {
    noFill();
    stroke(204, 34, 0, 200);
    strokeWeight(1.5);

    window.latestDetections.forEach(d => {
      const box = d.detection.box;
      const x = box.x * scale + dx;
      const y = box.y * scale + dy;
      const w = box.width  * scale;
      const h = box.height * scale;
      const tk = 10;

      rect(x, y, w, h);
      // corner ticks
      line(x,   y,   x+tk, y);     line(x,   y,   x,   y+tk);
      line(x+w, y,   x+w-tk, y);   line(x+w, y,   x+w, y+tk);
      line(x,   y+h, x+tk, y+h);   line(x,   y+h, x,   y+h-tk);
      line(x+w, y+h, x+w-tk, y+h); line(x+w, y+h, x+w, y+h-tk);
    });
  }
}

// detection loop
async function detectLoop() {
  if (!videoEl || videoEl.readyState < 2 || !modelsLoaded) {
    setTimeout(detectLoop, 100);
    return;
  }

  try {
    const results = await faceapi
      .detectAllFaces(videoEl, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
      .withAgeAndGender()
      .withFaceExpressions();

    window.latestDetections = results;
    updateTable(results);
    updateOverlay(results);
    checkReady();
  } catch (e) {
    console.error('Detection error:', e);
  }

  setTimeout(detectLoop, 100);
}

// table + overlay
function updateTable(results) {
  ctFaces.textContent = String(results.length);

  if (results.length === 0) {
    clearTable(); return;
  }

  const face = results[0];

  const age = face.age != null ? Math.round(face.age) : null;
  setCell(ctAge, age !== null ? `~${age}` : '—', age !== null);

  //gender
  setCell(ctGender,     face.gender     || '—', !!face.gender);
  setCell(ctGenderConf, face.genderProbability != null ? pct(face.genderProbability) : '—',
          face.genderProbability != null);

  // expressions
  let topEmotion = null, topScore = 0;
  if (face.expressions) {
    Object.entries(face.expressions).forEach(([k, v]) => {
      if (v > topScore) { topScore = v; topEmotion = k; }
    });
  }
  setCell(ctEmotion,     topEmotion || '—', !!topEmotion);
  setCell(ctEmotionConf, topEmotion ? pct(topScore) : '—', !!topEmotion);
}

function updateOverlay(results) {
  overlay.innerHTML = '';
  if (!videoEl || !window.videoDrawParams) return;

  
  const p = window.videoDrawParams;

  results.forEach(function(face) {
    const box = face.detection.box;
    const x = box.x * p.scale + p.dx;
    const y = box.y * p.scale + p.dy;

    const age  = face.age != null ? '~' + Math.round(face.age) : '?';
    const gnd  = face.gender || '?';
    const gcon = face.genderProbability != null ? pct(face.genderProbability) : '?';

    let topEm = '?', topSc = 0;
    if (face.expressions) {
      Object.entries(face.expressions).forEach(function(entry) {
        if (entry[1] > topSc) { topSc = entry[1]; topEm = entry[0]; }
      });
    }

    const tag = document.createElement('div');
    tag.className = 'face-tag';
    tag.style.left = x + 'px';
    tag.style.top  = Math.max(0, y - 72) + 'px';
    tag.innerHTML  =
      'AGE &nbsp;&nbsp;&nbsp; ' + age + '<br>' +
      'GENDER &nbsp;' + gnd + ' (' + gcon + ')<br>' +
      'EMOTION ' + topEm + ' (' + pct(topSc) + ')';
    overlay.appendChild(tag);
  });
}

function clearTable() {
  [ctAge, ctGender, ctGenderConf, ctEmotion, ctEmotionConf].forEach(el => {
    el.textContent = '—'; el.className = 'ct-val dim';
  });
}

function checkReady() {
  const hasData = window.latestDetections && window.latestDetections.length > 0;
  const hasText = document.getElementById('self-description').value.trim().length > 8;
  generateBtn.disabled = !(hasData && hasText);
}

document.getElementById('self-description').addEventListener('input', checkReady);

//helpers
function setCell(el, val, active) {
  el.textContent = val;
  el.className = 'ct-val' + (active ? '' : ' dim');
}
function pct(v) { return (v * 100).toFixed(1) + '%'; }
function setStatus(msg, active = false) {
  statusBar.textContent = msg;
  statusBar.className = active ? 'active' : '';
}
window.setStatus = setStatus;

function windowResized() {
  const wrap = document.getElementById('camera-wrap');
  resizeCanvas(wrap.clientWidth, wrap.clientHeight || 360);
}