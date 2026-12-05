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
