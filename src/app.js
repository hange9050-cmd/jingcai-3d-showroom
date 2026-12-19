/* ============================================================
   境材 · 3D 选材展厅 V4
   - 真实 WebGL 3D：沉浸环视 / 第一人称连续漫游 / 结构模型 / 俯视
   - 门洞直径 + 安装范围 + 自动安装位
   - 天花在龙骨下方，俯视/结构模型默认先看到天花
   - 图纸/文本 → 自动推荐方案；手动 A/B/C 对比
   - 9 个室内场景 + 4 个户外木平台场景
   - 所有产品卡均为程序化材质样张，不含价格
   ============================================================ */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (v, d = 2) => Number(v).toFixed(d);
const errBox = $('#err');
function showErr(msg){
  errBox.style.display = 'block';
  errBox.textContent += (errBox.textContent ? '\n' : '') + msg;
}
window.addEventListener('error', e => showErr('运行错误：' + (e.message || e.error)));
window.addEventListener('unhandledrejection', e => showErr('异步错误：' + (e.reason && e.reason.message || e.reason)));

const THREE = window.THREE;
if(!THREE){ showErr('Three.js 引擎未加载'); throw new Error('THREE missing'); }

/* ---------- 数据：系统 / 空间 / 色卡 ---------- */
const SYS = {
  deco: '装饰系统', acou: '声学系统', ceil: '吊装系统',
  out: '户外系统', floor: '地面系统', felt: '毛毡墙面'
};
const SLOT_SYS = { wall: 'deco', acoustic: 'acou', ceiling: 'ceil', keel: 'ceil', floor: 'floor', deck: 'out', fence: 'out', facade: 'out' };
const SURF_LABEL = { main:'主墙面', right:'右墙面', back:'后墙面', left:'左墙面', ceil:'吊顶', floor:'地面', keel:'吊顶龙骨', ext:'外立面' };
const SURF_LABEL_OUT = { floor:'户外地板', main:'建筑立面', ext:'围挡 / 栏板', right:'侧向平台', left:'海侧平台' };

const ROOMS = [
  { n:'酒店大堂', cat:'in', w:12, d:10, h:4.6, theme:'hotel', main:'木格栅吸音板', ceil:'木纹格栅吊顶', floor:'大理石地砖', color:'#ceaa7f', cc:'#f3f0e8', fc:'#d8c8ad', ec:'#8a6a4a' },
  { n:'办公空间', cat:'in', w:11, d:9, h:3.6, theme:'office', main:'PET 吸音板', ceil:'矿棉吸音天花', floor:'方块地毯', color:'#c9cbc7', cc:'#f2f1ec', fc:'#b7b3ac', ec:'#8a8a86' },
  { n:'住宅公寓', cat:'in', w:8, d:7, h:3.2, theme:'apartment', main:'碳晶木饰面', ceil:'素白蜂窝板', floor:'橡木地板', color:'#c9a678', cc:'#f6f4ee', fc:'#d9c09b', ec:'#896a48' },
  { n:'商场展厅', cat:'in', w:14, d:12, h:5, theme:'mall', main:'铝蜂窝板', ceil:'铝蜂窝吊顶', floor:'大理石地砖', color:'#f2f1ee', cc:'#f7f6f2', fc:'#e0d8c9', ec:'#a9aaa5' },
  { n:'音乐厅', cat:'in', w:20, d:22, h:8, theme:'hall', main:'实木扩散板', ceil:'木纹格栅吊顶', floor:'天然实木板', color:'#9b6a3f', cc:'#f1e9da', fc:'#b9895a', ec:'#6f4a30' },
  { n:'练声房', cat:'in', w:6, d:5, h:3.2, theme:'vocal', main:'几何吸音板', ceil:'矿棉吸音天花', floor:'方块地毯', color:'#7d9483', cc:'#f2f1ec', fc:'#5f625c', ec:'#7c8b7f' },
  { n:'录音棚', cat:'in', w:9, d:7, h:3.4, theme:'studio', main:'波峰吸音棉', ceil:'矿棉吸音天花', floor:'方块地毯', color:'#4a4640', cc:'#f0eee8', fc:'#55504a', ec:'#3b3833' },
  { n:'餐厅', cat:'in', w:13, d:11, h:4, theme:'restaurant', main:'PU 文化石', ceil:'木纹格栅吊顶', floor:'橡木地板', color:'#b5825e', cc:'#f4efe5', fc:'#c8a57c', ec:'#8c6642' },
  { n:'汇报厅', cat:'in', w:16, d:12, h:5, theme:'meeting', main:'穿孔毛毡吸音板', ceil:'微孔铝吸音天花', floor:'方块地毯', color:'#6f7f70', cc:'#f1f0eb', fc:'#747870', ec:'#6c7b6e' },
  { n:'海滨度假酒店露台', cat:'out', w:18, d:7, h:3.1, theme:'seaside', main:'共挤木塑外墙板', floor:'海边防滑木塑地板', ext:'木塑围挡板', color:'#7b6857', cc:'#d9d2c4', fc:'#8b7055', ec:'#665241', dir:'x', pattern:'straight' },
  { n:'酒店花园外场', cat:'out', w:14, d:9, h:3.0, theme:'garden', main:'共挤木塑外墙板', floor:'庭院木塑地板', ext:'木塑围挡板', color:'#725e4c', cc:'#e5dfd3', fc:'#80664f', ec:'#5f4c3b', dir:'z', pattern:'stagger' },
  { n:'商场外摆休息区', cat:'out', w:16, d:8, h:3.4, theme:'mallout', main:'共挤木塑外墙板', floor:'木塑休息区地板', ext:'木塑围挡板', color:'#645349', cc:'#e9e4da', fc:'#6d5847', ec:'#53443a', dir:'x', pattern:'stagger' },
  { n:'别墅庭院露台', cat:'out', w:12, d:8, h:3.0, theme:'villa', main:'竹木纤维格栅', floor:'共挤木塑户外地板', ext:'木塑围挡板', color:'#6f5d4d', cc:'#e8e2d6', fc:'#7d644e', ec:'#5b493a', dir:'z', pattern:'straight' }
];

const DOTS = [
  ['#8d5f3d','胡桃木'],['#ceaa7f','浅橡木'],['#6d4c38','烟熏木'],['#ae633e','赤柚木'],['#7d2f38','酒红'],
  ['#b3674b','陶土'],['#d7ba9d','暖沙'],['#f0e7d5','象牙白'],['#fafafa','纯白'],['#c7c7c4','浅灰'],
  ['#868580','岩灰'],['#3a3734','炭黑'],['#87bedc','天蓝'],['#77909f','雾蓝'],['#375c52','松绿'],['#95a48a','鼠尾草绿']
];
const LIB40 = [
  ['#6b4a33','胡桃木'],['#ceaa7f','浅橡木'],['#4a3b30','烟熏木'],['#a8562f','赤柚木'],['#7d2f38','酒红'],
  ['#b3674b','陶土'],['#d9c3a5','暖沙'],['#f1e9dc','象牙白'],['#fbfbfb','纯白'],['#dcdcd8','浅灰'],
  ['#8e8d88','岩灰'],['#2f2d2a','炭黑'],['#87bedc','天蓝'],['#77909f','雾蓝'],['#375c52','松绿'],
  ['#95a48a','鼠尾草绿'],['#8d4f38','樱桃木'],['#332b26','乌木'],['#d8cdb8','白蜡木'],['#d9b58a','枫木'],
  ['#cdb59a','奶咖'],['#e2c9a8','杏仁'],['#d6bd8e','香槟金'],['#8a6a45','古铜'],['#9a5236','赤铜'],
  ['#b9bcb9','银灰'],['#a4a8a5','雾灰'],['#8f9a99','青灰'],['#2c4a63','深海蓝'],['#33415e','靛蓝'],
  ['#4f7f92','湖蓝'],['#2f6b5f','孔雀绿'],['#6b7548','橄榄绿'],['#a9cbb6','薄荷'],['#a8807f','豆沙'],
  ['#c9685a','珊瑚'],['#c08a3e','琥珀'],['#b9a13e','芥末黄'],['#9b8299','藕紫'],['#5a2f3a','紫檀']
];

/* ---------- 产品库（参考 7 个店铺链接，仅展示材质样张，不含价格） ---------- */
const RAW = [
  // 装饰系统 / 墙板
  ['木格栅吸音板','acou','slat',600,2400,21,'wall'],
  ['SPC 石纹墙板','deco','marble',600,2800,8,'wall'],
  ['WPC 格栅板','out','slat',160,2900,23,'facade'],
  ['PU 仿岩板','deco','stone',600,1200,25,'wall'],
  ['MCM 柔性石材','deco','softstone',600,1200,3,'wall'],
  ['PET 吸音板','acou','felt',1220,2420,9,'wall'],
  ['铝蜂窝板','deco','honey',1220,2440,9,'wall'],
  ['金属复合板','deco','metal',1220,2440,4,'wall'],
  ['碳晶木饰面','deco','wood',600,2800,8,'wall'],
  ['PVC 装饰墙板','deco','plain',1220,2440,3,'wall',1],
  ['保温墙贴','deco','plain',1220,2440,2,'wall',1],
  ['金属保温夹芯板','deco','metal',1220,2440,50,'wall',1],
  ['素面装饰墙板','deco','plain',1220,2440,9,'wall',1],
  ['PS 线条板','deco','plain',1220,2440,12,'wall',1],
  ['多层 SPC 墙板','deco','marble',600,2800,8,'wall'],
  ['灰岩 SPC 板','deco','stone',600,2800,8,'wall'],
  ['素色 SPC 板','deco','plain',600,2800,8,'wall'],
  ['彩色碳晶板','deco','wood',600,2800,8,'wall'],
  ['8mm SPC 多层实木墙板','deco','wood',600,2800,8,'wall'],
  ['4mm SPC 开槽格栅墙板','deco','slat',600,2800,8,'wall'],
  ['SPC 经典花纹墙板','deco','marble',600,2800,8,'wall'],
  ['碳晶 7mm WPC 墙板','deco','wood',600,2800,7,'wall'],
  // 石材 / 软瓷
  ['蘑菇石墙板','deco','stone',600,1200,40,'wall'],
  ['PU 文化石','deco','stone',600,1200,25,'wall'],
  ['黑岩大板','deco','stone',600,1200,30,'wall'],
  ['雪岩浮雕板','deco','stone',600,1200,25,'wall'],
  ['PU 肌理板','deco','softstone',600,1200,20,'wall'],
  ['柔性软瓷','deco','softstone',600,1200,3,'wall'],
  ['细纹软瓷','deco','softstone',600,1200,3,'wall'],
  ['砂岩软瓷','deco','softstone',600,1200,3,'wall'],
  ['竹节洞石','deco','stone',600,1200,25,'wall'],
  ['细条纹墙纸','deco','plain',530,10000,1,'wall'],
  // 铝蜂窝 / 铝塑
  ['铝蜂窝夹芯板','deco','honey',1220,2440,12,'wall'],
  ['木饰蜂窝板','deco','honey',1220,2440,10,'wall'],
  ['素白蜂窝板','deco','honey',1220,2440,9,'wall'],
  ['银色蜂窝板','deco','honey',1220,2440,9,'wall'],
  ['平面铝蜂窝板','deco','honey',1220,2440,9,'wall'],
  ['A2 防火铝蜂窝板','deco','honey',1220,2440,9,'wall'],
  ['木纹铝塑板','deco','metal',1220,2440,4,'wall'],
  ['拉丝铝塑板','deco','metal',1220,2440,4,'wall'],
  ['白色铝塑板','deco','metal',1220,2440,4,'wall'],
  ['夹芯铝塑板','deco','metal',1220,2440,4,'wall'],
  ['彩色铝塑板','deco','metal',1220,2440,4,'wall'],
  ['PVDF 木纹铝塑板','deco','metal',1220,2440,4,'wall'],
  // 声学
  ['几何吸音板','acou','feltShape',600,1200,9,'wall'],
  ['曲线吸音板','acou','feltShape',600,1200,9,'wall'],
  ['MDF 吸音木板','acou','perf',600,1200,12,'wall'],
  ['鱼鳞吸音板','acou','feltShape',600,600,9,'wall'],
  ['拼接吸音模块','acou','feltShape',600,600,9,'wall'],
  ['波峰吸音棉','acou','foam',500,500,50,'wall'],
  ['镁质阻尼隔音板','acou','board',600,1200,12,'wall'],
  ['隔音毡','acou','felt',1000,10000,2,'wall'],
  ['聚酯纤维吸音棉','acou','foam',600,1200,50,'wall'],
  ['铝箔阻尼毡','acou','foil',1000,10000,3,'wall'],
  ['高密度吸音棉','acou','foam',600,1200,50,'wall'],
  ['阶梯扩散板','acou','diffuse',600,600,100,'wall'],
  ['实木扩散板','acou','diffuse',600,600,90,'wall'],
  ['云形扩散板','acou','diffuse',600,600,70,'wall'],
  ['QRD 扩散板','acou','diffuse',600,600,100,'wall'],
  ['布艺吸音模块','acou','fabric',600,600,25,'wall'],
  // 吊装系统
  ['微孔铝吸音天花','ceil','perfAl',600,600,1,'ceiling'],
  ['T 型吊顶龙骨','ceil','keel',600,3000,0.6,'keel',0,1],
  ['矿棉吸音天花','ceil','mineral',600,600,15,'ceiling'],
  ['木纹格栅吊顶','ceil','slat',600,2900,23,'ceiling'],
  ['铝制吸音板','ceil','perfAl',600,1200,1,'ceiling'],
  ['石膏天花板','ceil','mineral',600,600,9,'ceiling',1],
  ['铝蜂窝吊顶','ceil','honey',1220,2440,9,'ceiling'],
  // 户外系统
  ['共挤木塑户外地板','out','deck',145,2900,25,'deck'],
  ['木塑户外地板','out','deck',145,2900,25,'deck'],
  ['圆孔木塑地板','out','deckAlt',145,2900,25,'deck'],
  ['庭院木塑地板','out','deckTeak',145,2900,25,'deck'],
  ['木塑围挡板','out','fence',160,2900,23,'fence'],
  ['共挤木塑外墙板','out','slat',160,2900,23,'facade'],
  ['竹木纤维格栅','out','slat',160,2900,23,'facade'],
  ['长城板','out','slat',160,2900,23,'facade'],
  ['中空格栅板','out','slat',160,2900,23,'facade'],
  ['户外木纹挂板','out','slat',160,2900,23,'facade'],
  ['木塑休息区地板','out','deck',140,2900,25,'deck'],
  ['海边防滑木塑地板','out','deckAlt',145,2900,25,'deck'],
  ['木塑栏杆扶手','out','keel',80,3000,40,'fence'],
  // 地面系统
  ['大理石地砖','floor','marble',800,800,10,'floor',1],
  ['橡木地板','floor','oak',190,1200,15,'floor',1],
  ['方块地毯','floor','carpet',500,500,8,'floor',1],
  ['天然实木板','floor','oak',150,1800,18,'floor',1],
  ['SPC 锁扣地板','floor','wood',180,1220,6,'floor'],
  ['水磨石地砖','floor','terrazzo',600,600,10,'floor'],
  // 毛毡墙面
  ['PET 平面毛毡板','felt','felt',1220,2420,9,'wall',1],
  ['六边形毛毡模块','felt','feltShape',400,400,9,'wall',1],
  ['几何刻槽毛毡板','felt','feltShape',600,1200,9,'wall',1],
  ['弧形拼接毛毡板','felt','feltShape',600,1200,9,'wall',1],
  ['竖向条纹毛毡板','felt','feltRib',600,1200,9,'wall',1],
  ['立体折面毛毡板','felt','feltShape',600,600,9,'wall',1],
  ['穿孔毛毡吸音板','felt','feltPerf',600,1200,9,'wall',1],
  ['毛毡饰面公告板','felt','felt',1200,1200,9,'wall',1],
  ['多色叠层毛毡板','felt','feltRib',600,1200,9,'wall',1]
];
const P = RAW.map(([n, sys, tex, w, l, t, slot, dm, keel], i) => ({
  i, n, sys, tex, spec: [w, l, t], slot: keel ? 'keel' : slot,
  demo: !!dm,
  unit: (slot === 'keel') ? '根' : (slot === 'wall' || slot === 'ceiling' || slot === 'floor' || slot === 'deck' ? '块' : '件')
}));
const idx = n => P.findIndex(p => p.n === n);
const findP = n => P[idx(n)];
const isExt = () => ROOMS[st.room].cat === 'out';

/* ---------- 程序化 PBR 贴图 ---------- */
const TS = 512;
function rng(seed){
  let h = 2166136261;
  for(let i = 0; i < seed.length; i++){ h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  let x = h >>> 0;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
function grainFill(g, r, x, y, w, h, base, amp, n){
  g.fillStyle = base; g.fillRect(x, y, w, h);
  for(let i = 0; i < n; i++){
    const v = 200 + Math.round(r() * 50);
    g.strokeStyle = `rgba(${v},${v - 8},${v - 18},${.035 + r() * .09})`;
    g.lineWidth = .5 + r() * 1.4;
    const lx = x + r() * w;
    g.beginPath(); g.moveTo(lx, y); g.lineTo(lx + (r() - .5) * 6, y + h); g.stroke();
  }
  for(let i = 0; i < amp; i++){
    g.fillStyle = `rgba(92,72,48,${.025 + r() * .055})`;
    g.fillRect(x + r() * w, y, 1 + r() * 2.2, h);
  }
}
const _texCache = {};
function drawTex(kind){
  const c = document.createElement('canvas'); c.width = c.height = TS;
  const g = c.getContext('2d'); const r = rng(kind); const S = TS;
  const noise = (n, a, light) => {
    for(let i = 0; i < n; i++){
      const v = light ? 215 + Math.round(r() * 38) : 80 + Math.round(r() * 90);
      g.fillStyle = `rgba(${v},${v - 2},${v - 8},${a * (.4 + r() * .6)})`;
      g.fillRect(r() * S, r() * S, 1 + r() * 1.8, 1 + r() * 1.8);
    }
  };
  if(kind === 'slat'){
    g.fillStyle = '#2a231b'; g.fillRect(0, 0, S, S);
    const n = 6, bw = S / n;
    for(let i = 0; i < n; i++){
      const x = i * bw + bw * .06, w = bw * .86;
      const q = g.createLinearGradient(x, 0, x + w, 0);
      q.addColorStop(0, '#c5b097'); q.addColorStop(.08, '#f5eee0'); q.addColorStop(.5, '#e7dcc8'); q.addColorStop(.9, '#cdbfa8'); q.addColorStop(1, '#a99981');
      g.fillStyle = q; g.fillRect(x, 0, w, S);
      for(let k = 0; k < 7; k++){
        g.strokeStyle = `rgba(92,68,44,${.035 + r() * .06})`; g.lineWidth = .6 + r() * 1.2;
        const lx = x + r() * w; g.beginPath(); g.moveTo(lx, 0); g.lineTo(lx + (r() - .5) * 5, S); g.stroke();
      }
    }
  } else if(kind === 'marble'){
    g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 10; i++){
      const x = r() * S, y = r() * S, rad = S * (.28 + r() * .45);
      const q = g.createRadialGradient(x, y, 0, x, y, rad);
      q.addColorStop(0, 'rgba(176,174,166,.25)'); q.addColorStop(1, 'rgba(176,174,166,0)');
      g.fillStyle = q; g.fillRect(0, 0, S, S);
    }
    for(let i = 0; i < 14; i++){
      let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y);
      for(let k = 0; k < 5; k++){
        const nx = x + (r() - .5) * S * .45, ny = y + (r() - .5) * S * .45;
        g.quadraticCurveTo(x + (r() - .5) * 220, y + (r() - .5) * 220, nx, ny); x = nx; y = ny;
      }
      g.strokeStyle = `rgba(88,86,80,${.06 + r() * .15})`; g.lineWidth = .7 + r() * 2.6; g.stroke();
    }
    g.strokeStyle = 'rgba(140,136,128,.32)'; g.lineWidth = 2.2;
    [S / 2, S * .015, S * .985].forEach(v => {
      g.beginPath(); g.moveTo(v, 0); g.lineTo(v, S); g.stroke();
      g.beginPath(); g.moveTo(0, v); g.lineTo(S, v); g.stroke();
    });
    noise(6000, .05, true);
  } else if(kind === 'stone'){
    g.fillStyle = '#c7c0b2'; g.fillRect(0, 0, S, S);
    let y = -30;
    while(y < S + 30){
      const hh = 54 + r() * 82; let x = -40;
      while(x < S + 40){
        const ww = 76 + r() * 132, c = 202 + Math.round(r() * 40);
        g.fillStyle = `rgb(${c},${c - 5},${c - 15})`;
        g.beginPath(); g.moveTo(x + r() * 8, y + r() * 6);
        for(let k = 1; k < 6; k++) g.lineTo(x + ww * k / 6 + (r() - .5) * 12, y + (r() - .5) * 15);
        g.lineTo(x + ww, y + hh);
        for(let k = 5; k > 0; k--) g.lineTo(x + ww * k / 6 + (r() - .5) * 12, y + hh + (r() - .5) * 11);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(104,98,86,.55)'; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 5, y + 5, ww - 12, 3);
        x += ww + 7;
      }
      y += hh + 6;
    }
    noise(11000, .06, false);
  } else if(kind === 'softstone'){
    g.fillStyle = '#ede9df'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 26; i++){
      const x = r() * S, y = r() * S, rad = S * (.12 + r() * .3);
      const q = g.createRadialGradient(x, y, 0, x, y, rad);
      q.addColorStop(0, 'rgba(196,190,178,.32)'); q.addColorStop(1, 'rgba(196,190,178,0)');
      g.fillStyle = q; g.fillRect(0, 0, S, S);
    }
    noise(12000, .05, true);
  } else if(kind === 'felt'){
    g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 24000; i++){
      const v = 160 + Math.round(r() * 90);
      g.fillStyle = `rgba(${v},${v - 2},${v - 8},${.16 + r() * .26})`;
      g.fillRect(r() * S, r() * S, 1.6, 1.6);
    }
  } else if(kind === 'feltRib'){
    g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, S, S);
    const n = 8, bw = S / n;
    for(let i = 0; i < n; i++){
      const x = i * bw, q = g.createLinearGradient(x, 0, x + bw, 0);
      q.addColorStop(0, '#a9a69e'); q.addColorStop(.2, '#f8f6f0'); q.addColorStop(.52, '#fdfcf8'); q.addColorStop(.82, '#ddd9cf'); q.addColorStop(1, '#99968d');
      g.fillStyle = q; g.fillRect(x, 0, bw, S);
    }
  } else if(kind === 'feltShape'){
    g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, S, S);
    const n = 4, cell = S / n;
    for(let i = 0; i < n; i++) for(let j = 0; j < n; j++){
      const x = i * cell, y = j * cell;
      g.fillStyle = `rgb(${222 + Math.round(r() * 16)},${220 + Math.round(r() * 16)},${212 + Math.round(r() * 16)})`;
      g.beginPath(); g.moveTo(x + cell / 2, y + 6); g.lineTo(x + cell - 6, y + cell / 2); g.lineTo(x + cell / 2, y + cell - 6); g.lineTo(x + 6, y + cell / 2); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(140,136,126,.42)'; g.lineWidth = 1.5; g.stroke();
    }
  } else if(kind === 'feltPerf'){
    g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, S, S);
    const st = S / 10;
    for(let y = st / 2; y < S; y += st) for(let x = st / 2; x < S; x += st){
      g.beginPath(); g.arc(x, y, st * .2, 0, 7); g.fillStyle = 'rgba(42,40,36,.8)'; g.fill();
    }
    noise(8000, .2, false);
  } else if(kind === 'metal'){
    g.fillStyle = '#e8e8e5'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 420; i++){
      const y = r() * S, v = 170 + r() * 70;
      g.strokeStyle = `rgba(${v},${v},${v},${.1 + r() * .28})`; g.lineWidth = .6 + r() * 1.1;
      g.beginPath(); g.moveTo(0, y); g.lineTo(S, y + (r() - .5) * 3); g.stroke();
    }
  } else if(kind === 'honey'){
    g.fillStyle = '#ecece9'; g.fillRect(0, 0, S, S);
    const rr = 15, dx = 26, dy = 15;
    for(let row = 0; row < 40; row++) for(let col = 0; col < 24; col++){
      const x = col * dx + (row % 2) * dx / 2, y = row * dy;
      g.beginPath(); g.arc(x, y, rr, 0, 7); g.strokeStyle = 'rgba(138,140,138,.62)'; g.lineWidth = 2; g.stroke();
    }
    noise(4000, .04, true);
  } else if(kind === 'wood'){
    grainFill(g, r, 0, 0, S, S, '#e6dcc9', 260, 70);
    g.fillStyle = 'rgba(68,48,30,.2)'; g.fillRect(0, 0, 3, S); g.fillRect(S - 3, 0, 3, S);
  } else if(kind === 'oak'){
    g.fillStyle = '#e1d0b6'; g.fillRect(0, 0, S, S);
    const rows = 6, ph = S / rows;
    for(let k = 0; k < rows; k++){
      for(let i = 0; i < 60; i++){
        g.strokeStyle = `rgba(${148 + r() * 40},${116 + r() * 34},${82 + r() * 28},${.05 + r() * .12})`;
        g.lineWidth = .7 + r() * 1.7;
        const yy = k * ph + r() * ph; g.beginPath(); g.moveTo(0, yy); g.lineTo(S, yy + (r() - .5) * 4); g.stroke();
      }
      g.fillStyle = 'rgba(92,68,46,.32)'; g.fillRect(0, k * ph + ph - 2, S, 2);
      g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, k * ph, S, 1.5);
    }
  } else if(kind === 'carpet'){
    g.fillStyle = '#bdb8ae'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 30000; i++){
      const v = 140 + Math.round(r() * 70);
      g.fillStyle = `rgba(${v},${v - 4},${v - 10},.55)`; g.fillRect(r() * S, r() * S, 2.2, 2.2);
    }
  } else if(kind === 'deck' || kind === 'deckAlt' || kind === 'deckTeak'){
    grainFill(g, r, 0, 0, S, S, '#d6c1a3', 320, 80);
    if(kind === 'deckAlt'){
      for(let i = 0; i < 8; i++){
        g.strokeStyle = 'rgba(90,66,42,.16)'; g.lineWidth = 2.4;
        const y = (i + .5) * S / 8; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y + (r() - .5) * 3); g.stroke();
      }
    }
    if(kind === 'deckTeak'){
      g.fillStyle = 'rgba(120,74,36,.12)'; g.fillRect(0, 0, S, S);
    }
    // 木塑细槽
    for(let i = 0; i < 6; i++){
      g.fillStyle = 'rgba(86,62,40,.16)'; g.fillRect(0, 8 + i * S / 6, S, 1.4);
    }
  } else if(kind === 'deckBoard'){
    grainFill(g, r, 0, 0, S, S, '#d8c4a6', 280, 110);
    // 单块板面：顺纹 + 两端倒角
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 0, S, 3);
    g.fillStyle = 'rgba(60,40,24,.2)'; g.fillRect(0, S - 5, S, 5);
  } else if(kind === 'fence'){
    g.fillStyle = '#3a2c1f'; g.fillRect(0, 0, S, S);
    const n = 7, bw = S / n;
    for(let i = 0; i < n; i++){
      const x = i * bw + 3, w = bw - 7;
      grainFill(g, r, x, 0, w, S, '#d7c2a4', 150, 36);
      g.fillStyle = 'rgba(40,28,18,.5)'; g.fillRect(x + w - 1, 0, 2, S);
    }
  } else if(kind === 'perfAl'){
    g.fillStyle = '#f0f0ec'; g.fillRect(0, 0, S, S);
    const n = 4, cell = S / n;
    for(let i = 0; i < n; i++) for(let j = 0; j < n; j++){
      const x = i * cell, y = j * cell; g.fillStyle = '#f8f8f4'; g.fillRect(x + 3, y + 3, cell - 6, cell - 6);
      for(let py = y + 11; py < y + cell - 8; py += 8) for(let px = x + 11; px < x + cell - 8; px += 8){
        g.beginPath(); g.arc(px, py, 1.4, 0, 7); g.fillStyle = 'rgba(66,64,60,.46)'; g.fill();
      }
    }
    g.strokeStyle = 'rgba(92,90,84,.82)'; g.lineWidth = 4;
    for(let i = 0; i <= n; i++){
      g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, S); g.stroke();
      g.beginPath(); g.moveTo(0, i * cell); g.lineTo(S, i * cell); g.stroke();
    }
  } else if(kind === 'mineral'){
    g.fillStyle = '#efeee8'; g.fillRect(0, 0, S, S); noise(16000, .32, false);
    const n = 4, cell = S / n; g.strokeStyle = 'rgba(132,128,118,.55)'; g.lineWidth = 3;
    for(let i = 0; i <= n; i++){
      g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, S); g.stroke();
      g.beginPath(); g.moveTo(0, i * cell); g.lineTo(S, i * cell); g.stroke();
    }
  } else if(kind === 'perf'){
    grainFill(g, r, 0, 0, S, S, '#e7dcc9', 200, 55);
    const st = S / 12;
    for(let y = st / 2; y < S; y += st) for(let x = st / 2; x < S; x += st){
      g.beginPath(); g.arc(x, y, st * .18, 0, 7); g.fillStyle = 'rgba(26,22,18,.84)'; g.fill();
    }
  } else if(kind === 'foam'){
    g.fillStyle = '#e7e4da'; g.fillRect(0, 0, S, S);
    for(let x = 0; x < S; x += 48) for(let y = 0; y < S; y += 48){
      g.beginPath(); g.moveTo(x + 24, y + 4); g.lineTo(x + 42, y + 24); g.lineTo(x + 24, y + 44); g.lineTo(x + 6, y + 24); g.closePath();
      g.fillStyle = `rgb(${208 + Math.round(r() * 26)},${204 + Math.round(r() * 26)},${192 + Math.round(r() * 24)})`; g.fill();
      g.strokeStyle = 'rgba(152,148,136,.42)'; g.lineWidth = 1.4; g.stroke();
    }
  } else if(kind === 'diffuse'){
    g.fillStyle = '#332d24'; g.fillRect(0, 0, S, S);
    const n = 4, cell = S / n;
    for(let i = 0; i < n; i++) for(let j = 0; j < n; j++){
      const ox = i * cell, oy = j * cell, cx = ox + cell / 2, cy = oy + cell / 2;
      const cells = [
        [[ox, oy], [cx, oy], [cx, cy], [ox, cy], 'rgba(248,245,236,.92)'],
        [[cx, oy], [ox + cell, oy], [ox + cell, cy], [cx, cy], 'rgba(212,202,186,.92)'],
        [[ox, cy], [cx, cy], [cx, oy + cell], [ox, oy + cell], 'rgba(172,162,146,.92)'],
        [[cx, cy], [ox + cell, cy], [ox + cell, oy + cell], [cx, oy + cell], 'rgba(126,118,104,.92)']
      ];
      cells.forEach(p => {
        g.fillStyle = p[4]; g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.lineTo(p[2][0], p[2][1]); g.lineTo(p[3][0], p[3][1]); g.closePath(); g.fill();
      });
    }
  } else if(kind === 'board'){
    g.fillStyle = '#dcd8ce'; g.fillRect(0, 0, S, S); noise(12000, .16, false);
    g.strokeStyle = 'rgba(114,110,102,.4)'; g.lineWidth = 2; g.strokeRect(2, 2, S - 4, S - 4);
  } else if(kind === 'foil'){
    g.fillStyle = '#d8d8d5'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 900; i++){
      const v = 188 + r() * 60; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(r() * S, r() * S, 3 + r() * 10, 3 + r() * 10);
    }
  } else if(kind === 'fabric'){
    g.fillStyle = '#c9c1b3'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < S; i += 4){
      g.fillStyle = `rgba(${144 + r() * 36},${134 + r() * 32},${118 + r() * 28},.2)`; g.fillRect(0, i, S, 2);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(i, 0, 2, S);
    }
  } else if(kind === 'keel'){
    g.fillStyle = '#b9bcb8'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#d6d8d4'; g.fillRect(S * .12, 0, S * .76, S);
    g.fillStyle = 'rgba(118,120,116,.52)'; g.fillRect(S * .12, 0, 5, S); g.fillRect(S * .88 - 5, 0, 5, S);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(S * .48, 0, 3, S);
  } else if(kind === 'terrazzo'){
    g.fillStyle = '#e6e0d6'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 220; i++){
      const v = 148 + r() * 80; g.fillStyle = `rgba(${v},${v - 4},${v - 12},${.35 + r() * .3})`;
      g.beginPath(); g.ellipse(r() * S, r() * S, 2 + r() * 8, 2 + r() * 5, r() * 3, 0, 7); g.fill();
    }
  } else {
    g.fillStyle = '#eeeae1'; g.fillRect(0, 0, S, S);
    for(let i = 0; i < 150; i++){
      g.fillStyle = `rgba(${202 + r() * 26},${198 + r() * 26},${188 + r() * 24},${.12 + r() * .18})`;
      g.fillRect(r() * S, 0, 1 + r() * 2, S);
    }
    noise(6500, .03, true);
  }
  return c;
}
function tex(kind){
  if(_texCache[kind]) return _texCache[kind];
  const t = new THREE.CanvasTexture(drawTex(kind));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  _texCache[kind] = t; return t;
}
const _nrmCache = {};
function nrm(kind, strength = 1){
  const key = kind + '|' + strength;
  if(_nrmCache[key]) return _nrmCache[key];
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); g.drawImage(drawTex(kind), 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, L = new Float32Array(N * N);
  for(let i = 0; i < N * N; i++) L[i] = (d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114) / 255;
  const o = g.createImageData(N, N), at = (x, y) => L[((y + N) % N) * N + ((x + N) % N)];
  for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const len = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    o.data[i] = (-dx / len * .5 + .5) * 255; o.data[i + 1] = (-dy / len * .5 + .5) * 255; o.data[i + 2] = (.5 / len + .5) * 255; o.data[i + 3] = 255;
  }
  g.putImageData(o, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  _nrmCache[key] = t; return t;
}

/* ============================================================
   状态 / 渲染器 / 相机
   ============================================================ */
const st = {
  room: 0, view: 'imm', surf: 'main', sys: 'all',
  mats: { main:-1, right:-1, back:-1, left:-1, ceil:-1, floor:-1, keel:-1, ext:-1 },
  colors: { main:'#ceaa7f', right:'#ceaa7f', back:'#ceaa7f', left:'#ceaa7f', ceil:'#f1efe8', floor:'#d8c8ad', keel:'#b9bcb8', ext:'#8a6a4a' },
  spec: { w:600, l:2400, t:21, waste:5 },
  door: { enabled:true, w:1.8, h:2.4, off:0, auto:true, open:0.62 },
  layers: { ceiling:true, keel:true, explode:false, duct:false },
  topZoom: 1, topPan: { x:0, z:0 },
  anno: true, dim: false,
  fp: { x:0, z:0, yaw:0, pitch:0, yawT:0, pitchT:0, keys:{}, vx:0, vz:0, joyX:0, joyY:0, tour:false, tourT:0, target:null },
  orb: { theta:.62, phi:1.12, r:16, tx:0, ty:2, tz:0 },
  deck: { dir:'x', pattern:'straight', gap:6 },
  plans: { A:null, B:null, C:null }, activePlan: 'A',
  lang: 'zh'
};
const R = () => ROOMS[st.room];
const EYE = () => Math.min(1.62, Math.max(1.2, R().h - .45));

const canvas = $('#c3d');
if(!canvas) throw new Error('canvas missing');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, preserveDrawingBuffer:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.03;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#cdbba6');
const persp = new THREE.PerspectiveCamera(54, 1, .04, 900);
const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, .05, 500);
let activeCam = persp;

// 环境光照（PMREM 渐变棚）
(function buildEnv(){
  try{
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const q = g.createLinearGradient(0, 0, 0, 512);
    q.addColorStop(0, '#8fb0c9'); q.addColorStop(.35, '#d9e4e7'); q.addColorStop(.58, '#f1e6d4'); q.addColorStop(.72, '#c8ad8b'); q.addColorStop(1, '#6e5d49');
    g.fillStyle = q; g.fillRect(0, 0, 1024, 512);
    // 模拟高窗
    g.fillStyle = 'rgba(255,248,232,.9)'; g.fillRect(120, 90, 250, 150); g.fillRect(700, 80, 180, 120);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer); pm.compileEquirectangularShader();
    scene.environment = pm.fromEquirectangular(t).texture;
    t.dispose(); pm.dispose();
  }catch(e){ /* 环境贴图失败不影响基础渲染 */ }
})();

const hemi = new THREE.HemisphereLight(0xffe8cb, 0x7a5e42, .5);
scene.add(hemi);
const ambient = new THREE.AmbientLight(0xffead2, .28);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffe3bd, 2.35);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -.0006; sun.shadow.normalBias = .025;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xdfe8f3, .32);
fill.position.set(-8, 6, -7); scene.add(fill);
const cove1 = new THREE.PointLight(0xffcb92, 10, 18, 1.8);
const cove2 = new THREE.PointLight(0xffe8cb, 6, 14, 1.8);
scene.add(cove1, cove2);

const G = new THREE.Group(); scene.add(G);
const gRoom = new THREE.Group(), gDecor = new THREE.Group(), gCeil = new THREE.Group(),
      gKeel = new THREE.Group(), gDuct = new THREE.Group(), gDoor = new THREE.Group(), gExt = new THREE.Group();
G.add(gRoom, gDecor, gCeil, gKeel, gDuct, gDoor, gExt);

const MAT_CON = new THREE.MeshStandardMaterial({ color:0xd6d5d0, roughness:.96, metalness:0, side:THREE.DoubleSide });
const MAT_TRIM = new THREE.MeshStandardMaterial({ color:0x3a342d, roughness:.48, metalness:.25 });
const MAT_DARK = new THREE.MeshStandardMaterial({ color:0x26221d, roughness:.55, metalness:.15 });
const MAT_GLOW = new THREE.MeshStandardMaterial({ color:0xfff3dc, emissive:0xffd9a5, emissiveIntensity:2.6, roughness:.5 });
const MAT_GLASS = new THREE.MeshPhysicalMaterial({ color:0xcfe1e5, roughness:.08, metalness:0, transmission:.72, transparent:true, opacity:.34, side:THREE.DoubleSide, envMapIntensity:1 });
const _matCache = new Map();
const _simpleCache = new Map();
function simpleMat(color, rough = .8, metal = 0){
  const k = color + '|' + rough + '|' + metal;
  if(_simpleCache.has(k)) return _simpleCache.get(k);
  const m = new THREE.MeshStandardMaterial({ color, roughness:rough, metalness:metal, envMapIntensity:.55 });
  _simpleCache.set(k, m); return m;
}
function matFor(p, color){
  if(!p) return MAT_CON;
  const k = p.i + '|' + color;
  if(_matCache.has(k)) return _matCache.get(k);
  const t = p.tex;
  const rough = (t === 'metal') ? .32 : (t === 'honey' || t === 'perfAl') ? .4 : (t === 'glass') ? .1 : .76;
  const metal = (t === 'metal') ? .58 : (t === 'honey') ? .36 : (t === 'perfAl') ? .25 : 0;
  const m = new THREE.MeshStandardMaterial({
    map: tex(t), normalMap: nrm(t, t === 'slat' ? 2.2 : t === 'stone' ? 2.7 : 1.15),
    color: new THREE.Color(color), roughness: rough, metalness: metal,
    side: THREE.DoubleSide, envMapIntensity:.82
  });
  _matCache.set(k, m); return m;
}
const PSEUDO_DECK = { i:'__deckboard', tex:'deckBoard', spec:[145, 2900, 25], slot:'deck' };

function clearGroup(g){
  g.traverse(o => { if(o.isMesh){ o.geometry.dispose(); } });
  g.clear();
}
function addBox(parent, w, h, d, mat, x, y, z, ry = 0, cast = true){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); if(ry) m.rotation.y = ry;
  m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
function addCyl(parent, rt, rb, h, mat, x, y, z, seg = 20, cast = true){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
function addSphere(parent, rad, mat, x, y, z, seg = 16){
  const m = new THREE.Mesh(new THREE.SphereGeometry(rad, seg, Math.max(8, seg - 4)), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function planeMesh(w, h, mat, seg = 4){
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h, seg, seg), mat);
}
function setUV(g, su, sv, swap = false, offU = 0, offV = 0){
  const a = g.attributes.uv;
  for(let i = 0; i < a.count; i++){
    const u = a.getX(i), v = a.getY(i);
    if(swap) a.setXY(i, (v + offV) * sv, (u + offU) * su);
    else a.setXY(i, (u + offU) * su, (v + offV) * sv);
  }
  a.needsUpdate = true;
}

/* ---------- 墙体 / 地面 / 天花 ---------- */
function surfMat(surf, solid){
  if(solid) return MAT_CON;
  const pi = st.mats[surf];
  const p = pi >= 0 ? P[pi] : null;
  if(!p) return new THREE.MeshStandardMaterial({ color: st.colors[surf] || '#d8d2c7', roughness:.92, side:THREE.DoubleSide });
  return matFor(p, st.colors[surf]);
}
function mainWallMat(){
  const pi = st.mats.main, p = pi >= 0 ? P[pi] : null;
  return matFor(p, st.colors.main);
}
function addWallRect(surf, x0, x1, y0, y1, z, solid, isMain = false){
  const w = x1 - x0, h = y1 - y0;
  if(w <= .001 || h <= .001) return;
  const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.ceil(w / 1.4)), Math.max(1, Math.ceil(h / 1.4)));
  const p = st.mats[surf] >= 0 ? P[st.mats[surf]] : null;
  const tw = p ? p.spec[0] / 1000 : .6, th = p ? p.spec[1] / 1000 : .6;
  const uv = g.attributes.uv;
  for(let i = 0; i < uv.count; i++){
    const u = uv.getX(i), v = uv.getY(i);
    uv.setXY(i, (x0 + u * w) / tw, (y0 + v * h) / th);
  }
  uv.needsUpdate = true;
  const mat = isMain ? (solid ? MAT_CON : mainWallMat()) : surfMat(surf, solid);
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  m.receiveShadow = true; gRoom.add(m);
}
function addSideWall(surf, len, h, pos, ry, solid){
  const g = new THREE.PlaneGeometry(len, h, 4, 4);
  const p = st.mats[surf] >= 0 ? P[st.mats[surf]] : null;
  setUV(g, len / (p ? p.spec[0] / 1000 : .6), h / (p ? p.spec[1] / 1000 : .6));
  const m = new THREE.Mesh(g, surfMat(surf, solid));
  m.position.set(...pos); m.rotation.y = ry; m.receiveShadow = true; gRoom.add(m);
}
function clampDoor(){
  const { w } = R(); const dw = Math.min(st.door.w, w - 1.0);
  st.door.w = Math.max(.6, dw);
  const lim = Math.max(0, w / 2 - st.door.w / 2 - .35);
  st.door.off = clamp(st.door.off, -lim, lim);
}
function autoDoorOffset(){
  const r = R(), dw = st.door.w, lim = Math.max(0, r.w / 2 - dw / 2 - .4);
  if(!lim) return 0;
  let target;
  if(r.cat === 'out') target = 0;
  else if(r.theme === 'hotel') target = lim * .82;            // 避开居中的前台
  else if(r.theme === 'studio' || r.theme === 'vocal') target = -lim * .72;
  else if(r.theme === 'mall' || r.theme === 'hall') target = lim * .9;
  else if(r.w > 10) target = -lim * .55;
  else target = lim * .55;
  return clamp(target, -lim, lim);
}
function autoDoorOffsetFor(snap){
  const r = ROOMS[snap.room], dw = snap.door.w, lim = Math.max(0, snap.w / 2 - dw / 2 - .4);
  if(!lim) return 0;
  if(r.cat === 'out') return 0;
  if(r.theme === 'hotel') return lim * .82;
  if(r.theme === 'studio' || r.theme === 'vocal') return -lim * .72;
  if(r.theme === 'mall' || r.theme === 'hall') return lim * .9;
  return snap.w > 10 ? -lim * .55 : lim * .55;
}
function autoPlaceDoor(force = true){
  st.door.off = autoDoorOffset();
  st.door.auto = true;
  if(force) toast('已自动选择门洞安装位');
}
function buildDoorGeometry(maxH){
  const r = R(), { w, d, h } = r;
  if(!st.door.enabled) return;
  const dw = st.door.w, dh = Math.min(st.door.h, h - .25, maxH || (h - .25)), off = st.door.off, z = -d / 2;
  const frameMat = r.cat === 'out' ? MAT_DARK : simpleMat('#3e342a', .42, .22);
  // 门框
  const fw = .08, fd = .14;
  addBox(gDoor, fw, dh + fw, fd, frameMat, off - dw / 2 - fw / 2, (dh + fw) / 2, z + .03);
  addBox(gDoor, fw, dh + fw, fd, frameMat, off + dw / 2 + fw / 2, (dh + fw) / 2, z + .03);
  addBox(gDoor, dw + fw * 2, fw, fd, frameMat, off, dh + fw / 2, z + .03);
  addBox(gDoor, dw + .06, .025, .22, frameMat, off, .012, z + .06, 0, false);
  if(r.cat === 'out'){
    // 立面玻璃推拉门
    const g = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), MAT_GLASS);
    g.position.set(off, dh / 2, z + .05); gDoor.add(g);
    addBox(gDoor, .05, dh, .05, frameMat, off, dh / 2, z + .06);
    addBox(gDoor, .035, dh, .04, frameMat, off - dw * .25, dh / 2, z + .06);
    addBox(gDoor, .035, dh, .04, frameMat, off + dw * .25, dh / 2, z + .06);
    addBox(gDoor, dw, .04, .05, frameMat, off, dh * .62, z + .06);
  } else {
    // 内门：微微开启的木门，便于看到门洞净宽
    const pivot = new THREE.Group();
    pivot.position.set(off - dw / 2 + .02, .02, z + .09);
    pivot.rotation.y = -st.door.open;
    gDoor.add(pivot);
    const leafMat = simpleMat(r.theme === 'studio' ? '#2c2925' : '#6f5139', .52, .06);
    addBox(pivot, dw - .035, dh - .035, .045, leafMat, (dw - .035) / 2, (dh - .035) / 2, 0);
    // 门板分缝
    addBox(pivot, .012, dh - .12, .05, simpleMat('#2a2018', .5), (dw - .035) * .36, dh / 2, 0, 0, false);
    addBox(pivot, .012, dh - .12, .05, simpleMat('#2a2018', .5), (dw - .035) * .68, dh / 2, 0, 0, false);
    // 拉手
    addCyl(pivot, .018, .018, .34, simpleMat('#b9a078', .3, .8), dw - .14, dh * .46, .055, 10);
    addBox(pivot, .16, .022, .025, simpleMat('#b9a078', .3, .8), dw - .2, dh * .46, .065, 0, false);
  }
}
function buildKeel(){
  const { w, d, h } = R();
  const y0 = h + .24 + (st.layers.explode ? .85 : 0);
  const kp = st.mats.keel >= 0 ? P[st.mats.keel] : null;
  const km = kp ? matFor(kp, st.colors.keel) : simpleMat('#a9aca8', .42, .55);
  const step = .6;
  const nx = Math.max(2, Math.round(w / step)), nz = Math.max(2, Math.round(d / step));
  // 边龙骨
  addBox(gKeel, w, .07, .06, km, 0, y0, -d / 2 + .03);
  addBox(gKeel, w, .07, .06, km, 0, y0, d / 2 - .03);
  addBox(gKeel, .06, .07, d, km, -w / 2 + .03, y0, 0);
  addBox(gKeel, .06, .07, d, km, w / 2 - .03, y0, 0);
  // 主龙骨（沿进深）
  for(let i = 0; i <= nx; i++){
    const x = -w / 2 + i * w / nx;
    addBox(gKeel, .045, .075, d, km, x, y0, 0);
  }
  // 覆面龙骨（沿面宽）
  for(let j = 0; j <= nz; j++){
    const z = -d / 2 + j * d / nz;
    addBox(gKeel, w, .042, .032, km, 0, y0 - .01, z);
  }
  // 吊杆
  const hx = Math.max(2, Math.round(w / 1.8)), hz = Math.max(2, Math.round(d / 1.8));
  for(let i = 0; i <= hx; i++) for(let j = 0; j <= hz; j++){
    const x = -w / 2 + .35 + i * (w - .7) / hx, z = -d / 2 + .35 + j * (d - .7) / hz;
    addCyl(gKeel, .012, .012, .52, MAT_TRIM, x, y0 + .26, z, 8);
  }
  gKeel.position.y = 0; gKeel.visible = true;
}
function buildDuct(){
  const { w, d, h } = R();
  const y = h + .04;
  const dm = simpleMat('#aeb5b6', .35, .55);
  addBox(gDuct, w * .5, .18, .28, dm, 0, y, -d * .22);
  const nx = Math.max(2, Math.round(w / 3));
  for(let i = 0; i < nx; i++){
    const x = -w * .22 + i * (w * .44 / (nx - 1 || 1));
    addBox(gDuct, .18, .18, .18, dm, x, y, -d * .22);
    addBox(gDuct, .52, .045, .52, simpleMat('#e8e6e0', .6), x, h - .025, -d * .22, 0, false);
    addBox(gDuct, .38, .012, .38, MAT_GLOW, x, h - .05, -d * .22, 0, false);
  }
}

/* ---------- 家具与场景细节 ---------- */
function addRug(x, z, w, d, color = '#b9ad9b'){
  const m = planeMesh(w, d, simpleMat(color, .96), 2);
  m.rotation.x = -Math.PI / 2; m.position.set(x, .007, z); m.receiveShadow = true; gDecor.add(m); return m;
}
function addPlant(x, z, s = 1){
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.22 * s, .17 * s, .42 * s, 20), simpleMat('#b7b0a2', .85));
  pot.position.set(x, .21 * s, z); pot.castShadow = true; pot.receiveShadow = true; gDecor.add(pot);
  addCyl(gDecor, .022 * s, .028 * s, .65 * s, simpleMat('#56442f', .9), x, .72 * s, z, 8);
  const green = ['#435b3e', '#526b49', '#3b5037'];
  for(let i = 0; i < 7; i++){
    const a = i * 2.399, rr = .16 * s + (i % 3) * .09 * s;
    addSphere(gDecor, (.16 + (i % 2) * .05) * s, simpleMat(green[i % 3], .9), x + Math.cos(a) * rr, (.82 + i * .09) * s, z + Math.sin(a) * rr, 12);
  }
}
function addSofa(x, z, ry, len = 2.4, dep = .86, color = '#c9bfae'){
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; gDecor.add(grp);
  const mm = simpleMat(color, .95);
  const leg = simpleMat('#3d352d', .5, .2);
  addBox(grp, len, .3, dep, mm, 0, .3, 0);
  addBox(grp, len, .52, .2, mm, 0, .62, -dep / 2 + .1);
  addBox(grp, .16, .42, dep, mm, -len / 2 + .08, .46, 0);
  addBox(grp, .16, .42, dep, mm, len / 2 - .08, .46, 0);
  const n = Math.max(1, Math.round(len / .78));
  for(let i = 0; i < n; i++){
    const cx = -len / 2 + (i + .5) * len / n;
    addBox(grp, len / n - .06, .14, dep - .22, simpleMat(color, .98), cx, .52, .03);
    addBox(grp, len / n - .08, .36, .14, simpleMat(color, .98), cx, .78, -dep / 2 + .2);
  }
  [[-len/2+.12,dep/2-.12],[len/2-.12,dep/2-.12],[-len/2+.12,-dep/2+.12],[len/2-.12,-dep/2+.12]].forEach(([a,b]) => addCyl(grp, .03, .02, .16, leg, a, .08, b, 8));
  return grp;
}
function addTable(x, z, w, d, h, top = '#6f5138', legM = '#2f2a24'){
  const tm = simpleMat(top, .62, .05), lm = simpleMat(legM, .45, .25);
  addBox(gDecor, w, .06, d, tm, x, h, z);
  const lx = w / 2 - .1, lz = d / 2 - .1;
  [[-lx,-lz],[lx,-lz],[-lx,lz],[lx,lz]].forEach(([a,b]) => addBox(gDecor, .055, h - .03, .055, lm, x + a, (h - .03) / 2, z + b));
}
function addChair(x, z, ry = 0, color = '#8a7057'){
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; gDecor.add(grp);
  const mm = simpleMat(color, .88), lm = simpleMat('#332d26', .45, .2);
  addBox(grp, .46, .07, .46, mm, 0, .46, 0);
  addBox(grp, .46, .46, .06, mm, 0, .72, -.2);
  [[-.19,-.19],[.19,-.19],[-.19,.19],[.19,.19]].forEach(([a,b]) => addBox(grp, .035, .44, .035, lm, a, .22, b));
  return grp;
}
function addPendant(x, z, y, rad = .16, shade = '#b58a59'){
  const top = R().h - .02;
  addCyl(gDecor, .006, .006, Math.max(.08, top - y), MAT_DARK, x, y + (top - y) / 2, z, 6, false);
  const s = new THREE.Mesh(new THREE.SphereGeometry(rad, 18, 12), simpleMat(shade, .5, .2));
  s.position.set(x, y, z); s.castShadow = false; gDecor.add(s);
  const b = new THREE.Mesh(new THREE.SphereGeometry(rad * .42, 12, 10), MAT_GLOW);
  b.position.set(x, y - rad * .18, z); gDecor.add(b);
}
function addPiano(x, z, ry = 0, s = 1){
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; gDecor.add(grp);
  const bk = simpleMat('#1e1b18', .3, .15), wood = simpleMat('#3b2b1f', .5, .1);
  addBox(grp, 1.45 * s, .32 * s, 1.8 * s, bk, 0, .86 * s, .1 * s);
  addBox(grp, 1.45 * s, .08 * s, .85 * s, bk, 0, .72 * s, -0.75 * s);
  addBox(grp, 1.25 * s, .05 * s, .22 * s, simpleMat('#f0ebdf', .4), 0, .78 * s, -1.12 * s);
  for(let i = 0; i < 14; i++){
    addBox(grp, .045 * s, .035 * s, .12 * s, MAT_DARK, -.55 * s + i * .085 * s, .812 * s, -1.15 * s, 0, false);
  }
  // 掀起的琴盖
  const lid = addBox(grp, 1.3 * s, .04 * s, 1.75 * s, bk, 0, 1.25 * s, .45 * s);
  lid.rotation.x = -.42;
  addBox(grp, .1 * s, 1.15 * s, .1 * s, bk, 0, .98 * s, .92 * s);
  [[-.58,-.55],[.58,-.55],[-.5,1.05]].forEach(([a,b]) => addBox(grp, .09 * s, .78 * s, .09 * s, bk, a * s, .39 * s, b * s));
  addBox(grp, .72 * s, .1 * s, .36 * s, wood, 0, .5 * s, -1.55 * s);
  [[-.3,-1.5],[.3,-1.5]].forEach(([a,b]) => addBox(grp, .06 * s, .48 * s, .3 * s, wood, a * s, .24 * s, b * s));
  return grp;
}
function addMic(x, z){
  addCyl(gDecor, .015, .02, 1.45, MAT_DARK, x, .72, z, 8);
  addBox(gDecor, .36, .025, .36, MAT_DARK, x, .02, z);
  addBox(gDecor, .26, .34, .025, MAT_DARK, x, 1.48, z);
  addSphere(gDecor, .06, simpleMat('#2a2a2a', .6, .5), x, 1.55, z + .02, 12);
}
function addAcousticCloud(x, y, z, w, d, color = '#c9b08d'){
  const m = simpleMat(color, .82);
  addBox(gDecor, w, .1, d, m, x, y, z);
  addBox(gDecor, w * .9, .04, d * .86, simpleMat(color, .9), x, y - .07, z);
  [[-w*.35,-d*.3],[w*.35,-d*.3],[-w*.35,d*.3],[w*.35,d*.3]].forEach(([a,b]) => addCyl(gDecor, .007, .007, R().h - y, MAT_DARK, x + a, y + (R().h - y) / 2, z + b, 6, false));
}
function addWindowSky(x, y, z, w, h, ry = 0){
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d'); const q = g.createLinearGradient(0, 0, 0, 128);
  q.addColorStop(0, '#8fb5d2'); q.addColorStop(.55, '#dbe8e8'); q.addColorStop(1, '#9cb387');
  g.fillStyle = q; g.fillRect(0, 0, 64, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map:t, emissive:0xffffff, emissiveMap:t, emissiveIntensity:.55, roughness:.3 }));
  m.position.set(x, y, z); m.rotation.y = ry; gDecor.add(m);
  const fm = MAT_TRIM;
  for(let i = 0; i <= 3; i++) addBox(gDecor, .045, h, .05, fm, x + (i / 3 - .5) * w * (ry ? 0 : 1), y, z + (ry ? (i / 3 - .5) * w : 0), 0, false);
  addBox(gDecor, ry ? .05 : w + .1, .05, ry ? w + .1 : .05, fm, x, y + h / 2, z, 0, false);
  addBox(gDecor, ry ? .05 : w + .1, .05, ry ? w + .1 : .05, fm, x, y - h / 2, z, 0, false);
}

function buildFurniture(theme, w, d, h){
  const wood = '#6d5138', linen = '#cfc4b2', dark = '#2d2a26';
  if(theme === 'hotel'){
    const dw = Math.min(w * .27, 3.6), z = -d / 2 + 2.25;
    addBox(gDecor, dw, .74, .62, matFor(findP('大理石地砖'), '#d9c9ad'), 0, .37, z);
    addBox(gDecor, dw * .9, .1, .5, MAT_TRIM, 0, .05, z);
    addBox(gDecor, dw + .2, .065, .78, matFor(findP('大理石地砖'), '#e8dac2'), 0, .78, z);
    addBox(gDecor, dw * .92, .035, .68, MAT_GLOW, 0, .11, z, 0, false);
    addBox(gDecor, dw + 1.4, 1.2, .08, simpleMat('#7a5534', .74), 0, .6, -d / 2 + .14);
    addRug(0, d * .08, Math.min(w * .62, 7), Math.min(d * .48, 4.2), '#b9aa95');
    addSofa(-w * .27, d * .12, Math.PI / 2, 2.8, .86, '#c8bba8');
    addSofa(w * .27, d * .12, -Math.PI / 2, 2.8, .86, '#c8bba8');
    addBox(gDecor, .95, .36, .95, simpleMat('#3a342c', .45, .25), 0, .2, d * .1);
    addBox(gDecor, 1.15, .04, 1.15, matFor(findP('大理石地砖'), '#ddcdb2'), 0, .39, d * .1);
    addPlant(-w * .34, -d * .27, 1.15); addPlant(w * .33, -d * .3, 1.0);
    for(let i = 0; i < 3; i++) addPendant(-w * .18 + i * w * .18, -d * .16, h - 1.05, .17, '#b78a57');
    addWindowSky(-w / 2 + .03, h * .52, -d * .12, Math.min(d * .5, 4.2), Math.min(h * .58, 2.6), Math.PI / 2);
  } else if(theme === 'office'){
    addRug(0, d * .02, w * .66, d * .55, '#a9a7a0');
    addTable(0, -d * .02, Math.min(w * .42, 3.4), 1.25, .75, wood, '#2e2b27');
    addChair(-1.1, -d * .02, Math.PI / 2, '#3e3b36'); addChair(1.1, -d * .02, -Math.PI / 2, '#3e3b36');
    addBox(gDecor, Math.min(w * .36, 2.8), .72, .42, simpleMat('#7b5c3e', .6), 0, .36, -d / 2 + .35);
    for(let i = 0; i < 3; i++) addBox(gDecor, .8, .22, .04, simpleMat('#e5dfd2', .5), -.9 + i * .9, 1.0, -d / 2 + .18, 0, false);
    addPlant(-w * .38, d * .3, 1.0); addPlant(w * .4, d * .28, .8);
    for(let i = 0; i < 2; i++) addPendant(-w * .16 + i * w * .32, 0, h - 1.1, .12, '#2f2d29');
    addWindowSky(-w / 2 + .03, h * .52, 0, Math.min(d * .48, 3.8), Math.min(h * .52, 2.0), Math.PI / 2);
  } else if(theme === 'apartment'){
    addRug(0, d * .02, w * .58, d * .48, '#c2b39f');
    addSofa(0, d * .14, Math.PI, 3.0, .9, '#c9bca9');
    addTable(0, -d * .04, 1.15, .68, .38, wood, '#2d2823');
    addBox(gDecor, 2.2, .48, .4, simpleMat('#7a5a3c', .6), 0, .24, -d / 2 + .32);
    addBox(gDecor, 1.55, .86, .05, simpleMat('#171614', .25, .1), 0, 1.28, -d / 2 + .12, 0, false);
    addBox(gDecor, 1.65, .04, .08, MAT_GLOW, 0, 1.78, -d / 2 + .15, 0, false);
    addBox(gDecor, .55, 1.9, .34, simpleMat('#755638', .62), w / 2 - .55, .95, -d * .1);
    for(let i = 0; i < 3; i++) addBox(gDecor, .42, .05, .28, simpleMat('#d9c7ad', .7), w / 2 - .55, .45 + i * .5, -d * .1, 0, false);
    addPlant(-w * .38, -d * .24, 1.0);
    addWindowSky(-w / 2 + .03, h * .52, 0, Math.min(d * .52, 4.0), Math.min(h * .55, 2.1), Math.PI / 2);
  } else if(theme === 'mall'){
    addRug(0, 0, w * .6, d * .55, '#c9c2b7');
    const z = -d * .08;
    [[-w * .25, z, 1.3], [0, z - .7, 1.55], [w * .25, z, 1.3]].forEach(([x, zz, hh]) => {
      addBox(gDecor, 1.1, hh, .9, matFor(findP('大理石地砖'), '#e1d3bb'), x, hh / 2, zz);
      addBox(gDecor, .72, .34, .28, simpleMat('#7d4b2e', .55), x, hh + .2, zz);
      addBox(gDecor, .38, .06, .05, simpleMat('#c9a36d', .35, .6), x, hh + .42, zz);
    });
    // 服装架
    [[-w * .39, -d * .18, 1], [w * .39, -d * .18, -1]].forEach(([x, zz, s]) => {
      addBox(gDecor, .035, 1.75, .035, MAT_DARK, x, .88, zz - .55, 0, false);
      addBox(gDecor, .035, 1.75, .035, MAT_DARK, x, .88, zz + .55, 0, false);
      addBox(gDecor, .035, .035, 1.15, MAT_DARK, x, 1.7, zz, 0, false);
      for(let i = 0; i < 5; i++) addBox(gDecor, .34, 1.0, .045, simpleMat(i % 2 ? '#d2c3ad' : '#4b4138', .86), x, 1.18, zz - .42 + i * .21, Math.PI / 2, false);
    });
    addPlant(-w * .4, d * .36, 1.25); addPlant(w * .4, d * .36, 1.25);
    for(let i = 0; i < 4; i++) addPendant(-w * .3 + i * w * .2, -d * .1, h - 1.4, .11, '#2e2d29');
  } else if(theme === 'hall'){
    addBox(gDecor, Math.min(w * .5, 11), .36, 3.6, simpleMat('#7a5637', .62), 0, .18, -d / 2 + 1.9);
    addBox(gDecor, Math.min(w * .5, 11), .08, 3.65, simpleMat('#3f2e1f', .5), 0, .4, -d / 2 + 1.9);
    addPiano(-w * .12, -d / 2 + 2.4, .35, 1.0);
    // 反声板 / 扩散体
    for(let i = 0; i < 5; i++){
      addBox(gDecor, .42, 2.4 + (i % 3) * .5, .36, matFor(findP('实木扩散板'), '#9b6a3f'), -w * .2 + i * w * .1, 1.6, -d / 2 + .4);
    }
    addAcousticCloud(-w * .2, h - 1.25, 0, 4.2, 1.7, '#c2a37d');
    addAcousticCloud(0, h - 1.05, 1.2, 5.2, 2.0, '#c9aa84');
    addAcousticCloud(w * .2, h - 1.25, 0, 4.2, 1.7, '#c2a37d');
    const red = '#6d2d31';
    for(let row = 0; row < 4; row++) for(let col = 0; col < 8; col++){
      const x = -w * .3 + col * w * .086, z = d * .08 + row * 1.15;
      addBox(gDecor, .52, .42, .5, simpleMat(red, .92), x, .46, z);
      addBox(gDecor, .52, .62, .12, simpleMat(red, .92), x, .86, z + .22);
      addBox(gDecor, .06, .18, .56, simpleMat('#3a2b20', .65), x - .3, .3, z);
      addBox(gDecor, .06, .18, .56, simpleMat('#3a2b20', .65), x + .3, .3, z);
    }
  } else if(theme === 'vocal'){
    addRug(0, 0, w * .7, d * .62, '#b9ad9b');
    addAcousticCloud(0, h - .75, 0, 2.7, 1.45, '#c5b091');
    addAcousticCloud(-w * .26, h - .72, 0, 1.1, 1.35, '#c5b091');
    addAcousticCloud(w * .26, h - .72, 0, 1.1, 1.35, '#c5b091');
    addPiano(w * .28, -d * .1, -.55, .78);
    addMic(-.3, -d * .08);
    addBox(gDecor, .48, .78, .34, simpleMat('#3a2e23', .6), -w * .22, .39, d * .1);
  } else if(theme === 'studio'){
    addRug(0, d * .08, w * .6, d * .56, '#7f7a70');
    addBox(gDecor, Math.min(w * .5, 3.6), .78, .95, simpleMat('#705136', .58), 0, .39, -d * .04);
    addBox(gDecor, 2.3, .06, .6, simpleMat('#1d1c1a', .4), 0, .84, -d * .04);
    for(let i = 0; i < 9; i++) addBox(gDecor, .19, .035, .07, simpleMat(i % 3 ? '#d7b06e' : '#dedbd0', .4), -.9 + i * .225, .89, -d * .17, 0, false);
    addBox(gDecor, 1.25, .52, .05, new THREE.MeshStandardMaterial({ color:0x0b0d0d, emissive:0x2e6e83, emissiveIntensity:.7, roughness:.2 }), 0, 1.32, -d * .28, 0, false);
    addBox(gDecor, .6, .32, .28, simpleMat('#22211f', .5), -1.2, 1.12, -d * .24);
    addBox(gDecor, .6, .32, .28, simpleMat('#22211f', .5), 1.2, 1.12, -d * .24);
    addChair(0, d * .18, Math.PI, '#2b2a28');
    // 监听音箱
    [[-w * .34, -d * .1], [w * .34, -d * .1]].forEach(([x, z]) => {
      addBox(gDecor, .52, 1.2, .42, simpleMat('#1d1c1a', .55), x, .6, z);
      addCyl(gDecor, .14, .14, .03, MAT_DARK, x, .82, z + .22, 20);
      addCyl(gDecor, .09, .09, .03, MAT_DARK, x, .42, z + .22, 20);
    });
    // 玻璃观察窗
    const gl = planeMesh(2.0, 1.5, MAT_GLASS, 2); gl.position.set(-w * .22, 1.45, -d / 2 + .08); gDecor.add(gl);
    addBox(gDecor, .05, 1.56, .06, MAT_DARK, -w * .22 - 1, 1.45, -d / 2 + .08, 0, false);
    addBox(gDecor, .05, 1.56, .06, MAT_DARK, -w * .22 + 1, 1.45, -d / 2 + .08, 0, false);
  } else if(theme === 'restaurant'){
    // 靠墙卡座
    addBox(gDecor, w * .62, .42, .68, simpleMat('#b9a78f', .95), 0, .42, -d / 2 + .55);
    addBox(gDecor, w * .62, .55, .16, simpleMat('#b9a78f', .95), 0, .88, -d / 2 + .24);
    addBox(gDecor, w * .62, .12, .75, simpleMat('#8f7b63', .9), 0, .68, -d / 2 + .58);
    for(let i = 0; i < 3; i++){
      const x = -w * .2 + i * w * .22, z = d * .02 + (i % 2) * .3;
      addTable(x, z, 1.15, .8, .74, '#5c4430', '#2d2822');
      addChair(x - .85, z, Math.PI / 2, '#8d7258'); addChair(x + .85, z, -Math.PI / 2, '#8d7258');
      addPendant(x, z, h - 1.35, .19, '#b58a59');
    }
    addPlant(-w * .4, d * .32, 1.15); addPlant(w * .4, d * .32, 1.15);
    addBox(gDecor, .8, 1.1, w * .32, simpleMat('#d6c6ae', .8), -w / 2 + .45, .55, 0, 0);
  } else if(theme === 'meeting'){
    addRug(0, 0, w * .52, d * .58, '#8b877d');
    addTable(0, 0, Math.min(w * .4, 5.2), 1.55, .77, '#4d3a2b', '#2a2622');
    for(let i = 0; i < 5; i++){
      addChair(-2 + i * 1.0, -.95, 0, '#6f4f33');
      addChair(-2 + i * 1.0, .95, Math.PI, '#6f4f33');
    }
    addBox(gDecor, 2.2, 1.25, .06, simpleMat('#131313', .3), 0, 1.7, -d / 2 + .1, 0, false);
    addBox(gDecor, 2.3, .05, .08, MAT_GLOW, 0, 2.36, -d / 2 + .14, 0, false);
    addBox(gDecor, 3.0, .62, .42, simpleMat('#6d5138', .6), -w * .16, .31, -d / 2 + .38);
    addPlant(w * .38, -d * .34, 1.0);
    addWindowSky(-w / 2 + .03, h * .52, 0, Math.min(d * .46, 4.2), Math.min(h * .48, 2.1), Math.PI / 2);
  } else {
    addRug(0, 0, w * .5, d * .5, '#b9ad9b');
  }
}

/* ---------- 室内完整构建 ---------- */
function buildInterior(){
  const r = R(), { w, d, h } = r;
  const solid = st.view === 'struct';
  clampDoor();
  const wallH = solid ? Math.max(.9, Math.min(h * .22, 1.25)) : h;
  const dw = st.door.w, dh = Math.min(st.door.h, h - .3, solid ? wallH - .12 : h), off = st.door.off, zi = -d / 2;

  // 地面
  const fp = st.mats.floor >= 0 ? P[st.mats.floor] : null;
  const fg = new THREE.PlaneGeometry(w, d, 8, 8);
  setUV(fg, w / (fp ? fp.spec[0] / 1000 : .8), d / (fp ? fp.spec[1] / 1000 : .8));
  const fm = new THREE.Mesh(fg, solid ? MAT_CON : (fp ? matFor(fp, st.colors.floor) : MAT_CON));
  fm.rotation.x = -Math.PI / 2; fm.receiveShadow = true; gRoom.add(fm);

  // 主墙（带门洞）
  if(st.door.enabled){
    addWallRect('main', -w / 2, off - dw / 2, 0, wallH, zi, solid, true);
    addWallRect('main', off + dw / 2, w / 2, 0, wallH, zi, solid, true);
    if(wallH > dh) addWallRect('main', off - dw / 2, off + dw / 2, dh, wallH, zi, solid, true);
  } else {
    addWallRect('main', -w / 2, w / 2, 0, wallH, zi, solid, true);
  }
  // 其余三面
  addSideWall('right', d, wallH, [w / 2, wallH / 2, 0], -Math.PI / 2, solid);
  addSideWall('back', w, wallH, [0, wallH / 2, d / 2], Math.PI, solid);
  addSideWall('left', d, wallH, [-w / 2, wallH / 2, 0], Math.PI / 2, solid);

  // 踢脚线（门洞断开）
  const sk = simpleMat('#3d342a', .55);
  if(st.door.enabled){
    if(off - dw / 2 + w / 2 > .2) addBox(gRoom, w / 2 + off - dw / 2, .1, .045, sk, (-w / 2 + off - dw / 2) / 2, .05, zi + .045, 0, false);
    if(w / 2 - off - dw / 2 > .2) addBox(gRoom, w / 2 - off - dw / 2, .1, .045, sk, (w / 2 + off + dw / 2) / 2, .05, zi + .045, 0, false);
  } else addBox(gRoom, w, .1, .045, sk, 0, .05, zi + .045, 0, false);
  addBox(gRoom, d, .1, .045, sk, w / 2 - .045, .05, 0, Math.PI / 2, false);
  addBox(gRoom, d, .1, .045, sk, -w / 2 + .045, .05, 0, Math.PI / 2, false);

  // 天花
  const cp = st.mats.ceil >= 0 ? P[st.mats.ceil] : null;
  const cg = new THREE.PlaneGeometry(w, d, 8, 8);
  setUV(cg, w / (cp ? cp.spec[0] / 1000 : .6), d / (cp ? cp.spec[1] / 1000 : .6));
  const cm = new THREE.Mesh(cg, solid ? MAT_CON : (cp ? matFor(cp, st.colors.ceil) : simpleMat('#efede6', .9)));
  cm.rotation.x = Math.PI / 2; cm.position.y = h; cm.receiveShadow = true; gCeil.add(cm);
  // 天花收边
  const trim = simpleMat('#b7ad9c', .7);
  addBox(gCeil, w, .06, .06, trim, 0, h - .03, -d / 2 + .03, 0, false);
  addBox(gCeil, w, .06, .06, trim, 0, h - .03, d / 2 - .03, 0, false);
  addBox(gCeil, .06, .06, d, trim, -w / 2 + .03, h - .03, 0, 0, false);
  addBox(gCeil, .06, .06, d, trim, w / 2 - .03, h - .03, 0, 0, false);

  buildDoorGeometry(solid ? wallH - .12 : null);
  buildKeel();
  buildDuct();
  buildFurniture(r.theme, w, d, h);

  // 灯光
  keyLighting();
}
function keyLighting(){
  const { w, d, h } = R();
  sun.target.position.set(0, h * .35, 0); sun.target.updateMatrixWorld();
  sun.position.set(w * .72, h * 1.65 + 4.5, d * .78);
  const sc = Math.max(w, d) * .82;
  sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc; sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
  sun.shadow.camera.far = sc * 6; sun.shadow.camera.updateProjectionMatrix();
  cove1.position.set(0, h - .55, 0); cove2.position.set(0, h - 1.2, d * .15);
  cove1.intensity = st.dim ? 3 : 10; cove2.intensity = st.dim ? 2 : 6;
  sun.intensity = st.dim ? 1.25 : 2.35;
  hemi.intensity = st.dim ? .28 : .5;
}

/* ---------- 户外木平台场景 ---------- */
function extTextureMat(kind, color, tileW = 1, tileH = 1){
  const p = { i:'__ext_' + kind, tex:kind, spec:[tileW * 1000, tileH * 1000, 20], slot:'facade' };
  return matFor(p, color);
}
function addExtWall(x0, x1, y0, y1, z, mat, tileW, tileH){
  const w = x1 - x0, h = y1 - y0;
  const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.ceil(w / 1.5)), 2);
  const uv = g.attributes.uv;
  for(let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * w) / tileW, (y0 + uv.getY(i) * h) / tileH);
  uv.needsUpdate = true;
  const m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true; gExt.add(m);
}
function buildSky(theme){
  const c = document.createElement('canvas'); c.width = 32; c.height = 256;
  const g = c.getContext('2d'); const q = g.createLinearGradient(0, 0, 0, 256);
  if(theme === 'seaside'){
    q.addColorStop(0, '#5f9fc9'); q.addColorStop(.42, '#a9d1e2'); q.addColorStop(.68, '#e8e2cf'); q.addColorStop(1, '#cdbfa5');
  } else if(theme === 'mallout'){
    q.addColorStop(0, '#7fa9c9'); q.addColorStop(.5, '#d6e1e6'); q.addColorStop(.76, '#eee5d6'); q.addColorStop(1, '#c2b3a0');
  } else {
    q.addColorStop(0, '#7ba8c8'); q.addColorStop(.46, '#c9dfdf'); q.addColorStop(.72, '#f0e4ce'); q.addColorStop(1, '#b9c0a4');
  }
  g.fillStyle = q; g.fillRect(0, 0, 32, 256);
  // 柔云
  for(let i = 0; i < 14; i++){
    g.fillStyle = `rgba(255,255,255,${.05 + Math.random() * .08})`;
    g.beginPath(); g.ellipse(Math.random() * 32, 40 + Math.random() * 90, 9 + Math.random() * 12, 3 + Math.random() * 5, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 36, 20), new THREE.MeshBasicMaterial({ map:t, side:THREE.BackSide, fog:false }));
  gExt.add(sky);
  // 太阳
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color:0xfff2d0, fog:false }));
  sunDisc.position.set(-70, 62, -120); sunDisc.lookAt(0, 2, 0); gExt.add(sunDisc);
}
function buildDeck(){
  const r = R(), { w, d } = r;
  const pi = st.mats.floor >= 0 ? st.mats.floor : idx(r.floor);
  const p = P[pi] || findP('共挤木塑户外地板');
  const bw = Math.max(.08, p.spec[0] / 1000);
  const gap = clamp(st.deck.gap / 1000, .002, .02);
  const dir = st.deck.dir, pattern = st.deck.pattern;
  const bmat = matFor(PSEUDO_DECK, st.colors.floor);
  const edgeMat = simpleMat('#5a4635', .72);
  const y = .052, th = .036;
  // 深色垫层，板缝看得到阴影
  addBox(gExt, w, .012, d, simpleMat('#241c15', .95), 0, .015, 0, 0, false);
  const halfW = w / 2, halfD = d / 2;
  const addBoard = (len, cx, cz, rot) => addBox(gExt, len, th, bw, bmat, cx, y, cz, rot);
  if(dir === 'x'){
    const n = Math.max(1, Math.floor((d + gap) / (bw + gap)));
    const used = n * bw + (n - 1) * gap; let z = -used / 2 + bw / 2;
    for(let i = 0; i < n; i++, z += bw + gap){
      if(pattern === 'stagger'){
        const j = (i % 3 === 0) ? .42 : (i % 3 === 1 ? .58 : .48);
        const l1 = w * j - gap / 2, l2 = w * (1 - j) - gap / 2;
        addBoard(l1, -w / 2 + l1 / 2, z, 0);
        addBoard(l2, w / 2 - l2 / 2, z, 0);
      } else {
        addBoard(w, 0, z, 0);
      }
    }
  } else {
    const n = Math.max(1, Math.floor((w + gap) / (bw + gap)));
    const used = n * bw + (n - 1) * gap; let x = -used / 2 + bw / 2;
    for(let i = 0; i < n; i++, x += bw + gap){
      if(pattern === 'stagger'){
        const j = (i % 3 === 0) ? .45 : (i % 3 === 1 ? .6 : .5);
        const l1 = d * j - gap / 2, l2 = d * (1 - j) - gap / 2;
        addBoard(l1, x, -d / 2 + l1 / 2, Math.PI / 2);
        addBoard(l2, x, d / 2 - l2 / 2, Math.PI / 2);
      } else {
        addBoard(d, x, 0, Math.PI / 2);
      }
    }
  }
  // 封边
  addBox(gExt, w + .1, .17, .055, edgeMat, 0, .015, -d / 2 - .01);
  addBox(gExt, w + .1, .17, .055, edgeMat, 0, .015, d / 2 + .01);
  addBox(gExt, .055, .17, d + .1, edgeMat, -w / 2 - .01, .015, 0);
  addBox(gExt, .055, .17, d + .1, edgeMat, w / 2 + .01, .015, 0);
  // 收边压条
  const trim = simpleMat('#4b3a2c', .55, .1);
  addBox(gExt, w, .035, .07, trim, 0, .078, -d / 2 + .035, 0, false);
  addBox(gExt, w, .035, .07, trim, 0, .078, d / 2 - .035, 0, false);
}
function buildExteriorFacade(){
  const r = R(), { w, d, h } = r;
  const dw = st.door.w, dh = Math.min(st.door.h, h - .35), off = st.door.off || 0, z = -d / 2;
  const fp = st.mats.main >= 0 ? P[st.mats.main] : findP(r.main);
  const mat = matFor(fp, st.colors.main);
  const tw = fp ? fp.spec[0] / 1000 : .16, th = fp ? fp.spec[1] / 1000 : 2.9;
  const wallH = h + 1.45, fw = w + 8;
  addExtWall(-fw / 2, off - dw / 2, 0, wallH, z - .06, mat, tw, th);
  addExtWall(off + dw / 2, fw / 2, 0, wallH, z - .06, mat, tw, th);
  addExtWall(off - dw / 2, off + dw / 2, dh, wallH, z - .06, mat, tw, th);
  addBox(gDoor, fw, .28, 1.35, simpleMat('#4a4239', .6), 0, wallH, z + .55);
  addBox(gDoor, fw, .08, .14, simpleMat('#2e2924', .55), 0, wallH - .14, z + 1.2);
  // 门头雨棚灯带
  addBox(gDoor, dw + 1.6, .045, .08, MAT_GLOW, off, dh + .24, z + .16, 0, false);
  // 两侧壁灯
  [-1, 1].forEach(s => {
    const x = off + s * (dw / 2 + .5);
    addBox(gDoor, .12, .24, .08, simpleMat('#26221e', .5), x, 2.15, z + .1, 0, false);
    addBox(gDoor, .08, .16, .03, MAT_GLOW, x, 2.15, z + .15, 0, false);
  });
  // 玻璃门
  buildDoorGeometry();
}
function buildRailing(){
  const { w, d, h } = R();
  const hR = 1.08;
  const post = simpleMat('#34302b', .42, .45);
  function rail(x0, z0, x1, z1){
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, hR - .2, .025), MAT_GLASS);
    glass.position.set(mx, .72, mz); glass.rotation.y = -ang; gExt.add(glass);
    addBox(gExt, len, .045, .055, post, mx, hR, mz, -ang);
    const n = Math.max(1, Math.round(len / 2.1));
    for(let i = 0; i <= n; i++){
      const t = i / n;
      addBox(gExt, .055, hR, .055, post, x0 + (x1 - x0) * t, hR / 2, z0 + (z1 - z0) * t);
    }
  }
  // 临海 / 临空侧玻璃栏杆
  rail(-w / 2, d / 2, w / 2, d / 2);
  rail(-w / 2, -d / 2 + .1, -w / 2, d / 2);
}
function buildFence(){
  const { w, d } = R();
  const fp = st.mats.ext >= 0 ? P[st.mats.ext] : findP(R().ext);
  const mat = matFor(fp, st.colors.ext);
  const hF = 1.65, bw = .17, gap = .012;
  // 右侧围挡
  const nz = Math.floor((d + gap) / (bw + gap));
  let z = -nz * (bw + gap) / 2 + bw / 2;
  for(let i = 0; i < nz; i++, z += bw + gap){
    addBox(gExt, .03, hF, bw, mat, w / 2 + .04, hF / 2, z, 0, true);
  }
  // 前侧半段围挡（留出观景面）
  const x0 = .5, x1 = w / 2;
  const nx = Math.floor((x1 - x0 + gap) / (bw + gap));
  for(let i = 0; i < nx; i++){
    const x = x0 + bw / 2 + i * (bw + gap);
    addBox(gExt, bw, hF, .03, mat, x, hF / 2, d / 2 + .04, 0, true);
  }
  // 立柱与压顶
  for(let i = 0; i <= 3; i++){
    const zz = -d / 2 + i * d / 3;
    addBox(gExt, .09, hF + .1, .09, simpleMat('#3e3329', .55), w / 2 + .06, (hF + .1) / 2, zz);
  }
  addBox(gExt, .1, .06, d + .1, simpleMat('#3e3329', .5), w / 2 + .06, hF + .06, 0);
  addBox(gExt, (x1 - x0) + .12, .06, .1, simpleMat('#3e3329', .5), (x0 + x1) / 2, hF + .06, d / 2 + .06);
}
function addLounger(x, z, ry = 0, color = '#d9d0c0'){
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; gExt.add(grp);
  const fr = simpleMat('#6b5038', .6), cu = simpleMat(color, .95);
  addBox(grp, .72, .08, 1.9, fr, 0, .28, 0);
  addBox(grp, .68, .1, 1.25, cu, 0, .36, .25);
  addBox(grp, .68, .1, .62, cu, 0, .39, -.62);
  const b = addBox(grp, .68, .1, .75, cu, 0, .62, -.95); b.rotation.x = -.72;
  [[-.28,-.8],[.28,-.8],[-.28,.8],[.28,.8]].forEach(([a,b2]) => addBox(grp, .06, .26, .06, fr, a, .13, b2));
}
function addParasol(x, z, hR = 2.5){
  addCyl(gExt, .035, .045, hR, simpleMat('#4a3a2d', .5, .15), x, hR / 2, z, 10);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.55, .42, 20, 1, true), new THREE.MeshStandardMaterial({ color:0xe9dfcc, roughness:.9, side:THREE.DoubleSide }));
  cone.position.set(x, hR, z); cone.castShadow = true; gExt.add(cone);
  addBox(gExt, 1.8, .1, 1.8, simpleMat('#3f342b', .7), x, .04, z);
}
function addOutdoorSofa(x, z, ry, len = 2.4, color = '#d3c9b9'){
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; gExt.add(grp);
  const fr = simpleMat('#5c4634', .68), cu = simpleMat(color, .95);
  addBox(grp, len, .26, .95, fr, 0, .3, 0);
  addBox(grp, len, .34, .72, cu, 0, .58, .05);
  addBox(grp, len, .5, .18, cu, 0, .78, -.4);
  addBox(grp, .16, .48, .95, fr, -len / 2 + .08, .46, 0);
  addBox(grp, .16, .48, .95, fr, len / 2 - .08, .46, 0);
}
function addPergola(wp, dp, h, x = 0, z = 0){
  const m = simpleMat('#5e4733', .62);
  [[-wp/2,-dp/2],[wp/2,-dp/2],[-wp/2,dp/2],[wp/2,dp/2]].forEach(([a,b]) => addBox(gExt, .13, h, .13, m, x + a, h / 2, z + b));
  addBox(gExt, wp + .4, .16, .16, m, x, h, z - dp / 2);
  addBox(gExt, wp + .4, .16, .16, m, x, h, z + dp / 2);
  for(let i = 0; i <= 9; i++) addBox(gExt, .08, .1, dp + .35, m, x - wp / 2 + i * wp / 9, h + .13, z);
  // 半透遮阳布
  const cloth = planeMesh(wp, dp * .78, new THREE.MeshStandardMaterial({ color:0xe7ddc9, roughness:.96, transparent:true, opacity:.82, side:THREE.DoubleSide }), 2);
  cloth.rotation.x = -Math.PI / 2; cloth.position.set(x, h + .08, z); cloth.castShadow = true; gExt.add(cloth);
}
function addPool(x, z, w, d){
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color:0x4c9eae, roughness:.12, metalness:.25, transparent:true, opacity:.88 }));
  water.rotation.x = -Math.PI / 2; water.position.set(x, .02, z); gExt.add(water);
  const cope = simpleMat('#d6cdbd', .72);
  addBox(gExt, w + .5, .1, .28, cope, x, .04, z - d / 2 - .14);
  addBox(gExt, w + .5, .1, .28, cope, x, .04, z + d / 2 + .14);
  addBox(gExt, .28, .1, d, cope, x - w / 2 - .14, .04, z);
  addBox(gExt, .28, .1, d, cope, x + w / 2 + .14, .04, z);
  // 水波高光
  for(let i = 0; i < 5; i++) addBox(gExt, w * .45, .005, .035, new THREE.MeshBasicMaterial({ color:0xbfe4e8, transparent:true, opacity:.4 }), x - w * .2 + i * w * .1, .03, z - d * .3 + i * d * .15, 0, false);
}
function buildExterior(){
  const r = R(), { w, d, h, theme } = r;
  clampDoor(); if(st.door.auto) st.door.off = autoDoorOffset();
  scene.fog = new THREE.Fog(theme === 'seaside' ? 0xc9dbe3 : 0xd9e1df, 42, 160);
  buildSky(theme);
  // 地面 / 海 / 草坪
  let groundColor = '#8b9d72', groundRough = .95;
  if(theme === 'seaside'){ groundColor = '#4e8ea3'; groundRough = .24; }
  else if(theme === 'mallout'){ groundColor = '#c6c1b7'; groundRough = .86; }
  else if(theme === 'villa'){ groundColor = '#839769'; }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color:groundColor, roughness:groundRough, metalness:theme === 'seaside' ? .12 : 0 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.12; ground.receiveShadow = true; gExt.add(ground);
  if(theme === 'mallout'){
    // 广场铺装分缝
    const pave = simpleMat('#aaa49a', .9);
    for(let i = -5; i <= 5; i++) addBox(gExt, .035, .01, 30, pave, i * 3, -.085, d / 2 + 5, 0, false);
  }
  buildDeck();
  buildExteriorFacade();
  buildFence();
  buildRailing();

  if(theme === 'seaside'){
    addLounger(-w * .28, d * .12, .12, '#e0d7c7');
    addLounger(-w * .17, d * .12, .12, '#e0d7c7');
    addParasol(-w * .225, d * .12, 2.45);
    addBox(gExt, .55, .42, .55, simpleMat('#6f5239', .7), -w * .05, .27, d * .16);
    addPlant(-w * .4, -d * .28, 1.1); addPlant(w * .4, -d * .28, 1.2);
    // 无边泳池水景条
    addBox(gExt, w * .45, .06, 1.2, new THREE.MeshStandardMaterial({ color:0x62a9b7, roughness:.1, metalness:.2 }), w * .18, -.02, d * .02, 0, false);
  } else if(theme === 'garden'){
    addPergola(Math.min(w * .48, 6.5), d * .62, h, 0, 0);
    addTable(0, 0, 2.0, 1.0, .74, '#6d5138', '#2d2823');
    [-.65, .65].forEach(x => { addChair(x, -.95, 0, '#7f6c56'); addChair(x, .95, Math.PI, '#7f6c56'); });
    addPlant(-w * .42, -d * .3, 1.2); addPlant(w * .42, -d * .3, 1.2);
    // 绿篱
    addBox(gExt, w * .9, 1.0, .7, simpleMat('#5d7752', .96), 0, .45, d / 2 + 1.6);
    addBox(gExt, .7, 1.2, d * .8, simpleMat('#56704d', .96), -w / 2 - 1.0, .55, 0);
  } else if(theme === 'mallout'){
    addOutdoorSofa(-w * .18, .4, 0, 3.4, '#c9c2b7');
    addOutdoorSofa(w * .2, .5, Math.PI, 2.6, '#8f8a82');
    addBox(gExt, 1.25, .34, .7, simpleMat('#4c4339', .55, .15), 0, .2, .35);
    addBox(gExt, 1.4, .04, .85, simpleMat('#cfc4b1', .5), 0, .39, .35);
    addPlant(-w * .4, -d * .25, 1.25); addPlant(w * .4, -d * .25, 1.25); addPlant(w * .06, .5, .75);
    // 串灯
    for(let i = 0; i < 17; i++){
      const x = -w * .44 + i * w * .88 / 16;
      addSphere(gExt, .04, MAT_GLOW, x, 2.92 + Math.sin(i * Math.PI / 16) * .18, d * .36, 8);
    }
  } else if(theme === 'villa'){
    addPool(w * .22, d / 2 + 2.2, Math.min(w * .38, 4.6), 2.6);
    addPergola(Math.min(w * .34, 4.6), d * .66, h, -w * .26, 0);
    addOutdoorSofa(-w * .26, .2, 0, 2.6, '#cfc5b4');
    addBox(gExt, 1.15, .4, .65, simpleMat('#5d5a55', .8), -w * .26, .22, .95);
    addBox(gExt, .55, .1, .55, simpleMat('#2c2823', .7), -w * .26, .48, .95);
    addBox(gExt, .36, .03, .36, new THREE.MeshBasicMaterial({ color:0xffb45d }), -w * .26, .54, .95, 0, false);
    addLounger(w * .04, d * .15, 0, '#ded4c2'); addLounger(w * .16, d * .15, 0, '#ded4c2');
    addPlant(-w * .42, -d * .28, 1.2); addPlant(w * .42, -d * .28, 1.25);
  }
  // 灯光
  scene.background = new THREE.Color(theme === 'seaside' ? '#a9cfe0' : '#cfdfe4');
  sun.position.set(w * .45, 20, 16); sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
  const sc = Math.max(w, d) * 1.1;
  sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc; sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
  sun.shadow.camera.far = sc * 6; sun.shadow.camera.updateProjectionMatrix();
  sun.intensity = st.dim ? 1.4 : 2.45; hemi.intensity = st.dim ? .32 : .64; ambient.intensity = .27;
  cove1.intensity = 0; cove2.intensity = 0;
  cove1.position.set(0, 4, 0); cove2.position.set(0, 4, 0);
}
function buildScene(){
  clearGroup(gRoom); clearGroup(gDecor); clearGroup(gCeil); clearGroup(gKeel); clearGroup(gDuct); clearGroup(gDoor); clearGroup(gExt);
  gCeil.position.y = 0; gKeel.position.y = 0;
  if(isExt()) buildExterior(); else buildInterior();
  syncVisibility();
}

/* ============================================================
   相机 / 视图 / 漫游
   ============================================================ */
const fp = st.fp, orb = st.orb;
let isWalking = false;
function eyeHeight(){ return EYE(); }
function resetFP(entry = false){
  const r = R();
  fp.x = 0; fp.z = entry ? r.d * .36 : r.d * .29;
  fp.yaw = fp.yawT = 0; fp.pitch = fp.pitchT = 0;
  if(!entry && r.cat === 'out'){
    fp.x = -r.w * .36; fp.z = r.d / 2 + 4.6;
    const tx = r.w * .08, tz = -r.d * .08;
    fp.yaw = fp.yawT = Math.atan2(-(tx - fp.x), -(tz - fp.z));
    fp.pitch = fp.pitchT = -.13;
  }
  fp.vx = fp.vz = 0; fp.keys = {}; fp.joyX = fp.joyY = 0;
  fp.tour = false; fp.tourT = 0; fp.tourLook = 0; fp.target = null;
}
function setOrbitForRoom(){
  const r = R(), diag = Math.hypot(r.w, r.d);
  orb.tx = 0; orb.ty = r.h * .42; orb.tz = 0;
  orb.theta = .6; orb.phi = .88; orb.r = clamp(diag * 1.22, 6, 95);
}
function clampFp(){
  const r = R(), m = .46;
  fp.x = clamp(fp.x, -r.w / 2 + m, r.w / 2 - m);
  fp.z = clamp(fp.z, -r.d / 2 + m, r.d / 2 - m);
}
function syncVisibility(){
  const ext = isExt(), v = st.view;
  const showCeil = !ext && st.layers.ceiling;
  const showKeel = !ext && st.layers.keel && (v === 'top' || v === 'struct' || !showCeil);
  gCeil.visible = showCeil;
  gKeel.visible = showKeel;
  gDuct.visible = !ext && st.layers.duct && (v === 'top' || v === 'struct' || !showCeil);
  gDecor.visible = ext || v === 'imm' || v === 'walk' || (v === 'top' && !showCeil);
  gExt.visible = ext;
  gDoor.visible = true;
  const cb = $('#cutCeilBtn');
  if(cb){ cb.classList.toggle('on', !ext); cb.classList.toggle('active', !st.layers.ceiling); cb.textContent = st.layers.ceiling ? '剖开天花' : '恢复天花'; }
  const lt = $('#layerBtnTxt');
  if(lt) lt.textContent = st.layers.ceiling ? (st.layers.keel ? '天花 + 龙骨' : '仅天花板') : (st.layers.keel ? '剖开 · 看龙骨' : '隐藏吊顶层');
}
function resize(){
  const vp = $('#vp'); const W = vp.clientWidth, H = vp.clientHeight;
  renderer.setSize(W, H, false);
  persp.aspect = W / Math.max(1, H); persp.updateProjectionMatrix();
  const r = R(), asp = W / Math.max(1, H);
  const half = Math.max(r.d / 2 + 1.45, (r.w / 2 + 1.35) / Math.max(.2, asp)) / st.topZoom;
  ortho.left = -half * asp; ortho.right = half * asp; ortho.top = half; ortho.bottom = -half;
  ortho.near = .05; ortho.far = 500; ortho.updateProjectionMatrix();
}
function setView(v, reset = true){
  const prevView = st.view;
  st.view = v;
  if(v === 'struct' || prevView === 'struct') buildScene();
  $$('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const ext = isExt();
  $('#walkHud').classList.toggle('on', v === 'walk');
  $('#joy').classList.toggle('on', v === 'walk');
  $$('#spotWrap, #zooms').forEach(el => { if(el) el.style.display = (v === 'imm') ? '' : (v === 'top' || v === 'struct' ? '' : 'none'); });
  $('#zooms').style.display = '';
  $('#spotWrap').style.display = v === 'imm' ? '' : 'none';
  const ex = R().cat === 'out';
  const hints = {
    imm: ex ? '拖动自由环视 · 滚轮缩放 · 下方换地板实时重铺' : '拖动自由环视 · 滚轮缩放 · 双击回正 · 下方选材实时上墙',
    walk: '拖动 360° 环视 · WASD / 方向键连续行走 · 点击小地图自动走过去',
    struct: ex ? '拖动旋转 · 滚轮缩放 · 查看平台 / 立面 / 围挡构造' : '拖动旋转 · 滚轮缩放（可缩到最小）· 吊顶龙骨位于天花之上',
    top: ex ? '俯视铺装排版 · 拖动平移 · 滚轮缩放 · 下方换地板实时重排' : '第一眼：天花板 + 上方龙骨 · 拖动平移 · 滚轮缩放 · 可剖开天花'
  };
  $('#hintTxt').textContent = hints[v] || '';
  $('#hint').style.display = v === 'top' ? 'none' : '';
  if(!isExt() && v === 'struct') scene.background = new THREE.Color('#e8e8e4');
  else if(!isExt() && v === 'top') scene.background = new THREE.Color('#eef0ed');
  else if(!isExt()) scene.background = new THREE.Color('#cbb9a4');
  if(v === 'imm'){
    activeCam = persp; persp.fov = 54; persp.updateProjectionMatrix();
    if(reset) resetFP(false);
    $('#walkHud').classList.remove('on'); $('#joy').classList.remove('on');
  } else if(v === 'walk'){
    activeCam = persp; persp.fov = 68; persp.updateProjectionMatrix();
    if(reset){ resetFP(true); }
    isWalking = true;
  } else if(v === 'struct'){
    activeCam = persp; persp.fov = 50; persp.updateProjectionMatrix();
    if(reset) setOrbitForRoom();
    fp.tour = false;
  } else if(v === 'top'){
    activeCam = ortho;
    fp.tour = false;
  }
  syncVisibility(); resize(); updateCamera(0);
}
function updateCamera(dt){
  const r = R();
  if(st.view === 'imm'){
    fp.yaw += (fp.yawT - fp.yaw) * Math.min(1, dt * 10);
    fp.pitch += (fp.pitchT - fp.pitch) * Math.min(1, dt * 10);
    const y = r.cat === 'out' ? 2.35 : eyeHeight();
    if(r.cat === 'out') persp.position.set(fp.x, y, fp.z);
    else persp.position.set(0, y, r.d * .29);
    persp.rotation.set(fp.pitch, fp.yaw, 0, 'YXZ');
  } else if(st.view === 'walk'){
    updateWalk(dt);
    persp.position.set(fp.x, eyeHeight(), fp.z);
    persp.rotation.set(fp.pitch, fp.yaw, 0, 'YXZ');
  } else if(st.view === 'struct'){
    if(dt > 0){
      const k = Math.min(1, dt * 4);
      orb.tx += (orb.tx - orb.tx) * k;
    }
    const sp = Math.sin(orb.phi), cp = Math.cos(orb.phi);
    persp.position.set(orb.tx + orb.r * sp * Math.sin(orb.theta), orb.ty + orb.r * cp, orb.tz + orb.r * sp * Math.cos(orb.theta));
    persp.up.set(0, 1, 0); persp.lookAt(orb.tx, orb.ty, orb.tz);
  } else if(st.view === 'top'){
    ortho.position.set(st.topPan.x, 64, st.topPan.z);
    ortho.up.set(0, 0, -1);
    ortho.lookAt(st.topPan.x, 0, st.topPan.z);
  }
}
function tourPath(){
  const r = R(), w = r.w, d = r.d;
  if(r.cat === 'out') return [[-w*.32, d*.18], [w*.28, d*.2], [w*.34, -d*.18], [0, -d*.1], [-w*.32, -d*.08]];
  if(r.theme === 'hall') return [[-w*.28, d*.28], [w*.26, d*.26], [w*.34, -d*.05], [0, -d*.1], [-w*.3, -d*.05]];
  return [[-w*.28, d*.27], [w*.24, d*.25], [w*.31, -d*.12], [w*.05, -d*.08], [-w*.28, -d*.12]];
}
function updateWalk(dt){
  const r = R(), k = fp.keys;
  let ix = 0, iz = 0;
  if(k.w || k.arrowup) iz -= 1;
  if(k.s || k.arrowdown) iz += 1;
  if(k.a || k.arrowleft) ix -= 1;
  if(k.d || k.arrowright) ix += 1;
  ix += fp.joyX; iz += fp.joyY;
  let speed = k.shift ? 2.9 : 1.55;
  if(fp.tour){
    // 自动漫游：沿闭合动线连续移动，可自由拖动环视
    fp.tourT += dt * .062;
    const pts = tourPath();
    const u = (fp.tourT % 1) * pts.length, i0 = Math.floor(u), i1 = (i0 + 1) % pts.length, t = u - i0;
    const a = pts[i0], b = pts[i1];
    const nx = a[0] + (b[0] - a[0]) * t, nz = a[1] + (b[1] - a[1]) * t;
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    const heading = Math.atan2(-dx / len, -dz / len);
    fp.x += (nx - fp.x) * Math.min(1, dt * 5);
    fp.z += (nz - fp.z) * Math.min(1, dt * 5);
    fp.yawT = heading + (fp.tourLook || 0);
    if(ix || iz){ fp.tour = false; $('#tourBtn').classList.remove('on'); $('#tourBtn span').textContent = '自动漫游'; }
  } else {
    if(fp.target){
      const dx = fp.target.x - fp.x, dz = fp.target.z - fp.z, dist = Math.hypot(dx, dz);
      if(dist < .14 || (ix || iz)) fp.target = null;
      else { ix = dx / dist; iz = dz / dist; speed = 1.75; }
    }
    if(Math.hypot(ix, iz) > .05){
      const l = Math.hypot(ix, iz); ix /= l; iz /= l;
      const y = fp.yaw;
      const wx = ix * Math.cos(y) + iz * Math.sin(y);
      const wz = -ix * Math.sin(y) + iz * Math.cos(y);
      fp.vx += (wx * speed - fp.vx) * Math.min(1, dt * 9);
      fp.vz += (wz * speed - fp.vz) * Math.min(1, dt * 9);
    } else {
      fp.vx += (0 - fp.vx) * Math.min(1, dt * 10);
      fp.vz += (0 - fp.vz) * Math.min(1, dt * 10);
    }
    fp.x += fp.vx * dt; fp.z += fp.vz * dt; clampFp();
  }
  fp.yaw += (fp.yawT - fp.yaw) * Math.min(1, dt * 12);
  fp.pitch += (fp.pitchT - fp.pitch) * Math.min(1, dt * 12);
  if(fp.pitchT > 1.15 || fp.pitchT < -1.15) fp.pitchT = clamp(fp.pitchT, -1.15, 1.15);
  if(fp.yawT > Math.PI * 3 || fp.yawT < -Math.PI * 3){ fp.yawT %= Math.PI * 2; fp.yaw %= Math.PI * 2; }
}

/* ---------- 指针交互 ---------- */
let drag = null, dragMode = null;
canvas.addEventListener('pointerdown', e => {
  if(e.button !== 0 && e.pointerType === 'mouse') return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  dragMode = st.view === 'top' ? 'top' : (st.view === 'struct' ? 'orbit' : 'look');
  try{ canvas.setPointerCapture(e.pointerId); }catch(_){}
});
canvas.addEventListener('pointermove', e => {
  if(!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  if(dragMode === 'look'){
    if(st.view === 'walk' && fp.tour){
      fp.tourLook = (fp.tourLook || 0) - dx * .0032;
      fp.pitchT = clamp(fp.pitchT - dy * .0026, -1.15, 1.15);
    } else {
      fp.yawT -= dx * .0032;
      fp.pitchT = clamp(fp.pitchT - dy * .0026, -1.15, 1.15);
    }
  } else if(dragMode === 'orbit'){
    orb.theta -= dx * .0052;
    orb.phi = clamp(orb.phi - dy * .0042, .18, 1.52);
  } else if(dragMode === 'top'){
    const r = R(), W = $('#vp').clientWidth, H = $('#vp').clientHeight, asp = W / Math.max(1, H);
    const half = Math.max(r.d / 2 + 1.45, (r.w / 2 + 1.35) / Math.max(.2, asp)) / st.topZoom;
    const upp = (half * 2) / Math.max(1, H);
    st.topPan.x -= dx * upp;
    st.topPan.z -= dy * upp;
  }
});
canvas.addEventListener('pointerup', e => { if(drag && drag.id === e.pointerId) drag = null; });
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if(st.view === 'imm'){
    persp.fov = clamp(persp.fov + (e.deltaY > 0 ? 3 : -3), 36, 74);
    persp.updateProjectionMatrix();
  } else if(st.view === 'struct'){
    orb.r = clamp(orb.r * (e.deltaY > 0 ? 1.1 : .9), .35, Math.hypot(R().w, R().d) * 14);
  } else if(st.view === 'top'){
    st.topZoom = clamp(st.topZoom * (e.deltaY > 0 ? .9 : 1.12), .18, 9);
    resize();
  }
}, { passive:false });
canvas.addEventListener('dblclick', () => {
  if(st.view === 'imm'){ fp.yawT = 0; fp.pitchT = 0; persp.fov = 54; persp.updateProjectionMatrix(); }
  else if(st.view === 'struct'){ setOrbitForRoom(); }
  else if(st.view === 'top'){ st.topZoom = 1; st.topPan.x = 0; st.topPan.z = 0; resize(); }
});
window.addEventListener('keydown', e => {
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){
    fp.keys[k] = true;
    if(st.view === 'walk') e.preventDefault();
  }
});
window.addEventListener('keyup', e => { fp.keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { fp.keys = {}; });

/* ---------- 小地图 / 摇杆 ---------- */
const mini = $('#miniMap'), mctx = mini ? mini.getContext('2d') : null;
let mapGeo = null;
function drawMiniMap(){
  if(!mctx) return;
  const r = R(), W = mini.width, H = mini.height, pad = 12;
  const sc = Math.min((W - pad * 2) / r.w, (H - pad * 2) / r.d);
  const ox = W / 2, oy = H / 2;
  const X = x => ox + x * sc, Z = z => oy + z * sc;
  mapGeo = { sc, ox, oy };
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = r.cat === 'out' ? '#e7ddcb' : '#efede7'; mctx.fillRect(X(-r.w/2), Z(-r.d/2), r.w*sc, r.d*sc);
  mctx.strokeStyle = '#bdb8ad'; mctx.lineWidth = 1; mctx.strokeRect(X(-r.w/2), Z(-r.d/2), r.w*sc, r.d*sc);
  // 板缝 / 网格
  mctx.strokeStyle = 'rgba(120,100,78,.18)'; mctx.lineWidth = .7;
  if(r.cat === 'out'){
    const step = .6;
    for(let x = -r.w/2; x <= r.w/2; x += step){ mctx.beginPath(); mctx.moveTo(X(x), Z(-r.d/2)); mctx.lineTo(X(x), Z(r.d/2)); mctx.stroke(); }
  } else {
    const q = 1.5;
    for(let x = -r.w/2; x <= r.w/2; x += q){ mctx.beginPath(); mctx.moveTo(X(x), Z(-r.d/2)); mctx.lineTo(X(x), Z(r.d/2)); mctx.stroke(); }
    for(let z = -r.d/2; z <= r.d/2; z += q){ mctx.beginPath(); mctx.moveTo(X(-r.w/2), Z(z)); mctx.lineTo(X(r.w/2), Z(z)); mctx.stroke(); }
  }
  // 门洞
  mctx.strokeStyle = '#b0522c'; mctx.lineWidth = 3;
  const dw = st.door.w, off = st.door.off;
  mctx.beginPath(); mctx.moveTo(X(off - dw/2), Z(-r.d/2)); mctx.lineTo(X(off + dw/2), Z(-r.d/2)); mctx.stroke();
  // 自动漫游路径
  if(st.view === 'walk'){
    const pts = tourPath();
    mctx.strokeStyle = 'rgba(80,110,98,.45)'; mctx.setLineDash([3,3]); mctx.lineWidth = 1;
    mctx.beginPath(); pts.forEach((p, i) => i ? mctx.lineTo(X(p[0]), Z(p[1])) : mctx.moveTo(X(p[0]), Z(p[1]))); mctx.closePath(); mctx.stroke();
    mctx.setLineDash([]);
  }
  // 目标点
  if(fp.target){
    mctx.beginPath(); mctx.arc(X(fp.target.x), Z(fp.target.z), 3, 0, 7); mctx.fillStyle = '#2f5f68'; mctx.fill();
  }
  // 相机
  const cx = X(fp.x), cz = Z(fp.z), ang = fp.yaw;
  mctx.save(); mctx.translate(cx, cz); mctx.rotate(-ang);
  const fov = .55;
  mctx.beginPath(); mctx.moveTo(0, 0); mctx.arc(0, 0, 27, -Math.PI/2 - fov, -Math.PI/2 + fov); mctx.closePath();
  mctx.fillStyle = 'rgba(47,58,51,.18)'; mctx.fill();
  mctx.beginPath(); mctx.moveTo(0, -6); mctx.lineTo(4.2, 4.5); mctx.lineTo(0, 2); mctx.lineTo(-4.2, 4.5); mctx.closePath();
  mctx.fillStyle = '#2f3a33'; mctx.fill();
  mctx.restore();
  const wp = $('#walkPos'); if(wp) wp.textContent = fmt(fp.x, 1) + ', ' + fmt(fp.z, 1);
}
if(mini){
  mini.addEventListener('click', e => {
    if(!mapGeo) return;
    const rc = mini.getBoundingClientRect(), sx = (e.clientX - rc.left) / rc.width * mini.width, sy = (e.clientY - rc.top) / rc.height * mini.height;
    const x = (sx - mapGeo.ox) / mapGeo.sc, z = (sy - mapGeo.oy) / mapGeo.sc, r = R();
    fp.target = { x: clamp(x, -r.w/2 + .5, r.w/2 - .5), z: clamp(z, -r.d/2 + .5, r.d/2 - .5) };
    fp.tour = false; $('#tourBtn').classList.remove('on'); $('#tourBtn span').textContent = '自动漫游';
    toast('已设定行走目标，正在走过去');
  });
}
// 摇杆
const joy = $('#joy'), knob = $('#joyKnob');
let joyId = null;
function joyMove(e){
  const rc = joy.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const max = rc.width * .32, len = Math.hypot(dx, dy);
  if(len > max){ dx = dx / len * max; dy = dy / len * max; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  fp.joyX = dx / max; fp.joyY = dy / max;
  if(Math.hypot(fp.joyX, fp.joyY) > .2){ fp.tour = false; $('#tourBtn').classList.remove('on'); $('#tourBtn span').textContent = '自动漫游'; }
}
if(joy){
  joy.addEventListener('pointerdown', e => { joyId = e.pointerId; try{ joy.setPointerCapture(e.pointerId); }catch(_){} joyMove(e); e.stopPropagation(); });
  joy.addEventListener('pointermove', e => { if(e.pointerId === joyId) joyMove(e); });
  const end = e => { if(e.pointerId !== joyId) return; joyId = null; knob.style.transform = 'translate(0,0)'; fp.joyX = fp.joyY = 0; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
}

/* ---------- 尺寸标注（SVG 屏幕投影） ---------- */
const annoSvg = $('#annoSvg');
const meas = document.createElement('canvas').getContext('2d');
const svgNS = 'http://www.w3.org/2000/svg';
function svgEsc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function drawAnnotations(){
  if(!annoSvg) return;
  if(!st.anno){ annoSvg.innerHTML = ''; return; }
  const W = $('#vp').clientWidth, H = $('#vp').clientHeight, small = W < 560;
  const v = st.view, r = R(), w = r.w, d = r.d, h = r.h, ext = r.cat === 'out';
  const camPos = new THREE.Vector3(); activeCam.getWorldPosition(camPos);
  const camDir = new THREE.Vector3(); activeCam.getWorldDirection(camDir);
  const tmp = new THREE.Vector3();
  function proj(x, y, z){
    tmp.set(x, y, z).project(activeCam);
    return { x: (tmp.x * .5 + .5) * W, y: (-tmp.y * .5 + .5) * H, z: tmp.z };
  }
  function visible(x, y, z){
    if(v !== 'top' && v !== 'struct'){
      const vec = new THREE.Vector3(x, y, z).sub(camPos);
      const dist = vec.length(); vec.normalize();
      if(vec.dot(camDir) < .05 || dist > 45) return false;
    }
    const p = proj(x, y, z);
    return p.x > -160 && p.x < W + 160 && p.y > -90 && p.y < H + 90;
  }
  let out = '';
  function line(a, b, color, dash = '', width = 1.2){
    out += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${color}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ''} stroke-linecap="round"/>`;
  }
  function tick(a, b, color){
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    let dx = b.x - a.x, dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    const tx = -dy * 5.5, ty = dx * 5.5;
    line({ x: a.x - tx, y: a.y - ty }, { x: a.x + tx, y: a.y + ty }, color, '', 1.4);
    line({ x: b.x - tx, y: b.y - ty }, { x: b.x + tx, y: b.y + ty }, color, '', 1.4);
  }
  function tag(x, y, text, sub, color = '#2f3a33', bg = 'rgba(255,253,248,.95)'){
    meas.font = '600 11px Inter, "PingFang SC", sans-serif';
    const tw = meas.measureText(text).width;
    let sw = 0; if(sub){ meas.font = '500 9px Inter, "PingFang SC", sans-serif'; sw = meas.measureText(sub).width; }
    const bw = Math.max(tw, sw) + 17, bh = sub ? 33 : 21;
    let bx = clamp(x - bw / 2, 8, W - bw - 8), by = clamp(y - bh - 7, 8, H - bh - 8);
    out += `<g><rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="6" fill="${bg}" stroke="${color}" stroke-opacity=".28" stroke-width=".8"/>`;
    out += `<circle cx="${(bx + 9).toFixed(1)}" cy="${(by + 10.5).toFixed(1)}" r="2.4" fill="${color}"/>`;
    out += `<text x="${(bx + 15).toFixed(1)}" y="${(by + 14).toFixed(1)}" font-family="Inter, PingFang SC, sans-serif" font-size="11" font-weight="600" fill="#232722">${svgEsc(text)}</text>`;
    if(sub) out += `<text x="${(bx + 8).toFixed(1)}" y="${(by + 27).toFixed(1)}" font-family="Inter, PingFang SC, sans-serif" font-size="9" font-weight="500" fill="#747770">${svgEsc(sub)}</text>`;
    out += '</g>';
  }
  const dw = st.door.w, dh = Math.min(st.door.h, h - .3), off = st.door.off, zW = -d / 2;
  const lim = Math.max(0, w / 2 - dw / 2 - .35);
  const top = v === 'top';
  const yDoor = top ? .12 : Math.min(h - .22, Math.max(dh + .42, 1.3));
  const zDoor = top ? zW + .02 : zW + .07;
  const dd = { orange: '#b0522c', teal: '#2f5f68', ink: '#454842', gold: '#8a6232' };
  // 门洞净宽
  const midDoor = { x: off, y: yDoor, z: zDoor };
  if(visible(off, yDoor, zDoor)){
    const a = proj(off - dw / 2, yDoor, zDoor), b = proj(off + dw / 2, yDoor, zDoor);
    const yA = proj(off - dw / 2, yDoor - .12, zDoor), yB = proj(off - dw / 2, yDoor + .12, zDoor);
    const yC = proj(off + dw / 2, yDoor - .12, zDoor), yD = proj(off + dw / 2, yDoor + .12, zDoor);
    line(a, b, dd.orange, '', 1.7);
    line(yA, yB, dd.orange, '', 1.4); line(yC, yD, dd.orange, '', 1.4);
    tag((a.x + b.x) / 2, Math.max(a.y, b.y) + (small ? 34 : 52), small ? `门洞 Ø ${fmt(dw)} m` : `门洞净宽 Ø ${fmt(dw)} m`, small ? '' : `门高 ${fmt(dh)} m · ${st.door.auto ? '自动安装位' : '手动安装位'}`, dd.orange);
  }
  // 安装范围
  if(lim > .01){
    const rx0 = -w / 2 + dw / 2 + .35, rx1 = w / 2 - dw / 2 - .35;
    const yR = top ? .08 : Math.min(h - .08, yDoor + .36);
    const zR = top ? zW + .32 : zW + .08;
    if(visible(off, yR, zR)){
      const a = proj(rx0, yR, zR), b = proj(rx1, yR, zR);
      line(a, b, dd.teal, '5 4', 1.2);
      const t0a = proj(rx0, yR - .1, zR), t0b = proj(rx0, yR + .1, zR), t1a = proj(rx1, yR - .1, zR), t1b = proj(rx1, yR + .1, zR);
      line(t0a, t0b, dd.teal, '', 1.3); line(t1a, t1b, dd.teal, '', 1.3);
      tag((a.x + b.x) / 2, Math.min(a.y, b.y) - 2, small ? `可装 ${fmt(rx0 + w / 2)}–${fmt(rx1 + w / 2)} m` : `门中心可装范围 ${fmt(rx0 + w / 2)} – ${fmt(rx1 + w / 2)} m`, small ? '' : '沿主墙从左端计，自动避让前台 / 家具', dd.teal);
    }
  }
  // 俯视：整体尺寸
  if(top){
    const y0 = .05;
    const a = proj(-w / 2, y0, d / 2 + .9), b = proj(w / 2, y0, d / 2 + .9);
    line(a, b, dd.ink, '', 1); tick(a, b, dd.ink);
    tag((a.x + b.x) / 2, (a.y + b.y) / 2, `${r.cat === 'out' ? '平台面宽' : '空间面宽'} ${fmt(w)} m`, '', dd.ink);
    const c = proj(w / 2 + .9, y0, -d / 2), e = proj(w / 2 + .9, y0, d / 2);
    line(c, e, dd.ink, '', 1); tick(c, e, dd.ink);
    tag(c.x + 54, (c.y + e.y) / 2, `进深 ${fmt(d)} m`, `层高 / 檐口 ${fmt(h)} m`, dd.ink);
  }
  // 吊顶层次标注
  if(!ext && (v === 'top' || v === 'struct')){
    if(st.layers.keel){
      const p = { x: -w * .33, y: h + (st.layers.explode ? 1.1 : .55), z: -d * .26 };
      if(visible(p.x, p.y, p.z)) tag(proj(p.x, p.y, p.z).x, proj(p.x, p.y, p.z).y, '吊顶龙骨 · 上层', '位于天花板之上 · 轻钢龙骨承重', dd.gold);
    }
    if(st.layers.ceiling){
      const p = { x: 0, y: h + .04, z: d * .30 };
      if(visible(p.x, p.y, p.z)) tag(proj(p.x, p.y, p.z).x, proj(p.x, p.y, p.z).y, '天花板 · 下层', '室内第一眼看到完成面', dd.ink);
    }
  }
  annoSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  annoSvg.innerHTML = out;
}

/* ============================================================
   UI：产品卡 / 色卡 / 用量
   ============================================================ */
const BASE = ROOMS.map(r => ({ ...r }));
function areaOf(s){
  const { w, d, h } = R();
  if(s === 'ceil' || s === 'floor' || s === 'keel') return w * d;
  if(s === 'left' || s === 'right') return d * h;
  if(s === 'ext') return isExt() ? d * 1.65 : d * h;
  return w * h;
}
function spanOf(s){
  const { w, d, h } = R();
  if(s === 'ceil' || s === 'floor' || s === 'keel') return [w, d];
  if(s === 'left' || s === 'right') return [d, h];
  if(s === 'ext') return [d, isExt() ? 1.65 : h];
  return [w, h];
}
function qtyOf(){
  const s = st.surf, p = st.mats[s] >= 0 ? P[st.mats[s]] : null;
  const bw = (p ? p.spec[0] : st.spec.w) / 1000, bl = (p ? p.spec[1] : st.spec.l) / 1000;
  const waste = 1 + st.spec.waste / 100;
  if(!isExt() && s === 'keel'){
    const { w, d } = R();
    const len = (Math.ceil(w / .6) + 1) * d + (Math.ceil(d / .6) + 1) * w;
    return { n: Math.ceil(len / Math.max(.5, bl) * waste), unit: '根', cols: 0, rows: 0 };
  }
  if(isExt() && s === 'floor'){
    const { w, d } = R();
    let across, along;
    if(st.deck.dir === 'x'){ across = d / bw; along = w / bl; }
    else { across = w / bw; along = d / bl; }
    const cols = Math.max(1, Math.ceil(along)), rows = Math.max(1, Math.ceil(across));
    return { n: Math.ceil(cols * rows * waste), unit: '块', cols, rows };
  }
  const [sw, sh] = spanOf(s);
  const cols = Math.max(1, Math.ceil(sw / Math.max(.05, bw))), rows = Math.max(1, Math.ceil(sh / Math.max(.05, bl)));
  return { n: Math.ceil(cols * rows * waste), unit: (s === 'ext' ? '件' : '块'), cols, rows };
}
function updateBadge(){
  const a = areaOf(st.surf);
  $('#areaBadge').textContent = fmt(a) + ' m²';
}
function updateQty(){
  const q = qtyOf();
  $('#qty').textContent = q.n;
  $('#qtyUnit').textContent = q.unit || '块';
}
const SURF_ORDER_IN = ['main', 'right', 'back', 'left', 'ceil', 'floor', 'keel', 'ext'];
const SURF_ORDER_OUT = ['floor', 'main', 'ext'];
function surfLabel(s){ return isExt() ? (SURF_LABEL_OUT[s] || SURF_LABEL[s]) : SURF_LABEL[s]; }
function renderSurfaces(){
  const sel = $('#surfSel'); const order = isExt() ? SURF_ORDER_OUT : SURF_ORDER_IN;
  sel.innerHTML = order.map(s => `<option value="${s}" ${s === st.surf ? 'selected' : ''}>${surfLabel(s)}</option>`).join('');
}
function colorNameOf(hex){
  const f = LIB40.find(d => d[0].toLowerCase() === hex.toLowerCase()) || DOTS.find(d => d[0].toLowerCase() === hex.toLowerCase());
  return f ? f[1] : '自定义';
}
function renderDots(){
  const box = $('#dots'); box.innerHTML = '';
  const cur = (st.colors[st.surf] || '#ceaa7f').toLowerCase();
  DOTS.forEach(([hex, name]) => {
    const d = document.createElement('button'); d.className = 'dot' + (hex.toLowerCase() === cur ? ' on' : '');
    d.style.background = hex; d.title = name; d.setAttribute('aria-label', name);
    d.onclick = () => setSurfColor(hex, name);
    box.appendChild(d);
  });
  $('#cName').textContent = colorNameOf(st.colors[st.surf] || '#ceaa7f');
}
function setSurfColor(hex, name){
  st.colors[st.surf] = hex;
  if(['main','right','back','left'].includes(st.surf) && !isExt()){
    st.colors.main = hex; // 墙面保持同色系，避免四墙跳色
  }
  buildScene(); renderDots(); renderCards(); updateBadge();
  $('#cName').textContent = name || colorNameOf(hex);
}

/* 产品样张：等轴测板材，无价格 */
function drawProductThumb(p, color, w = 292, h = 196){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#f7f4ee'); bg.addColorStop(1, '#e9e4da');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // 柔和投影
  const sh = g.createRadialGradient(w * .52, h * .78, 4, w * .52, h * .78, w * .42);
  sh.addColorStop(0, 'rgba(40,30,20,.24)'); sh.addColorStop(1, 'rgba(40,30,20,0)');
  g.save(); g.translate(0, h * .06); g.fillStyle = sh; g.fillRect(0, 0, w, h); g.restore();
  const k = w / 292;
  if(p.slot === 'keel'){
    // 龙骨：金属格栅示意
    g.save(); g.translate(w * .5, h * .5); g.rotate(-.18);
    const sz = 104 * k;
    g.strokeStyle = '#aeb1ad'; g.lineWidth = 10 * k; g.lineCap = 'butt';
    g.strokeRect(-sz, -sz * .74, sz * 2, sz * 1.48);
    g.lineWidth = 7 * k;
    for(let i = -1; i <= 1; i++){
      g.beginPath(); g.moveTo(i * sz * .62, -sz * .74); g.lineTo(i * sz * .62, sz * .74); g.stroke();
      g.beginPath(); g.moveTo(-sz, i * sz * .48); g.lineTo(sz, i * sz * .48); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.6 * k;
    for(let i = -1; i <= 1; i++){ g.beginPath(); g.moveTo(i * sz * .62 - 2 * k, -sz * .74); g.lineTo(i * sz * .62 - 2 * k, sz * .74); g.stroke(); }
    g.restore();
    return c;
  }
  // 等轴测板：P0 左下, P1 右下, P3 左上, P2 右上
  const P0 = [w * .2, h * .75], P1 = [w * .67, h * .55], P3 = [w * .35, h * .42], P2 = [w * .83, h * .22];
  const ux = P1[0] - P0[0], uy = P1[1] - P0[1], vx = P3[0] - P0[0], vy = P3[1] - P0[1];
  // 厚度
  g.beginPath(); g.moveTo(P0[0], P0[1]); g.lineTo(P1[0], P1[1]); g.lineTo(P2[0], P2[1]); g.lineTo(P3[0], P3[1]); g.closePath();
  g.save(); g.translate(0, 7 * k); g.fillStyle = 'rgba(64,48,34,.55)'; g.fill(); g.restore();
  g.beginPath(); g.moveTo(P0[0], P0[1]); g.lineTo(P1[0], P1[1]); g.lineTo(P1[0], P1[1] + 8 * k); g.lineTo(P0[0], P0[1] + 8 * k); g.closePath();
  g.fillStyle = 'rgba(70,52,36,.78)'; g.fill();
  // 贴图映射
  g.save(); g.beginPath(); g.moveTo(P0[0], P0[1]); g.lineTo(P1[0], P1[1]); g.lineTo(P2[0], P2[1]); g.lineTo(P3[0], P3[1]); g.closePath(); g.clip();
  g.transform(ux, uy, vx, vy, P0[0], P0[1]);
  const tc = drawTex(p.tex);
  g.drawImage(tc, 0, 0, 512, 512, 0, 0, 1, 1);
  const neutral = ['marble', 'metal', 'honey', 'perfAl', 'mineral', 'terrazzo'];
  const soft = ['felt', 'feltShape', 'feltRib', 'feltPerf', 'stone', 'softstone', 'foil', 'board'];
  const ta = neutral.includes(p.tex) ? .28 : (soft.includes(p.tex) ? .56 : .8);
  g.filter = 'contrast(1.18) saturate(1.06)';
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = ta; g.fillStyle = color; g.fillRect(0, 0, 1, 1);
  g.globalAlpha = 1; g.filter = 'none';
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 0, 1, 1);
  g.restore();
  // 高光
  g.save(); g.beginPath(); g.moveTo(P0[0], P0[1]); g.lineTo(P1[0], P1[1]); g.lineTo(P2[0], P2[1]); g.lineTo(P3[0], P3[1]); g.closePath(); g.clip();
  const hi = g.createLinearGradient(P0[0], P0[1], P2[0], P2[1]);
  hi.addColorStop(0, 'rgba(255,255,255,.26)'); hi.addColorStop(.45, 'rgba(255,255,255,0)'); hi.addColorStop(1, 'rgba(0,0,0,.14)');
  g.fillStyle = hi; g.fillRect(0, 0, w, h); g.restore();
  // 轮廓
  g.beginPath(); g.moveTo(P0[0], P0[1]); g.lineTo(P1[0], P1[1]); g.lineTo(P2[0], P2[1]); g.lineTo(P3[0], P3[1]); g.closePath();
  g.strokeStyle = 'rgba(60,46,32,.28)'; g.lineWidth = 1.2 * k; g.stroke();
  return c;
}
function compatible(p){
  if(isExt()){
    if(p.sys === 'out') return true;
    if(p.sys === 'deco') return true;
    return false;
  }
  return true;
}
function listOf(){
  let list = P.filter(compatible);
  if(st.sys !== 'all') list = list.filter(p => p.sys === st.sys);
  return list;
}
function renderCards(){
  const box = $('#cards'); box.innerHTML = '';
  const list = listOf();
  $('#count').textContent = list.length + ' 款';
  const curColor = st.colors[st.surf] || '#ceaa7f';
  list.forEach(p => {
    const d = document.createElement('button'); d.className = 'card' + (st.mats[st.surf] === p.i ? ' on' : '');
    const ph = document.createElement('div'); ph.className = 'ph';
    ph.appendChild(drawProductThumb(p, curColor));
    if(p.demo){ const t = document.createElement('span'); t.className = 'tag'; t.textContent = '示意'; ph.appendChild(t); }
    const ck = document.createElement('span'); ck.className = 'ck';
    ck.innerHTML = '<svg width="11" height="11" viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.7l4.5-5" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
    ph.appendChild(ck);
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = p.n;
    const sub = document.createElement('div'); sub.className = 'sub';
    sub.innerHTML = `<span>${p.spec[0]}×${p.spec[1]}×${p.spec[2]} mm</span><span>${SYS[p.sys] || ''}</span>`;
    d.appendChild(ph); d.appendChild(nm); d.appendChild(sub);
    d.onclick = () => selectProduct(p);
    box.appendChild(d);
  });
}
function targetSurf(p){
  if(isExt()){
    if(p.slot === 'deck') return 'floor';
    if(p.slot === 'fence') return 'ext';
    if(p.slot === 'facade' || p.slot === 'wall' || p.sys === 'out') return 'main';
    if(p.sys === 'deco' && (p.slot === 'wall' || p.slot === 'floor')) return 'main';
    return null;
  }
  if(p.slot === 'keel') return 'keel';
  if(p.slot === 'ceiling') return 'ceil';
  if(p.slot === 'floor') return 'floor';
  if(p.slot === 'deck' || p.slot === 'fence' || p.slot === 'facade') return 'main';
  const walls = ['main', 'right', 'back', 'left'];
  return walls.includes(st.surf) ? st.surf : 'main';
}
function selectProduct(p){
  const ts = targetSurf(p);
  if(!ts){ toast('该产品不适用于当前' + (isExt() ? '户外场景' : '空间')); return; }
  if(st.surf !== ts){ st.surf = ts; renderSurfaces(); }
  st.mats[ts] = p.i;
  if(ts !== 'keel') st.spec = { w:p.spec[0], l:p.spec[1], t:p.spec[2], waste:st.spec.waste };
  buildScene();
  renderCards(); renderDots(); updateBadge(); updateQty();
  toast(p.n + ' 已应用到「' + surfLabel(ts) + '」');
}
function applySurfChange(){
  if(st.mats[st.surf] < 0 && st.surf !== 'keel' && st.surf !== 'ext'){ /* 保留素面 */ }
  const p = st.mats[st.surf] >= 0 ? P[st.mats[st.surf]] : null;
  if(p && st.surf !== 'keel') st.spec = { w:p.spec[0], l:p.spec[1], t:p.spec[2], waste:st.spec.waste };
  renderCards(); renderDots(); updateBadge(); updateQty();
}

/* ============================================================
   弹层：空间切换 / 尺寸 / 门洞 / 规格 / 色卡
   ============================================================ */
const mw = $('#mw'), mc = $('#mc');
const closeBtn = '<button class="x" data-close aria-label="关闭">×</button>';
function openModal(html, wide = false){
  mc.className = 'mc' + (wide ? ' wide' : '');
  mc.innerHTML = html;
  mw.classList.add('show');
  mc.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
}
function closeModal(){ mw.classList.remove('show'); }
mw.addEventListener('click', e => { if(e.target === mw) closeModal(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeModal(); });

function updateRoomChrome(){
  const r = R(), ext = r.cat === 'out';
  $('#roomName').textContent = r.n;
  $('#roomIdx').textContent = String(st.room + 1).padStart(2, '0') + ' / ' + String(ROOMS.length).padStart(2, '0');
  const ico = $('#roomIco');
  ico.textContent = ext ? 'OUT' : 'IN'; ico.classList.toggle('out', ext);
  $('#sceneCat').textContent = ext ? '户外木平台' : '室内空间';
  $('#sceneChip').classList.toggle('out', ext);
  $('#sceneSize').textContent = `${fmt(r.w, 1)} × ${fmt(r.d, 1)} × ${fmt(r.h, 1)} m`;
  $('#layerBtn').style.display = ext ? 'none' : '';
  $('#layerBtnTop').style.display = ext ? 'none' : '';
  $('#cutCeilBtn').style.display = ext ? 'none' : '';
  if(ext) $('#layerPop').classList.remove('show');
  $$('#sysTabs button').forEach(b => b.classList.toggle('on', b.dataset.s === st.sys));
}
function setRoom(i){
  st.room = i;
  const r = BASE[i] || R(), ext = r.cat === 'out';
  st.mats = { main: idx(r.main), right:-1, back:-1, left:-1, ceil: ext ? -1 : idx(r.ceil), floor: idx(r.floor), keel:-1, ext: ext ? idx(r.ext) : -1 };
  st.colors = {
    main: r.color, right: r.color, back: r.color, left: r.color,
    ceil: r.cc || '#f1efe8', floor: r.fc || '#d8c8ad', keel:'#b9bcb8', ext: r.ec || '#8a6a4a'
  };
  st.surf = ext ? 'floor' : 'main';
  st.sys = ext ? 'out' : 'all';
  const mp = (ext ? P[st.mats.floor] : P[st.mats.main]) || P[0];
  st.spec = { w:mp.spec[0], l:mp.spec[1], t:mp.spec[2], waste:5 };
  st.door = { enabled:true, w: ext ? 2.8 : 1.8, h: ext ? 2.5 : 2.4, off:0, auto:true, open:.62 };
  clampDoor(); st.door.off = autoDoorOffset();
  st.deck = { dir: r.dir || 'x', pattern: r.pattern || 'straight', gap: 6 };
  st.topZoom = 1; st.topPan = { x:0, z:0 };
  resetFP(false); setOrbitForRoom();
  updateRoomChrome(); renderSurfaces(); renderDots(); renderCards(); updateBadge(); updateQty();
  buildScene();
  setView(st.view || 'imm', true);
}
function renderRoomModal(){
  let html = `<h3>选择空间 <small>9 个室内场景 + 4 个户外木平台 · 全部可自由改尺寸</small>${closeBtn}</h3><div class="rooms">`;
  ROOMS.forEach((r, i) => {
    const ext = r.cat === 'out';
    const p = ext ? findP(r.floor) : findP(r.main);
    html += `<div class="rm${i === st.room ? ' on' : ''}" data-r="${i}"><div class="th"></div><div class="nm2"><span class="cat ${ext ? 'out' : ''}">${ext ? '户外' : '室内'}</span>${r.n}</div><div class="dm">${r.w} × ${r.d} × ${r.h} m</div></div>`;
  });
  html += '</div>';
  openModal(html, true);
  mc.querySelectorAll('.rm').forEach(el => {
    const i = +el.dataset.r, r = ROOMS[i], ext = r.cat === 'out';
    const p = ext ? findP(r.floor) : findP(r.main);
    el.querySelector('.th').appendChild(drawProductThumb(p, ext ? (r.fc || r.color) : r.color, 260, 150));
    el.onclick = () => { setRoom(i); closeModal(); };
  });
}
function fmtRoom(r){ return `${r.w} × ${r.d} × ${r.h} m`; }

function openSpaceModal(){
  const r = R(), ext = r.cat === 'out', prev = { ...r };
  openModal(`<h3>空间尺寸 · ${r.n}${closeBtn}</h3>
    <div class="f3">
      <div class="fld"><label>${ext ? '平台面宽 m' : '面宽 m'}</label><input id="dW" type="number" value="${r.w}" min="0.8" max="500" step="0.1"></div>
      <div class="fld"><label>${ext ? '平台进深 m' : '进深 m'}</label><input id="dD" type="number" value="${r.d}" min="0.8" max="500" step="0.1"></div>
      <div class="fld"><label>${ext ? '檐口 / 层高 m' : '层高 m'}</label><input id="dH" type="number" value="${r.h}" min="1.8" max="120" step="0.1"></div>
    </div>
    ${ext ? `<div class="f3">
      <div class="fld"><label>铺装方向</label><select id="dkDir"><option value="x" ${st.deck.dir === 'x' ? 'selected' : ''}>横向铺（沿面宽）</option><option value="z" ${st.deck.dir === 'z' ? 'selected' : ''}>纵向铺（沿进深）</option></select></div>
      <div class="fld"><label>拼法</label><select id="dkPat"><option value="straight" ${st.deck.pattern === 'straight' ? 'selected' : ''}>直铺通长</option><option value="stagger" ${st.deck.pattern === 'stagger' ? 'selected' : ''}>错缝拼铺</option></select></div>
      <div class="fld"><label>板缝 mm</label><input id="dkGap" type="number" value="${st.deck.gap}" min="2" max="15" step="1"></div>
    </div>` : ''}
    <div class="sum" id="dSum"></div>
    <div class="mnote">面宽 / 进深支持 0.8–500 m、层高 1.8–120 m 自由输入，不再限定标准模数；3D 模型、板格排版、门窗避让与用量会同步重算。${ext ? '户外场景可切换铺装方向与直铺 / 错缝拼法。' : '写实视图为实时 3D 场景，非静态合成图。'}</div>
    <button class="mbtn" id="dApply">更新空间</button>
    <div class="mbtns"><button class="ghost" id="dUndo">撤销上次修改</button><button class="ghost" id="dReset">恢复本场景预设</button></div>`);
  const upd = () => {
    const w = clamp(+$('#dW').value || r.w, .8, 500), d = clamp(+$('#dD').value || r.d, .8, 500), h = clamp(+$('#dH').value || r.h, 1.8, 120);
    let s = `地面 / 平台 ${fmt(w * d)} m² · 四面墙 ${ext ? '—' : fmt((2 * w + 2 * d) * h) + ' m²'} · 体积 ${fmt(w * d * h, 1)} m³`;
    if(ext){
      const p = st.mats.floor >= 0 ? P[st.mats.floor] : findP(r.floor);
      const bw = p.spec[0] / 1000, bl = p.spec[1] / 1000;
      const across = st.deck.dir === 'x' ? d / bw : w / bw, along = st.deck.dir === 'x' ? w / bl : d / bl;
      s += `<br>地板：${Math.ceil(across)} 排 × ${Math.ceil(along)} 段 · 含 5% 损耗约 ${Math.ceil(across * along * 1.05)} 块（${p.n}）`;
    }
    $('#dSum').innerHTML = s;
  };
  upd(); ['dW','dD','dH'].forEach(id => $('#' + id).oninput = upd);
  ['dkDir','dkPat','dkGap'].forEach(id => { const el = $('#' + id); if(el) el.oninput = upd; });
  $('#dApply').onclick = () => {
    r.w = clamp(+$('#dW').value || r.w, .8, 500);
    r.d = clamp(+$('#dD').value || r.d, .8, 500);
    r.h = clamp(+$('#dH').value || r.h, 1.8, 120);
    if(ext){
      st.deck.dir = $('#dkDir').value; st.deck.pattern = $('#dkPat').value;
      st.deck.gap = clamp(+$('#dkGap').value || 6, 2, 15);
    }
    clampDoor(); if(st.door.auto) st.door.off = autoDoorOffset();
    closeModal(); updateRoomChrome(); buildScene(); updateBadge(); updateQty(); renderDots();
    toast('空间尺寸已更新为 ' + fmt(r.w, 1) + ' × ' + fmt(r.d, 1) + ' × ' + fmt(r.h, 1) + ' m');
  };
  $('#dUndo').onclick = () => { Object.assign(r, prev); closeModal(); updateRoomChrome(); buildScene(); updateBadge(); updateQty(); };
  $('#dReset').onclick = () => {
    const b = BASE[st.room]; r.w = b.w; r.d = b.d; r.h = b.h;
    st.door.auto = true; clampDoor(); st.door.off = autoDoorOffset();
    if(ext) st.deck = { dir: b.dir || 'x', pattern: b.pattern || 'straight', gap:6 };
    closeModal(); updateRoomChrome(); buildScene(); updateBadge(); updateQty();
  };
}

function openDoorModal(){
  const r = R(), prev = { ...st.door }, maxW = Math.max(.8, Math.min(4.4, r.w - 1.0)), maxH = Math.max(1.8, r.h - .15);
  openModal(`<h3>门洞尺寸与安装位${closeBtn}</h3>
    <div class="sum" id="doorSum"></div>
    <div class="f2">
      <div class="fld"><label>门洞净宽 / 直径 Ø（m）</label><input id="doorW" type="number" min="0.6" max="${fmt(maxW)}" step="0.05" value="${st.door.w}"></div>
      <div class="fld"><label>门高（m）</label><input id="doorH" type="number" min="1.4" max="${fmt(maxH)}" step="0.05" value="${st.door.h}"></div>
    </div>
    <div class="fld" style="margin-bottom:10px"><label>安装位置（距主墙左端，m）—— 可装范围 <b id="doorLim"></b></label><input id="doorOff" type="range" min="0" max="100" value="50" step="0.5" style="height:30px;padding:0"></div>
    <label class="ly" style="border-top:0;padding-top:0"><input type="checkbox" id="doorAuto" ${st.door.auto ? 'checked' : ''}><span><b>自动选择安装位</b><em>系统会避让前台、卡座与主要家具，把门放到最合适的墙面区段</em></span></label>
    <div class="f3">
      <div class="fld"><label>门洞面积 m²</label><input id="doorArea" type="text" disabled></div>
      <div class="fld"><label>可装起点 m</label><input id="doorR0" type="text" disabled></div>
      <div class="fld"><label>可装终点 m</label><input id="doorR1" type="text" disabled></div>
    </div>
    <div class="mnote">俯视、结构模型、沉浸预览与 3D 漫游都会实时显示「门洞净宽 Ø」与「可装范围」。门会真实切开主墙，可自定义宽度、高度和左右位置。</div>
    <div class="plan-toolbar"><button class="mbtn" id="doorApply">应用门洞</button><button class="ghost" id="doorAutoBtn">自动选择安装位</button></div>`);
  const limOf = () => Math.max(0, r.w / 2 - st.door.w / 2 - .35);
  const sync = () => {
    const lim = limOf(), dw = st.door.w, dh = clamp(st.door.h, 1.4, maxH);
    if(st.door.auto) st.door.off = autoDoorOffset();
    st.door.off = clamp(st.door.off, -lim, lim);
    $('#doorLim').textContent = `${fmt(.35)} – ${fmt(r.w - .35)} m`;
    $('#doorOff').min = (-lim).toFixed(2); $('#doorOff').max = lim.toFixed(2); $('#doorOff').value = st.door.off.toFixed(2);
    $('#doorOff').disabled = st.door.auto;
    $('#doorArea').value = fmt(dw * dh) + ' m²';
    $('#doorR0').value = fmt(.35) + ' m';
    $('#doorR1').value = fmt(r.w - .35) + ' m';
    $('#doorSum').innerHTML = `门洞净宽 <b>Ø ${fmt(dw)} m</b> · 门高 <b>${fmt(dh)} m</b> · 当前安装位 <b>${fmt(st.door.off + r.w / 2)} m</b>（距左端）<br>可装范围 <b>${fmt(.35)} – ${fmt(r.w - .35)} m</b> · 安装方式：<b>${st.door.auto ? '自动避让' : '手动定位'}</b>`;
  };
  sync();
  const live = () => {
    st.door.w = clamp(+$('#doorW').value || st.door.w, .6, maxW);
    st.door.h = clamp(+$('#doorH').value || st.door.h, 1.4, maxH);
    const lim = limOf(); st.door.off = clamp(+$('#doorOff').value || 0, -lim, lim);
    sync(); buildScene();
  };
  ['doorW','doorH','doorOff'].forEach(id => $('#' + id).oninput = live);
  $('#doorAuto').onchange = e => { st.door.auto = e.target.checked; live(); };
  $('#doorAutoBtn').onclick = () => { st.door.auto = true; $('#doorAuto').checked = true; st.door.off = autoDoorOffset(); live(); toast('已重新自动选择安装位'); };
  $('#doorApply').onclick = () => { closeModal(); renderCards(); updateBadge(); toast('门洞已更新'); };
  mc.querySelector('[data-close]').addEventListener('click', () => { st.door = prev; buildScene(); });
}

function openSpecModal(){
  const p = st.mats[st.surf] >= 0 ? P[st.mats[st.surf]] : findP('木格栅吸音板');
  const sn = surfLabel(st.surf);
  openModal(`<h3>规格与用量 · ${sn}${closeBtn}</h3>
    <div class="mrow"><div id="sTh"></div><div><div class="t1">${p.n}</div><div class="t2">${colorNameOf(st.colors[st.surf] || '#ceaa7f')} · ${SYS[p.sys] || ''}<br>编号 M${2100 + p.i}</div></div></div>
    <div class="f4">
      <div class="fld"><label>宽度 mm</label><input id="sW" type="number" value="${st.spec.w}" min="50" step="10"></div>
      <div class="fld"><label>长度 mm</label><input id="sL" type="number" value="${st.spec.l}" min="50" step="10"></div>
      <div class="fld"><label>厚度 mm</label><input id="sT" type="number" value="${st.spec.t}" min="1" step="1"></div>
      <div class="fld"><label>损耗率 %</label><input id="sR" type="number" value="${st.spec.waste}" min="0" max="30" step="1"></div>
    </div>
    <div class="sum" id="sSum"></div>
    <div class="mnote">按矩形满铺估算：横竖分别向上取整，再计损耗；未扣门窗，不跨拼复用余料。户外地板按板宽排数 × 板长段数估算。尺寸与颜色为展示示意，实际以样品及技术资料为准。</div>
    <button class="mbtn" id="sApply">应用规格</button>`);
  const t = drawProductThumb(p, st.colors[st.surf] || '#ceaa7f', 160, 110);
  t.style.width = '150px'; t.style.height = '100px'; t.style.borderRadius = '9px'; t.style.border = '1px solid var(--line)';
  $('#sTh').appendChild(t);
  const upd = () => {
    const [sw, sh] = spanOf(st.surf);
    const w = +$('#sW').value || st.spec.w, l = +$('#sL').value || st.spec.l, r0 = +$('#sR').value || 0;
    let cols, rows, n, extra = '';
    if(isExt() && st.surf === 'floor'){
      if(st.deck.dir === 'x'){ cols = Math.ceil(sw / (l / 1000)); rows = Math.ceil(sh / (w / 1000)); }
      else { cols = Math.ceil(sh / (w / 1000)); rows = Math.ceil(sw / (l / 1000)); }
      n = Math.ceil(cols * rows * (1 + r0 / 100));
      extra = ' · 户外地板';
    } else {
      cols = Math.min(60, Math.max(1, Math.ceil(sw / (w / 1000))));
      rows = Math.min(60, Math.max(1, Math.ceil(sh / (l / 1000))));
      n = Math.ceil(cols * rows * (1 + r0 / 100));
    }
    $('#sSum').innerHTML = `${fmt(sw, 1)} × ${fmt(sh, 1)} m · ${fmt(sw * sh)} m²<br>${cols} 列 × ${rows} 行 · 含损耗 <b>${n}</b> ${p.unit || '块'}${extra}`;
  };
  upd(); ['sW','sL','sT','sR'].forEach(id => $('#' + id).oninput = upd);
  $('#sApply').onclick = () => {
    st.spec = { w: clamp(+$('#sW').value || st.spec.w, 50, 20000), l: clamp(+$('#sL').value || st.spec.l, 50, 20000), t: clamp(+$('#sT').value || st.spec.t, 1, 300), waste: clamp(+$('#sR').value || 0, 0, 30) };
    closeModal(); buildScene(); updateQty(); updateBadge();
  };
}

function openColorModal(){
  let html = `<h3>全部色卡 <small>40 色 · 实时换材</small>${closeBtn}</h3><div class="sw40">`;
  const cur = (st.colors[st.surf] || '').toLowerCase();
  LIB40.forEach(([hex, name], i) => {
    html += `<button class="it${hex.toLowerCase() === cur ? ' on' : ''}" data-i="${i}"><div class="cc" style="background:${hex}"></div><div class="nn">${name}</div></button>`;
  });
  html += '</div>';
  openModal(html, true);
  mc.querySelectorAll('.it').forEach(el => {
    el.onclick = () => {
      const [hex, name] = LIB40[+el.dataset.i];
      setSurfColor(hex, name); closeModal();
    };
  });
}

/* ============================================================
   方案：清单 / 图纸解析 / A-B-C 对比
   ============================================================ */
const planState = {
  tab: 'auto', last: null, draft: { text:'', area:120, fileName:'', fileUrl:'' },
  manual: null, toast: ''
};
function snapshotState(){
  const r = R();
  return JSON.parse(JSON.stringify({
    room: st.room, name: r.n, w: r.w, d: r.d, h: r.h,
    mats: st.mats, colors: st.colors, door: st.door, deck: st.deck, spec: st.spec
  }));
}
function applySnapshot(s, keepView = false){
  st.room = s.room;
  const r = R();
  r.w = s.w; r.d = s.d; r.h = s.h;
  st.mats = JSON.parse(JSON.stringify(s.mats));
  st.colors = JSON.parse(JSON.stringify(s.colors));
  st.door = JSON.parse(JSON.stringify(s.door));
  st.deck = JSON.parse(JSON.stringify(s.deck));
  st.spec = JSON.parse(JSON.stringify(s.spec));
  st.surf = r.cat === 'out' ? 'floor' : 'main';
  st.sys = r.cat === 'out' ? 'out' : 'all';
  clampDoor(); if(st.door.auto) st.door.off = autoDoorOffset();
  st.topZoom = 1; st.topPan = { x:0, z:0 };
  updateRoomChrome(); renderSurfaces(); renderDots(); renderCards(); updateBadge(); updateQty();
  buildScene(); setView(st.view || 'imm', true);
}
function bomFor(s){
  const room = ROOMS[s.room] || R(), ext = room.cat === 'out';
  const w = +s.w, d = +s.d, h = +s.h, rows = [];
  const pp = i => (i >= 0 && P[i]) ? P[i] : null;
  const add = (sys, name, spec, area, qty, unit, note) => rows.push({ sys, name, spec, area, qty, unit, note });
  const tileQty = (p, area) => Math.max(1, Math.ceil(area / Math.max(.01, (p.spec[0] / 1000) * (p.spec[1] / 1000)) * 1.05));
  if(ext){
    const dp = pp(s.mats.floor) || findP(room.floor);
    const bw = dp.spec[0] / 1000, bl = dp.spec[1] / 1000;
    const across = s.deck.dir === 'x' ? d / bw : w / bw, along = s.deck.dir === 'x' ? w / bl : d / bl;
    add('户外系统', dp.n, `${dp.spec[0]}×${dp.spec[1]}×${dp.spec[2]} mm`, w * d, Math.ceil(across * along * 1.05), '块', `${s.deck.dir === 'x' ? '横向' : '纵向'} · ${s.deck.pattern === 'stagger' ? '错缝' : '直铺'} · 板缝 ${s.deck.gap} mm`);
    const fp = pp(s.mats.main) || findP(room.main);
    const fa = (w + 8) * (h + 1.4) - s.door.w * Math.min(s.door.h, h - .35);
    add('户外立面', fp.n, `${fp.spec[0]}×${fp.spec[1]}×${fp.spec[2]} mm`, fa, tileQty(fp, fa), '块', '建筑外立面，已扣玻璃门洞');
    const ep = pp(s.mats.ext) || findP(room.ext);
    const ea = d * 1.65 + Math.max(0, w / 2 - .5) * 1.65;
    add('围挡系统', ep.n, `${ep.spec[0]}×${ep.spec[1]}×${ep.spec[2]} mm`, ea, tileQty(ep, ea), '块', '右侧整段 + 前侧半段，留观景面');
    return rows;
  }
  const cp = pp(s.mats.ceil) || findP('矿棉吸音天花');
  add('吊装系统', cp.n, `${cp.spec[0]}×${cp.spec[1]}×${cp.spec[2]} mm`, w * d, tileQty(cp, w * d), '块', '天花完成面 · 含 5% 损耗');
  const kp = findP('T 型吊顶龙骨');
  const keelLen = (Math.ceil(w / .6) + 1) * d + (Math.ceil(d / .6) + 1) * w;
  add('吊装系统', kp.n, `${kp.spec[0]}×${kp.spec[1]}×${kp.spec[2]} mm`, w * d, Math.ceil(keelLen / (kp.spec[1] / 1000) * 1.05), '根', '600×600 网格 + 边龙骨 + 吊杆，位于天花上方');
  const mp = pp(s.mats.main) || findP(room.main);
  const dw = Math.min(s.door.w, w - 1), dh = Math.min(s.door.h, h - .25);
  const ma = Math.max(0, w * h - dw * dh);
  add('主墙系统', mp.n, `${mp.spec[0]}×${mp.spec[1]}×${mp.spec[2]} mm`, ma, tileQty(mp, ma), '块', `主墙 · 已扣门洞 ${fmt(dw * dh)} m²`);
  let sideArea = 0, sideRows = 0;
  ['right', 'back', 'left'].forEach((sf, i) => {
    if(s.mats[sf] >= 0){
      const p = P[s.mats[sf]], a = (sf === 'back' ? w : d) * h;
      sideArea += a; sideRows++;
      add('墙面系统', p.n, `${p.spec[0]}×${p.spec[1]}×${p.spec[2]} mm`, a, tileQty(p, a), '块', ['右墙', '后墙', '左墙'][i] + ' · 含 5% 损耗');
    }
  });
  if(!sideRows) add('墙面系统', '素面 / 现场涂装', '—', (2 * d + w) * h, 0, '—', '其余三面保留素面，可按需追加墙板');
  const fp = pp(s.mats.floor) || findP(room.floor);
  add('地面系统', fp.n, `${fp.spec[0]}×${fp.spec[1]}×${fp.spec[2]} mm`, w * d, tileQty(fp, w * d), '块', '含 5% 损耗');
  // 声学统计
  const ac = [];
  ['main', 'right', 'back', 'left'].forEach(sf => {
    const p = pp(s.mats[sf]);
    if(p && (p.sys === 'acou' || p.sys === 'felt')) ac.push(p.n);
  });
  if(ac.length) add('声学系统', Array.from(new Set(ac)).join(' / '), '见墙面规格', w * h, 1, '项', '已与墙面材料一体化上墙');
  return rows;
}
function bomTable(rows){
  if(!rows || !rows.length) return '<div class="mnote">暂无清单</div>';
  return `<div class="bom-wrap"><table class="bom"><thead><tr><th>系统</th><th>材料</th><th>规格</th><th>用量</th><th>说明</th></tr></thead><tbody>` +
    rows.map(r => `<tr><td>${r.sys}</td><td>${r.name}</td><td class="num">${r.spec}</td><td class="num">${r.qty ? r.qty + ' ' + r.unit : '—'}</td><td>${r.note || ''}</td></tr>`).join('') +
    `</tbody></table></div>`;
}
function downloadCSV(rows, name = '境材_材料清单.csv'){
  const head = ['系统','材料','规格(mm)','面积(m²)','用量','单位','说明'];
  const lines = [head.join(',')].concat(rows.map(r => [r.sys, r.name, r.spec, fmt(r.area), r.qty, r.unit, r.note].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')));
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type:'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

/* ---------- 文本 / 图纸 → 推荐方案 ---------- */
const SCENE_KEYS = [
  [/音乐厅|剧院|礼堂/, '音乐厅'], [/办公|写字楼|办公室/, '办公空间'], [/公寓|住宅|样板间|卧室/, '住宅公寓'],
  [/商场|展厅|店铺|零售/, '商场展厅'], [/练声|琴房|声乐/, '练声房'], [/录音|播客|影音/, '录音棚'],
  [/餐厅|饭店|食堂/, '餐厅'], [/汇报|会议|培训|报告厅/, '汇报厅'],
  [/海滨|海边|度假|泳池|沙滩/, '海滨度假酒店露台'], [/花园|庭院|草坪|酒店外|外场/, '酒店花园外场'],
  [/外摆|商业街|广场|商场外/, '商场外摆休息区'], [/别墅|院子|露台|私家/, '别墅庭院露台'],
  [/酒店|大堂|宾馆/, '酒店大堂']
];
const MATERIAL_KEYS = [
  [/微孔铝|铝制吸音|穿孔铝/, '微孔铝吸音天花', 'ceil'],
  [/矿棉|吸音天花|吊顶板/, '矿棉吸音天花', 'ceil'],
  [/石膏/, '石膏天花板', 'ceil'],
  [/木纹格栅|格栅吊顶/, '木纹格栅吊顶', 'ceil'],
  [/铝蜂窝吊顶/, '铝蜂窝吊顶', 'ceil'],
  [/实木扩散|扩散板|声学扩散/, '实木扩散板', 'main'],
  [/木格栅|格栅吸音|吸音木/, '木格栅吸音板', 'main'],
  [/PET|聚酯纤维吸音板|毛毡吸音/, 'PET 吸音板', 'main'],
  [/波峰|吸音棉/, '波峰吸音棉', 'main'],
  [/软瓷|柔性石材|MCM/i, 'MCM 柔性石材', 'main'],
  [/文化石|蘑菇石|PU\s*石/i, 'PU 文化石', 'main'],
  [/铝蜂窝|蜂窝板/, '铝蜂窝板', 'main'],
  [/碳晶|木饰面|木饰面板/, '碳晶木饰面', 'main'],
  [/SPC|石塑/, 'SPC 石纹墙板', 'main'],
  [/铝塑板|金属复合/, '金属复合板', 'main'],
  [/大理石|石材地面/, '大理石地砖', 'floor'],
  [/地毯/, '方块地毯', 'floor'],
  [/实木地板|天然木地板/, '天然实木板', 'floor'],
  [/木地板|橡木/, '橡木地板', 'floor'],
  [/共挤.*(户外|木塑)|户外地板/, '共挤木塑户外地板', 'floor'],
  [/海边.*地板|防滑.*地板/, '海边防滑木塑地板', 'floor'],
  [/庭院.*地板/, '庭院木塑地板', 'floor'],
  [/户外地板|木塑地板|塑木/, '木塑户外地板', 'floor'],
  [/围挡|护栏|围栏/, '木塑围挡板', 'ext']
];
function parsePlanText(text, areaOverride){
  const t = String(text || '');
  let roomName = '酒店大堂';
  for(const [re, n] of SCENE_KEYS){ if(re.test(t)){ roomName = n; break; } }
  let ri = ROOMS.findIndex(r => r.n === roomName);
  if(ri < 0) ri = 0;
  const room = ROOMS[ri], ext = room.cat === 'out';
  let w = 0, d = 0, h = 0, area = 0;
  let m = t.match(/(\d+(?:\.\d+)?)\s*(?:m|米)?\s*[×xX*]\s*(\d+(?:\.\d+)?)\s*(?:m|米)?(?:\s*[×xX*]\s*(\d+(?:\.\d+)?))?/);
  if(m){ w = +m[1]; d = +m[2]; if(m[3]) h = +m[3]; }
  const am = t.match(/(?:面积|平面|建面|约|共)?\s*(\d+(?:\.\d+)?)\s*(?:m²|㎡|平方米|平米|平方)/);
  if(am) area = +am[1];
  if(areaOverride && +areaOverride > 0) area = +areaOverride;
  const hm = t.match(/(?:层高|净高|檐口|高度|高)\s*(?:约|为|:)?\s*(\d+(?:\.\d+)?)\s*(?:m|米)?/);
  if(hm) h = +hm[1];
  if(!w && area){
    w = Math.round(Math.sqrt(area * 1.35) * 10) / 10;
    d = Math.round(area / w * 10) / 10;
  }
  if(!w){ w = room.w; d = room.d; }
  if(!d) d = room.d;
  if(!h) h = room.h;
  w = clamp(w, .8, 500); d = clamp(d, .8, 500); h = clamp(h, 1.8, 120);
  return { ri, roomName, w, d, h, area: w * d, hits: [] };
}
function makeRecommendation(text, areaOverride){
  const parsed = parsePlanText(text, areaOverride);
  const ri = parsed.ri, room = ROOMS[ri], ext = room.cat === 'out';
  const snap = {
    room: ri, name: room.n, w: parsed.w, d: parsed.d, h: parsed.h,
    mats: { main: idx(room.main), right:-1, back:-1, left:-1, ceil: ext ? -1 : idx(room.ceil), floor: idx(room.floor), keel:-1, ext: ext ? idx(room.ext) : -1 },
    colors: { main: room.color, right: room.color, back: room.color, left: room.color, ceil: room.cc || '#f1efe8', floor: room.fc || '#d8c8ad', keel:'#b9bcb8', ext: room.ec || '#8a6a4a' },
    door: { enabled:true, w: ext ? 2.8 : (room.theme === 'hotel' ? 2.0 : 1.8), h: ext ? 2.5 : 2.4, off: 0, auto:true, open:.62 },
    deck: { dir: room.dir || 'x', pattern: room.pattern || 'straight', gap: 6 },
    spec: { w: 600, l: 2400, t: 21, waste: 5 }
  };
  const hits = [];
  MATERIAL_KEYS.forEach(([re, name, slot]) => {
    if(re.test(text)){
      const pi = idx(name);
      if(pi < 0) return;
      if(ext){
        if(slot === 'floor' && P[pi].slot === 'deck'){ snap.mats.floor = pi; hits.push(name); }
        else if(slot === 'ext'){ snap.mats.ext = pi; hits.push(name); }
        else if(slot === 'main' && (P[pi].slot === 'facade' || P[pi].slot === 'wall')){ snap.mats.main = pi; hits.push(name); }
      } else {
        if(slot === 'ceil'){ snap.mats.ceil = pi; hits.push(name); }
        else if(slot === 'floor' && P[pi].slot === 'floor'){ snap.mats.floor = pi; hits.push(name); }
        else if(slot === 'main' && ['wall', 'acoustic'].includes(P[pi].slot)){ snap.mats.main = pi; hits.push(name); }
      }
    }
  });
  // 面积 / 场景规则：大空间自动补强
  if(!ext && snap.w * snap.d > 130 && !/铝蜂窝/.test(text)){
    const p = findP('微孔铝吸音天花'); if(p) snap.mats.ceil = p.i;
    if(!hits.includes('微孔铝吸音天花')) hits.push('大空间 → 微孔铝吸音天花');
  }
  if(ext && !hits.some(h => /地板/.test(h))){
    snap.mats.floor = idx(room.floor); hits.push(room.floor);
  }
  const dmm = text.match(/(?:门洞|门宽|入口)\s*(?:净宽|宽度|宽)?\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:m|米)?/);
  if(dmm) snap.door.w = clamp(+dmm[1], .6, Math.min(4.4, snap.w - 1));
  snap.door.off = autoDoorOffsetFor(snap);
  const mp = P[snap.mats.main >= 0 ? snap.mats.main : idx(room.main)] || P[0];
  snap.spec = { w: mp.spec[0], l: mp.spec[1], t: mp.spec[2], waste: 5 };
  const rows = bomFor(snap);
  const label = `${room.n} · ${fmt(snap.w, 1)} × ${fmt(snap.d, 1)} m 推荐方案`;
  return { snap, rows, label, hits: Array.from(new Set(hits)), parsed };
}
function applyPlanSnapshot(snap, view = 'top'){
  applySnapshot(snap);
  closeModal();
  setView(view, true);
  toast('方案已应用到 3D 场景');
}
function savePlan(key, snap, name){
  const s = JSON.parse(JSON.stringify(snap));
  st.plans[key] = { key, name: name || (ROOMS[s.room].n + ' 方案 ' + key), snap: s, rows: bomFor(s), savedAt: Date.now() };
  st.activePlan = key;
  planState.toast = `已保存为方案 ${key}`;
}
function makeVariants(){
  const base = st.plans.A ? JSON.parse(JSON.stringify(st.plans.A.snap)) : snapshotState();
  if(!st.plans.A) savePlan('A', base, R().n + ' · 基础方案');
  const room = ROOMS[base.room], ext = room.cat === 'out';
  const B = JSON.parse(JSON.stringify(base));
  const C = JSON.parse(JSON.stringify(base));
  if(ext){
    B.mats.floor = idx('庭院木塑地板'); B.deck.pattern = 'stagger'; B.colors.floor = '#8a5a36';
    C.mats.floor = idx('共挤木塑户外地板'); C.deck.pattern = 'straight'; C.colors.floor = '#7d5838';
    const bf = P[B.mats.floor], cf = P[C.mats.floor];
    B.name = 'B · 庭院氛围'; C.name = 'C · 高端共挤';
  } else {
    B.mats.main = idx(room.theme === 'hall' ? '实木扩散板' : '木格栅吸音板');
    B.mats.ceil = idx('矿棉吸音天花');
    B.mats.keel = idx('T 型吊顶龙骨');
    if(B.mats.main >= 0) B.colors.main = room.theme === 'vocal' ? '#7d9483' : '#ceaa7f';
    B.name = 'B · 声学优化';
    C.mats.main = idx('铝蜂窝板');
    C.mats.ceil = idx('铝蜂窝吊顶');
    C.mats.keel = idx('T 型吊顶龙骨');
    C.mats.floor = idx('大理石地砖');
    C.colors.main = '#e7e3da'; C.colors.floor = '#d8c8ad';
    C.name = 'C · 旗舰配置';
  }
  savePlan('B', B, B.name);
  savePlan('C', C, C.name);
  st.plans.B.name = B.name; st.plans.C.name = C.name;
  st.plans.B.snap.name = B.name; st.plans.C.snap.name = C.name;
}
function planSummaryChips(snap){
  const room = ROOMS[snap.room], ext = room.cat === 'out';
  const names = [];
  const m = (sf) => snap.mats[sf] >= 0 ? P[snap.mats[sf]].n : null;
  if(ext){
    names.push('地板 ' + (m('floor') || room.floor));
    names.push('立面 ' + (m('main') || room.main));
    names.push('围挡 ' + (m('ext') || room.ext));
    names.push(snap.deck.dir === 'x' ? '横向铺' : '纵向铺');
  } else {
    names.push('主墙 ' + (m('main') || room.main));
    names.push('天花 ' + (m('ceil') || room.ceil));
    names.push('龙骨 T 型');
    names.push('地面 ' + (m('floor') || room.floor));
  }
  return names;
}

/* ---------- 方案弹层渲染 ---------- */
function pOptions(filter, sel){
  return P.filter(filter).map(p => `<option value="${p.i}" ${p.i === sel ? 'selected' : ''}>${p.n}</option>`).join('');
}
function openPlanModal(tab = 'auto'){
  planState.tab = tab;
  if(!planState.manual) planState.manual = snapshotState();
  renderPlanModal();
}
function renderPlanModal(){
  const tab = planState.tab;
  let html = `<h3>方案生成 <small>自动解析客户图纸 / 文本，或手动配置 A · B · C 对比方案</small>${closeBtn}</h3>
    <div class="plan-tabs">
      <button data-tab="auto" class="${tab === 'auto' ? 'on' : ''}">① 智能生成（粘贴 / 图纸）</button>
      <button data-tab="manual" class="${tab === 'manual' ? 'on' : ''}">② 手动选择与编辑</button>
      <button data-tab="compare" class="${tab === 'compare' ? 'on' : ''}">③ A / B / C 方案对比</button>
    </div>`;
  if(tab === 'auto') html += planAutoHTML();
  else if(tab === 'manual') html += planManualHTML();
  else html += planCompareHTML();
  openModal(html, true);
  bindPlanModal();
}
function planAutoHTML(){
  const d = planState.draft, last = planState.last;
  return `<div class="plan-grid">
    <div class="plan-card">
      <h4>客户图纸 / 方案粘贴 <span>图纸面积可人工校正</span></h4>
      <label class="drop" id="aDrop">
        <input type="file" id="aFile" accept="image/*,.pdf">
        <div class="dph" id="aPh" style="${d.fileUrl ? `display:block;background-image:url('${d.fileUrl}')` : ''}"></div>
        <div class="dtx"><b>${d.fileName ? '已载入：' + d.fileName : '上传客户平面图 / 效果图'}</b>${d.fileName ? '系统已读取图纸预览，请确认识别面积' : '支持 JPG / PNG；也可直接粘贴客户方案文字'}</div>
      </label>
      <div class="blueprint"><span>图纸识别面积 <b>可手动校正</b></span><input id="aArea" type="number" value="${d.area}" min="10" max="5000" step="1" style="width:86px;height:30px;border:1px solid #dcddd7;border-radius:6px;padding:4px 6px;font-size:11px;margin-left:auto"> <span>m²</span></div>
      <div class="fld" style="margin-top:9px"><label>粘贴客户需求 / 方案（场景、面积、尺寸、指定材料）</label>
        <textarea id="aText" placeholder="例：酒店大堂，平面 16×12m，层高 4.5m，主墙木格栅吸音板，吊顶微孔铝吸音天花，地面大理石；门洞 2.0m，自动安装。">${d.text.replace(/</g, '&lt;')}</textarea>
      </div>
      <div class="plan-toolbar">
        <button class="mbtn gold" id="aParse">解析并生成推荐方案</button>
        <button class="ghost" id="aDemo">填入示例文本</button>
      </div>
      <div class="mnote">自动模式会按「平面面积 + 使用场景」匹配空间预设与材料体系：大空间优先微孔铝吸音天花，声学空间加扩散 / 吸音层，酒店主墙优先木格栅吸音板，户外场景生成地板 + 立面 + 围挡清单。图纸仅做预览；面积以输入值为准。</div>
    </div>
    <div class="plan-card">
      <h4>系统推荐 <span>${last ? '已生成 · 可继续调整' : '等待解析'}</span></h4>
      ${last ? `
        <div class="sum" style="margin-top:0"><b style="font-size:14px">${last.label}</b><br>${ROOMS[last.snap.room].n} · ${fmt(last.snap.w, 1)} × ${fmt(last.snap.d, 1)} × ${fmt(last.snap.h, 1)} m · ${fmt(last.snap.w * last.snap.d)} m²<br>${last.parsed.hits.length || last.hits.length ? '识别 / 推荐：' + (last.hits.length ? last.hits.join('、') : '按空间预设') : '按空间预设匹配材料'}</div>
        <div class="rec">${planSummaryChips(last.snap).map(x => `<span>${x}</span>`).join('')}</div>
        ${bomTable(last.rows)}
        <div class="plan-toolbar">
          <button class="mbtn" id="aApply">应用到 3D 场景</button>
          <button class="ghost" data-save="A">存为 A</button><button class="ghost" data-save="B">存为 B</button><button class="ghost" data-save="C">存为 C</button>
          <span class="spacer"></span><button class="ghost" id="aCsv">导出清单 CSV</button>
        </div>
        <div class="toast-inline">${planState.toast || ''}</div>` : `<div class="empty">上传图纸或粘贴方案后，点击「解析并生成推荐方案」。<br>右侧会给出吊装龙骨、天花板、墙面、地面与声学材料的完整清单。</div>`}
    </div>
  </div>`;
}
function manualDefaults(){
  if(!planState.manual) planState.manual = snapshotState();
  return planState.manual;
}
function planManualHTML(){
  const m = manualDefaults(), room = ROOMS[m.room], ext = room.cat === 'out';
  const mainF = ext ? (p => p.slot === 'facade' || (p.sys === 'deco' && p.slot === 'wall')) : (p => ['wall', 'acoustic'].includes(p.slot));
  const floorF = ext ? (p => p.slot === 'deck') : (p => p.slot === 'floor');
  const curColor = m.colors[m.surf || (ext ? 'floor' : 'main')] || '#ceaa7f';
  return `<div class="plan-grid">
    <div class="plan-card">
      <h4>手动选择与编辑 <span>实时生成对应方案</span></h4>
      <div class="f3">
        <div class="fld"><label>使用场景</label><select id="mRoom">${ROOMS.map((r, i) => `<option value="${i}" ${i === m.room ? 'selected' : ''}>${r.cat === 'out' ? '户外 · ' : '室内 · '}${r.n}</option>`).join('')}</select></div>
        <div class="fld"><label>面宽 m</label><input id="mW" type="number" value="${m.w}" min="0.8" max="500" step="0.1"></div>
        <div class="fld"><label>进深 m</label><input id="mD" type="number" value="${m.d}" min="0.8" max="500" step="0.1"></div>
      </div>
      <div class="f3">
        <div class="fld"><label>层高 / 檐口 m</label><input id="mH" type="number" value="${m.h}" min="1.8" max="120" step="0.1"></div>
        <div class="fld"><label>${ext ? '建筑立面' : '主墙面材料'}</label><select id="mMain">${pOptions(mainF, m.mats.main)}</select></div>
        <div class="fld"><label>${ext ? '户外地板' : '地面材料'}</label><select id="mFloor">${pOptions(floorF, m.mats.floor)}</select></div>
      </div>
      ${ext ? `<div class="f2">
        <div class="fld"><label>围挡材料</label><select id="mExt">${pOptions(p => p.slot === 'fence', m.mats.ext)}</select></div>
        <div class="fld"><label>铺装方式</label><select id="mDeck"><option value="x|straight" ${m.deck.dir === 'x' && m.deck.pattern === 'straight' ? 'selected' : ''}>横向 · 直铺通长</option><option value="x|stagger" ${m.deck.dir === 'x' && m.deck.pattern === 'stagger' ? 'selected' : ''}>横向 · 错缝拼铺</option><option value="z|straight" ${m.deck.dir === 'z' && m.deck.pattern === 'straight' ? 'selected' : ''}>纵向 · 直铺通长</option><option value="z|stagger" ${m.deck.dir === 'z' && m.deck.pattern === 'stagger' ? 'selected' : ''}>纵向 · 错缝拼铺</option></select></div>
      </div>` : `<div class="f3">
        <div class="fld"><label>吊顶 / 天花板</label><select id="mCeil">${pOptions(p => p.slot === 'ceiling', m.mats.ceil)}</select></div>
        <div class="fld"><label>吊顶龙骨</label><select id="mKeel"><option value="-1" ${m.mats.keel < 0 ? 'selected' : ''}>标准轻钢龙骨（推荐）</option>${pOptions(p => p.slot === 'keel', m.mats.keel)}</select></div>
        <div class="fld"><label>墙面辅材 / 声学</label><select id="mAcc"><option value="-1">无（仅主墙）</option>${pOptions(p => (p.sys === 'acou' || p.sys === 'felt') && p.slot === 'wall', -1)}</select></div>
      </div>`}
      <div class="f2">
        <div class="fld"><label>主题色</label><select id="mColor">${DOTS.map(([hex, n]) => `<option value="${hex}" ${hex.toLowerCase() === curColor.toLowerCase() ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="fld"><label>门洞净宽 Ø（m）</label><input id="mDoor" type="number" value="${m.door.w}" min="0.6" max="4.4" step="0.05"></div>
      </div>
      <div class="plan-toolbar">
        <button class="mbtn" id="mApply">应用到 3D 场景</button>
        <button class="ghost" id="mReload">读取当前场景</button>
        <span class="spacer"></span>
        <button class="ghost" data-save="A">存为 A</button><button class="ghost" data-save="B">存为 B</button><button class="ghost" data-save="C">存为 C</button>
        <button class="ghost" id="mVariants">生成 B / C 对比变体</button>
      </div>
      <div class="toast-inline">${planState.toast || ''}</div>
    </div>
    <div class="plan-card">
      <h4>实时材料清单 <span>${ROOMS[m.room].n} · ${fmt(m.w, 1)} × ${fmt(m.d, 1)} × ${fmt(m.h, 1)} m</span></h4>
      <div id="mBom">${bomTable(bomFor(m))}</div>
      <div class="mnote">手动修改任一材料或尺寸，右侧清单即时重算；点击「存为 A / B / C」后再切换不同配置，即可形成三套可对比参考方案。</div>
    </div>
  </div>`;
}
function planCompareHTML(){
  const keys = ['A', 'B', 'C'];
  return `<div class="plan-toolbar" style="margin:0 0 10px">
      <button class="mbtn" id="cVariants">以当前场景生成 A / B / C 对比</button>
      <button class="ghost" id="cSaveCurrent">把当前场景存入 A</button>
      <span class="spacer"></span><span class="toast-inline" style="margin:0">${planState.toast || ''}</span>
    </div>
    <div class="abccards">${keys.map(k => {
      const pl = st.plans[k];
      if(!pl) return `<div class="abccard"><div class="key">${k}</div><div class="empty">方案 ${k} 尚未保存。<br>可在「手动选择」中配置后存为 ${k}，<br>或点击上方一键生成三套对比。</div></div>`;
      const s = pl.snap;
      return `<div class="abccard ${st.activePlan === k ? 'on' : ''}">
        <div class="key">${k}</div>
        <h5>${pl.name || ROOMS[s.room].n + ' 方案 ' + k}</h5>
        <div class="meta">${ROOMS[s.room].n} · ${fmt(s.w, 1)} × ${fmt(s.d, 1)} × ${fmt(s.h, 1)} m · ${fmt(s.w * s.d)} m²</div>
        <div class="chips">${planSummaryChips(s).map(x => `<span class="chip">${x}</span>`).join('')}</div>
        ${bomTable(pl.rows).replace('class="bom-wrap"', 'class="bom-wrap" style="max-height:128px"')}
        <div class="acts"><button class="pri" data-apply="${k}">应用此方案</button><button data-edit="${k}">载入编辑</button><button data-del="${k}">清除</button></div>
      </div>`;
    }).join('')}</div>
    <div class="mnote">A / B / C 共用同一空间尺寸与场景，仅替换材料体系与铺装方式，便于客户直接对比基础、声学优化与旗舰配置。所有方案均不含价格，可导出 CSV 清单。</div>`;
}

function readManualForm(){
  const m = manualDefaults(), room = ROOMS[+$('#mRoom').value];
  if(!m || m.room !== +$('#mRoom').value){
    // 切换场景时重建预设
  }
  m.w = clamp(+$('#mW').value || m.w, .8, 500);
  m.d = clamp(+$('#mD').value || m.d, .8, 500);
  m.h = clamp(+$('#mH').value || m.h, 1.8, 120);
  m.mats.main = +$('#mMain').value;
  m.mats.floor = +$('#mFloor').value;
  m.door.w = clamp(+$('#mDoor').value || m.door.w, .6, 4.4);
  const c = $('#mColor').value;
  m.colors.main = c; m.colors.floor = c;
  if(room.cat === 'out'){
    m.mats.ext = +$('#mExt').value;
    const [dir, pattern] = $('#mDeck').value.split('|');
    m.deck.dir = dir; m.deck.pattern = pattern;
    m.colors.ext = m.colors.ext || '#7d5a3d';
    m.mats.ceil = -1; m.mats.keel = -1;
  } else {
    m.mats.ceil = +$('#mCeil').value;
    m.mats.keel = +$('#mKeel').value;
    m.mats.ext = -1;
    const acc = +$('#mAcc').value;
    m.mats.back = acc >= 0 ? acc : -1;
  }
  return m;
}
function bindPlanModal(){
  mc.querySelectorAll('.plan-tabs button').forEach(b => b.onclick = () => { planState.tab = b.dataset.tab; renderPlanModal(); });
  // AUTO
  const file = $('#aFile');
  if(file) file.onchange = e => {
    const f = e.target.files && e.target.files[0]; if(!f) return;
    planState.draft.fileName = f.name;
    if(f.type.startsWith('image/')) planState.draft.fileUrl = URL.createObjectURL(f);
    renderPlanModal();
  };
  const txt = $('#aText'); if(txt) txt.oninput = e => { planState.draft.text = e.target.value; };
  const area = $('#aArea'); if(area) area.oninput = e => { planState.draft.area = +e.target.value || 0; };
  const demo = $('#aDemo'); if(demo) demo.onclick = () => {
    planState.draft.text = '酒店大堂，平面 16 × 12 m，层高 4.5 m，主墙木格栅吸音板，吊顶微孔铝吸音天花，地面大理石，门洞 2.0 m 自动安装。';
    planState.draft.area = 192; renderPlanModal();
  };
  const parse = $('#aParse'); if(parse) parse.onclick = () => {
    planState.draft.text = $('#aText').value;
    planState.draft.area = +$('#aArea').value || 0;
    planState.last = makeRecommendation(planState.draft.text, planState.draft.area);
    planState.toast = '已按图纸面积与场景生成推荐方案';
    renderPlanModal();
  };
  if(planState.last){
    const ap = $('#aApply'); if(ap) ap.onclick = () => applyPlanSnapshot(planState.last.snap, 'top');
    const csv = $('#aCsv'); if(csv) csv.onclick = () => downloadCSV(planState.last.rows, '境材_推荐方案材料清单.csv');
  }
  mc.querySelectorAll('[data-save]').forEach(b => b.onclick = () => {
    let snap = planState.last && planState.last.snap;
    let nm = planState.last && planState.last.label;
    if(planState.tab === 'manual'){ snap = readManualForm(); nm = ROOMS[snap.room].n + ' · 手动方案 ' + b.dataset.save; }
    if(!snap){ toast('先生成或读取一个方案'); return; }
    savePlan(b.dataset.save, snap, nm);
    planState.toast = `已保存为方案 ${b.dataset.save}`;
    renderPlanModal();
  });
  // MANUAL
  if($('#mRoom')){
    $('#mRoom').onchange = e => {
      const ri = +e.target.value, r = ROOMS[ri], ext = r.cat === 'out';
      const base = {
        room: ri, name: r.n, w: r.w, d: r.d, h: r.h,
        mats: { main: idx(r.main), right:-1, back:-1, left:-1, ceil: ext ? -1 : idx(r.ceil), floor: idx(r.floor), keel:-1, ext: ext ? idx(r.ext) : -1 },
        colors: { main: r.color, right: r.color, back: r.color, left: r.color, ceil: r.cc || '#f1efe8', floor: r.fc || '#d8c8ad', keel:'#b9bcb8', ext: r.ec || '#8a6a4a' },
        door: { enabled:true, w: ext ? 2.8 : 1.8, h: ext ? 2.5 : 2.4, off:0, auto:true, open:.62 },
        deck: { dir: r.dir || 'x', pattern: r.pattern || 'straight', gap:6 },
        spec: { w:600, l:2400, t:21, waste:5 }
      };
      planState.manual = base; renderPlanModal();
    };
    const live = () => { readManualForm(); $('#mBom').innerHTML = bomTable(bomFor(planState.manual)); };
    ['mW','mD','mH','mMain','mFloor','mExt','mDeck','mCeil','mKeel','mAcc','mColor','mDoor'].forEach(id => { const el = $('#' + id); if(el) el.onchange = live; });
    $('#mReload').onclick = () => { planState.manual = snapshotState(); planState.manual.surf = isExt() ? 'floor' : 'main'; renderPlanModal(); };
    $('#mApply').onclick = () => { const m = readManualForm(); applyPlanSnapshot(m, 'imm'); };
    const mv = $('#mVariants'); if(mv) mv.onclick = () => {
      const m = readManualForm(); savePlan('A', m, ROOMS[m.room].n + ' · 基础方案');
      makeVariants(); planState.tab = 'compare'; planState.toast = '已生成 A / B / C 三套对比方案'; renderPlanModal();
    };
  }
  // COMPARE
  const cv = $('#cVariants'); if(cv) cv.onclick = () => { makeVariants(); planState.toast = '已生成 A / B / C 三套对比方案'; renderPlanModal(); };
  const csc = $('#cSaveCurrent'); if(csc) csc.onclick = () => { savePlan('A', snapshotState(), R().n + ' · 当前方案'); planState.toast = '当前场景已存为 A'; renderPlanModal(); };
  mc.querySelectorAll('[data-apply]').forEach(b => b.onclick = () => { const pl = st.plans[b.dataset.apply]; if(pl) applyPlanSnapshot(pl.snap, 'imm'); });
  mc.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
    const pl = st.plans[b.dataset.edit]; if(!pl) return;
    planState.manual = JSON.parse(JSON.stringify(pl.snap));
    planState.tab = 'manual'; renderPlanModal();
  });
  mc.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { st.plans[b.dataset.del] = null; renderPlanModal(); });
}

/* ============================================================
   导出 / 事件绑定 / 启动
   ============================================================ */
function exportPlanImage(){
  const r = R(), rows = bomFor(snapshotState());
  renderer.render(scene, activeCam);
  const src = renderer.domElement;
  const W = 1600, H = 1080, imgH = 760;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f6f2e9'; g.fillRect(0, 0, W, H);
  // 顶部 3D 图（cover）
  const sr = src.width / src.height, dr = W / imgH;
  let sw = src.width, sh = src.height, sx = 0, sy = 0;
  if(sr > dr){ sw = src.height * dr; sx = (src.width - sw) / 2; }
  else { sh = src.width / dr; sy = (src.height - sh) / 2; }
  g.drawImage(src, sx, sy, sw, sh, 0, 0, W, imgH);
  // 顶部标题条
  const grd = g.createLinearGradient(0, 0, 0, 120);
  grd.addColorStop(0, 'rgba(20,18,15,.72)'); grd.addColorStop(1, 'rgba(20,18,15,0)');
  g.fillStyle = grd; g.fillRect(0, 0, W, 120);
  g.fillStyle = '#fff'; g.font = '700 34px "Songti SC", Georgia, serif'; g.fillText('境材 · 3D 方案参考图', 48, 62);
  g.font = '500 20px "PingFang SC", sans-serif'; g.fillStyle = 'rgba(255,255,255,.86)';
  g.fillText(`${r.n}  ·  ${fmt(r.w, 1)} × ${fmt(r.d, 1)} × ${fmt(r.h, 1)} m  ·  ${fmt(r.w * r.d)} m²`, 48, 96);
  // 底部信息
  const by = imgH + 34;
  g.fillStyle = '#232722'; g.font = '700 25px "PingFang SC", sans-serif';
  g.fillText(`${r.n} · 材料与构造清单`, 48, by);
  g.fillStyle = '#7b7e77'; g.font = '500 15px "PingFang SC", sans-serif';
  g.fillText('实时 WebGL 3D 生成 · 以下为展示用量，不含价格 · 实际以打样与技术资料为准', 48, by + 26);
  // 色卡
  const swatches = [st.colors.main, st.colors.ceil, st.colors.floor, st.colors.ext].filter(Boolean);
  swatches.forEach((hex, i) => {
    g.beginPath(); g.arc(1210 + i * 46, by - 8, 14, 0, 7); g.fillStyle = hex; g.fill();
    g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 1; g.stroke();
  });
  // 清单前三行 + 门洞/龙骨
  g.font = '500 16px "PingFang SC", sans-serif';
  let y = by + 62;
  const lines = rows.slice(0, 4).map(x => `${x.sys}  |  ${x.name}  ·  ${x.spec}  ·  ${x.qty ? x.qty + ' ' + x.unit : '按需'}`);
  lines.push(`门洞净宽 Ø ${fmt(st.door.w)} m  ·  门高 ${fmt(Math.min(st.door.h, r.h - .3))} m  ·  可装范围 ${fmt(.35)}–${fmt(r.w - .35)} m（${st.door.auto ? '自动安装位' : '手动定位'}）`);
  lines.forEach((ln, i) => {
    if(i % 2 === 0){ g.fillStyle = 'rgba(140,110,70,.07)'; g.fillRect(36, y - 23 + i * 35, W - 72, 34); }
    g.fillStyle = '#3f423c'; g.fillText(ln.slice(0, 92), 52, y + i * 35);
  });
  g.fillStyle = '#8b6a44'; g.font = '600 14px "PingFang SC", sans-serif';
  g.fillText('境材 3D 选材展厅 V4  ·  可自由环视 / 连续漫游 / 实时换材 / 方案对比', 48, H - 28);
  const a = document.createElement('a');
  a.download = `境材_${r.n}_方案参考图.png`; a.href = c.toDataURL('image/png'); a.click();
  toast('方案参考图已导出（含材料清单）');
}
function zoomBy(f){
  if(st.view === 'imm'){ persp.fov = clamp(persp.fov * f, 36, 74); persp.updateProjectionMatrix(); }
  else if(st.view === 'struct'){ orb.r = clamp(orb.r * f, .35, Math.hypot(R().w, R().d) * 16); }
  else if(st.view === 'top'){ st.topZoom = clamp(st.topZoom / f, .18, 9); resize(); }
}
function fitCurrent(){
  if(st.view === 'struct'){ setOrbitForRoom(); }
  else if(st.view === 'top'){ st.topZoom = 1; st.topPan.x = 0; st.topPan.z = 0; resize(); }
  else { resetFP(false); persp.fov = 54; persp.updateProjectionMatrix(); }
}
let toastT = null;
function toast(msg){
  const el = $('#warn'); if(!el) return;
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1900);
}

/* ---------- 绑定 ---------- */
$$('#viewSeg button').forEach(b => b.onclick = () => setView(b.dataset.v, true));
$$('#sysTabs button').forEach(b => b.onclick = () => {
  st.sys = b.dataset.s;
  $$('#sysTabs button').forEach(x => x.classList.toggle('on', x === b));
  renderCards(); $('#cards').scrollLeft = 0;
});
$('#cPrev').onclick = () => $('#cards').scrollBy({ left:-420, behavior:'smooth' });
$('#cNext').onclick = () => $('#cards').scrollBy({ left:420, behavior:'smooth' });
$('#roomBtn').onclick = renderRoomModal;
$('#prevRoom').onclick = () => setRoom((st.room - 1 + ROOMS.length) % ROOMS.length);
$('#nextRoom').onclick = () => setRoom((st.room + 1) % ROOMS.length);
$('#dimsBtn').onclick = openSpaceModal;
$('#doorBtn').onclick = openDoorModal;
$('#specBtn').onclick = openSpecModal;
$('#allColors').onclick = openColorModal;
$('#planBtn').onclick = () => openPlanModal('auto');
$('#surfSel').onchange = e => { st.surf = e.target.value; applySurfChange(); };
$('#exportBtn').onclick = exportPlanImage;
$('#lightBtn').onclick = () => {
  st.dim = !st.dim;
  renderer.toneMappingExposure = st.dim ? .74 : 1.03;
  $('#lightBtn').classList.toggle('on', st.dim);
  keyLighting();
  if(isExt()){
    sun.intensity = st.dim ? 1.45 : 2.9; hemi.intensity = st.dim ? .32 : .72;
  }
  toast(st.dim ? '原光模式：压低人工补光' : '已恢复展示补光');
};
$('#fsBtn').onclick = () => {
  if(!document.fullscreenElement) (document.documentElement.requestFullscreen && document.documentElement.requestFullscreen());
  else (document.exitFullscreen && document.exitFullscreen());
};
$('#annoBtn').onclick = () => {
  st.anno = !st.anno;
  $('#annoBtn').classList.toggle('on', st.anno);
  if(!st.anno){ annoSvg.innerHTML = ''; toast('已隐藏尺寸标注'); }
  else toast('已显示门洞尺寸与安装范围');
};
$('#annoBtn2').onclick = () => $('#annoBtn').click();
$('#layerBtn').onclick = e => { e.stopPropagation(); $('#layerPop').classList.toggle('show'); };
$('#layerBtnTop').onclick = e => { e.stopPropagation(); $('#layerPop').classList.toggle('show'); };
$('#layerPopX').onclick = () => $('#layerPop').classList.remove('show');
$('#layerPop').addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', () => $('#layerPop').classList.remove('show'));
$('#lyCeil').onchange = e => { st.layers.ceiling = e.target.checked; buildScene(); syncVisibility(); toast(st.layers.ceiling ? '已恢复天花板（室内第一眼可见）' : '已剖开天花，可查看上方龙骨'); };
$('#lyKeel').onchange = e => { st.layers.keel = e.target.checked; buildScene(); syncVisibility(); toast(e.target.checked ? '已显示吊顶龙骨（位于天花上方）' : '已隐藏吊顶龙骨'); };
$('#lyExp').onchange = e => { st.layers.explode = e.target.checked; buildScene(); syncVisibility(); toast(e.target.checked ? '分层展开：龙骨已抬升展示' : '已恢复真实施工关系'); };
$('#lyDuct').onchange = e => { st.layers.duct = e.target.checked; buildScene(); syncVisibility(); toast(e.target.checked ? '已显示吊顶内风暖管道' : '已隐藏风暖管道'); };
$('#cutCeilBtn').onclick = () => { $('#lyCeil').checked = !$('#lyCeil').checked; $('#lyCeil').onchange({ target:$('#lyCeil') }); };
$('#zoomIn').onclick = () => zoomBy(.86);
$('#zoomOut').onclick = () => zoomBy(1 / .86);
$('#fitView').onclick = fitCurrent;
$('#resetView').onclick = fitCurrent;
$('#saveView').onclick = () => {
  try{ localStorage.setItem('jingcai_view', JSON.stringify({ room:st.room, view:st.view, fp:{ x:fp.x, z:fp.z, yaw:fp.yaw, pitch:fp.pitch }, orb:{ ...orb }, top:{ zoom:st.topZoom, pan:st.topPan } })); }catch(_){ }
  toast('已保存当前视角');
};
$$('#camSeg button').forEach(b => b.onclick = () => {
  st.cam = b.dataset.c;
  $$('#camSeg button').forEach(x => x.classList.toggle('on', x === b));
  if(st.view !== 'imm') return;
  if(st.cam === 'left'){ fp.yawT = -.55; fp.pitchT = 0; persp.fov = 56; }
  else if(st.cam === 'right'){ fp.yawT = .55; fp.pitchT = 0; persp.fov = 56; }
  else if(st.cam === 'near'){ fp.yawT = 0; fp.pitchT = 0; persp.fov = 40; }
  else { fp.yawT = 0; fp.pitchT = 0; persp.fov = 54; }
  persp.updateProjectionMatrix();
});
const beforeBtn = $('#before');
let beforeYaw = 0;
const holdStart = e => { e.preventDefault(); beforeYaw = fp.yawT; fp.yawT = beforeYaw - .38; };
const holdEnd = () => { fp.yawT = beforeYaw; };
if(beforeBtn){
  beforeBtn.addEventListener('pointerdown', holdStart);
  beforeBtn.addEventListener('pointerup', holdEnd);
  beforeBtn.addEventListener('pointerleave', holdEnd);
  beforeBtn.addEventListener('pointercancel', holdEnd);
}
$('#tourBtn').onclick = () => {
  if(st.view !== 'walk') return;
  fp.tour = !fp.tour; fp.tourT = 0; fp.tourLook = 0; fp.target = null;
  $('#tourBtn').classList.toggle('on', fp.tour);
  $('#tourBtn span').textContent = fp.tour ? '暂停漫游' : '自动漫游';
  toast(fp.tour ? '自动漫游中：可随时拖动环视，WASD 接管' : '已暂停自动漫游');
};
$('#walkReset').onclick = () => { resetFP(true); toast('已回到入口'); };
$('#langBtn').onclick = () => {
  st.lang = st.lang === 'zh' ? 'en' : 'zh';
  const en = st.lang === 'en';
  $('#langBtn').textContent = en ? '中' : 'EN';
  const vt = en ? ['Preview', 'Walk', 'Structure', 'Top'] : ['沉浸预览', '3D 漫游', '结构模型', '俯视'];
  $$('#viewSeg button').forEach((b, i) => { b.lastChild.textContent = vt[i]; });
  const stabs = en ? ['All', 'Decorative', 'Acoustic', 'Ceiling', 'Outdoor', 'Floor', 'Felt'] : ['全部产品', '装饰系统', '声学系统', '吊装系统', '户外系统', '地面系统', '毛毡墙面'];
  $$('#sysTabs button').forEach((b, i) => { b.textContent = stabs[i]; });
  toast(en ? 'Key labels switched to English' : '已切回中文');
};
// 点击空白处收起图层浮层
window.addEventListener('resize', () => { resize(); });
if(window.ResizeObserver){ new ResizeObserver(() => resize()).observe($('#vp')); }

/* ---------- 启动 ---------- */
const clock = new THREE.Clock();
function loop(){
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), .05);
  updateCamera(dt);
  if(st.view === 'walk') drawMiniMap();
  activeCam.updateMatrixWorld();
  drawAnnotations();
  renderer.render(scene, activeCam);
}
setRoom(0);
setView(new URLSearchParams(location.search).get('view') || 'imm', true);
resize();
requestAnimationFrame(loop);

// 便于调试 / 截图验证
window.__JC = {
  st, ROOMS, P, THREE, renderer, scene,
  setRoom, setView, buildScene, openPlanModal, makeRecommendation, bomFor,
  snapshotState, applySnapshot, exportPlanImage,
  groups: { gRoom, gDecor, gCeil, gKeel, gDuct, gDoor, gExt }
};
const qp = new URLSearchParams(location.search);
if(qp.get('room')){ const i = +qp.get('room'); if(i >= 0 && i < ROOMS.length){ setRoom(i); setView(qp.get('view') || 'imm', true); } }
if(qp.get('panel') === 'plan'){
  if(qp.get('planDemo') === '1'){
    planState.draft.text = '酒店大堂，平面 16 × 12 m，层高 4.5 m，主墙木格栅吸音板，吊顶微孔铝吸音天花，地面大理石，门洞 2.0 m 自动安装。';
    planState.draft.area = 192;
    planState.last = makeRecommendation(planState.draft.text, planState.draft.area);
  }
  if(qp.get('variants') === '1'){ makeVariants(); planState.tab = 'compare'; planState.toast = '已生成 A / B / C 三套对比方案'; }
  openPlanModal(qp.get('tab') || 'auto');
}
if(qp.get('anno') === '0'){ $('#annoBtn').click(); }
if(qp.get('ceil') === '0'){ $('#lyCeil').checked = false; $('#lyCeil').onchange({ target:$('#lyCeil') }); }
if(qp.get('walk') === '1') setView('walk', true);
