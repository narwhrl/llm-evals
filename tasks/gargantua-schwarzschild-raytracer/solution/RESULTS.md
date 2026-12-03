# RESULTS — GARGANTUA Schwarzschild Black Hole Raytracer

## 运行记录

| 项目 | 值 |
| --- | --- |
| 完整模型标识 | `minimax-m4:max` |
| 实际运行客户端 | **omp**（omp CLI 编码代理运行时；工具集 `read`/`bash`/`edit`/`write`/`eval`/`todo` 等）。视觉验收使用该运行时的 `eval` → `browser`（受管 Chromium 窗口）。操作者提到的 `/ego-browser` 技能在本环境中不存在，因此未使用；若必须以 ego-browser 会话复验，请告知，我会重跑视觉验收。 |
| 起始 `main` commit SHA | `77634cacab5cb5e5f725e861d1c53052a16f0b9a` |
| 隔离 run 根目录 | `C:/Users/narwhrl/workspace/llm-runs/gargantua-schwarzschild-raytracer/minimax-m4`（`git rev-parse --show-toplevel` 与 `git rev-parse HEAD` 均已核对，基线相符） |
| Node / npm | v24.21.0 / 11.19.0 |
| 浏览器 | Chromium（omp 受管窗口），WebGL2，`ANGLE (Intel, Intel(R) Arc(TM) 140T GPU (48GB) … Direct3D11)`，半浮点渲染目标可用，`WEBGL_lose_context` 可用 |

## 实际执行的命令与结果

全部在隔离 run 内、`tasks/gargantua-schwarzschild-raytracer/solution/` 目录下执行。

| 命令 | 退出结果 | 观察输出 |
| --- | --- | --- |
| `npm install` | 0 | `added 21 packages in 35s` |
| `npm run vendor:three` | 0 | 拷贝 `three.module.js` / `three.core.js` / `OrbitControls.js` / `LICENSE`，打印各自 sha256，并重写 `vendor/README.md` |
| `npx vite build`（多次迭代，最终一次在 `npm ci` 之后） | 0 | `dist/index.html 0.99 kB`、`dist/assets/index-BB2gP9oS.css 4.96 kB`、`dist/assets/index-Bzs2izfr.js 817.31 kB (gzip 222.31 kB)`，`built in 234ms` |
| `npx vite build --base /gargantua/ --outDir dist-base` | 0 | 产物 `dist-base/`，`index.html` 引用 `/gargantua/assets/…`（默认构建引用 `./assets/…`） |
| `npm run preview` | 0（ready） | 静态预览 `dist/`，`http://127.0.0.1:4173/` |
| `npx vite preview --outDir dist-base --base /gargantua/ --host 127.0.0.1 --port 4174 --strictPort --bypass-lock` | 0（ready） | 子路径预览 `http://127.0.0.1:4174/gargantua/`（Vite 8 对同一项目只允许一个 preview 进程，需 `--bypass-lock`） |
| `npm run dev -- --bypass-lock` | 0（ready） | 开发服务器 `http://127.0.0.1:5173/` |
| `npm ci` | 0 | `added 21 packages in 4s`（锁文件与 `package.json` 一致） |
| 收尾：`pkill -f vite` | — | 4173 / 4174 / 5173 三个端口 `fetch` 均失败，确认无残留服务器 |

## 浏览器验收结果（全部为实际观察值）

### 桌面 1440×900，DPR 1，基础 URL

- 首次渲染后 `document.documentElement.dataset.gargantuaReady === "true"`、`window.__GARGANTUA__.ready === true`；
  High 档内部分辨率 `1224×765`，**59 FPS**。画面为完整黑洞：深黑视界、细亮光子环、近侧盘带、
  远侧盘面被透镜抬升成的拱形、盘面下方的二次像弧、透镜星空与银河带。
- 四个视角预设（`Shift+1`–`Shift+4` 与 HUD 按钮）：状态与画面均变化，实测相机参数
  Gargantua `d=28 az=0 pitch=3 fov=42`、Edge-On `d=30 az=35 pitch=0.8 fov=38`、
  Polar Crown `d=34 az=0 pitch=78 fov=40`、Photon Ring `d=7.5 az=-20 pitch=14 fov=62`。
- OrbitControls：鼠标拖拽后 `az 0→-30.8`、`pitch 3→16.2`，`manualCamera=true`、镜头循环自动暂停；
  滚轮后 `distance 28→23.28`。`Space` 恢复循环且方位角持续推进。`H` 使 HUD 卸载（`.hud` 计数 0）再恢复；
  `Q` 切到 Cinematic；`R` 回到预设 0（`az≈0 pitch≈3 d≈28`）。
- 参数控件：面板内共 **23 个** range 控件（任务要求 ≥21），逐个通过 DOM 事件驱动后状态值与显示值同步更新；
  画面随参数改变（例：`盘温度 8000 K` 时盘面由琥珀色变为白蓝色，已截图确认）。
- 持久化：`localStorage['gargantua:state']` 为 `{"v":1,…}`，含质量档、全部参数、HUD 页签、手动相机标记；
  改参数后重载，状态完整恢复；`R` 后回到默认值。
- 调试视图 `0`–`9` 全部截图检查：十个视图彼此可区分且与 HUD 说明一致（步数热图、视界掩码、
  盘面穿越阶次红/绿/蓝、盘面交点半径+方位角、g 因子蓝移/红移、逃逸方向经纬棋盘、仅星空银河、
  HDR log2 伪彩、Bloom 缓冲）。
- 质量档实测：Standard `893×558 / 96 步`、High `1224×765 / 168 步`、Cinematic `1440×900 / 264 步`，
  三档均 59 FPS，事件视界、光子环与透镜盘面结构保持可读。
- 控制台错误：**0**。网络请求：33 个，全部指向 `127.0.0.1:4173`，**0 个外部请求**。

### 截图自动化契约

- `?capture=1&quality=high&preset=0&debug=0&time=12.5&hud=0`：`ready=true`，HUD 元素数 0，
  `time` 固定为 `12.5`（1.2 s 后仍为 12.5），镜头循环暂停；间隔 1.2 s 的两次整屏截图
  sha256 完全一致（`d23669867b0c7c57…`），即冻结后画面确定。
- `preset=1/2/3` 在 capture 下同样就绪并应用。
- 非法参数 `?capture=1&quality=ultra&preset=9&debug=42&hud=2&time=-5`：回退为
  `quality=high preset=0 debug=0 hud=可见 time=0`，`ready=true`，**无异常、无黑屏**。
- `window.__GARGANTUA__`：合法输入返回 `{ok:true,state}`；`setQuality('ultra')`、`setPreset(7)`、
  `setDebug(11)`、`setTime(-1)`、`setTime(NaN)` 均返回 `{ok:false,error,state}` 且不抛异常；
  `getState()` 返回冻结对象；`ready` 为只读 getter。
- `--base /gargantua/` 产物在 `/gargantua/` 子路径下预览：`ready=true`，0 错误。
- 氛围音：`M` → `audio=true`，再按 `M` → `audio=false`，0 错误（未出现自动播放错误）。

### 移动端 390×844，deviceScaleFactor 2，触摸

- 画布缓冲 `585×1266`（DPR 被 High 档上限 1.5 截断），内部分辨率 `497×1076`，59 FPS（一次采样 49）；
  HUD 默认收起为底部条，展开后为 390×543 的底部抽屉。
- 触摸拖拽（CDP touch 事件）后 `az 7.63→-18.09`、`pitch 3.95→22.72`，`manualCamera=true`、循环暂停。
- 三档质量在移动端实测：Standard `302×654 / 96 步`、High `497×1076 / 168 步`、
  Cinematic `780×1688 / 264 步`，均无错误。
- 竖屏下启用视场自适应（垂直 FOV 按 `1/aspect` 放大）后吸积盘基本完整入画。

### WebGL 上下文丢失与恢复

- `WEBGL_lose_context.loseContext()` 后：`getState().contextLost === true`，页面显示
  「WebGL 上下文已丢失」提示，`gl.isContextLost() === true`，模拟时间冻结（`11.827` 持续 0.8 s 不变），渲染暂停。
- `restoreContext()` 后：提示消失、`contextLost === false`、`gl.isContextLost() === false`，
  渲染恢复（时间 `13.306 → 14.225`），`ready` 与 `dataset.gargantuaReady` 保持为真，
  丢失前设置的 `盘温度 8000 K` 等状态完整保留，画面与丢失前一致；**0 控制台错误**，未刷新页面。

### 开发服务器

`npm run dev` 下同样 `ready=true`、59 FPS、0 错误 / 0 警告。

## 已知限制

- 竖屏下垂直视场角会被放大以保持水平覆盖，此时 FOV 滑块不是字面垂直视场角（横屏为恒等）。
- 盘面亮度为 $(T_{\text{obs}}/T_{\text{peak}})^2$ 的风格化压缩（完整热光度为 $g^4$）；湍流为程序化噪声
  而非磁流体模拟；盘面按薄板 + 高斯垂直分布处理，阶次统计的是进入盘板的次数。
- 无时间性抗锯齿；Standard 档 62% 内部分辨率放大后偏软。
- 默认步数预算下可分辨到三次像；四次及以上高阶像仅在更薄盘 / 更高档位出现。
- 动态分辨率只降不升，且在 `capture=1` 下关闭。
- `R` 重置不改变 HUD 的显隐 / 折叠 / 页签状态。
- 氛围音仅验证了切换与无报错，未在真实声卡上做听感验证。
- 只在 Chromium（omp 受管窗口，真实 GPU）上验证；未测 Firefox / Safari，未用真实手机设备
  （移动端为 CDP 视口 + 触摸事件模拟）。
- 验收用的浏览器是 omp 运行时共享的受管 Chromium 窗口，不是全新独立 profile。

## 需要人工介入的事项

1. **确认运行客户端名称**：RESULTS 中记录为 `omp`；若评测要求填写其他客户端名（如 Codex CLI / Claude Code），
   请告知后修正。
2. **视觉验收工具**：操作者指定的 `/ego-browser` 在本环境不可用，已改用 omp 的 `eval` 浏览器完成全部
   浏览器验收；如需在 ego-browser 会话中复验，请提供该技能或确认本次替代可接受。
3. **审美判断**：默认配色（盘温 3600 K、发射强度 1.2、Bloom 0.6/0.85、曝光 1.0）为本人调校结果，
   目标是贴近《星际穿越》卡冈图雅的暖金色盘面；如需更亮/更冷或更对称（更低 `轨道速度倍率`），
   可直接在 HUD「参数」页调整并会持久化。
4. **音频听感**：如需交付氛围音的听感结论，需在有声卡的环境人工确认。

## 复现方式

```bash
cd tasks/gargantua-schwarzschild-raytracer/solution
npm install
npm run build
npm run preview            # http://127.0.0.1:4173/
# 截图契约： http://127.0.0.1:4173/?capture=1&quality=high&preset=0&debug=0&time=12.5&hud=0
```
