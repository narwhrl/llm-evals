# 汐見漁港 · 验证记录

| 项目 | 记录 |
| --- | --- |
| 模型 | `gpt-6.3-astra:persistent` |
| Harness | Codex 桌面应用，Windows，PowerShell（`exec_command`） |
| 起始 main SHA | `a289b3311faa0c52b3f8c8b2c3152a1c3b134fbb` |
| 隔离目录 | `C:\Users\narwhrl\workspace\llm-runs\blizzard-fishing-port-diorama\gpt-6.3-astra-persistent` |
| 交付物 | `index.html`，665,496 字节，内联 Three.js r180、OrbitControls 和 MIT 许可 |

## 离线查看

用支持 WebGL 2 的浏览器直接打开 `index.html`。左键拖动旋转，右键拖动平移，滚轮朝指针位置缩放。全景下双击船舱、候船室或仓库可近看，按 `Home` 或双击空白背景回到全景。

## 验证方式

在隔离根目录执行 `git rev-parse --show-toplevel` 和 `git rev-parse HEAD`，结果与上表一致。初始工作树干净，HEAD 处于分离状态。

以下命令在隔离根目录执行。构建脚本、依赖、浏览器配置和截图均为 `solution/.work/` 下的临时文件，不随交付物提交。手工复查只需按照任务 README 断网打开 HTML。

```powershell
npm.cmd install --prefix tasks/blizzard-fishing-port-diorama/solution/.work --ignore-scripts --no-fund --no-audit --no-save --no-package-lock three@0.180.0 esbuild@0.25.11 playwright-core@1.56.1 pngjs@7.0.0
node tasks/blizzard-fishing-port-diorama/solution/.work/build.cjs
node tasks/blizzard-fishing-port-diorama/solution/.work/check.cjs orbit
node tasks/blizzard-fishing-port-diorama/solution/.work/check.cjs rooms
node tasks/blizzard-fishing-port-diorama/solution/.work/check.cjs zoom
node tasks/blizzard-fishing-port-diorama/solution/.work/check.cjs review
```

- 构建成功。源码检查确认两个内联脚本均能解析，场景用几何体、程序纹理和着色器生成，无外部模型、贴图、字体请求或调试调用。
- `orbit`、`rooms` 和 `zoom` 分别检查取景和交互、三类室内、连续滚轮缩放和窄窗口布局。早期检查发现前角裁切、雪片方向错误和连续放大穿过水面。修正后重查全景和斜雪，并在相同位置连续滚动 7 次，镜头仍停留在水面上方，可见 07 号浮标。
- `review` 用 Playwright 启动有窗口的 Google Chrome 158.0.8127.108，使用新建的独立配置、`offline: true`、1440 × 900 视口和 1 倍像素比。只放行本地 HTML 自身的 `file://` 请求。浏览器前置后逐帧采样并截取画面，随后用鼠标事件检查交互，补充指定视角截图。运行环境为 Intel Arc 140T、ANGLE Direct3D 11、WebGL 2。
- 最终验证退出码为 0，无外部请求或资源加载失败，无页面异常、控制台错误、WebGL 错误或上下文丢失。未启动服务器。浏览器已关闭。

<details>
<summary>可在隔离根目录复查的源码检查命令</summary>

```powershell
node -e "const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync('tasks/blizzard-fishing-port-diorama/solution/index.html','utf8'),parts=Array.from(s.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);assert.equal(parts.length,2);parts.forEach(p=>new Function(p));assert.doesNotMatch(s,/<(?:script|img|audio|video|link|iframe|source)\s+[^>]*(?:src|href)=|@import\s+|url\(\s*https?:/i);assert.doesNotMatch(parts[1],/\b(?:fetch|import|loadAsync|TextureLoader|GLTFLoader|XMLHttpRequest)\b/);for(const item of ['WebGLRenderer','OrbitControls','BufferGeometry','CanvasTexture','InstancedBufferGeometry','本日の競りは中止','全便欠航','大雪警報・出航禁止','注意落水'])assert.ok(parts[1].includes(item),item);console.log('PASS',Buffer.byteLength(s),'bytes',parts.length,'inline scripts')"
```

输出为 `PASS 665496 bytes 2 inline scripts`。

</details>

## 画面和交互

- 全景完整显示正方形底座、L 形码头、三艘系泊船、民居、防波堤和灯塔。无人物或可见 UI。拖动、平移、滚轮、双击聚焦、`Home` 复位均通过。
- 俯视、背面及两个外露侧面可见砌块、潮位线、铁梯、淹水台阶和薄冰。水体剖面可见海床、轮胎、锚链、海草和鱼。岸上能辨认反折的透明伞、倒扣舢板及「大雪警報・出航禁止」告示。
- 三艘船都可透过前窗看到船舵、雷达、鱼探仪和雨衣。另查侧窗、舱门圆窗及雨刮。仓库半开卷帘门内能看到鱼箱、雨靴、磅秤、散冰和「本日の競りは中止」。候船室雾窗后可见两只乐器硬箱、围巾、手套、脚印、水壶和「全便欠航」，玻璃上的笑脸与雪花可辨。

## 前台观察

页面自启动后第 1.890 至 100.904 秒保持可见且有焦点，共 99.014 秒，采样 7419 帧。通过场景闪光强度和绘制时相机矩阵的垂直偏移测量起点，并用截图检查冷蓝白闪光与恢复。相邻闪电间隔为 24.8、21.7、27.3 秒。

| 次序 | 闪电（秒） | 轻颤（秒） | 延迟（秒） |
| --- | ---: | ---: | ---: |
| 1 | 22.404 | 23.862 | 1.458 |
| 2 | 47.202 | 48.661 | 1.459 |
| 3 | 68.903 | 70.355 | 1.452 |
| 4 | 96.223 | 97.674 | 1.451 |

- 连续画面可见斜雪和雪幕、云层推移、碎冰与浪花、灯光倒影破碎重组、船身颠簸、缆绳松紧、雨刮、风向袋和灯塔扫光。海鸥有 4 次试飞，截图可见逆风扑翼和返回屋檐。
- 四类偶发事件均有观察记录。约 17 秒见候船室前的雪旋风，约 31 秒见翻伞挪动并抖雪，约 51 秒测到灯光亮度骤降，约 64 秒见檐口大块落雪。灯柱与贩卖机共用的闪烁信号触发 5 组，伞位移触发 5 组。其中灯箱明暗也通过多轮截图比对。未分别计数各灯檐落雪和轮胎撞岸。

## 限制与异常

- 水流、碰撞、融冻与积雪使用程序动画近似。实际帧率受设备和分辨率影响，日文标牌依赖系统字形。只在上述 Windows Chrome 环境实测，未验证其他浏览器或真机触控。
- 默认沙箱曾拒绝创建目录，Git 也曾报告 `fatal: this operation must be run in a work tree`。在同一隔离目录获准重试后成功。隔离目录内没有 `gitx/SKILL.md`，依照只访问该目录的限制未读取外部技能。
- 无待处理的验证失败，无需人工介入。
