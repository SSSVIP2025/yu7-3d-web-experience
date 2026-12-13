# 交子竞速 V2

[![License: MIT](https://img.shields.io/badge/Code-MIT-blue.svg)](LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-r180-black)](https://threejs.org/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[English](README_EN.md) · [贡献指南](CONTRIBUTING.md) · [素材与许可](CREDITS.md) · [更新日志](CHANGELOG.md) · [V2 交接](HANDOFF.md)

![交子竞速 V2 光影展厅与城市竞速](docs/images/v2-homepage.jpg)

从实时 3D 展厅选择小米 YU7 GT、法拉利 Purosangue 或尚界 Z7 Ultra，驶入成都金融城城市环线。V2 加入五种天气、四种声浪、数字孪生共驾及带双手转向的驾驶席。

![三款车型在交子大道雨夜起点的实时游戏入场画面](docs/images/three-car-entry.jpg)

## 在线试玩 V2

- [进入 YU7 光影展厅](https://sssvip2025.github.io/yu7-3d-web-experience/)
- [直接游玩交子夜行](https://sssvip2025.github.io/yu7-3d-web-experience/drift.html)

无需安装 Node.js、注册账号或下载客户端。首次打开需加载约 30–40 MiB 模型与纹理，加载速度取决于网络和设备；请使用支持 WebGL 2 的现代浏览器并开启硬件加速。GitHub Pages 构建会在云端取得运行所需模型并发布静态站点，第三方素材许可边界不变。

> 非官方爱好者项目，与小米汽车无隶属或背书关系。街景为公开资料与用户参考图驱动的程序化艺术重建，不是测绘地图。

## 功能

### 光影展厅

- **开场展示**：滚动揭开贴合车身的流体车罩，镜头逐步切换细节与整车。
- **车漆选择**：五种金属清漆；切换车漆时保留玻璃、灯组、轮胎与内饰材质。
- **结构展示**：零件有序展开，一键平滑还原，支持 360° 旋转和缩放。
- **发布氛围**：实时光照、车漆高光、地面反射、Bloom 与简洁章节界面。

### 交子竞速

- 交子大道、益州大道、锦城大道、成汉南路组成闭合城市环线。
- 油门、转向与手刹共同形成可维持侧滑，松开输入后逐渐恢复抓地。
- 三辆对手车、三圈比赛、漂移积分、近失误、尾流与氮气。
- 实时行人、骑行者、社会车辆、高杆照明与地标建筑艺术重建。
- 三种视角、碰撞反馈、轮胎烟雾与胎痕、可静音 Web Audio 音效。
- 键盘和移动端触控操作；无需账号、后端或大型客户端。

## 快速开始

环境要求：支持 WebGL 2 的现代浏览器，以及 Node.js `^20.19.0` 或 `>=22.12.0`。

```bash
git clone https://github.com/SSSVIP2025/yu7-3d-web-experience.git
cd yu7-3d-web-experience
npm ci
npm run setup
npm run dev
```

打开终端显示的本地地址。展厅为 `/`，游戏为 `/drift.html`。

`npm run setup` 会从原始发布地址下载第三方 GLB，并生成游戏轻量化版本。模型不直接提交进本仓库，原因见[素材与许可](#素材与许可)。下载地址已固定到上游提交或版本标签，脚本会校验 GLB 文件头，已存在的文件不会重复下载。

### 生产构建

```bash
npm run build
npm run preview
```

将 `dist/` 部署到静态网站服务器即可。运行时没有 API 或数据库依赖；模型、动画和纹理必须与页面一起部署。首次打开需要加载约 30–40 MiB 模型与纹理，建议使用 HTTP 缓存、Brotli/Gzip 和 CDN。

## 操作

| 按键 | 功能 |
| --- | --- |
| `W` / `↑` | 油门 |
| `S` / `↓` | 制动 / 倒车 |
| `A D` / `← →` | 转向 |
| `Space` | 手刹漂移 |
| `Shift` | 氮气加速 |
| `C` | 切换追随、驾驶席、漂移视角 |
| `Q / E` | 驾驶席按住左右侧看 |
| `G / H` | 共驾 / 自动油门 |
| `R` | 车辆重置 |
| `Esc` | 暂停 / 继续 |
| `M` | 静音 / 恢复 |

## 项目结构

```text
.
├── index.html                  # 展厅页面与响应式界面
├── src/
│   ├── scene.js                # 展厅章节、镜头、光照与交互
│   ├── cover.js                # 贴合车罩与揭幕动画
│   ├── real-car.js             # 车辆适配、材质、车轮与结构展开
│   └── game/                   # 城市、物理、对手、交通、音效与 HUD
├── scripts/
│   ├── fetch-assets.mjs        # 下载缺失的第三方原始模型
│   ├── optimize-models.mjs     # 生成游戏轻量化 GLB
│   └── build-drift.mjs         # 生成游戏 HTML 和内嵌脚本
├── public/
│   ├── textures/               # PBR 材质与原创幕墙贴图
│   ├── audio/                  # CC0 声浪采样
│   ├── models/                 # 本地下载车辆，不入库
│   └── animations/             # 本地下载人物，不入库
├── docs/images/                # README 预览图
└── .github/                    # CI、Issue 与 PR 模板
```

## 技术说明

- Three.js / WebGL 2 / Vite，原生 JavaScript 模块。
- 固定时间步驾驶模拟、连续路径投影、抓地与侧滑状态恢复。
- gltf-transform 与 Meshopt 离线简化；展厅仍使用原始高精度车模。
- 社会车辆和对手车使用 InstancedMesh；静态街景按材质和空间分区合批。
- 页面隐藏时暂停模拟，反射与阴影按需更新，移动端限制像素比。
- 1080×1920、Intel 核显的同机基线测试约从 30.9 FPS 提升到 38.7 FPS；实际表现取决于设备与浏览器，不构成绩效承诺。

## 参与共创

欢迎 Issue、功能建议、美术与模型改进、驾驶手感调优、性能分析和 Pull Request。新手可以从带有 `good first issue` 或 `help wanted` 标签的问题开始。

提交前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 和 [行为准则](CODE_OF_CONDUCT.md)。公开仓库的 Fork / PR 不需要维护者预先授予写权限；持续贡献者可由维护者邀请成为 Collaborator。

## 素材与许可

- **原创源代码：MIT**，见 [LICENSE](LICENSE)。
- **第三方资产：原许可不变**，MIT 不会覆盖车辆、人物、商标或其他外部资源，见 [CREDITS.md](CREDITS.md)。
- 车辆与人物原始 GLB 由安装脚本从上游获取，不随本仓库再分发。车辆上游将相关资源标为需要核实授权；在取得明确授权前，请按**个人、非商业体验**使用完整项目。
- PBR 路面与立面纹理来自 Poly Haven / ambientCG，许可为 CC0。
- 本项目不包含介绍视频及其背景音乐，不重新授权任何第三方音乐。

## 致谢

感谢 Three.js、上游车型展示项目、Mixamo 示例资源、Poly Haven、ambientCG，以及所有提交代码、建议和测试结果的贡献者。完整来源见 [CREDITS.md](CREDITS.md)。
