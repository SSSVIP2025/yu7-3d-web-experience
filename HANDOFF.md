# 《交子竞速》V2.0.0 交接说明

定稿日期为 2026-12-13。V2 接手基线为本地 Git 标签 `v2.0.0`。工作区的 `app/` 是源码仓库，`预览/` 存放本地模型与演示，`video-project/` 是独立的视频工程。

## 启动与验证

在 `app/` 执行以下命令。使用 Node.js 22.12+ 或 20.19.x，以及支持 WebGL 2 的 Chrome。

```powershell
npm ci
npm run setup
npm run dev -- --port 5198 --strictPort
```

打开 [展厅](http://localhost:5198/) 或 [交子竞速](http://localhost:5198/drift.html)。`setup` 需要网络，从固定上游版本取车辆及动画 GLB，然后生成游戏版本。本机素材齐全时可直接运行 `dev`。如 5198 已有本项目在运行，复用该实例。

```powershell
npm run build
npm run test:driving
git diff --check
```

浏览器回归要求已安装 Chrome，且本地服务保持运行。需要测试其他环境时可设置 `GAME_URL` 为完整的 `drift.html` 地址。测试覆盖三种实录声浪的加载与切换、侧看回正、氮气音效、手动接管、暂停、倒车越线、超时以及三款车在五种天气中的三圈自动驾驶。人工验收时还应查看展厅选车、驾驶席转向、左右镜画面及触屏布局。

## V2 内容

- 三款车可从展厅或起始页进入比赛。车型依次为小米 YU7 GT、法拉利 Purosangue、尚界 Z7 Ultra，链接参数分别为 `?car=0/1/2`。
- `C` 切换追随、驾驶席、漂移视角。驾驶席可看到赛车手双手握轮。按住 `Q / E` 侧看，触屏端有「左看 / 右看」按钮。两款新车有左右后视镜画面，和中央镜轮流更新。
- 法拉利主屏集成车速、转速、挡位、路线、排名、圈数和氮气。赛车布局为游戏设计。车辆曲面和金融城街景采用参考资料与程序建模，精度范围见 [素材与许可](CREDITS.md)。
- `W / S / A / D` 控车，`Space` 手刹，`Shift` 氮气，`R` 重置，`M` 静音，`Esc` 暂停。有效氮气加速会改变音色，并在结束时衰减。
- `G` 共驾，玩家可控油门。 `H` 开关自动油门，转向、制动或手刹可接管。数字孪生面板显示预测路线和附近车辆。选车页和暂停菜单提供五种天气、四种声浪。

## 代码入口

| 要修改的内容 | 主要入口 |
| --- | --- |
| 展厅、车型选项、展厅进入比赛 | `index.html`、`src/scene.js`、`src/showroom.css` |
| 比赛界面、输入、物理、相机和计圈 | `src/game/shell.html`、`src/game/drift.js`、`src/game/race.js` |
| 车型、座舱主屏、手臂和后视镜 | `src/game/yu7-gt.js`、`src/game/garage.js`、`src/game/cockpit.js`、`src/game/driver.js`、`src/game/mirrors.js` |
| 金融城、交通、行人、天气 | `src/game/world.js`、`district.js`、`district.json`、`cityscape.js`、`architecture.js`、`avenue.js`、`streetlife.js`、`weather.js`，均位于 `src/game/` |
| 共驾算法和数字孪生 | `src/game/copilot.js` |
| 声浪、轮胎、天气与碰撞混音 | `src/game/audio.js`、`public/audio/` |

游戏修改后运行 `node scripts/build-drift.mjs` 并刷新浏览器。该脚本把入口打包进 `public/drift.html`，并生成仓库根目录的 `drift.html` 和公开的 `public/district.json`。持久修改写入源文件。静态产物位于 `dist/`，直接通过 HTTP 托管整个目录。

GLB 原件和轻量版均由 `setup` 提供，素材权限以 [CREDITS.md](CREDITS.md) 和上游为准。本地 `../预览/驾驶席升级/` 中包含两份 Blender 5.3.1 模型、实机视频 `lap.mp4` 和声音样例 `accelerate.wav`。实时仪表、镜面画面和手臂随动来自游戏代码。

## 发布状态

V2 已推送到 GitHub 的 `main` 分支与 `v2.0.0` 标签，GitHub Pages 工作流负责发布在线试玩。Vite 构建仍有展厅大包体积提示。自动驾驶回归的碰撞结论限于固定交通场景。
