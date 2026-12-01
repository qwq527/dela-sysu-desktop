# Dela SYSU 部署与发布方案

## 服务与发布边界

Windows 客户端在用户电脑运行，本地项目、课表和批注使用各自的本机目录。官网交付使用 delasysu.cn 上已有的静态站点。逸友区使用 api.sysuschedule.cn 的既有 v1 API 与账户数据库。桌面端的账号空间连接 delasysu.art 的现有网关，已在该网关注册的邮箱可用于登录。三个站点保留各自的数据和访问入口。

3.1.0-sysu.3 是 Windows x64 未签名测试发行。官网只为当前发行版本开放下载，旧版文件留在服务器目录以便回滚。安装器与完整对应源码随同发布，并按最终文件生成 SHA256 和字节数。

## 安装与升级

在 Windows 退出 Dela 后，核对 EXE 的 SHA256，运行安装向导。已安装 Dela SYSU v3 的用户使用原有安装位置和数据目录。早期版本的数据仍在原目录，可从文件导入中大课表、文献或笔记，账号空间内已上传的资料可用同一邮箱重新登录访问。测试安装建议使用独立 Windows 用户或测试机，并依次检查导入、阅读及卸载。

## 在 Windows 生成制品

在桌面工程目录启用 Node.js 24.22.1、pnpm 12.3.4 与 Git for Windows，运行以下命令。发布环境未配置代码签名时关闭自动查找签名标识。

```powershell
pnpm install --frozen-lockfile
pnpm check
$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
pnpm package:dist --win --x64
```

先从打包目录运行 `Dela-SYSU-v3.exe --smoke-test`。正式交付前在隔离配置或测试机验证安装、启动和卸载。打包对应源码时保留锁文件、构建脚本、资源与许可。只从项目源码清单生成归档，将个人配置、样例私件、构建缓存、私钥和运行数据库留在本机。对安装器运行 `Get-AuthenticodeSignature`，对安装器与源码 ZIP 分别运行 `Get-FileHash -Algorithm SHA256`。

## 官网新增下载版本

以目前官方站点的 `official-site` 工程为基础。将桌面包的 `release.json` 放到 `src/config/release.json`，让网页显示与发行文件一致的版本、字节数、SHA256 和路径。路径使用 `/downloads/<版本>/<文件名>`。在对应版本目录保存两个已校验的原始文件。

在本机构建官网下载页面，执行 `npm run build`、`npm test` 与 `python -m unittest discover -s deploy -p test_deploy.py -v`，复核 `dist/release.json`。上传包携带 `dist/`、`deploy/` 和本次发行的下载目录。

通过你现有的登录方式上传包。首次执行以下步骤前，确认服务器的 `/var/www/dela-site` 对应 delasysu.cn，且由现有脚本管理。在解包后的目录执行以下命令，将版本变量替换为上传包中的实际版本。

```bash
SITE_ROOT=/var/www/dela-site
VERSION=3.1.0-sysu.3
sudo bash deploy/check.sh --root "$SITE_ROOT"
sudo readlink -f "$SITE_ROOT/current"
sudo bash deploy/publish-downloads.sh --root "$SITE_ROOT" --manifest "$PWD/dist/release.json" --files-dir "$PWD/downloads/$VERSION"
sudo bash deploy/update.sh --root "$SITE_ROOT" --build "$PWD/dist"
sudo bash deploy/check.sh --root "$SITE_ROOT"
```

保存切换前的目录名，核对线上安装器与源码的哈希，并确认上一版 EXE 和源码 URL 返回 404。若仍查到旧包，检查 CDN 和反向代理是否命中旧的长缓存。若需回滚，使用同一套部署脚本的 `update.sh --root "$SITE_ROOT" --rollback <上一个发布目录名>`。回滚会重新开放所选发行版本的下载。

## 后端与验收

沿用现有逸友区服务、SMTP 与账号库。当前客户端使用 `/health` 和 `/v1/` 接口。代理示例位于旧桌面工程的 `community-server/nginx-https.conf`，后端监听回环 8787。对于上限 30 MiB 的附件，既有 JSON 编码传输通过 44 MiB 请求体上限的代理。任何扩容都先在测试环境用合法附件验收。

账号空间继续使用 `dela-sync` 网关的 `/v1/email/` 验证和 `/v2/` 签名接口。发布桌面端前，维护者可检查 `https://delasysu.art/health` 中的 `accountSpaceVersion: 1` 和 `emailEnabled: true`。该服务监听回环端口 8790，现有 HTTPS 代理接收 512 KiB 的请求体，附件分块传输。网关的运维细节见现有同步工程的 `docs/ACCOUNT_SPACE.md` 与 `deploy/README.md`。如果升级网关，将 `/var/lib/dela-sync/dela-sync.sqlite` 和对应的 `dela-sync.sqlite.account.key` 一起备份并验证恢复。邮箱授权码、社区管理令牌、账号加密密钥与终端登录密钥保存在各自环境中。

发行验收包括干净 Windows 配置、并行保留旧版、教务课表重复导入、两名测试用户各自用本人的邮箱登录、带附件的发布与下载、文献保存与重开、验证两个制品的线上 SHA256。生产邮件验证、模型请求与生产服务切换由维护者在自己的环境确认。

## 后续应用内更新

当前候选版通过官网下载新安装器。启用自动更新时，为中大版配置独立 HTTPS 发布源，以相同应用标识和可信签名发布新安装器。测试渠道与稳定渠道采用各自的清单，发布顺序为安装器和差分文件上传完成后再切换清单。先用已安装的上一版测试校验、用户确认安装和取消流程。原版上游发行源继续供原版客户端使用。
