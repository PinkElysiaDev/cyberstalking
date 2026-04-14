# koishi-plugin-cyberstalking

[![npm](https://img.shields.io/npm/v/koishi-plugin-cyberstalking?style=flat-square)](https://www.npmjs.com/package/koishi-plugin-cyberstalking)

一个用于实时汇报指定用户群聊动态的 Koishi 插件。

## 插件功能说明

当指定平台下的指定 Bot 在指定群聊中监听到目标用户发言时，插件会将格式化后的提醒消息发送到配置好的群聊或私聊目标。

插件支持：

- 按平台和 Bot 账号分别配置行为
- 使用单个 table 配置监听目标群与目标用户
- 在同一群内使用 `<用户ID>` 格式配置多个目标用户
- 目标用户列留空时，默认监听该群内所有用户
- 使用模板变量生成提醒消息
- 在模板中使用 `<at id="..."></at>` 显式 @ 指定用户
- 多目标串行发送
- anti-ban 基础延迟与随机抖动

## 变量与标签说明

支持的变量：

- `{content}`
- `{time}`
- `{target_user}`
- `{target_user_id}`
- `{target_group}`
- `{target_group_id}`
- `{bot_id}`
- `{bot_platform}`
- `{bot_self_id}`

支持的标签：

```html
<at id="123456789"></at>
```

该标签会被转换为 Koishi 的 at 消息段，用于在提醒消息中显式 @ 指定用户。

## License

MIT
