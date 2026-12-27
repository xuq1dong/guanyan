# 掼研 Guanyan

本地运行的掼蛋训练和复盘工具，支持暗牌决策、明牌残局精算、点牌记谱、十题小练和分牌对照。

## Windows x64 快速开始

[下载 Windows x64 便携包](https://github.com/xuq1dong/guanyan/releases/latest/download/Guanyan-Windows-x64.zip) · [版本和校验值](https://github.com/xuq1dong/guanyan/releases/latest)

完整解压后双击「启动掼研.cmd」。浏览器会打开 [本机牌桌](http://127.0.0.1:18765/)。无需额外安装 Python。启动后可试 [第 024 题](http://127.0.0.1:18765/#train/24)。

- [使用说明](work/使用说明.md)
- [构建与复验](开发说明.md)
- [同牌换边实验](outputs/掼研-同牌换边对比.html) 请下载 HTML 后在浏览器打开。

完整牌谱优先采用 [guandan-rl v1.16.2](https://github.com/wlx7/guandan-rl/releases/tag/v1.16.2) 的 guandan-medium，缺少历史时优先使用掼研模拟。题库来自程序生成的对局。模拟收益只供训练参考，不能视为 GTO 均衡或真人胜率。

第三方组件 guandan-rl 的 MIT 许可见 [LICENSE.guandan-rl](LICENSE.guandan-rl)。便携包随附 Python 和 NumPy 的许可文件。个人牌谱和练习记录保留在本机浏览器。
