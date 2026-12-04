# GARGANTUA — Schwarzschild Black Hole Raytracer

全屏交互式黑洞渲染器：每像素在 **本地 Three.js 驱动的全屏 Fragment Shader** 中数值积分
Schwarzschild 度规的零测地线，画面中的事件视界、光子环、吸积盘（含二次/高阶像）、被透镜
映射的星空与银河全部来自这条积分路径——没有黑洞网格、盘面网格、贴图、Cubemap 或预渲染帧。

- React 19 + Vite 8 + ES Modules，无后端、无密钥、无运行时网络请求。
- 运行时只导入 `vendor/three/` 中的 Three.js ESM 构建（`three@0.187.0`，MIT），来源与校验和见
  [`vendor/README.md`](vendor/README.md)。
- HDR 色彩工作流：半浮点渲染目标 → 阈值 Bloom 链 → ACES 色调映射 → 暗角 / 胶片颗粒 / 轻微色散。

## 命令

需要 Node.js ≥ 20（本项目在 Node 24.21 / npm 11.19 上验证）。在 `solution/` 目录内执行：

```bash
# 1. 安装依赖（版本锁定在 package-lock.json）
npm install

# 2. 开发启动（HMR），http://127.0.0.1:5173/
npm run dev

# 3. 生产构建，产物写入 dist/
npm run build

# 4. 静态预览 dist/，http://127.0.0.1:4173/
npm run preview
```

`--base` 与 `--outDir` 均可由命令行覆盖（已实测）：

```bash
# 构建到子路径部署用的绝对资源前缀
npx vite build --base /gargantua/ --outDir dist-base

# 以同样的子路径预览该产物，http://127.0.0.1:4174/gargantua/
npx vite preview --outDir dist-base --base /gargantua/ --host 127.0.0.1 --port 4174 --strictPort
```

默认构建使用相对资源前缀（`base: './'`），因此 `dist/` 可以直接放在任意静态目录、任意子路径下
离线运行；`dist/` 内不引用 CDN、远程字体、远程贴图或任何 API。

```bash
# 重新从 node_modules 拷贝 vendor 的 Three.js 文件并刷新 vendor/README.md（仅升级 three 时需要）
npm run vendor:three
```

## 物理与渲染

| 项目 | 实现 |
| --- | --- |
| 单位 | $r_s = 2GM/c^2 = 1$（视界 $r=1$，光子球 $r=1.5$，ISCO $r=3$） |
| 坐标 | Schwarzschild $(t,r,\theta,\varphi)$；空间轨道用平直三维嵌入 $\mathbf{x}=r\hat{\mathbf n}$ 承载 |
| 状态 | `pos` $=\mathbf{x}(\lambda)$，`vel` $=d\mathbf{x}/d\lambda$；守恒角动量 $L=|\mathbf{x}\times\mathbf{v}|$ |
| 运动方程 | $\ddot{\mathbf{x}} = -\tfrac32 r_s L^2 \mathbf{x}/r^5$（由零条件 $(\dot r)^2=E^2-(1-r_s/r)L^2/r^2$ 与 $r^2\dot\varphi=L$ 推出，对零测地线精确） |
| 积分 | 经典 RK4，自适应步长 $h=\eta\,r$，在视界/光子球附近收紧（$h\le 6\eta(r-1)$） |
| 终止 | $r\le r_s$ → 被视界捕获（无发光）；$r>r_{\text{esc}}$ 且向外 → 逃逸并采样背景；步数耗尽 → 未判定（调试视图 2 标记）；盘面不透明度饱和 → 提前结束 |
| 相机 | OrbitControls 的相机位置/朝向/FOV 作为观察射线输入；相机按静态观测者局域正交标架把单位方向换算成坐标速度 $\mathbf{v}=\sqrt{1-r_s/r_0}\,d_r\hat{\mathbf r}+\mathbf{d}_\perp$ |
| 背景 | 逃逸方向加弱场尾项修正 $\alpha=(r_s/b)(1-\cos\psi)$ 得到渐近方向，再查程序化天空（两层哈希星点 + fbm 银河带/尘埃带） |
| 吸积盘 | 厚度为 $2H$ 的盘板（$|y|\le 2.5H$）：每步用**线段的 y 区间**判断是否与板相交（端点都在板外、整步跨过薄板的情况也不会漏），裁剪出弦后按 `diskSamples` 拆成子弦，垂直方向的高斯轮廓 $\exp(-(y/H)^2)$ 用 erf 沿子弦**解析积分**得到柱密度（与积分步长的相位无关，不会出现条带），再沿路径顺序做辐射转移（源函数 + 光学厚度 + 透过率），因此同一条光线会依次叠加一次像、二次像、三次像 |
| 盘面发射 | Shakura–Sunyaev 温度轮廓（峰值归一到 `diskTemp`）；频率比 $g=\sqrt{1-r_s/r_{\text{em}}}\big/\big[\sqrt{1-r_s/r_{\text{obs}}}\,\gamma(1-v\cos\theta)\big]$（引力红移 × 相对论多普勒，$v$ 为圆轨道测地线速度）；观测色温 $T_{\text{obs}}=gT$，亮度 $\propto (T_{\text{obs}}/T_{\text{peak}})^2$；黑体色用 Tanner Helland 拟合 |
| 湍流 | 对数螺线坐标下的 fbm，Keplerian 差动旋转 + 双相位交叉淡入（不会无限缠绕），随 `uTime` 演化。角速度 $\Omega=\sqrt{M/r^3}\times$ `盘面转速` $\times 8$：几何单位下内缘绕一圈要约 46 个时间单位，按 60 fps 播放几乎看不出转动，所以盘面时钟相对光线积分时钟做了 8 倍压缩（`ROT_SCALE`）。图案转向与多普勒增亮一侧一致（逼近观测者的一侧更亮），旋臂为拖曳臂（外侧滞后），剪切持续把旋臂卷紧 |

源码位置：`src/shaders/raytrace.js`（测地线积分、盘面、天空、10 个诊断视图）、
`src/shaders/post.js`（Bloom 降采样/升采样、ACES、暗角、颗粒、色散）、`src/engine.js`（渲染管线、
相机、质量档、上下文恢复、自动化接口）。

## 交互与快捷键

| 输入 | 作用 |
| --- | --- |
| 拖拽 / 滚轮 / 双指 | OrbitControls 环绕与缩放（立即接管相机并暂停镜头循环） |
| `Shift+1` – `Shift+4` | 四个视角预设：Gargantua / Edge-On / Polar Crown / Photon Ring |
| `Space` | 播放 / 暂停电影镜头循环（手动控制后不会自动恢复） |
| `0` – `9` | 调试视图（`0` = 最终合成） |
| `H` | 显示 / 隐藏 HUD（面板右上角按钮只折叠面板内容，徽标行始终可见） |
| `R` | 重置全部参数、视角、质量档与调试视图（不改变 HUD 折叠状态） |
| `Q` | 质量档 Standard → High → Cinematic |
| `M` | 开关程序化氛围音（Web Audio 振荡器 + 噪声，默认关闭，仅在用户手势内创建） |

## 参数控件（23 项，均实际生效）

相机与时间：视场角 FOV、相机距离、相机方位角、相机俯仰角、时间倍率
吸积盘：盘内半径、盘外半径、盘半厚度、盘温度、盘发射强度、盘光学厚度、轨道速度倍率、湍流幅度、盘面转速
背景星空：恒星密度、恒星亮度、银河亮度
后处理：Bloom 强度、Bloom 阈值、曝光度、暗角强度、胶片颗粒强度、色散强度

相机类参数与 OrbitControls 双向同步（拖拽时滑块实时跟随）。所有可配置状态（参数、质量档、视角预设、
手动相机标记、调试视图、HUD 显隐/折叠/页签）以 `{ v: 1, state }` 版本化写入
`localStorage['gargantua:state']`；写入做 200 ms 去抖，并在 `pagehide` / 页面隐藏时立即落盘。
版本号不符或 JSON 损坏时回退到默认值。

## 质量档

| 档位 | 内部分辨率比例 | DPR 上限 | 测地线步数 | 步长系数 | 盘面采样/弦 | 湍流倍频 | Bloom 级数 / 抽头 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | 62% | 1.25 | 96 | 0.11 | 1 | 3 | 4 / 4 |
| High | 85% | 1.5 | 168 | 0.075 | 2 | 4 | 5 / 9 |
| Cinematic | 100% | 2.0 | 264 | 0.052 | 4 | 5 | 6 / 13 |

帧时间超过 45 ms 连续 24 帧时，内部分辨率会单向下调（最低 45%）作为弱设备的安全网，不会自动回升；
`capture=1` 下该机制关闭以保证截图确定性。

## 调试视图

`0` 最终合成 · `1` 测地线步数 · `2` 视界掩码（白=捕获 / 灰=最近点 / 蓝=未判定）· `3` 盘面穿越阶次
（红 1 / 绿 2 / 蓝 3 / 白 ≥4）· `4` 盘面交点（半径 + 方位角）· `5` 红移 / 多普勒 g 因子 ·
`6` 背景透镜坐标（逃逸方向经纬棋盘）· `7` 星空 / 银河 · `8` 后处理前 HDR（log2 亮度伪彩）·
`9` Bloom 缓冲。HUD 徽标与「调试」页签同时给出编号与说明。

## 自动化契约

同源 URL 参数（非法值一律安全回退到默认值，不会抛异常或黑屏）：

```text
?capture=1&quality=high&preset=0&debug=0&time=12.5&hud=0
```

- `capture=1`：关闭镜头循环与非确定性推进，用 `time`（有限非负秒，缺省 0）冻结模拟时间，关闭音频，
  并停止写入 `localStorage`。同时**忽略已持久化的状态**，只渲染默认值 + URL 覆盖，
  这样同一 URL 在任何机器、任何 profile 上都得到同一张图。
- `quality` ∈ {`standard`,`high`,`cinematic`}；`preset` ∈ 0–3；`debug` ∈ 0–9；`hud` ∈ {0,1}。
- shader 编译完成、首次渲染完成且 URL 状态生效后设置
  `document.documentElement.dataset.gargantuaReady = "true"`，并暴露 `window.__GARGANTUA__`：
  `ready`（只读 getter）、`getState()`（冻结快照）、`setQuality(level)`、`setPreset(index)`、
  `setDebug(index)`、`setTime(seconds)`。四个 setter 校验输入：合法返回 `{ ok: true, state }`，
  非法返回 `{ ok: false, error, state }`，不抛未处理异常。另有只读的 `contextLost` 与
  `getRendererInfo()` 便于诊断。

## 已知限制

- 竖屏（aspect < 1）下为了不裁掉吸积盘，垂直视场角会按 `1/aspect` 放大，此时 FOV 滑块不是字面上的
  垂直视场角；横屏与方形窗口下为恒等变换。
- 盘面亮度采用 $(T_{\text{obs}}/T_{\text{peak}})^2$ 的风格化压缩（完整热光度为 $g^4$），以免冲白；
  多普勒不对称仍由真实 $g$ 因子驱动。
- 湍流是程序化噪声（对数螺线 fbm + 差动旋转），不是磁流体模拟；盘面按等密度薄板 + 高斯垂直分布处理，
  垂直方向解析积分、径向与角向按 `diskSamples` 离散；阶次统计的是进入盘板的次数。
- 没有时间性抗锯齿；Standard 档内部分辨率为 62%，双线性放大后偏软。
- 星空为两层哈希网格星点，流量归一化是近似的；极靠近光子环处星点会被透镜拉成弧。
- 默认步数预算下可分辨到三次像；四次及以上的高阶像只在更薄的盘 / 更高档位下出现。
- 氛围音只验证了切换与无报错，没有在真实声卡上做过听感验证。
