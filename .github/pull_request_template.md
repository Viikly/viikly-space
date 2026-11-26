## 变更摘要 (Summary)
<!-- 简述本次 PR 解决的问题或新增的功能，以及涉及的工作区（portal / me / server / shared / deploy） -->

## 变更类型 (Type of Change)
- [ ] `feat`: 新功能或新板块
- [ ] `fix`: 缺陷修复
- [ ] `style`: 视觉样式、排版或动效优化
- [ ] `refactor`: 代码重构
- [ ] `chore` / `docs`: 运维配置、CI/CD 或文档更新

## 视觉 / 效果对比（如涉及前端改动）
<!-- 请附上桌面端 (1280×800) 与移动端 (390×844) 截图或说明动效交互变化 -->

## 强制验收检查清单 (Acceptance Checklist)
- [ ] `pnpm --filter @viikly/shared build` 与 `pnpm -r typecheck` 全部通过，无 TS 错误
- [ ] `server` / `portal` / `me` 生产打包（`build`）全部成功
- [ ] `pnpm --filter @viikly/server run test:security` 安全回归测试全部通过
- [ ] 已确认 `apps/me/dist/assets/ManagePortal-*.js` 保持独立懒加载分包，未混入公开主包
- [ ] **备案合规红线**：公开页面无任何登录/注册/后台按钮、评论框、留言字样或交互式表单；双站底部均保留 ICP/公安备案挂载位
- [ ] **视觉规范红线**：严格保持白昼晴空 / 机能风 FUI 美学，未引入暗黑霓虹或 `fonts.googleapis.com` 等境外阻塞资源
- [ ] **隐私与密钥红线**：Diff 中不包含真实姓名、身份证件、服务器公网 IP 或任何密钥/凭证
- [ ] 浏览器 Console 零报错，Network 无非预期 4xx/5xx 错误
