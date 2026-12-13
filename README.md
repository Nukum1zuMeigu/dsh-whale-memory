# dsh-whale-memory

用 Markdown 保存记忆，用中文找回原文。你可以在编辑器里直接修改条目，也可以让支持 MCP 的客户端按需查询。检索在本地完成，无需向量数据库、嵌入模型或网络服务。

**3.0.0 是一次不兼容升级。** 从 1.4.0 升级前，请先看[迁移说明](#从-140-升级)。需要原有功能时可继续使用 [1.4.0 源码](https://github.com/Nukum1zuMeigu/dsh-whale-memory/tree/30d3836f990dd70e624b004a5cc9d887dc6df12f)。

## 先试一次检索

准备 Node.js 24，在仓库根目录运行以下命令。示例库建在仓库外，目录已存在时会停止。

~~~sh
node init.mjs ../whale-demo --demo
node portable.mjs search "偏爱红茶" --root=../whale-demo
~~~

打开返回的 items。你会看到原文「用户喜欢红茶。」和编号 mem-20260101-001。检索器识别出「偏爱」与「喜欢」指向同一对象，标记为 weak。换成「偏爱绿茶」再试一次，看看对象变化怎样影响结果。

要创建自己的空库，运行 node init.mjs ../my-memory。工作目录应当只有自己能访问，避免放进 Git 仓库或共享盘。

## 记忆如何写入和更新

长期条目保存在 memory/long 下的 facts、projects、topics、promises、lessons 五份 Markdown 文件，以及 memory/persona 下的 user.md 和 context.md。打开 long/facts.md，按以下格式添加一条记录。

~~~markdown
## mem-20260102-001
- type: fact
- speaker: 用户
- event_date: 2026-01-02
- status: active

用户把旅行相册存放在蓝色书架上。
~~~

- 每条用唯一的 mem-YYYYMMDD-NNN 编号。speaker 可选用户、助手、同事、共同或 unknown。
- 更正时为新条目添加 supersedes 字段，值为旧编号。确认后把旧条目标为 superseded。历史查询保留分支，便于追溯。
- 普通检索只返回有效条目。deleted 和 tombstones.md 中的编号会被屏蔽，磁盘原文及日记中的转述仍可能存在。
- 没有强匹配时，检索器可补充最近 30 天的 diary/YYYY-MM-DD.md 片段。related 最多给出两条与首条命中直接相关的线索。请结合出处、日期和否定语境判断。

## 三种用法

**本地脚本**可以直接使用记忆核心。以下代码放在仓库根目录的 .mjs 文件里，使用前先创建 my-memory。

~~~js
import { createWhaleMemory } from './lib/whale-memory.mjs'

const memory = createWhaleMemory('../my-memory', { strict: true })
memory.note('周五整理旅行相册', 'local', 'plan', { speaker: '用户', eventDate: '2026-01-02' })
console.log(JSON.parse(memory.contextSearch({ query: '旅行相册' })))
~~~

note 只追加 memory/inbox.md，需人工确认并整理进长期条目后才能检索。请由宿主串行写入。contextHistory 用于追溯版本。

**只读 MCP** 可运行 node portable.mjs serve --root=../my-memory。客户端通过标准输入输出调用 context_search、context_history 和 whale_memory_recall。配置客户端时请用绝对路径。详见[迁移与只读 MCP](PORTABLE.md)。

**DeepSeek Harness** 可用以下命令安装会话访问控制插件。将 PROFILE 替换为实际配置名。

~~~sh
dsh plugin --profile PROFILE add github:Nukum1zuMeigu/dsh-whale-memory
~~~

宿主需另行配置 MCP 服务，服务名使用 whale-memory。插件仅检查 mcp__whale-memory__ 前缀的工具，只放行 qq-chat 和 qq-chat- 开头的会话预设。先确认 tools.guard 成功加载，再开放工具。其他预设需要自行调整 index.js 并验证。独立 MCP 客户端、文件系统和其他服务名不受这层检查保护。

## 从 1.4.0 升级

1. 备份完整工作区和原配置。在副本中核对编号、说话人和条目状态，保留旧库用于回退。
2. 用 init.mjs 创建新库，按上面的格式迁移需要的资料。先验证已知问题能查到原文，再验证撤回的条目不会出现。没有自动转换步骤。
3. 按需接入 MCP 或本地脚本。新版 DSH 入口只安装访问控制，原先的人格注入、自动铺设模板、整理提醒、任务和看图等功能需要由宿主单独提供。

## 验证与许可

在仓库根目录运行 node --test test/*.test.mjs。测试使用临时目录和虚构数据。提交问题时请使用脱敏后的最小样例，勿附个人记忆库或快照。

[MIT](LICENSE)
