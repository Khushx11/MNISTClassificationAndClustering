const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const ink = canvas.getContext('2d');
const sample = document.createElement('canvas');
sample.width = sample.height = 28;
const input = sample.getContext('2d', {willReadFrequently: true});
let model;
let drawn = false;
let activePointer;
function clear() {
  ink.clearRect(0, 0, 280, 280);
  drawn = false;
  $('predict').disabled = true;
  $('scores').hidden = true;
  if (model) $('output').textContent = 'Draw a digit or load an example.';
}
function stroke(points) {
  ink.strokeStyle = '#fff';
  ink.lineWidth = 26;
  ink.lineJoin = ink.lineCap = 'round';
  ink.beginPath();
  points.forEach(([x,y], i) => i ? ink.lineTo(x,y) : ink.moveTo(x,y));
  ink.stroke();
  drawn = true;
  $('predict').disabled = !model;
  $('scores').hidden = true;
  if (model) $('output').textContent = 'Ready to classify.';
}
const pos = event => {
  const rect = canvas.getBoundingClientRect();
  return [(event.clientX-rect.left)*280/rect.width, (event.clientY-rect.top)*280/rect.height];
};
let previous;
canvas.onpointerdown = event => {
  if (activePointer !== undefined) return;
  activePointer = event.pointerId;
  canvas.setPointerCapture(activePointer);
  previous = pos(event);
  stroke([previous,[previous[0]+.1,previous[1]]]);
};
canvas.onpointermove = event => {
  if (activePointer !== event.pointerId) return;
  const point = pos(event);
  stroke([previous, point]);
  previous = point;
};
canvas.onlostpointercapture = () => { activePointer = undefined; };
$('clear').onclick = clear;
$('one').onclick = () => { clear(); stroke([[103,90],[143,51],[142,227]]); };
$('seven').onclick = () => { clear(); stroke([[55,80],[215,75],[125,215]]); };
const percent = value => (value*100).toFixed(2)+'%';
$('predict').onclick = () => {
  if (!model || !drawn) return;
  input.clearRect(0, 0, 28, 28);
  input.drawImage(canvas, 0, 0, 28, 28);
  const data = input.getImageData(0,0,28,28).data;
  const logit = model.weights.reduce((sum, weight, index) => sum + weight*data[index*4+3]/255, model.bias);
  const p = 1/(1+Math.exp(-logit));
  $('output').textContent = Math.max(p,1-p) < model.threshold ? 'Abstained on this input.' : 'Predicted digit '+(p >= 0.5 ? '7' : '1');
  $('score1').textContent = percent(1-p);
  $('score7').textContent = percent(p);
  $('scores').hidden = false;
};
try {
  const response = await fetch('/model.json');
  if (!response.ok) throw new Error();
  const candidate = await response.json();
  if (candidate.weights.length !== 784 || !candidate.weights.every(Number.isFinite) || !Number.isFinite(candidate.bias)) throw new Error();
  model = candidate;
  $('predict').disabled = !drawn;
  $('output').textContent = drawn ? 'Ready to classify.' : 'Draw a digit or load an example.';
  $('details').textContent = model.test_size+' images of digits 1 and 7. Logistic regression rerun with scikit-learn '+model.library+'.';
  for (const [key,label] of [['clean','Clean'],['gaussian_noise_0.2','Gaussian noise'],['rotation_20deg','20° rotation'],['center_occlusion_8px','Central occlusion']]) {
    const row = $('metrics').insertRow();
    row.insertCell().textContent = label;
    row.insertCell().textContent = percent(model.report[key].accuracy);
    const calibration = model.report[key].calibration;
    row.insertCell().textContent = percent(calibration.mean_confidence);
    row.insertCell().textContent = percent(calibration.expected_calibration_error);
  }
} catch {
  $('output').textContent = 'The model could not load. Reload the page to retry.';
}
