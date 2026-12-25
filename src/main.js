import { createGlobe } from './scene.js';
import { layers, events } from './data.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const activeLayers = new Set(layers.map(layer => layer.id));
let globe;
let selectedEvent = null;
let playing = false;
let playSpeed = 1;
let timelineValue = 100;
let lastFrame = performance.now();
let toastTimer;

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 1800);
}

function buildLayers() {
  $('#layer-list').innerHTML = layers.map(layer => `
    <div class="layer-item" style="--layer-color:${layer.color}">
      <span class="layer-icon">${layer.icon}</span>
      <span class="layer-name"><b>${layer.name}</b><small>${layer.en}</small></span>
      <span class="layer-count">${String(layer.count).padStart(2, '0')}</span>
      <label class="switch" aria-label="开关${layer.name}"><input type="checkbox" data-layer="${layer.id}" checked /><span></span></label>
    </div>`).join('');
  $$('[data-layer]').forEach(input => input.addEventListener('change', event => {
    const id = event.target.dataset.layer;
    event.target.checked ? activeLayers.add(id) : activeLayers.delete(id);
    globe?.setLayer(id, event.target.checked);
    $('#active-layer-count').textContent = activeLayers.size;
    const count = layers.filter(layer => activeLayers.has(layer.id)).reduce((sum, layer) => sum + layer.count, 0);
    $('#object-count').textContent = `${count} OBJECTS`;
    toast(`${layers.find(layer => layer.id === id).name}已${event.target.checked ? '开启' : '关闭'}`);
  }));
}

function showEvent(event) {
  selectedEvent = event;
  $('#event-type').textContent = event.type;
  $('#event-level').textContent = event.level;
  $('#event-title').textContent = event.name;
  $('#event-description').textContent = event.description;
  $('#event-time').textContent = `2026-12-25 ${event.time} UTC+8`;
  $('#event-location').textContent = `${Math.abs(event.lat).toFixed(1)}° ${event.lat >= 0 ? 'N' : 'S'} · ${Math.abs(event.lon).toFixed(1)}° ${event.lon >= 0 ? 'E' : 'W'}`;
  $('#event-card').hidden = false;
  $('#close-event').focus();
  globe?.focusEvent(event);
}

function closeEvent() {
  $('#event-card').hidden = true;
  selectedEvent = null;
}

function updateTimeline(value) {
  timelineValue = Number(value);
  $('#timeline').value = timelineValue;
  const totalSeconds = Math.min(86399, Math.floor(timelineValue / 100 * 24 * 3600));
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = totalSeconds % 60;
  $('#timeline-time').textContent = [hours, minutes, seconds].map(v => String(v).padStart(2, '0')).join(':');
  globe?.setTimeline(timelineValue);
  const visible = events.filter(event => event.offset <= timelineValue).length;
  $('#related-count').textContent = String(visible + 2).padStart(2, '0');
  $('#signal-count').textContent = String(Math.max(1, Math.round(visible * 0.6))).padStart(2, '0');
  $$('.event-tick').forEach(tick => {
    const event = events.find(item => item.id === Number(tick.dataset.event));
    tick.style.opacity = event.offset <= timelineValue ? '1' : '.18';
  });
}

function buildTimeline() {
  $('#event-ticks').innerHTML = events.map(event => `<button class="event-tick" data-event="${event.id}" style="left:${event.offset}%" title="${event.time} ${event.name}" aria-label="查看${event.name}"></button>`).join('');
  $$('.event-tick').forEach(tick => tick.addEventListener('click', () => {
    const event = events.find(item => item.id === Number(tick.dataset.event));
    updateTimeline(event.offset);
    showEvent(event);
  }));
  $('#timeline').addEventListener('input', event => updateTimeline(event.target.value));
  $('#play-button').addEventListener('click', () => {
    playing = !playing;
    if (playing && timelineValue >= 100) updateTimeline(0);
    $('#play-icon').textContent = playing ? 'Ⅱ' : '▶';
    $('#play-button').setAttribute('aria-label', playing ? '暂停历史事件' : '播放历史事件');
    globe?.pauseAutoRotate(playing);
    toast(playing ? '历史回放已开始' : '历史回放已暂停');
  });
  $$('[data-speed]').forEach(button => button.addEventListener('click', () => {
    playSpeed = Number(button.dataset.speed);
    $$('[data-speed]').forEach(item => item.classList.toggle('active', item === button));
    toast(`回放速度 ${playSpeed}×`);
  }));
}

function runAnalysis(query) {
  const button = $('#analyze-button');
  button.disabled = true;
  button.textContent = '研判中';
  $('#analysis-time').textContent = '正在融合图层…';
  setTimeout(() => {
    const high = events.filter(event => event.level === '高优先级' && event.offset <= timelineValue).length;
    const layerFactor = Math.max(0, 7 - activeLayers.size) * 2;
    const score = Math.min(94, 58 + high * 4 - layerFactor + (selectedEvent?.level === '高优先级' ? 8 : 0));
    $('#risk-score').textContent = score;
    $('#risk-bar').style.width = `${score}%`;
    $('#risk-label').textContent = score >= 75 ? '高风险' : score >= 60 ? '中高风险' : '关注';
    const target = selectedEvent ? `针对“${selectedEvent.name}”的关联分析显示，该事件与周边交通流及导航信号变化存在时空重叠。` : '当前全球活动整体可控，东地中海 GPS 干扰与红海航道事件呈空间关联。';
    const queryText = query.trim() || '当前态势';
    $('#ai-summary').textContent = `${target} 针对“${queryText}”，建议优先核验高优先级事件，并结合海上交通与卫星过境记录交叉确认，避免依赖单一信号源。`;
    $('#recommendations').innerHTML = [
      selectedEvent ? `复核${selectedEvent.type}相关区域的连续监测记录` : '持续跟踪红海北部海上交通密度变化',
      activeLayers.has('gps') ? '核验导航干扰热力边界与受影响目标' : '开启 GPS 干扰图层以补充关联证据',
      activeLayers.has('satellites') ? '利用下一卫星过境窗口更新区域观测' : '开启卫星轨道图层以确认观测窗口',
    ].map((text, index) => `<li><b>0${index + 1}</b><span>${text}</span></li>`).join('');
    $('#analysis-time').textContent = '刚刚更新';
    button.disabled = false;
    button.textContent = '研判';
    toast('本地规则研判已更新');
  }, 750);
}

function bindControls() {
  $$('#view-switch button').forEach(button => button.addEventListener('click', () => {
    $$('#view-switch button').forEach(item => item.classList.toggle('active', item === button));
    globe?.setView(button.dataset.view);
    $('.corner-tl span').textContent = button.dataset.view === 'near' ? 'VIEW / NEAR-02' : 'VIEW / SPACE-01';
    toast(button.dataset.view === 'near' ? '已切换近地鸟瞰视角' : '已切换太空弧面视角');
  }));
  $$('#mode-switch button').forEach(button => button.addEventListener('click', () => {
    $$('#mode-switch button').forEach(item => item.classList.toggle('active', item === button));
    globe?.setMode(button.dataset.mode);
    toast(button.dataset.mode === 'night' ? '灰度热成像模式已启用' : '正常彩色模式已启用');
  }));
  function applyVisual() {
    const values = { glow: Number($('#glow').value), sharp: Number($('#sharp').value), hue: Number($('#hue').value) };
    $('#glow-value').textContent = values.glow;
    $('#sharp-value').textContent = values.sharp;
    $('#hue-value').textContent = values.hue;
    $('#visual-params').textContent = `GLOW ${values.glow} · SHARP ${values.sharp} · HUE ${values.hue}`;
    globe?.setVisual(values);
  }
  ['#glow', '#sharp', '#hue'].forEach(id => $(id).addEventListener('input', applyVisual));
  $('#reset-visual').addEventListener('click', () => {
    $('#glow').value = 65; $('#sharp').value = 55; $('#hue').value = 0;
    applyVisual(); toast('视觉参数已重置');
  });
  $('#close-event').addEventListener('click', closeEvent);
  $('#event-card').addEventListener('click', event => { if (event.target === $('#event-card')) closeEvent(); });
  $('#locate-event').addEventListener('click', () => { if (selectedEvent) { globe?.focusEvent(selectedEvent); toast('镜头已重新定位至事件区域'); } });
  $('#analyze-event').addEventListener('click', () => {
    if (!selectedEvent) return;
    const eventName = selectedEvent.name;
    const eventContext = selectedEvent;
    closeEvent();
    selectedEvent = eventContext;
    $('#analysis-query').value = `研判${eventName}`;
    runAnalysis($('#analysis-query').value);
    if (innerWidth <= 820) $('#ai-panel').classList.add('open');
  });
  $('#analysis-form').addEventListener('submit', event => { event.preventDefault(); runAnalysis($('#analysis-query').value); });
  $('#fullscreen').addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch { toast('当前浏览器不支持全屏模式'); }
  });
  document.addEventListener('fullscreenchange', () => { $('#fullscreen').setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '进入全屏'); });
  $('#toggle-layers').addEventListener('click', () => {
    $('#layers-panel').classList.toggle('open');
    $('#ai-panel').classList.remove('open');
  });
  $('#toggle-ai').addEventListener('click', () => {
    $('#ai-panel').classList.toggle('open');
    $('#layers-panel').classList.remove('open');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeEvent();
      $('#layers-panel').classList.remove('open');
      $('#ai-panel').classList.remove('open');
    }
    if (event.code === 'Space' && event.target === document.body) { event.preventDefault(); $('#play-button').click(); }
  });
}

function startClocks() {
  function clock() {
    const now = new Date();
    $('#utc-clock').textContent = `UTC ${now.toISOString().slice(11, 19)}`;
    $('#sync-time').textContent = now.toLocaleTimeString('zh-CN', { hour12: false });
  }
  clock(); setInterval(clock, 1000);
  setInterval(() => {
    if (!globe) return;
    const stats = globe.getStats();
    $('#render-stats').textContent = `${stats.fps} FPS · ${stats.calls} CALLS`;
    $('#camera-coordinates').textContent = `LAT ${Math.abs(stats.lat).toFixed(1)}° ${stats.lat >= 0 ? 'N' : 'S'} · LON ${Math.abs(stats.lon).toFixed(1)}° ${stats.lon >= 0 ? 'E' : 'W'}`;
  }, 1000);
  function playback(now) {
    const dt = Math.min(now - lastFrame, 100);
    lastFrame = now;
    if (playing) {
      const next = timelineValue + dt / 1000 * playSpeed * 0.8;
      if (next >= 100) { updateTimeline(100); $('#play-button').click(); }
      else updateTimeline(next);
    }
    requestAnimationFrame(playback);
  }
  requestAnimationFrame(playback);
}

async function init() {
  buildLayers();
  buildTimeline();
  bindControls();
  startClocks();
  try {
    globe = await createGlobe($('#scene-container'), showEvent);
    globe.setVisual({ glow: 65, sharp: 55, hue: 0 });
    updateTimeline(100);
    window.__SCENE_READY__ = true;
    window.__APP_STATE__ = { layers: activeLayers, events, get timeline() { return timelineValue; }, get playing() { return playing; } };
  } catch (error) {
    console.error('3D scene initialization failed:', error);
    $('#scene-fallback').innerHTML = '<span></span><p>三维视图初始化失败，请确认浏览器已开启 WebGL。</p>';
  }
}

init();
