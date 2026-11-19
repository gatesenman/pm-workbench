# PM 专属工作台 v1.7.0

## v1.7.0 AI 能力升级

- 专家级系统提示词：统一写作原则（禁空话/占位符、数字化、遵守项目记忆）+ 每个智能体的质量标准与输出前自检；PRD 新增关键假设与验证、上会待决问题、MVP 取舍理由、风险预警信号
- 项目记忆：澄清结论、产品定义、目标/非目标、北极星口径、合规、已拍板决策、团队背景知识、评审遗留问题自动注入每个智能体与追问
- AI 评审：评审委员会视角 5 维度 0-100 打分 + 分级改进建议；一键按评审改进（生成新版本）；可选生成后自动评审
- 行内 AI：选中文字即可 润色 / 扩写 / 精简 / 转表格 / 转用户故事 / 找风险 / 自定义指令，可替换原文或插入，自动存版本
- 文档追问：任意文档多轮对话，结合项目记忆回答，回答一键写入文档
- 提示词库：每个智能体内置专业修订模板，可保存「我的模板」
- 版本差异：行级增删高亮 diff，可切换并排
- 流式实时 token/费用、随时停止；错误友好化（无效密钥/余额不足/限流/超时/网络/输入过长）+ 一键重试，401 等不可恢复错误不再无谓重试，429 自动加长退避
- `node scripts/score-compare.mjs <旧样本目录> samples`：同一评审器前后对比打分


桌面应用：6 个 AI 智能体组成流水线（规划 → 用户故事 → 设计 → 开发 → 测试 → 验收），覆盖产品经理的完整工作流程。包含领域感知的离线生成、SVG 线框、看板、测试执行、签核，并可导出完整报告（MD/HTML/PDF）。

| 命令 | 说明 |
|---|---|
| `npm install` | 安装依赖 |
| `npm run dev` | Web 开发版 (http://localhost:5173) |
| `npm run build && npm start` | Electron 桌面版 |
| `npm test` | Web 端到端测试（Playwright），并生成截图到 `screenshots/` |
| `xvfb-run -a npm run test:electron` | Electron 端到端测试（Linux 下需要 Xvfb） |
| `npm run icon` | 由 `build/icon.svg` 生成 `build/icon.png` |
| `npm run dist:win` | 构建 Windows 便携版和 NSIS 安装包到 `release/`（在 Linux 上需要 Wine） |

- LLM 可选：在「设置」中填写 OpenAI 兼容的 Base URL / Key / Model；故事、任务、用例使用 JSON 结构化输出并经过校验，失败时回退模板。
- 便携版数据保存在 exe 同目录的 `PMWorkbench-data/`；安装版数据在 `%APPDATA%/PMWorkbench`。
- 文档见 `docs/`。
