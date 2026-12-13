# 迁移与只读 MCP

快照包含原文，未经加密。只在自己控制的设备之间传递，存放在源码仓库和共享目录之外。以下命令使用 Node.js 24，在仓库根目录执行。示例假定上级目录已有 whale-demo，尚未创建 whale-snapshot。

~~~sh
node portable.mjs export --root=../whale-demo --out=../whale-snapshot
cd ../whale-snapshot
node portable.mjs verify
node portable.mjs search "红茶"
~~~

导出前暂停写入。源目录包含 memory 子目录。目标目录的父目录须存在，目标本身必须是新路径，且位于源目录与程序目录之外。路径有空格时给整个参数加引号。

## 文件范围

导出程序复制运行代码、说明、许可证，以及 memory 下的 long、persona、diary 三个目录和 inbox.md、tombstones.md。子目录内允许 md、jsonl、jpg、jpeg、png、webp。其他顶层路径不随包迁移。请另行保存完整原库。

归档、已撤回的原文、图片和身份信息可能仍在文件里。检索时屏蔽编号不会抹去原文。发布问题报告时请使用虚构样例。

将整个快照复制到新设备，先从可信渠道核对程序来源，再运行 verify。它会对照清单检查文件、SHA-256 和可见记录数，能发现意外损坏。随包清单无法证明发布者身份。导出中断或验证失败时，保留原库，换一个新目录重试。

## 在其他客户端使用

将 MCP 客户端的 stdio 命令设为 Node.js 可执行文件的绝对路径，参数依次为快照内 portable.mjs 的绝对路径和 serve。服务启动时校验快照，开放 context_search、context_history 和 whale_memory_recall。运行期间请勿修改快照。

如需持续读取工作库，使用源码目录的 portable.mjs，参数为 serve 和 --root=工作库绝对路径。工作库没有快照完整性保证。服务仅供受信任的客户端调用，宿主负责限制会话和模型可见范围。检索结果可能由客户端发送给远端模型。

## 结构化导出

在快照中运行 node portable.mjs records 可得到当前有效条目的 UTF-8 JSONL。加 --history 会包括可见历史。每行含 id、fields、text、file。输出含原文，不能替代全量备份。继续写入时请另建工作副本，保持原快照不变。
