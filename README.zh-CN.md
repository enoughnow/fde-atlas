# FDE Atlas · 前线部署工程师现场手册

从客户报告问题，到下一班能独立接手，跟着一份虚构的工单日志练习现场工程。**74 张专题图、473 个双语小节，全部装在一个 HTML 文件里。**

[在线打开](https://enoughnow.github.io/fde-atlas/?lang=zh) · [下载离线 HTML](https://github.com/enoughnow/fde-atlas/releases/latest/download/fde-atlas.html) · [English](README.md) · [版本记录](https://github.com/enoughnow/fde-atlas/releases)

[![FDE Atlas 中文学习首页](docs/images/overview-zh.png)](https://enoughnow.github.io/fde-atlas/?lang=zh)

## 124 次提交，为什么只有 110 张工单？

客服团队担心系统丢单。你拿到了一份模拟日志，里面有尝试编号、申请编号、校验结果和工单号。你能判断出真正需要调查的申请有多少个吗？

1. 进入[现场案例](https://enoughnow.github.io/fde-atlas/?lang=zh#forward-deployed-engineer/brief)，下载 CSV，写下第一判断。
2. 在浏览器内核对答案，看看[哪些编号没有对应工单](https://enoughnow.github.io/fde-atlas/?lang=zh#forward-deployed-engineer/join)。
3. 思考[怎样处理重复请求](https://enoughnow.github.io/fde-atlas/?lang=zh#forward-deployed-engineer/retry)，再设计一次[交接演练](https://enoughnow.github.io/fde-atlas/?lang=zh#forward-deployed-engineer/handover)。

现场手册有 23 个案例小节，其余 450 个小节分布在 74 个专题中。可以沿主线学习，也能直接打开感兴趣的方向。

| 方向 | 专题示例 |
| --- | --- |
| 核对数据 | [使用 Python 进行数据分析](https://enoughnow.github.io/fde-atlas/?lang=zh#python-data-analysis) · [SQL](https://enoughnow.github.io/fde-atlas/?lang=zh#sql) |
| 接入系统 | [API 设计](https://enoughnow.github.io/fde-atlas/?lang=zh#api-design) · [后端开发](https://enoughnow.github.io/fde-atlas/?lang=zh#backend) |
| 工作界面 | [设计系统](https://enoughnow.github.io/fde-atlas/?lang=zh#design-system) · [React](https://enoughnow.github.io/fde-atlas/?lang=zh#react) |
| AI 辅助 | [AI 工程](https://enoughnow.github.io/fde-atlas/?lang=zh#ai-engineer) · [AI 智能体](https://enoughnow.github.io/fde-atlas/?lang=zh#ai-agents) |
| 运行维护 | [Docker](https://enoughnow.github.io/fde-atlas/?lang=zh#docker) · [Kubernetes](https://enoughnow.github.io/fde-atlas/?lang=zh#kubernetes) |
| 工程实现 | [Python](https://enoughnow.github.io/fde-atlas/?lang=zh#python) · [数据结构与算法](https://enoughnow.github.io/fde-atlas/?lang=zh#datastructures-and-algorithms) |
| 交付验收 | [技术写作](https://enoughnow.github.io/fde-atlas/?lang=zh#technical-writer) · [Git](https://enoughnow.github.io/fde-atlas/?lang=zh#git-github) |

## 查找下一条学习路线

在首页点击[官网路线索引](https://enoughnow.github.io/fde-atlas/?lang=zh&view=roadmaps)，可以按职业、技能、零基础入门和最佳实践筛选 **102 个官网入口**。点击「站内课程」就能在当前页面阅读相关小节。点击「roadmap.sh」会在新标签页打开原站。索引和 473 个中英双语小节均可离线使用，打开官网需要联网。

[双语索引](references.json)只收录名称和链接。本项目独立制作，与 roadmap.sh 无隶属关系。外部资料的权利归各自作者所有。

## 离线学习与记录

下载 [fde-atlas.html](https://github.com/enoughnow/fde-atlas/releases/latest/download/fde-atlas.html)，双击即可阅读。路线、课程正文、练习和样例数据均在文件中。部分编程练习需要自行准备相应的开发环境。

- 按 **Ctrl / ⌘ + K** 搜索中英文标题和正文。阅读时可以切换中文、英文或中英对照。
- 在多个方向标记学习状态。首页可以固定常用课程、继续学习或在图中定位。
- 进度和笔记存在当前浏览器。切换设备、改用离线文件或移动 HTML 前，请先通过「备份与恢复」导出 JSON，在新位置导入。
- 浏览器空间不足时，变更会暂存在当前标签页，并在有空间后重试保存。关闭标签页前请先导出备份。
- 笔记可导出为 Markdown。备份包含笔记原文，请妥善保管，练习时不要填入真实客户数据。

## 复核构建

在项目根目录使用 Python 3.10 或更高版本，无需安装第三方依赖。

```sh
python build.py --check
python -m unittest discover -s tests
```

[现场案例](field-guide.json)、[各专题正文](content/)、[路线关系](connections.json) 和 [阅读程序](app/) 通过 `python build.py` 打包为 [独立 HTML](docs/index.html)。

## 反馈与复用

欢迎[反馈操作问题和术语勘误](https://github.com/enoughnow/fde-atlas/issues/new/choose)，请附上专题和小节名称。如果项目对你有帮助，欢迎点一颗 Star，让更多工程师找到它。

代码和原创课程允许**原样复用**，须保留署名、来源和[许可声明](LICENSE)。修改或改编须另获书面许可。
