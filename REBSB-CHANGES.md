# ReBSB 0.25.1 fork — 改动记录

基于上游 [BilibiliSponsorBlock/plugin](https://github.com/BilibiliSponsorBlock/plugin) v0.25.1，
许可证 GPL-3.0。以下为本 fork 相对上游的全部改动：

## 1. 自家服务器作为备用镜像

- `src/config.ts`：全新安装默认 `serverPreferences.added` 包含 `https://198918.xyz/bsb`。
- `src/config/officialServers.ts`：`migrateServerPreferences` 全新默认分支（官方主站且未配置过）
  同样把 `https://198918.xyz/bsb` 加进 `added`。
- 默认主服务器不变，仍是官方清单第一位 `https://bsb.prts.cc`；自家服务器仅作镜像，
  存在同步存储里，不会被官方 OTA 清单刷新覆盖。
- 没有改 `ota/servers.json`：官方清单校验要求节点地址必须是纯 origin（不带路径），
  带 `/bsb` 路径的地址放进去通不过校验。

## 2. 兼容无 cid 的老片段

- `src/content/segmentSubmission.ts`：片段过滤由 `segment.cid === cid` 改为
  `segment.cid === cid || !segment.cid`。
- 原因：自家服务器里从旧库迁移来的片段 cid 为空字符串（实测
  BV1QtkezgEvt 在自家库返回 `cid: ''`，在 prts.cc 返回真实 cid），
  严格过滤会在走自家镜像时把老片段丢掉；无 cid 的片段按整条视频接受，
  带 cid 的仍严格匹配。

## 3. Manifest 权限

- `manifest/chrome-manifest-extra.json`：`host_permissions` 增加
  `https://bsb.prts.cc/*` 与 `https://198918.xyz/*`。
- `manifest/firefox-manifest-extra.json`：`permissions` 同样增加上述两项。
- 原因：上游 0.25.x 把服务器域名改成按需申请（只在设置页手动加服务器时才弹窗要权限），
  自带镜像不开这个口子就用不了；自发行的 fork 直接写进清单即可。

## 构建验证（2026-12-12）

- `npm run build:chrome` / `npm run build:firefox` 均通过，版本 0.25.1。
- Chrome 版 manifest 含两台服务器 host 权限；Firefox 版 permissions 同样含两项。
- 编出的 `content.js` 含 `e.cid===p||!e.cid`；默认 `added` 含 `https://198918.xyz/bsb`。
- 产物：`BilibiliSponsorBlock-chrome-0.25.1-rebsb.zip`、
  `BilibiliSponsorBlock-firefox-0.25.1-rebsb.zip`（各约 0.96 MB）。

## 安装

装之前请先删掉旧版插件，否则旧版存着的手动服务器设置会盖掉新版默认。

## 上游 0.25.0 → 0.25.1 差异（2026-12-12 核实）

- 唯一功能性改动：`fix(options)` 在 Firefox 用户操作期间请求服务器权限
  （`src/options.ts` 精简，新增 `src/options/serverPermissions.ts` 与测试）。
  这是设置页按需授权的时机修复，不改变 manifest 默认权限，
  本 fork 的 manifest 预授权仍需要。
- 其余为 CI（Firefox XPI 签名附加到 Release 等）、Issue 模板、
  `scripts/fetch-amo-xpi.mjs` 与版本号提升。
- cid 过滤、服务器默认、manifest 权限上游均未改动，
  本 fork 三处改动在 0.25.1 上原样重新套用。
