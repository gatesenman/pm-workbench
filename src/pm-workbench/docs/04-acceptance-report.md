# 验收报告 · PM 专属工作台 v1.1.0

日期：2026-10-15
验证方式：
- `npm run build`
- `npm test`：Playwright Web 端到端测试，33 项检查
- `npm run test:electron`：Playwright 驱动 Electron，在 Xvfb 下运行，6 项检查
- electron-builder：生成便携版与 NSIS 安装包

**结论：同意交付。** 17/17 个用户故事通过；自动化检查 Web 33/33 通过、Electron 6/6 通过（见 `test-results.json`、`test-results-electron.json`）。

| 故事 | 自动化证据 | 截图 | 结论 |
|---|---|---|---|
| US-01 新建项目 | US-01 | 01 | ✅ |
| US-02 一键流水线 | US-02, EL-02 | 02, 03 | ✅ |
| US-03 单个智能体运行 / 从此处运行 | US-03a, US-14d | 04 | ✅ |
| US-04 编排视图 | US-04 | 03 | ✅ |
| US-05 看板拖拽持久化 | US-05a, US-05 | 07 | ✅ |
| US-06 仪表盘 + 端到端流程 | US-06（6 步全部完成） | 11, 13 | ✅ |
| US-07 LLM 设置 / 回退 | US-07, US-07b | 12 | ✅ |
| US-08 主题 | US-08a, US-08, US-08b | 13, 14 | ✅ |
| US-09 验收报告 | US-09a（失败用例 → 不通过并列入缺陷）, US-09（复验全部通过） | 09 | ✅ |
| US-10 导出 | US-10（MD）, US-10b（HTML，含 SVG）, US-10c（Web 打印）, EL-03（Electron PDF）, EL-04 | sample-report.html / .pdf | ✅ |
| US-11 领域感知规划 | US-11（金融领域：画像/竞品/RICE/指标/风险）, US-11b | 04 | ✅ |
| US-12 SVG 线框 | US-12, US-12b | 05, 14 | ✅ |
| US-13 LLM 结构化 | US-13（JSON 故事）, US-13b（任务校验修正后进入看板）, US-13c（覆盖不全 → 回退）, US-13d | — | ✅ |
| US-14 对话修订 / 版本 | US-14, 14b, 14c（恢复）, 14d（修订向下游传递）, 14e | 06 | ✅ |
| US-15 测试执行 | US-15 | 08 | ✅ |
| US-16 签核 + 完整报告 | US-16, US-10 | 10 | ✅ |
| US-17 Windows 打包与数据目录 | EL-05, EL-06（数据目录重定向，重启后恢复）；便携版 + NSIS 构建成功，图标已写入 | 15 | ✅（未在真机 Windows 验证） |

## 限制 / 遗留项
- Windows exe 在 Linux 上交叉构建（用 Wine 中的 rcedit 写入图标），未在真实 Windows 上运行；未签名，SmartScreen 会提示。
- 便携版的数据目录逻辑通过环境变量模拟测试（`PMW_DATA_DIR`），与 `PORTABLE_EXECUTABLE_DIR` 走同一代码路径。如果 exe 所在目录不可写（如 Program Files），会回退到 %APPDATA%。
- LLM 路径使用模拟的 OpenAI 兼容接口测试，未连接真实服务商。规划/设计/验收在 LLM 模式下只替换 Markdown 文本，其结构化数据（功能、页面、判定）仍由模板/规则生成，以保证看板与验收的确定性。
- 离线修订指令只识别固定句式（增加/删除 X、性能/安全/兼容、更多验收、估时翻倍），其他反馈只记录在修订说明中。
- 测试“执行”是人工标记结果，不会自动运行被测系统。
- 数据存储在 localStorage（Electron 中位于数据目录），没有多人协作或云同步。

---
## v1.2.0 补充（2026-10-15）：矢量图标替换
- 界面中的全部 emoji 和符号图标（侧边栏、智能体卡片/节点、按钮、状态栏、仪表盘、看板、Toast、窗口按钮、线框图中的搜索/返回/更多/下拉）已替换为 **lucide-react** SVG 图标，随应用打包，离线可用。图标颜色继承 `currentColor`，深色和浅色主题下一致。
- 生成的 Markdown 和报告中不再包含 emoji：结论用文字“通过 / 不通过 / 待定 / 未执行”表示，界面和 HTML 报告中会自动渲染为带矢量图标的彩色徽标。
- 已扫描 `src/`、`electron/`、`index.html` 中的 emoji 和符号码点，结果为 0（IA 树中的制表线框字符和标点符号除外）。
- 回归测试：Web 33/33 通过，Electron 6/6 通过。

---
## v1.3.0 补充（2026-10-15）：高端视觉与交互打磨
- 设计 Token：中性色板 + 单一强调色；分层表面（bg / surf / surf2 / surf3）；1px 细线边框；多层柔和阴影；4/8 间距体系；圆角体系 6/8/12/16。
- 字体：本地打包 Inter Variable（@fontsource-variable），中文回退到 PingFang SC / 微软雅黑；数字使用等宽数字（tabular-nums）。
- 半透明标题栏和侧边栏（backdrop-filter 毛玻璃）；Windows 11 上 Electron 启用 Mica 背景材质。
- 微交互：页面切换动画、按钮悬停/按下反馈、骨架屏、智能体输出流式（打字机）呈现、编排视图整体进度条（运行中有流光动效）和运行中节点脉冲、图表动画；遵循系统“减少动态效果”设置。
- 命令面板（Ctrl+K）和快捷键：Ctrl+1-6、Ctrl+Enter、Ctrl+Shift+Enter、Ctrl+J、G→D/O/K/S、?。
- 首次启动 4 步新手引导（高亮目标区域，附示例项目）；空状态带图标和操作入口；通知可堆叠、分类型显示，带进度条，可关闭。
- 看板卡片重新设计：编号、类型标签、优先级旗标、故事标签、估时、负责人头像。仪表盘新增 4 个图表：任务状态环形图、测试执行环形图、RICE 条形图、故事点分布。
- 可访问性：:focus-visible 焦点环，对话框 role/aria。
- 新增用户故事 US-18（新手引导）、US-19（命令面板/快捷键/焦点）、US-20（流式输出）。测试结果：Web 39/39 通过，Electron 6/6 通过。
- 限制：Mica 只在 Windows 11 上生效，Windows 10 及以下显示为普通深色背景，且未在 Windows 真机上验证。毛玻璃效果需要 Chromium 支持（Electron 已满足）。

---
## v1.4.0（2026-10-15）：真实 LLM + 全日制 PM 工作台

### LLM 工程
- 真 SSE 流式（Electron 经主进程转发，无 CORS）；空闲/总超时；取消；重试；JSON 提取 + jsonrepair；遗漏用例/页面自动补齐。
- 设置预设：DeepSeek / 通义 / Kimi / OpenAI / Ollama；密钥 Electron safeStorage（或 AES-GCM 回退）；用量与费用显示。
- 六智能体均为结构化 JSON（规划含 goals/nonGoals/decisions）；规划前「需求澄清」问答。
- 真实 DeepSeek：期间官方 status 显示 Chat/API 故障（503 / 空闲 keep-alive），样本报告在不可用时以增强模板生成；基础设施（加密、流式、mock E2E）已用本地 mock SSE 验证通过。

### 全日制布局与效率
- 三栏：今日工作台 | 主工作区 | 上下文（上游摘要/术语/决策/风险/澄清）。
- 继续下一智能体、批量重跑、置顶产出、模板（PRD/故事地图/发布说明/会议纪要）、版本对比、自动保存指示、Ctrl+K 扩展。

### 测试
- Web 44/44；Electron 13/13（含 mock 真流式 EL-07–13）；真实 LLM 套件在无密钥或服务商故障时跳过/记录。

## v1.4.1（2026-10-15）：Windows 程序图标修复

- 新增多尺寸 `build/icon.ico`（16/24/32/48/64/128/256）与品牌 PNG
- electron-builder：`win.icon` + NSIS installer/uninstaller/header 图标；启用 `signAndEditExecutable` 以便 rcedit 写入 exe 资源
- Electron：`BrowserWindow` / Tray / `AppUserModelId` 使用 `electron/assets` 同源图标
- 此前空白/默认 Electron 图标原因：打包时缺少 `.ico`、仅 PNG，且关闭了 exe 图标嵌入

## v1.5.0（2026-10-19）：全日 PM 效率 + DeepSeek 实跑

- 今日收件箱排序（最近活跃 / 待签核）、「继续上次」、快捷键速查、费用预估、澄清可跳过、PRD 大纲、故事批量编辑、Slack/Notion 片段、虚拟列表、冲突友好自动保存、LLM 失败横幅
- DeepSeek 实跑样本见 samples/；密钥仅存本机 .deepseek.env
