# 作品集 · Portfolio

三件可以直接点开跑的完整项目，纯静态托管在 GitHub Pages。

## 在线演示

| 作品 | 地址 |
| --- | --- |
| 作品集首页 | https://ll11xc.github.io/portfolio/ |
| 巡检云 · 设备巡检与工单管理后台 | https://ll11xc.github.io/portfolio/work1/index.html?demo=1#/dashboard |
| 观澜 · 财经数据可视化大屏 | https://ll11xc.github.io/portfolio/work2/index.html |
| 泡泡堂 · 双人对战 H5 小游戏 | https://ll11xc.github.io/portfolio/work3/index.html |

## 说明

- 后台与小游戏为纯前端运行，数据为虚构示例（后台带 `?demo=1` 免登录，直接进工作台）。
- 大屏数值来自样例快照，页面右下角标注「演示数据」；采集脚本与真实接口代码在源码仓库中。
- 每件作品都包含可运行源码、README、接口/采集脚本与自测脚本，源码仓库：`ll11xc/portfolio-source`（待建）。

## 技术栈

- 后台：Vue 3 + TypeScript + Vite + Element Plus + ECharts，Node.js + Express + SQLite 后端（演示走前端 mock）
- 大屏：Python + akshare + pandas 采集，FastAPI 聚合接口，原生 JS + ECharts 渲染
- 游戏：HTML5 Canvas 2D + 原生 JavaScript，零依赖、零构建
