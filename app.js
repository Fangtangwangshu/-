// ============================================================
//  六壬盘 - 网页版  (纯Canvas绘制，五层同心圆盘)
// ============================================================

const SLICE_COUNT = 6;
const SLICE_ANGLE = (Math.PI * 2) / SLICE_COUNT;

// 五层颜色 内→外
const COLORS = [
    '#E74C3C',  // L1 红
    '#F39C12',  // L2 橙
    '#F1C40F',  // L3 黄
    '#27AE60',  // L4 绿
    '#3498DB',  // L5 蓝
];

// 哪些层用深色文字
const DARK_TEXT_LAYERS = [1, 2]; // 橙、黄层

// 默认文字
const DEFAULT_TEXTS = [
    ["大安", "留连", "速喜", "赤口", "小吉", "空亡"],
    ["青龙", "腾蛇", "朱雀", "白虎", "勾陈", "玄武"],
    ["事业|命宫", "田宅|奴仆", "财帛|夫妻", "疾厄|兄弟", "驿马|子女", "福德|父母"],
    ["人道", "修道", "佛道", "畜道", "仙道", "鬼道"],
    ["子.1|午7", "丑.2|未8", "寅3|申.9", "卯.4|酉10", "辰5|戌.11", "巳6|亥.12"],
];

const STORAGE_KEY = 'liuren_disk_config';

// ==================== 全局状态 ====================
let canvas, ctx;
let cssSize = 400;       // Canvas 在页面上的 CSS 像素大小
let centerX, centerY;
let dpr = 1;

let rotations = [0, 0, 0, 0, 0];
let texts = DEFAULT_TEXTS.map(row => [...row]);

let dragging = false;
let dragLayer = -1;
let lastAngle = 0;
let dragStartRot = 0;

let lastTapTime = 0;
let lastTapLayer = -1;

// ==================== 初始化 ====================
function init() {
    canvas = document.getElementById('diskCanvas');
    ctx = canvas.getContext('2d');
    dpr = window.devicePixelRatio || 1;

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 300));

    loadConfig();
    bindEvents();
    draw();
}

function resizeCanvas() {
    const margin = 20;
    const btnSpace = 100;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const available = Math.min(w, h - btnSpace) - margin * 2;
    cssSize = Math.max(280, Math.min(available, 500));

    canvas.style.width = cssSize + 'px';
    canvas.style.height = cssSize + 'px';
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    centerX = cssSize / 2;
    centerY = cssSize / 2;

    draw();
}

// ==================== 半径计算 ====================
// 把画布半径等分成 5 份 + 中心小圆
// 返回 5 个 [rInner, rOuter]
function calcRadii() {
    const maxR = cssSize / 2 - 2;  // 留 2px 边距
    const gap = 1.5;                 // 层间缝隙（px）
    const totalGap = gap * 5;
    const thickness = (maxR - totalGap) / 5;

    const radii = [];
    for (let i = 0; i < 5; i++) {
        const rIn  = i * (thickness + gap);
        const rOut = rIn + thickness;
        radii.push([rIn, rOut]);
    }
    return radii;
}

// ==================== 绘制 ====================
function draw() {
    // 清屏
    ctx.clearRect(0, 0, cssSize, cssSize);

    const radii = calcRadii();

    // ★ 关键：从外层(4)向内层(0)画，这样内层在更上面
    for (let li = 4; li >= 0; li--) {
        drawLayer(li, radii[li]);
    }

    // 中心装饰圆（盖在最上面）
    drawCenterCircle(radii[0][0]);
}

function drawLayer(layerIdx, radii) {
    const [rIn, rOut] = radii;
    const rot = rotations[layerIdx];
    const color = COLORS[layerIdx];

    for (let si = 0; si < SLICE_COUNT; si++) {
        const start = rot + si * SLICE_ANGLE - Math.PI / 2;
        const end   = rot + (si + 1) * SLICE_ANGLE - Math.PI / 2;

        // ---- 扇区填充 ----
        ctx.beginPath();
        if (rIn === 0) {
            // 最内层：从圆心画扇形
            ctx.moveTo(centerX, centerY);
            ctx.arc(centerX, centerY, rOut, start, end);
        } else {
            // 环形扇区：内弧 + 外弧
            ctx.arc(centerX, centerY, rOut, start, end);
            ctx.arc(centerX, centerY, rIn, end, start, true);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        // ---- 白色分隔线 ----
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // ---- 文字 ----
        drawSliceText(layerIdx, si, start, end, rIn, rOut);
    }

    // 层间圆环线
    if (rIn > 0) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, rIn, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
    }
}

function drawSliceText(layerIdx, sliceIdx, angleStart, angleEnd, rIn, rOut) {
    const midAngle = (angleStart + angleEnd) / 2;
    const rMid = (rIn + rOut) / 2;
    const tx = centerX + rMid * Math.cos(midAngle);
    const ty = centerY + rMid * Math.sin(midAngle);

    const fontSize = Math.max(7, Math.min(13, (rOut - rIn) * 0.36));
    ctx.fillStyle = DARK_TEXT_LAYERS.includes(layerIdx) ? '#2c2c2c' : '#FFFFFF';
    ctx.font = `${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const txt = texts[layerIdx][sliceIdx];
    const lines = txt.split('|');

    if (lines.length === 1) {
        ctx.fillText(txt, tx, ty);
    } else {
        const lineHeight = fontSize * 1.15;
        const startY = ty - (lines.length - 1) * lineHeight / 2;
        lines.forEach((line, i) => {
            ctx.fillText(line, tx, startY + i * lineHeight);
        });
    }
}

function drawCenterCircle(r) {
    // 中心深灰圆
    ctx.beginPath();
    ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
    ctx.fillStyle = '#37434B';
    ctx.fill();

    // 边框
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // "六壬盘"文字
    const fontSize = Math.max(8, r * 0.45);
    ctx.fillStyle = '#A0AAB9';
    ctx.font = `${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('O', centerX, centerY);
}

// ==================== 交互 ====================
function getCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: clientX - rect.left,
        y: clientY - rect.top
    };
}

function getAngle(x, y) {
    return Math.atan2(y - centerY, x - centerX);
}

function posToLayer(x, y) {
    const dx = x - centerX;
    const dy = y - centerY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radii = calcRadii();
    for (let li = 4; li >= 0; li--) {
        if (dist >= radii[li][0] && dist <= radii[li][1]) return li;
    }
    return -1;
}

function angleToSlice(layerIdx, angle) {
    let adj = angle - rotations[layerIdx] - Math.PI / 2;
    adj = adj % (Math.PI * 2);
    if (adj < 0) adj += Math.PI * 2;
    return Math.floor(adj / SLICE_ANGLE) % SLICE_COUNT;
}

function bindEvents() {
    // 鼠标
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);

    // 触摸
    canvas.addEventListener('touchstart', e => { e.preventDefault(); onDown(e); }, { passive: false });
    canvas.addEventListener('touchmove',  e => { e.preventDefault(); onMove(e);  }, { passive: false });
    canvas.addEventListener('touchend',   e => { e.preventDefault(); onUp(e);    }, { passive: false });

    // 按钮
    document.getElementById('btnReset').addEventListener('click', () => {
        rotations = [0, 0, 0, 0, 0];
        saveConfig();
        draw();
    });
    document.getElementById('btnEdit').addEventListener('click', showLayerPicker);
}

function onDown(e) {
    const pos = getCanvasPos(
        e.touches ? e.touches[0].clientX : e.clientX,
        e.touches ? e.touches[0].clientY : e.clientY
    );
    const layer = posToLayer(pos.x, pos.y);
    if (layer >= 0) {
        dragging = true;
        dragLayer = layer;
        lastAngle = getAngle(pos.x, pos.y);
        dragStartRot = rotations[layer];
    }
}

function onMove(e) {
    if (!dragging) return;
    const pos = getCanvasPos(
        e.touches ? e.touches[0].clientX : e.clientX,
        e.touches ? e.touches[0].clientY : e.clientY
    );
    const cur = getAngle(pos.x, pos.y);
    let delta = cur - lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    rotations[dragLayer] += delta;
    lastAngle = cur;
    draw();
}

function onUp(e) {
    if (!dragging) return;
    const changed = Math.abs(rotations[dragLayer] - dragStartRot) % (Math.PI * 2);
    const pos = getCanvasPos(
        e.changedTouches ? e.changedTouches[0].clientX : e.clientX,
        e.changedTouches ? e.changedTouches[0].clientY : e.clientY
    );

    if (changed < 0.05) {
        const now = Date.now();
        if (now - lastTapTime < 300 && lastTapLayer === dragLayer) {
            // 双击 → 编辑
            const angle = getAngle(pos.x, pos.y);
            const slice = angleToSlice(dragLayer, angle);
            showEditDialog(dragLayer, slice);
            lastTapTime = 0;
        } else {
            lastTapTime = now;
            lastTapLayer = dragLayer;
        }
    }

    dragging = false;
    dragLayer = -1;
    saveConfig();
}

// ==================== 弹窗 ====================
function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(el => el.remove());
}

function showEditDialog(layerIdx, sliceIdx) {
    closeAllModals();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
        <div class="modal">
            <h3>编辑 L${layerIdx + 1}层 · 扇区${sliceIdx + 1}</h3>
            <input type="text" id="editInput" value="${texts[layerIdx][sliceIdx]}" placeholder="用|换行">
            <div class="modal-buttons">
                <button class="btn-cancel" id="btnCancel">取消</button>
                <button class="btn-confirm" id="btnSave">确定</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);

    const input = document.getElementById('editInput');
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    document.getElementById('btnSave').onclick = () => {
        texts[layerIdx][sliceIdx] = input.value.trim() || '空';
        saveConfig();
        draw();
        overlay.remove();
    };
    document.getElementById('btnCancel').onclick = () => overlay.remove();
    input.addEventListener('keydown', e => {
        if (e.key === 'Enter') document.getElementById('btnSave').click();
        if (e.key === 'Escape') overlay.remove();
    });
}

function showLayerPicker() {
    closeAllModals();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const names = ['红(L1)', '橙(L2)', '黄(L3)', '绿(L4)', '蓝(L5)'];
    let btns = '';
    for (let i = 0; i < 5; i++) {
        btns += `<button onclick="showSlicePicker(${i})">第${i + 1}层 - ${names[i]}</button>`;
    }
    overlay.innerHTML = `
        <div class="modal">
            <h3>选择要编辑的层</h3>
            <div class="slice-list">${btns}</div>
            <button class="btn-cancel" style="width:100%;margin-top:12px" onclick="this.closest('.modal-overlay').remove()">关闭</button>
        </div>`;
    document.body.appendChild(overlay);
}

function showSlicePicker(layerIdx) {
    closeAllModals();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    let btns = '';
    for (let i = 0; i < 6; i++) {
        btns += `<button onclick="showEditDialog(${layerIdx}, ${i})">扇区${i + 1}：${texts[layerIdx][i]}</button>`;
    }
    overlay.innerHTML = `
        <div class="modal">
            <h3>L${layerIdx + 1}层 - 选择扇区</h3>
            <div class="slice-list">${btns}</div>
            <button class="btn-cancel" style="width:100%;margin-top:12px" onclick="this.closest('.modal-overlay').remove()">返回</button>
        </div>`;
    document.body.appendChild(overlay);
}

// ==================== 存储 ====================
function loadConfig() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const data = JSON.parse(raw);
            if (data.texts) texts = data.texts;
            if (data.rotations) rotations = data.rotations;
        }
    } catch (e) { console.error('load error', e); }
}

function saveConfig() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ texts, rotations }));
    } catch (e) { console.error('save error', e); }
}

// ==================== 启动 ====================
init();
