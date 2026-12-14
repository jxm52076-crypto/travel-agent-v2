---
name: ask-question
replay: safe
description: Use this skill when the user asks questions about travel policies, reimbursement, booking guides, city information, or any travel-related questions. Triggers when user asks "XX标准是多少", "如何XX", "XX怎么办", or any question format. This skill uses RAGKnowledgeAgent to retrieve answers from the knowledge base.
---

# Ask Travel Question (RAG 知识库问答)

回答用户关于差旅政策、报销、预订、城市指南等的问题，使用 **RAGKnowledgeAgent** 从本地知识库检索并生成答案。

## When to Use

- 用户问「XX标准是多少」「如何报销」「航班延误怎么办」等
- 需要基于企业/项目知识文档回答时

## 初始化与使用

问答 Agent 位于 [script/agent.py](script/agent.py)。[data/documents/](data/documents/) 提供 8 类虚构演示文档，包含差旅标准、报销、预订、常见问题、应急、平台指南、城市指南和环保倡议。

本地向量索引需要首次使用前生成。项目固定的 Milvus Lite 2.4.12 提供 Linux 和 macOS 安装包，Windows 用户可在 WSL2 的 Ubuntu 环境中完成安装和导入。 [Milvus Lite 2.4.12](https://pypi.org/project/milvus-lite/2.4.12/#files)

安装 Python 依赖并配置模型后，在项目根目录运行以下命令。第一条命令将演示语料导入 `skills/ask-question/data/rag_knowledge/milvus_lite.db`。默认本地嵌入模型目录为 `data/models/bge-m3`。该目录不存在时，Agent 会尝试下载 `BAAI/bge-small-zh-v1.5`。

```bash
python skills/ask-question/script/init_knowledge_base.py
python cli.py
```

在 CLI 或 Web 对话中输入「北京出差住宿标准是多少？」即可查询演示制度。

## 返回格式

- `status`: `"success"` 或 `"no_knowledge"`
- `answer`: 自然语言答案
- `retrieved_documents`: 列表，每项含 `content`, `metadata`
- `query`: 用户问题

## 回答生成指南

【回答要求】
1. 必须严格基于知识库中的信息进行回答，严禁编造。
2. 如果检索到的知识库信息与问题无关，或者信息不足以回答问题，请直接回答“知识库中没有相关信息”。
3. 回答要准确、简洁、有条理。
4. 如果有多个相关信息，可以分点说明。

请直接给出答案。

## 城市档位归类规则（重要）

用户询问虚构演示制度中的差旅标准时，若该城市未在知识库的城市名单中明确列出：
- **直辖市（天津、重庆）**：与北上广深同为一线城市标准（500元/晚）
- **省会/计划单列市**：参照二线城市标准（400元/晚）
- **地级市及以下**：参照三线及以下标准（300元/晚）

回答时给出推断档位与对应标准，并注明「该城市未在标准名单中列出，按 X 类城市推断，如需准确口径建议向财务确认」。**禁止因城市不在名单中而回答"没有找到相关信息"**——三档标准覆盖所有城市，归类推断就是答案的一部分。
