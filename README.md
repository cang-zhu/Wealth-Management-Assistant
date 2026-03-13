# 💰 智能财富管理助手 (Wealth Management Assistant)

[![React](https://img.shields.io/badge/React-18.2-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Auth-green.svg)](https://supabase.com/)
[![Vite](https://img.shields.io/badge/Vite-4.0-yellow.svg)](https://vitejs.dev/)
[![License](https://img.shields.io/badge/License-MIT-purple.svg)](LICENSE)

一个基于 AI Agent 的智能基金持仓风险分析系统。该系统利用多智能体协作（Multi-Agent Collaboration）架构，结合实时市场数据，为投资者提供个性化的持仓分析、风险监控及每日投资建议报告。

---

## ✨ 核心功能

- **🤖 多智能体 AI 分析引擎**
  - **总控专家 (Master Agent)**: 协调各专家 Agent，生成最终决策报告。
  - **宏观分析专家 (Macro Agent)**: 分析宏观经济指标、政策走向及市场情绪。
  - **行业分析专家 (Industry Agent)**: 深度剖析行业赛道、资金流向及板块轮动。
  - **基金经理画像 (Manager Agent)**: 基于历史业绩与操作风格，评估基金经理能力。
  - **舆情分析专家 (Sentiment Agent)**: 实时监控市场新闻与社交媒体情绪。
  - **反向审查专家 (Critic Agent)**: 对生成的报告进行逻辑校验与风险提示，减少幻觉。

- **📊 实时持仓监控**
  - 基于 Tavily Search 的实时基金净值追踪。
  - 自动计算持仓收益率、波动率及最大回撤。
  - 可视化展示资产配置分布与风险敞口。

- **📑 每日智能日报**
  - 每日定时（如 14:45）自动生成个性化风险报告。
  - 包含市场综述、持仓异动、风险预警及操作建议。
  - 支持历史报告归档与回溯。

- **🔐 企业级安全架构**
  - **RLS (Row Level Security)**: 严格的数据访问控制，确保用户数据隔离。
  - **Supabase Auth**: 安全的身份认证与会话管理。
  - **Edge Functions**: 无服务器架构处理敏感逻辑与 AI 调用。

## 🛠️ 技术栈

- **前端**: React 18, TypeScript, Vite, Tailwind CSS, Ant Design, Recharts
- **后端 (BaaS)**: Supabase (PostgreSQL, Authentication, Storage, Realtime)
- **AI 模型**: 通义千问 (Qwen-Max/Plus/Turbo) via DashScope API
- **搜索增强**: Tavily Search API (用于实时数据检索)
- **部署**: Vercel (前端) + Supabase Edge Functions (后端逻辑)

## 🚀 快速开始

### 前置要求

- Node.js >= 18
- pnpm 或 npm
- Supabase CLI (用于本地开发与迁移)

### 1. 克隆项目

```bash
git clone https://github.com/your-username/wealth-management-assistant.git
cd wealth-management-assistant
```

### 2. 安装依赖

```bash
pnpm install
# 或者
npm install
```

### 3. 配置环境变量

复制示例配置文件并填入您的 API 密钥：

```bash
cp .env.example .env.local
```

编辑 `.env.local` 文件，填入以下信息：
- Supabase URL & Anon Key
- Tavily Search API Key
- Qwen AI API Keys (对应不同 Agent)

### 4. 启动本地开发服务器

```bash
pnpm dev
```

访问 `http://localhost:5173` 即可预览应用。

## 📂 项目结构

```
├── src/
│   ├── components/      # 通用 UI 组件
│   ├── pages/           # 页面组件 (Dashboard, Reports, Portfolio, etc.)
│   ├── services/        # 业务逻辑服务
│   │   ├── ai/          # AI Agent 核心逻辑 (agents.ts, workflow.ts)
│   │   └── ...
│   ├── store/           # 状态管理 (Zustand)
│   ├── supabase/        # Supabase 客户端配置
│   └── lib/             # 工具函数
├── supabase/
│   ├── functions/       # Edge Functions (定时任务、爬虫、AI 调度)
│   ├── migrations/      # 数据库迁移文件 (SQL)
│   └── ...
└── ...
```

## 🛡️ 隐私与安全

本项目严格遵循隐私保护原则：
- 所有敏感密钥（API Keys）均通过环境变量管理，**绝不提交**到代码仓库。
- 用户数据通过 PostgreSQL RLS 策略进行隔离，确保仅用户本人可访问。
- `.gitignore` 已配置为忽略所有环境文件及私有文档。

## 🤝 贡献指南

欢迎提交 Issue 或 Pull Request 来改进本项目！

1. Fork 本仓库
2. 创建您的特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交您的修改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开一个 Pull Request

## 📄 许可证

本项目采用 [MIT License](LICENSE) 许可证。
