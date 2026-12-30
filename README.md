# 纸笺 · Memos 客户端

纸笺是一个基于 Vue 3、Vite 和 TypeScript 的 Memos 网页客户端。支持 Markdown 笔记、标签筛选、内容搜索和附件上传，也可以作为 PWA 安装。

## 本地启动

准备 Node.js 22.12 或更高版本、pnpm，以及一个可访问的 Memos 实例。在项目目录运行：

```bash
pnpm install
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000)。在 Memos 的「设置 → 我的账号」中创建访问令牌，然后在纸笺的连接页面填写 Memos 首页地址和令牌，点击「连接账号」。

如果纸笺和 Memos 使用不同的域名或端口，Memos 或其反向代理需要允许来自纸笺站点的跨域请求（CORS）。

## 构建

```bash
pnpm build
```

将生成的 `dist/` 目录部署到静态站点即可。
