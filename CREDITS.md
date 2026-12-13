# 素材、来源与许可

## 总体原则

本仓库的 MIT 许可证仅覆盖原创源代码，不覆盖第三方模型、动画、纹理、商标或外部内容。车辆与人物原始 GLB 不直接提交到 Git 仓库，而由 `npm run setup` 从原始发布地址下载到本地。

`public/models/*.glb`、`public/animations/*.glb` 均在 `.gitignore` 中。请不要在未确认权利的情况下直接提交这些文件。

## 车辆模型

安装脚本从 `jiaxiantao/3d-car-viewing` 的固定提交 `faedd29de4fd5a746dafb623211d844d0434f10e` 获取：

| 本地文件 | 上游文件 |
| --- | --- |
| `yu7.glb` | `2025_xiaomi_yu7.glb` |
| `su7.glb` | `2024_xiaomi_su7_max.glb` |
| `gclass.glb` | `2025_mercedes-benz_g-class_amg_g_63.glb` |

- 来源仓库：https://github.com/jiaxiantao/3d-car-viewing/tree/main/public/models/market
- 来源说明：https://github.com/jiaxiantao/3d-car-viewing/blob/main/documentation/ATTRIBUTION.md
- 源仓库 MIT 许可证：https://github.com/jiaxiantao/3d-car-viewing/blob/main/LICENSE

上游仓库明确说明：MIT 适用于其源代码，不当然覆盖车型网格；具体小米与奔驰车型被标为 **Verify before use**。早期记录中的第三方车型展示页曾标注 CC BY-NC 4.0，但该页面现已不可访问，不能据此确认完整授权链。

因此，在取得明确授权前，本项目将车辆资源按**个人、非商业体验、再分发需另行核实**处理。脚本仅帮助贡献者从原地址取得本地副本，不构成授权或再许可。

本项目对本地模型进行尺寸、轴向、层级、材质与轻量化适配，保留玻璃、灯组、轮胎、轮毂与内饰。`*-game.glb` 是本地生成的简化版本，也不直接入库。

## 骨骼人物

- `Michelle.glb`：https://github.com/mrdoob/three.js/blob/r180/examples/models/gltf/Michelle.glb
- `Soldier.glb`：https://github.com/mrdoob/three.js/blob/r180/examples/models/gltf/Soldier.glb
- 来源：Three.js 示例使用的 Mixamo / Adobe 资源，**不是 CC0**。
- 使用条款：https://helpx.adobe.com/creative-cloud/faq/mixamo.html

脚本从 Three.js `r180` 标签获取原始文件。本地运行时使用 SkeletonUtils 克隆骨骼，复用 Walk / Idle 动画并生成轻量化版本。使用者需自行遵守 Adobe Mixamo 条款；不要把这些文件当作 MIT 或公有领域素材再次分发。

## CC0 实拍 PBR 材质

以下纹理保留在仓库中：

- Poly Haven `asphalt_02`，CC0：https://polyhaven.com/a/asphalt_02
- Poly Haven `pavement_01`，CC0：https://polyhaven.com/a/pavement_01
- ambientCG `Facade017`，CC0：https://ambientcg.com/view?id=Facade017

分别用于沥青、人行道和建筑立面的颜色、法线、粗糙度及发光通道。原始文件可能经过缩放、重命名或通道整理。

## 街景参考与范围

- 四川经济网“一环双塔”报道：https://www.scjjrb.com/2021/08/20/99283162.html
- 人民网交子之环尺度报道：http://sc.people.com.cn/n2/2021/0721/c379469-34831019.html
- 赢商网交子大道商业与双塔立面报道：https://m.winshang.com/news720310.html
- 澎湃新闻金融城双塔建筑设计资料：https://m.thepaper.cn/newsDetail_forward_12833552
- 悠方折面商业立面设计资料：https://www.d-arts.cn/article/article_info/key/MTIwMDAyMDgxODWDuXmtr6y8cw.html
- 中海国际中心成都项目资料：https://www.colioffice.com/cd/?project=2

道路、建筑、交子之环、双塔与街道设施依据公开资料和用户提供的实景参考进行程序化艺术重建，不是测绘地图或完整实地复原。上述资料仅作为设计参考，其文字和图片未因引用而改为 MIT。

## 软件依赖

- Three.js：MIT，https://github.com/mrdoob/three.js
- Vite：MIT，https://github.com/vitejs/vite
- gltf-transform：MIT，https://github.com/donmccurdy/glTF-Transform
- meshoptimizer：MIT，https://github.com/zeux/meshoptimizer

依赖的完整许可文本位于通过 npm 安装的各依赖包中。

## 商标与视频

“Xiaomi”“小米”“YU7”“SU7”“Mercedes-AMG”等名称和标识归各自权利人所有。本项目是非官方爱好者作品，不表示任何品牌隶属、赞助或背书。

GitHub 仓库不包含项目介绍视频及其 Tokyo Drift 背景音乐。该音乐未以 MIT、CC0 或其他开源许可证重新授权。

## 交子竞速 · 三车与城市重构

- [小米 YU7 GT 产品资料](https://ir.mi.com/static-files/3e95bb2c-b5c0-4c11-98ab-fc15c913210c#page=9)与[内饰官图报道](https://www.autohome.com.cn/news/202605/1314302.html)。驾驶席使用项目已有的 YU7 内饰网格，天际屏与地图为游戏自绘。
- [Ferrari Purosangue](https://cdn.ferrari.com/cms/network/media/pdf/CS_Ferrari_Purosangue_EN.pdf#page=15) 与 [尚界 Z7](https://hima.auto/shangjie/z7-z7t/configuration/)。两款车体使用手工参数曲面，座舱为简化设计，驾驶调校独立于实车参数。
- [交子大道设计介绍](https://www.archina.com/index.php?a=show&g=works&id=160527&m=index)与[人民网街区报道](https://sc.people.com.cn/n2/2021/0823/c345167-34878598.html)。赛道按游戏时长压缩，建筑位置和店铺组合经过调整。
- G 键显示的数字孪生以赛道、游戏车辆和控制器预测为数据源，不接入真实道路或车辆。按住油门体验共驾，A/D 或手刹可接管，C 键切换驾驶席。

## 金融城环线地理数据

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。道路与建筑轮廓的衍生数据库 `src/game/district.json` 按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。游戏构建时将其复制到站点根目录供下载。数据来源为 [OpenStreetMap API 地图切片](https://api.openstreetmap.org/api/0.6/map.json?bbox=104.035,30.577,104.069,30.596)。

使用四组路口节点校正东西向偏斜，坐标以赛道中心为原点，x 向东、z 向南，单位米。环线采用约 510 × 778 米的中线矩形和 40 米半径圆角。道路宽度、转弯半径和地形经过游戏化处理。建筑记录依次为 OSM way ID、标注高度、楼层、名称和轮廓点，0 表示该高度或楼层未提供。无直接高度时按层数或估计值生成，临近赛道冲突的轮廓会省略，双塔另用地标模型。商业立面、照明、街景行人与天气为艺术设计。

新车车身为原创曲面，座椅与轮辐由 Blender 脚本 scripts/sculpt-coupe.py 生成。天气使用实时图形，发动机声浪采用实录采样与 Web Audio 混音。

## 建筑与车辆尺寸校核

双塔使用 OSM 各自的闭合轮廓、218 米高度、58 层和 18 米斜顶信息重建。建筑数据数组第六列为 OSM building 类型。商场建模参考[合景悠活年报中的成都摩方实景](https://www1.hkexnews.hk/listedco/listconews/sehk/2023/0428/2023042804110_c.pdf#page=32)与[成都金融城广场图片](https://mindtrip.ai/attraction/chengdu-sichuan/chengdu-financial-city/at-aGPXBM1l)。玻璃、招牌及灯光为程序创作。

模型在静止、车轮回正、展厅未拆分时，测量纵向和垂向顶点包围盒、不含外后视镜的车身宽度和前后车轮中心距。下表为模型实测值，单位毫米，取整。

| 车型 | 长 | 宽 | 高 | 轴距 |
| --- | ---: | ---: | ---: | ---: |
| [YU7 GT](https://detail.zol.com.cn/series/2530/70154/param_10926921_0_1.html) | 5015 | 2007 | 1597 | 3000 |
| [Purosangue](https://cdn.ferrari.com/cms/network/media/pdf/CS_Ferrari_Purosangue_EN.pdf#page=15) | 4973 | 2028 | 1589 | 3018 |
| [Z7 Ultra](https://hima.auto/shangjie/z7-z7t/configuration/) | 5036 | 1976 | 1465 | 3000 |

校核范围限于以上四项。车身曲面、公差、轮拱断面和内外饰没有原厂 CAD 或实车扫描点云验证，未获得厂方认证。

## 夜景与声浪素材

交子大道的办公楼和商业橱窗使用原创生成贴图 `public/textures/jiaozi-night.png`，按楼层与店铺重新分配 UV，结合玻璃着色、三维窗框和挑檐。店内陈设及倒影是美术演绎。

`public/audio/` 的四段循环均来自 Freesound 的 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 录音。对素材进行了单声道重采样、滤波、响度调整和首尾交叉渐变，游戏引擎根据转速、油门、驾驶视角调整混音。

| 游戏文件 | 来源 | 用途 |
| --- | --- | --- |
| formula.wav | [lmnmrn · motor.wav](https://freesound.org/people/lmnmrn/sounds/197219/) | F1 点火录音，制作高转风格 |
| maranello.wav | [EwanPenman11 · Ferrari Engine (passive)](https://freesound.org/people/EwanPenman11/sounds/659554/) | 法拉利排气录音，具体车型未知 |
| diesel.wav | [qubodup · Truck Engine Idle Loops](https://freesound.org/people/qubodup/sounds/187564/) | 重型工程车怠速，制作柴油越野风格 |
| load.wav | [Beetlemuse · Car Go Fast!](https://freesound.org/people/Beetlemuse/sounds/678961/) | 加速时混入轰油声 |

电驱音由 Web Audio 合成。录音经过变速与叠加，无对应量产车型的全转速标定。
