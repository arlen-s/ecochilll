# 最终图稿对照实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 依据已批准的最终效果图改进实际可交互页面的界面层级、建筑材质、景观和工业设备。

**Architecture:** 保留 Vue/Pinia 统一时刻数据及 Three.js 交互。界面工作独立于三维模型；材质和景观资源直接进入真实三维场景，不能用效果图替代场景。维持现有独立工作区，不提交或合并。

**Tech Stack:** Vue 3、TypeScript、Three.js、Vitest、Vite。

## 1. 界面对照
- [x] 调整 CampusTopBar、CampusSupplyPanel、CampusOperationsPanel、BottomPanel 和 DashboardView，按图稿重建清晰字级、短面板和三组分析入口；保留全部六个分析页签、真实数值、冷热语义、可收起侧栏及手机布局。
- [x] 修改行为时先执行失败回归测试；纯 CSS 由实际截图验收。不要删减已有互动以获得外观。

## 2. 三维表现
- [x] 引入可追溯授权的实物材质用于石材、铺装和地面，保留无需网络的本地资源及加载失败回退；纹理不得覆盖图层/模型交互。
- [x] 调整玻璃反射与墙面细部，降低简化几何表面感；景观增加步道分块与前景层次，避开楼宇和地下管沟。
- [x] 冷热源改为更接近图稿的工业机组：顶置风机和冷凝器立面，运行、暂停和零功率同步；设备尺寸与管口几何一起回归。

## 3. 验收
- [x] 规格审查后进行代码质量审查，修复有效问题。
- [x] npm test、npm run build、git diff --check 全部通过。
- [x] 浏览器检查 1440×900/1920×1080/390×844，检查总览、夜间、机组剖视、底部分析；保存实际截图与资源授权记录。
- [x] 更新交付记录，区分已实现与仍有差距的项目，不以测试通过代替视觉验收。

验收说明：以上勾选表示本轮实现及回归检查完成，不代表照片级还原。远景建筑、园林精细度与图稿仍有差距，详见交付记录。
