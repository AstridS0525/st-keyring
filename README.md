# Keyring · 钥匙环 v1.2.1
SillyTavern 前端扩展 / Sol & Luna

## Git 地址安装（推荐）
打开酒馆 → 扩展 → Install Extension / 安装扩展，粘贴：

```text
https://github.com/AstridS0525/st-keyring.git
```

分支选择 main（或留空），安装后刷新。后续可在扩展管理中检查更新。仅支持具备 Git 扩展安装能力的客户端；TauriTavern 仍需实机验证。

## 手动安装（无需 Node 安装依赖、无需服务端插件）
1. 解压 ZIP，得到一个名为 keyring 的文件夹（内部直接有 manifest.json、index.js、core.mjs、native.mjs、legacy.mjs、device.mjs、style.css）。
2. 将整个文件夹放入酒馆安装目录的 `data/default-user/extensions/`（当前用户；其他用户替换 default-user）或 `public/scripts/extensions/third-party/`（全用户）。二选一，不要重复安装。
3. 重启酒馆服务或刷新页面，在「扩展」设置找到「Keyring · 钥匙环」；API 连接面板也会出现快捷入口。
4. 手机浏览器访问同一个酒馆服务会读同一份用户设置（需登录同一用户；请刷新）。独立酒馆先安装插件，再导入备份。
5. TauriTavern：将文件夹导入该应用实际的第三方前端扩展目录；如果应用只提供 Git URL 安装，需要自行把完整扩展源码提交到一个可信的私有 Git 仓库并通过应用支持的安装方式安装。因为尚未验证具体 iOS 版本，不编造该应用的文件路径，亦不保证其 ZIP 导入器存在。不要把真实密钥提交到 Git。

本扩展不是酒馆助手脚本 JSON，不能通过「导入脚本」安装。ZIP 不需要整个再套一层文件夹。

## 首次使用
- 创建主密码，至少 8 字符，建议 16 字符以上随机密码。默认主密码只保存在本次 JavaScript 会话内；锁定或刷新后需重新输入。可选择记住本机。15 分钟无面板交互自动锁定（期间第三方请求也会刷新计时）。
- 使用 HTTPS 或本机 localhost / 127.0.0.1；普通局域网 HTTP 页面不具备 WebCrypto，无法创建、解锁或导入密钥。手机可以使用 HTTPS 反向代理，或在手机本机运行酒馆。不会回退明文。
- 创建站点：填写 OpenAI-compatible API **根地址**，例如 https://api.example.com/v1（不必输入 /chat/completions）。支持存储 HTTPS 和 HTTP；地址禁止携带 query、用户名、密码。远程 HTTP 存储时不发送请求，原生应用时需要明确确认风险。不会自动补 /v1。
- 一行一把 Key 批量粘贴，自动去重。默认密钥可点圆圈切换，另可编辑名称、备注、状态、到期日。如果用完，标记已耗尽或移动到回收站。
- 模型列表可手动输入、收藏、起别名、隐藏、删除。测试按钮调用 /models；返回该接口成功并不等于有生成权限。试发按钮会在确认后发一条短请求（可能收费），不重试。
- 模型列表来自浏览器直连 API，服务商须支持 CORS。只允许固定的 /models 与 /chat/completions 路径、禁止重定向、默认 25 秒超时。模型测试失败可能为浏览器跨域限制、网络或超时，不能据此判定密钥耗尽。可以手动输入模型并使用酒馆原生连接。
- 选好默认密钥和模型，点「应用到酒馆主对话」，确认后调用酒馆原生 secret 接口并配置 Chat Completion → Custom (OpenAI-compatible)。连接是否成功以酒馆原生 API 面板为准。不会自动改预设或轮换密钥。生成中不能切换。旧 Custom 请求头/请求体非空时会拒绝切换，请自行检查清空；新版命名 Custom Provider 应先改为 Manual Custom。
- 原生库 Key 会按站点和 Key 名称标记 Keyring。Keyring 重用已知的原生密钥 id；服务端原生秘密文件不由本扩展加密。删除 Keyring 条目不会删除酒馆原生 Key，也不会撤销远端 Key，请按需在酒馆原生密钥管理和站点控制台删除/撤销。
- 如果切换未获完整确认，检查原生配置和密钥，插件不会自动恢复可能错配的旧地址。遇到兼容性问题可用复制地址、模型、密钥手动填入酒馆。

## 字号与记住本机（v1.2.0）
- 「外观」→ 字号 12–22 px，默认 16 px，实时预览、保存后持续生效。只影响钥匙环，并尽量避免移动浏览器自动放大文字；不关闭系统缩放。仍继承酒馆字体与配色。
- 创建或手动解锁时可勾选「记住本机」，或解锁后在「外观/备份 → 解锁设置」启用。之后刷新或自动锁定，可点「本机快速解锁」；默认关闭，不会自动解锁。
- 独立的随机 AES-GCM 非导出 CryptoKey 与加密密码只保存在当前浏览器的 IndexedDB；服务端密文格式不变（新增非秘密库标识）。该功能不是生物识别，也不防御能访问本设备、浏览器或同源脚本的人。共享设备不要启用。
- 「取消本机记住」可清除当前设备授权；修改主密码或完整替换恢复会使旧库授权失效。清除浏览器数据、更换设备或不支持 IndexedDB 的 WebView 时，请使用主密码。若忘记密码但能快速解锁，可更改主密码；否则无法恢复。请保留密码和独立加密备份的密码。
- Git 仓库只含插件代码，各朋友使用自己的密钥库和密码。

## 迁移旧 API Config Manager（v1.1）

- 支持 Lorenzzz-Elio/api-config-manager v1.3.1（源码字段 extension_settings["api-config-manager"].configs）。在同一酒馆创建/解锁钥匙环后，站点页点「扫描导入」。预览、勾选、确认即可导入。
- 读取 Custom 配置的名称、分组、customUrl/url、key 与 model。相同地址合并，原配置名作为新密钥名称，重复 Key 跳过，模型汇集到站点。现有站点的名称、分组、默认模型优先保留。未保存明文 Key 或只有秘密引用时仅导入站点与模型，不尝试解锁原生密钥。
- Google AI Studio 待专门适配，非 Custom、无有效地址、非 HTTP(S) 的配置跳过并说明原因；远程 HTTP 可迁移并标记风险，保留原地址或经确认仅将协议改为 HTTPS（不验证服务商支持情况）。不读取其他插件、不写入原配置、不发起远端请求。旧插件明文数据仍留在原扩展设置，迁移验证成功后可自行整理旧插件；不会自动删除。
- 「外观」可选择跟随酒馆/浅色/深色及舒适/紧凑，手机单列、宽屏双列，展开站点横跨全宽。设置单独保存，不改变密钥库格式。

## 远程 HTTP 的安全边界（v1.1.1）

- HTTP 站点（域名/IP及非默认端口）可加密导入、保存、备份，保持协议和端口，不自动改为 HTTPS。
- 对远程 HTTP，钥匙环自身的模型测试、试发和第三方请求均不发送密钥；使用酒馆原生连接时，须每次切换前明确确认明文 HTTP 风险。原生酒馆连接的行为和限制由酒馆决定。
- HTTP 不加密 API Key 或消息，建议只用服务商提供的 HTTPS，不能以加密备份替代网络传输加密。安全上下文的主密码要求不变。

## 迁移备份
「备份」→ 设置独立备份密码 → 选择全部或一个站点 → 导出加密 JSON。
完整文件包含站点、Key、模型、分组、应用绑定、回收站。选一个站点则只包含该站点与关联数据。
新酒馆安装本扩展、创建空库，打开「备份」→「导入 JSON 备份」→「选择 JSON 文件」，确认显示文件名后填写备份密码（无密钥明文配置留空），点击「预览导入」。可以预览合并，或明确确认整体替换。合并按标准化地址和密钥值去重，保留现有站点配置；合并不恢复回收站（整体替换会恢复）。从备份恢复的绑定默认停用，远端原生密钥 ID 不沿用。旧版配置不会自动读取。锁定状态也可下载现有的加密库，密码遗失则无法解密。
普通分享导出不包含密钥、备注、绑定和回收站，但注意自行填写的名称、URL、模型等字段可能有敏感信息。

通用明文导入支持这些字段（仅用虚构示例，不要把真实密钥上传到聊天或网盘）：
```json
{"sites":[{"name":"示例","url":"https://api.example.com/v1","group":"备用","keys":[{"name":"月卡","value":"EXAMPLE_ONLY"}],"model":"example-model","models":["example-model"]}]}
```
也支持顶层数组，站点地址字段 url / baseURL / baseUrl / endpoint，单把密钥 apiKey / key 或 keys 字符串数组。其它旧插件导出格式需要专门适配；截图无法确定格式。

## 第三方开放接口（非通用自动同步）
「应用」创建一个唯一名称，例如 pocket-phone，选择站点、跟随默认 Key 或固定 Key、跟随默认模型或指定模型。手动启用。兼容脚本需要显式接入下方 API（同一 JS 页面；iframe 需由插件自己设计桥接）。每次解锁首次调用会要求确认，变更配置后重新授权；授权可撤销。不返回原始 Key、不允许任意目标 URL、不支持流式请求，不自动重试。
```js
const hub = window.KeyringHub?.v1;
if (!hub) throw new Error("Keyring 未加载");
const result = await hub.request("pocket-phone", [
  { role: "user", content: "Hello" }
], { maxTokens: 256 });
const reply = result.choices?.[0]?.message?.content;
```
`hub.list()` 返回非敏感应用名称、启用状态和站点名称，仅解锁时可用。`hub.request(name,messages,{maxTokens,signal})` 固定绑定站点和模型，仅非流式 OpenAI-compatible 请求；支持 AbortSignal，max_tokens 上限 4096，但不是实际账单上限。应用可提交文本或兼容的多模态 messages，服务商与模型须支持。用户确认后，同一授权范围可发送多次请求，可能计费。
其他扩展如小手机、总结、酒馆助手不自动变更设置；需其作者适配。Keyring 不拦截 fetch，不修改其它插件数据。当前不支持自动故障轮换、余额或全局请求统计。最近使用只记录主对话应用、试发，不代表真实使用量。

## 密钥与数据边界
- PBKDF2-SHA256 600,000 次、随机 16 字节盐、AES-256-GCM 随机 12 字节 IV、鉴别标签。每次保存重新加密。仅密文保存在 extensionSettings.keyring_v1；使用 ST 的 saveSettingsDebounced() 同步到用户服务端 settings.json。没有将明文存入 localStorage 或普通日志。
- 同一服务端通过刷新同步，不是实时多设备合并。ST 保存整个设置对象，无并发控制；**请不要同时在多个客户端编辑库**。重要修改后稍等再离开，定期导出加密备份。
- 浏览器同源第三方插件与本库共享运行权限；授权、掩码和加密并不构成抵抗恶意同源脚本、被入侵主机或浏览器扩展的安全隔离。仅安装可信扩展。锁定不会擦除系统剪贴板或酒馆原生 Key，也不能保证 JS 内存物理清除。
- 默认不持久保存主密码；启用本机记住才在本机 IndexedDB 保存加密凭据。不主动读取酒馆原生隐藏密钥、不要求开启 allowKeysExposure，不上传到本扩展作者或第三方服务。原生连接请求遵从酒馆自身的网络及安全策略。
- UI 采用酒馆 SmartTheme 变量并独立作用域，手机/桌面自适应；自定义主题若强制全局 CSS 仍可能影响外观。

## 测试与源码针对性
实际查阅 SillyTavern 的 1.19.1 tag 和 release 分支源码：public/scripts/secrets.js、openai.js、st-context.js、script.js，public/index.html，src/endpoints/backends/chat-completions.js。
官方参考：
- https://docs.sillytavern.app/for-contributors/writing-extensions/
- https://docs.sillytavern.app/usage/core-concepts/connection-profiles/
- https://github.com/SillyTavern/SillyTavern/tree/1.19.1
- https://github.com/SillyTavern/SillyTavern/tree/release

测试：
- Node 24 核心单元测试：加密/解密、错误密码、篡改、去重、分享脱敏、回收站、URL 安全、模型请求契约、两代原生适配模拟。
- Chromium 实际浏览器、模拟 ST context：390×844 创建库、添加站点、批量密钥、模型、应用绑定、导出、锁定/解锁、刷新恢复；切换到 1280×900 桌面布局，无页面异常。
- 并未启动完整 SillyTavern 服务器进行真实生成，不曾使用真实密钥。原生应用与 TauriTavern 依赖真实安装用户验证；不能称为生产级安全审计或全平台兼容保证。
- v1.2.0：Node WebCrypto + IndexedDB 异步模拟测试覆盖本机加密、库标识绑定、撤销、存储不可用；本次浏览器环境启动异常，尚未完成新版真实浏览器交互测试。
- 运行核心测试：在目录内执行 node --test tests/*.test.mjs。测试全为虚构数据。

- v1.2.1：DOM 模拟回归测试覆盖站点展开锚点、编辑返回、切换导航、选择文件与导入预览；实际 iOS/Android/Tauri WebView 的滚动与原生文件选择器仍需实机确认。
