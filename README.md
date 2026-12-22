# 抽象大法官

竖屏 3D 法庭小游戏：审离谱案件，乱判惹众怒，离席抡木槌，撞开大门，打倒院长出逃。

- 下载 IPA：仓库的 Releases 页面（未签名，需自行签名安装：AltStore / Sideloadly / 轻松签 / TrollStore），系统要求 iOS 15+
- 改游戏：案件在 `src/data.js`，改完 `npm install && npm run build`
- 电脑试玩：用浏览器打开 `web/index.html`（WASD 移动，空格挥槌）
- 打包：推送到 main 后由 GitHub Actions 自动构建；本地 Mac 可直接 `bash ios/build.sh`
