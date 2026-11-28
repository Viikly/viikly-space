## 变更摘要 (Summary)
<!-- 简述本次 PR 解决的问题或新增的功能，以及涉及的工作区（portal / me / server / shared / docs / .github） -->

## 变更类型 (Type of Change)
- [ ] `feat`: 新功能或新板块
- [ ] `fix`: 缺陷修复
- [ ] `style`: 视觉样式、排版或动效优化
- [ ] `refactor`: 代码重构
- [ ] `chore` / `docs`: 运维配置、CI/CD 或文档更新

## 视觉 / 效果对比（如涉及前端改动）
<!-- 请附上桌面端 (1280×800) 与移动端 (390×844) 截图或说明动效交互变化 -->

## 强制验收检查清单 (Acceptance Checklist)
- [ ] `pnpm --filter @viikly/shared build`、`pnpm --filter @viikly/server run types` 与 `pnpm -r typecheck` 全部通过，无 TS 错误
- [ ] `server`（`wrangler deploy --dry-run`）、`portal`、`me` 生产打包（`build`）全部成功
- [ ] `pnpm --filter @viikly/server run test:security` 与 `pnpm --filter @viikly/server run test:e2e` 全部通过
- [ ] `apps/me/dist/assets/ManagePortal-*.js` 保持独立懒加载分包，双站 `dist/` 均含 `_redirects` 与 `_headers`，且无 `*.pages.dev` / `*.workers.dev` / `*.r2.dev` 硬编码
- [ ] **管理面隔离与互动安全红线**：公开页面无任何管理员登录或后台跳转入口；若涉及访客互动表单，已具备限流、人机校验与 XSS 防护
- [ ] **视觉规范红线**：严格保持白昼晴空 / 机能风 FUI 美学，未引入暗黑霓虹、`Three.js` 或 `fonts.googleapis.com` 等境外阻塞资源
- [ ] **隐私与密钥红线**：Diff 中不包含真实姓名、证件、公网 IP、私有账号/Zone ID、任何密钥或 `ADMIN_SECRET`
- [ ] 浏览器 Console 零报错，Network 无非预期 4xx/5xx 错误
