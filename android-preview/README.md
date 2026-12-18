# ZhiJi Android 预览壳

打包 CI 已停用。`.github/ci-disabled/android.yml` 只声明可复用工作流，构建任务始终跳过，不提供手动入口。

在仓库根目录执行 `python3 android-preview/sync.py` 可独立核对网页和图标准备过程。需要 Python 3.12 与 Node.js 22，所有输入都来自本仓库。生成的资源和 out 目录不提交。壳层使用 Android SDK 36、Build Tools 36.0.0、JDK 17。签名证书不入库，临时签名无法保证覆盖安装。卸载会清除本地数据，请先导出并确认备份。
