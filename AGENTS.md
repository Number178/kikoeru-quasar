# AGENTS.md — kikoeru-quasar 协作约定

本文件是 agent / 贡献者在本仓库工作时的约定，改动前请先读。

## Node 版本

- 使用项目 `.nvmrc` 指定的 Node 版本（当前 `12.22.12`），不要使用全局 Node。
- 推荐先 `source ~/.nvm/nvm.sh && nvm use 12.22.12`，再执行 lint/build。

## 更新 changelog（每次改动都要做）

**每次完成前端改动都必须更新 `.ai/changelog/`，并随代码提交**，包括功能、修复、文档/配置等工程改动。

约定详见 `.ai/changelog/AGENT.md`，要点：

1. **每次落盘前重新取当天日期**：`date '+%Y-%m-%d'`；跨午夜时新建/追加新一天的文件，不要沿用昨天。
2. 文件：`.ai/changelog/YYYY-MM-DD.md`；当天文件已存在就追加，新条目放到对应分类小节**顶部**。
3. 固定四个分类，按顺序：`## 新增功能` → `## 功能更新` → `## 修复` → `## 其他`；没有内容的小节省略。
4. 中文、总览式，每条改动最多 4 句话，可带关键组件/参数/机制，不要贴大段代码。
5. 用「当前日期 + 提交时间」确认归属；可运行：
   ```bash
   date '+%Y-%m-%d %H:%M'
   git log --since="$(date '+%Y-%m-%d') 00:00" --pretty=format:'%h %ad %s' --date=format:'%Y-%m-%d %H:%M'
   ```

## 常用验证

```bash
source ~/.nvm/nvm.sh && nvm use 12.22.12
npx eslint src
npx quasar build -m pwa
```
