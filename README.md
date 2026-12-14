# 商旅规划助手 · Travel Agent

用自然语言规划多日行程、查询差旅政策、估算费用和检查日期冲突。Web 界面将结构化结果呈现为每日时间轴、地图路线和对比卡片，也可以回看历史对话。

## 可以体验的场景

| 场景 | 示例输入 | 界面结果 |
| --- | --- | --- |
| 多日规划 | 从上海去杭州两天，西湖和博物馆都要去，每天最多排三个活动，门票总预算 150 元。 | 按天查看活动时间和路线，有地点坐标时显示在地图上。 |
| 差旅问答 | 按演示差旅政策，出差回来之后报销需要提交哪些材料？ | 检索演示文档并根据检索结果回答。 |
| 费用估算 | 估算上海到杭州出差两天一晚的住宿、餐饮和交通费用。 | 分项展示估算区间和预算提示。 |
| 行程冲突 | 已经规划了杭州出差，帮我检查同一时间去苏州是否冲突。 | 在已有行程包含日期时，展示时间重叠和对应的行程。 |

## 界面预览

![商旅助手演示工作台](docs/assets/home-preview.png)

![杭州两日虚构行程的地图与按日路线](docs/assets/trip-preview.png)

图中使用虚构的杭州两日行程。地图底图由高德地图提供。

## 系统设计

~~~mermaid
flowchart LR
    Web["Next.js 对话、地图与对比卡片"] --> API["FastAPI 意图识别与技能调度"]
    API --> Skills["声明式技能与 Python 执行器"]
    Skills --> Planner["OR-Tools CP-SAT 行程排程"]
    Skills --> RAG["Milvus Lite 向量检索与 BM25"]
    API --> Memory["会话与偏好记忆"]
    API -. "可选" .-> Durable["pi-durable 与 SQLite 检查点"]
    Durable -. "HTTP 回调" .-> Skills
~~~

- **可校验的行程规划**。模型先从请求中提取候选活动和约束，OR-Tools 求解必去项、开放时段、活动间隔和门票预算，模型再将排程结果组织成行程说明。
- **混合检索**。政策问答结合向量召回与 BM25 关键词召回，再根据检索到的片段回答。知识库内容和聊天模型分别配置。
- **可选的持久化编排**。pi-durable 将任务进度记录到 SQLite。后端用请求 ID 关联重复提交，任务提交后可以用同一请求 ID 查询结果。前端界面可以使用更轻量的 Python 本地路径。

## 本地运行

需要 Python 3.12 或 3.13、Node.js 22.19+，以及可访问的 OpenAI 兼容模型接口。

### 1. 启动 API

在项目根目录准备 Python 环境，按提示输入模型网关地址、模型名和 API Key。

~~~bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt

read -r -p '模型网关 Base URL（通常以 /v1 结尾）: ' AIGC_BASE_URL
read -r -p '模型名称: ' FILL_THOUGHT_MODEL
read -r -s -p 'API Key: ' AIGC_API_KEY
printf '\n'
export AIGC_BASE_URL FILL_THOUGHT_MODEL AIGC_API_KEY

PI_DURABLE_ENABLED=0 python -m uvicorn server:app --host 127.0.0.1 --port 8000
~~~

<details>
<summary>Windows PowerShell 命令</summary>

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

$env:AIGC_BASE_URL = Read-Host '模型网关 Base URL'
$env:FILL_THOUGHT_MODEL = Read-Host '模型名称'
$modelKey = Read-Host 'API Key' -AsSecureString
$env:AIGC_API_KEY = [System.Net.NetworkCredential]::new('', $modelKey).Password
$env:PI_DURABLE_ENABLED = '0'

.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000
~~~

</details>

打开 [API 文档](http://127.0.0.1:8000/docs) 可查看请求结构。单机模式可以直接使用，未配置 PostgreSQL 和 Redis 时，长期记忆降级到本地文件，短期记忆降级到进程内存。

### 2. 启动 Web

在另一个终端，从项目根目录执行以下命令，并打开 [商旅规划助手](http://127.0.0.1:3000)。

~~~bash
cd web-next
npm ci
BACKEND_URL=http://127.0.0.1:8000 npm run dev -- --hostname 127.0.0.1
~~~

<details>
<summary>Windows PowerShell 命令</summary>

~~~powershell
Set-Location web-next
npm.cmd ci
$env:BACKEND_URL = 'http://127.0.0.1:8000'
npm.cmd run dev -- --hostname 127.0.0.1
~~~

</details>

Web 在宿主机原生环境运行时，可将 `--hostname` 改成 `0.0.0.0`，再用宿主机的局域网 IP 访问 3000 端口。前后端运行在同一环境时，`BACKEND_URL` 仍可指向 `127.0.0.1:8000`。

项目面向本机或可信局域网的单人演示。聊天与历史接口以会话 ID 和用户标识关联记录，向互联网部署前需要接入身份认证与访问控制。

### 3. 初始化演示知识库（可选）

在项目根目录、已激活的 Python 环境中运行。知识库需要支持 Milvus Lite 的运行平台，建议用 Linux 或 WSL。默认会优先加载 `data/models/bge-m3/`，该目录不存在时会尝试下载中文嵌入模型 `BAAI/bge-small-zh-v1.5`。

~~~bash
python skills/ask-question/script/init_knowledge_base.py
~~~

演示资料是虚构的差旅制度。初始化会在本地生成向量索引，首次体验政策问答前运行一次即可。

### 4. 启用持久化编排（可选）

给 Python API 和 pi-durable 进程分别配置以下变量。两边的模型网关和对应令牌需要一致。两组令牌请分别生成随机的 URL 安全 ASCII 字符串。

| Python API 环境变量 | pi-durable 环境变量 | 用途 |
| --- | --- | --- |
| `AIGC_BASE_URL`、`AIGC_API_KEY` | `AIGC_BASE_URL`、`AIGC_API_KEY` | OpenAI 兼容网关配置 |
| `FILL_THOUGHT_MODEL` | `INTENT_MODEL` | 模型 ID |
| `PI_DURABLE_TOKEN` | `INTERNAL_TOKEN` | Python 调用 pi-durable 的令牌 |
| `SKILL_EXECUTE_TOKEN` | `SKILL_CALLBACK_TOKEN` | pi-durable 回调 Python 的令牌 |

在 pi-durable 的终端中，从项目根目录执行以下命令。

~~~bash
cd services/pi-durable
npm ci
npm run build
npm start
~~~

然后以 `PI_DURABLE_ENABLED=1` 重启 API。默认 pi-durable 监听 `127.0.0.1:8788`，Python API 监听 `127.0.0.1:8000`。

## 验证

安装各模块的依赖后，在项目根目录运行以下命令。跨实例会话恢复测试需要本地 PostgreSQL，未连接时会跳过该用例。

~~~bash
python -m pytest tests/eval/run_eval.py -q
npm --prefix services/pi-durable test
npm --prefix services/pi-durable run smoke
npm --prefix web-next run build
~~~

## 代码入口

| 路径 | 负责内容 |
| --- | --- |
| [`server.py`](server.py)、[`cli.py`](cli.py) | FastAPI 和命令行入口 |
| [`agents/`](agents/)、[`skills/`](skills/) | 意图识别、技能调度和业务实现 |
| [`context/`](context/)、[`utils/`](utils/) | 会话记忆、输出校验、重试和执行追踪 |
| [`services/pi-durable/`](services/pi-durable/) | 持久化任务编排与 Python 回调 |
| [`web-next/`](web-next/) | Next.js 界面、行程时间轴和数据卡片 |

演示语料来自仓库内的虚构文档。每次运行生成的会话、数据库和索引由本地环境管理，凭据通过环境变量传入。
