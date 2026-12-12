const $ = id => document.getElementById(id);
const sliders = ['sat', 'light', 'shift'].map($);
const quick = ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF8000', '#8000FF', '#00FFFF', '#FF00FF'];
let current, title, source, timeout;

function notify(message) {
  clearTimeout(timeout);
  $('status').textContent = message;
  timeout = setTimeout(() => $('status').textContent = '', 2600);
}

function rgb(hex) {
  return hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255);
}

function hue(hex) {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (!delta) return 0;
  if (max === r) return 60 * (((g - b) / delta + 6) % 6);
  if (max === g) return 60 * ((b - r) / delta + 2);
  return 60 * ((r - g) / delta + 4);
}

function color(h, s, l) {
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const a = s * Math.min(l, 1 - l);
  function channel(n) {
    const k = (n + ((h % 360 + 360) % 360) / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, '0');
  }
  return ('#' + channel(0) + channel(8) + channel(4)).toUpperCase();
}

function render(preset) {
  const [s, l, shift] = sliders.map(input => input.valueAsNumber);
  const h = (hue(source) + shift + 360) % 360;
  // Move toward yellow and slate blue along the shorter arc of the hue wheel.
  const warm = ((60 - h + 540) % 360) - 180;
  const cool = ((225 - h + 540) % 360) - 180;
  current = presets[preset] || [
    color(h + cool * .4, s * .65, l - 30),
    color(h + cool * .25, s * .8, l - 15),
    color(h, s, l),
    color(h + warm * .25, s, l + 15),
    color(h + warm * .45, s + 5, l + 28)
  ];
  title = preset || 'Generated palette';
  $('original').style.background = source;
  $('converted').style.background = `radial-gradient(circle at 28% 20%,${[...current].reverse().join(',')})`;
  $('copyOriginal').textContent = source;
  $('copyBase').textContent = current[2];
  $('copyBase').style.setProperty('--base', current[2]);
  $('paletteTitle').textContent = title;
  $('sv').value = s + '%';
  $('lv').value = l + '%';
  $('hv').value = shift + '°';
  $('sat').style.background = `linear-gradient(90deg,#bbb,hsl(${h} 100% 55%))`;
  $('light').style.background = `linear-gradient(90deg,#191919,${color(h,s,50)},#f7f6f2)`;
  const stops = [-60,-30,0,30,60].map(offset => color(hue(source) + offset, 80, 60));
  $('shift').style.background = `linear-gradient(90deg,${stops.join(',')})`;
  current.forEach((hex, i) => $('scene').style.setProperty('--' + 'abcde'[i], hex));
  $('swatches').innerHTML = current.map((hex, i) => `
    <button class="swatch" data-copy="${hex}" aria-label="Copy ${names[i]} ${hex}">
      <span class="chip" style="background:${hex}"></span>${hex}<small>${names[i]}</small>
    </button>`).join('');
  document.querySelectorAll('[data-preset]').forEach(button =>
    button.setAttribute('aria-pressed', button.dataset.preset === preset));
  document.querySelectorAll('#quick button').forEach(button =>
    button.setAttribute('aria-pressed', button.dataset.color === source));
}

function selectColor(hex, preset) {
  source = hex.toUpperCase();
  $('picker').value = source;
  $('hex').value = source;
  $('error').textContent = '';
  $('hex').removeAttribute('aria-invalid');
  if (preset) {
    notify('Preset loaded. Adjust a slider to generate a new palette.');
  }
  render(preset);
}

$('hex').oninput = event => {
  const value = event.target.value.trim();
  if (/^#?[0-9a-f]{6}$/i.test(value)) {
    selectColor('#' + value.replace('#', ''));
  } else {
    $('hex').setAttribute('aria-invalid', 'true');
    $('error').textContent = 'Enter six HEX digits, e.g. #FF0000.';
  }
};
$('hex').onfocus = () => $('hex').select();
$('picker').oninput = event => selectColor(event.target.value);
sliders.forEach(input => input.oninput = () => render());
$('reset').onclick = () => {
  sliders.forEach(input => input.value = input.defaultValue);
  selectColor(source);
};

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    document.body.append(area);
    area.select();
    try {
      if (!document.execCommand('copy')) throw new Error();
    } catch {
      prompt('Copy the HEX codes', text);
      return;
    } finally {
      area.remove();
    }
  }
  notify(text.includes('\n') ? 'Copied all five HEX codes' : 'Copied ' + text);
}

function save(strip) {
  const canvas = document.createElement('canvas');
  canvas.width = 1500;
  canvas.height = strip ? 300 : 520;
  const ctx = canvas.getContext('2d');
  const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + (strip ? '-strip.png' : '.png');
  if (!strip) {
    ctx.fillStyle = '#f8f8f5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#242622';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(title, 45, 65);
    ctx.font = '22px sans-serif';
    ctx.fillText('INK & HUE  /  Illustration palette', 45, 100);
  }
  current.forEach((hex, i) => {
    const left = strip ? i * 300 : 45 + i * 282;
    ctx.fillStyle = hex;
    if (strip) return ctx.fillRect(left, 0, 300, 300);
    ctx.fillRect(left, 140, 270, 260);
    ctx.fillStyle = '#242622';
    ctx.font = 'bold 27px sans-serif';
    ctx.fillText(hex, left, 440);
    ctx.font = '21px sans-serif';
    ctx.fillText(names[i], left, 474);
  });
  canvas.toBlob(blob => {
    if (!blob) return notify('PNG export failed.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });
}

$('png').onclick = () => save(false);
$('strip').onclick = () => save(true);
$('copyOriginal').onclick = () => copy(source);
$('copyBase').onclick = () => copy(current[2]);
$('copy').onclick = () => copy(current.join('\n'));
$('notes').onclick = () => document.querySelector('dialog').showModal();
$('quick').innerHTML = quick.map(c =>
  `<button data-color="${c}" aria-label="Use ${c}" style="background:${c}"></button>`).join('');
$('presets').innerHTML = Object.entries(presets).map(([name, colors]) => `
  <button class="preset" data-preset="${name}">
    <span class="mini">${colors.map(c => `<i style="background:${c}"></i>`).join('')}</span>
    ${name}
  </button>`).join('');

function referenceButton(hex) {
  const [r,g,b] = rgb(hex).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
  const ink = .2126*r + .7152*g + .0722*b > .179 ? 'black' : 'white';
  return `<button data-color="${hex}" style="background:${hex};color:${ink}">${hex}</button>`;
}
$('reference').innerHTML = Object.entries(library).map(([name, colors]) =>
  `<div><b>${name}</b><div class="reference">${colors.map(referenceButton).join('')}</div></div>`).join('');

function showLibrary(show) {
  $('reference').hidden = !show;
  $('presets').hidden = show;
  $('showLibrary').setAttribute('aria-pressed', show);
  $('showPresets').setAttribute('aria-pressed', !show);
}
$('showLibrary').onclick = () => showLibrary(true);
$('showPresets').onclick = () => showLibrary(false);

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { color, copy: hex, preset } = button.dataset;
  if (color) {
    button.closest('dialog')?.close();
    selectColor(color);
  }
  if (hex) copy(hex);
  if (preset) selectColor(presets[preset][2], preset);
  if (button.closest('#presets, #reference')) document.querySelector('.result').scrollIntoView({block: 'nearest'});
});

// Fixed tree placement keeps the scene identical across palette changes.
$('trees').innerHTML = Array.from({length: 28}, (_, i) => {
  const distance = (i % 14) * 15;
  const x = i < 14 ? distance : 760 - distance;
  const y = i < 14 ? 111 + distance * .26 : 102 + distance * .30;
  const scale = (1.45 - distance / 165) * (.55 + .45 * Math.cos(i * 4) ** 2);
  return `<use href="#pine" transform="translate(${x} ${y}) scale(${scale * .63} ${scale}) translate(0 -68)"/>`;
}).join('');
selectColor(quick[0]);
