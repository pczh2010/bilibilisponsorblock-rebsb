# ReBSB 0.25.3 fork — 改动记录

基于上游 [BilibiliSponsorBlock/plugin](https://github.com/BilibiliSponsorBlock/plugin) v0.25.3，
许可证 GPL-3.0。以下为本 fork 相对上游的全部改动：

## 1. 自家服务器作为备用镜像
- `src/config.ts`：全新安装默认 `serverPreferences.added` 包含 `https://198918.xyz/bsb`。
- `src/config/officialServers.ts`：`migrateServerPreferences` 全新默认分支同样把自家服务器加进 `added`。
- 默认主服务器不变，仍是官方清单第一位 `https://bsb.prts.cc`；自家服务器仅作镜像。

## 2. 兼容无 cid 的老片段
- `src/content/segmentSubmission.ts`：片段过滤 `segment.cid === cid || !segment.cid`（两处），
  无 cid 老片段按整条视频接受，带 cid 仍严格匹配。

## 3. Manifest 权限
- Chrome `host_permissions` / Firefox `permissions` 增加 `https://bsb.prts.cc/*` 与 `https://198918.xyz/*`。

## 上游 0.25.1 → 0.25.2（2026-12-16 同步）
- 移除旧版跳过引擎与灰度切换（skipScheduler/speedUpManager/skipRulesRollout 等删除），
  跳过判断全面统一到新版规则引擎；修复切换视频残留上一条视频信息。
- 新增 wrapped 年度回顾、skipStats 等。本 fork 三处改动原样重新套用，
  上游在三处文件均有改动但补丁上下文未冲突。

## 构建验证（2026-12-16）
- `npm run build:chrome` / `build:firefox` 均通过，版本 0.25.2。
- 两版 manifest 含两台服务器权限；content.js 含 `cid===p||!e.cid` 与自家镜像地址。
- 产物各约 0.99 MB。安装前先删旧版插件。

## 上游 0.25.2 → 0.25.3（2026-12-25 同步）
- 整片标签查询改为 POST /api/videoLabels/batch 批量接口（每批最多 100 个）；
  自建服务端已补该接口。另含撤销投票 type=20、双数据源推荐节点、
  弹窗自适应浮层、设置页白名单卡片布局及多项修复。
- 本 fork 三处改动原样重新套用，补丁上下文未冲突。

## 构建验证（2026-12-25）
- `npm run build:chrome` / `build:firefox` 均通过，版本 0.25.3。
- 两版 manifest 含两台服务器权限，产物含 batch 接口与自家镜像地址。
- 安装前先删旧版插件。
